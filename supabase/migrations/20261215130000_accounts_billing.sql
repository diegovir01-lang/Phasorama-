-- Phase 3, first part (ADR-027): accounts, plans, subscriptions kept in sync by Paddle's webhooks,
-- prices and the log of billing events. Adds tables, functions and one trigger on auth.users; changes and
-- deletes nothing. Paste it into the Supabase SQL editor and run it. Safe to run again.
--
-- Paid access has one source of truth: public.current_plan(), read from public.subscriptions, which only
-- the webhook (service_role) writes. What each plan includes lives in the app (apps/web/src/lib/billing/plans.ts).

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------- profiles: one per account, created on sign-up ----------
create table if not exists public.profiles (
  id                uuid primary key references auth.users(id) on delete cascade,
  display_name      text check (length(display_name) <= 80),
  locale            text not null default 'en' check (locale in ('en', 'es')),
  decimal_separator text not null default '.' check (decimal_separator in ('.', ',')),
  time_zone         text not null default 'UTC' check (length(time_zone) <= 64),
  role              text check (role in ('hs_student', 'uni_student', 'teacher', 'self_learner', 'other')),
  country           text check (country ~ '^[A-Z]{2}$'),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Trusts nothing in the sign-up metadata beyond a whitelist, so a malformed value cannot make sign-up fail.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_es boolean := coalesce(new.raw_user_meta_data ->> 'locale', '') = 'es';
begin
  insert into public.profiles (id, locale, decimal_separator)
  values (new.id, case when v_es then 'es' else 'en' end, case when v_es then ',' else '.' end)
  on conflict (id) do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
-- Accounts that existed before this migration get their profile too.
insert into public.profiles (id) select id from auth.users on conflict (id) do nothing;

-- ---------- plans (configuration, written only by migrations) ----------
create table if not exists public.plans (
  id     text primary key check (id ~ '^[a-z0-9_]{2,32}$'),
  name   jsonb not null,
  sort   integer not null default 0,
  active boolean not null default true
);
alter table public.plans enable row level security;
drop policy if exists plans_read on public.plans;
create policy plans_read on public.plans for select to anon, authenticated using (active);
insert into public.plans (id, name, sort) values
  ('free', '{"en": "Free", "es": "Gratis"}', 0),
  ('pro',  '{"en": "Pro",  "es": "Pro"}',    1)
on conflict (id) do update set name = excluded.name, sort = excluded.sort;

-- ---------- subscriptions (written only by the webhook) ----------
do $$ begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                 where t.typname = 'subscription_status' and n.nspname = 'public') then
    create type public.subscription_status as enum ('trialing', 'active', 'past_due', 'paused', 'canceled', 'expired');
  end if;
end $$;

create table if not exists public.subscriptions (
  id                       uuid primary key default gen_random_uuid(),
  user_id                  uuid not null references auth.users(id) on delete cascade,
  plan_id                  text not null references public.plans(id),
  provider                 text not null,
  provider_customer_id     text,
  provider_subscription_id text not null,
  provider_price_id        text,
  billing_interval         text check (billing_interval in ('month', 'year')),
  status                   public.subscription_status not null,
  current_period_start     timestamptz,
  current_period_end       timestamptz,
  cancel_at_period_end     boolean not null default false,
  canceled_at              timestamptz,
  last_event_at            timestamptz not null,   -- the provider's event time: an older event never rolls state back
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  unique (provider, provider_subscription_id)
);
create index if not exists subscriptions_user_idx on public.subscriptions (user_id);
alter table public.subscriptions enable row level security;
drop policy if exists subscriptions_select_own on public.subscriptions;
create policy subscriptions_select_own on public.subscriptions
  for select to authenticated using ((select auth.uid()) = user_id);

-- Paid while active or trialing (2 days of tolerance for a late renewal webhook), or past_due within a
-- 7-day grace period while Paddle retries the card.
create or replace function public.current_plan() returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select s.plan_id
    from public.subscriptions s
    where s.user_id = (select auth.uid())
      and (   (s.status in ('active', 'trialing') and s.current_period_end > now() - interval '2 days')
           or (s.status = 'past_due'              and s.current_period_end > now() - interval '7 days'))
    order by s.current_period_end desc
    limit 1), 'free');
$$;
revoke execute on function public.current_plan() from public;
grant execute on function public.current_plan() to anon, authenticated, service_role;

-- ---------- prices (created in Paddle from the owner's panel and mirrored here) ----------
create table if not exists public.plan_prices (
  id                uuid primary key default gen_random_uuid(),
  plan_id           text not null references public.plans(id),
  provider          text not null,
  provider_price_id text not null,
  billing_interval  text not null check (billing_interval in ('month', 'year')),
  region            text not null default 'global' check (region in ('global', 'latam')),
  currency          text not null check (currency ~ '^[A-Z]{3}$'),
  amount_minor      integer not null check (amount_minor > 0),
  active            boolean not null default true,
  unique (provider, provider_price_id)
);
alter table public.plan_prices enable row level security;
drop policy if exists plan_prices_read on public.plan_prices;
create policy plan_prices_read on public.plan_prices for select to anon, authenticated using (active);

-- ---------- billing events: the idempotency key and the audit log ----------
create table if not exists public.billing_events (
  provider        text not null,
  event_id        text not null,
  event_type      text not null,
  occurred_at     timestamptz not null,
  subscription_id text,
  payload         jsonb not null,
  received_at     timestamptz not null default now(),
  processed_at    timestamptz,
  error           text,
  primary key (provider, event_id)
);
create index if not exists billing_events_received_idx on public.billing_events (received_at desc);
alter table public.billing_events enable row level security;   -- no policies: service role only

-- Called by the webhook after the signature is verified, with the event already normalized. One
-- transaction: if anything fails, the event row rolls back too and Paddle's retry is processed again.
-- Returns 'applied', 'duplicate' (seen before), 'stale' (older than what is stored) or 'unlinked'
-- (no account to attach a new subscription to; logged with an error, not retried).
create or replace function public.apply_subscription_event(
  p_provider text, p_event_id text, p_event_type text, p_occurred_at timestamptz, p_payload jsonb,
  p_user_id uuid, p_plan_id text, p_customer_id text, p_subscription_id text, p_price_id text,
  p_interval text, p_status public.subscription_status, p_period_start timestamptz, p_period_end timestamptz,
  p_cancel_at_period_end boolean, p_canceled_at timestamptz
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_new  integer;
  v_user uuid := p_user_id;
  v_rows integer;
begin
  insert into public.billing_events (provider, event_id, event_type, occurred_at, subscription_id, payload)
  values (p_provider, p_event_id, p_event_type, p_occurred_at, p_subscription_id, p_payload)
  on conflict (provider, event_id) do nothing;
  get diagnostics v_new = row_count;
  if v_new = 0 then
    return 'duplicate';
  end if;

  if v_user is null then
    select s.user_id into v_user from public.subscriptions s
    where s.provider = p_provider and s.provider_subscription_id = p_subscription_id;
  end if;
  if v_user is null or not exists (select 1 from auth.users u where u.id = v_user) then
    update public.billing_events set error = 'no account for this subscription'
    where provider = p_provider and event_id = p_event_id;
    return 'unlinked';
  end if;

  insert into public.subscriptions as s
    (user_id, plan_id, provider, provider_customer_id, provider_subscription_id, provider_price_id, billing_interval,
     status, current_period_start, current_period_end, cancel_at_period_end, canceled_at, last_event_at)
  values
    (v_user, p_plan_id, p_provider, p_customer_id, p_subscription_id, p_price_id, p_interval,
     p_status, p_period_start, p_period_end, coalesce(p_cancel_at_period_end, false), p_canceled_at, p_occurred_at)
  on conflict (provider, provider_subscription_id) do update set
    plan_id              = excluded.plan_id,
    provider_customer_id = coalesce(excluded.provider_customer_id, s.provider_customer_id),
    provider_price_id    = coalesce(excluded.provider_price_id, s.provider_price_id),
    billing_interval     = coalesce(excluded.billing_interval, s.billing_interval),
    status               = excluded.status,
    current_period_start = coalesce(excluded.current_period_start, s.current_period_start),
    current_period_end   = coalesce(excluded.current_period_end, s.current_period_end),
    cancel_at_period_end = excluded.cancel_at_period_end,
    canceled_at          = excluded.canceled_at,
    last_event_at        = excluded.last_event_at,
    updated_at           = now()
  where s.last_event_at <= excluded.last_event_at;
  get diagnostics v_rows = row_count;

  update public.billing_events set processed_at = now()
  where provider = p_provider and event_id = p_event_id;
  return case when v_rows = 0 then 'stale' else 'applied' end;
end $$;
revoke execute on function public.apply_subscription_event(
  text, text, text, timestamptz, jsonb, uuid, text, text, text, text, text,
  public.subscription_status, timestamptz, timestamptz, boolean, timestamptz) from public, anon, authenticated;
grant execute on function public.apply_subscription_event(
  text, text, text, timestamptz, jsonb, uuid, text, text, text, text, text,
  public.subscription_status, timestamptz, timestamptz, boolean, timestamptz) to service_role;

-- ---------- privileges, stated outright (this project does not rely on default grants) ----------
revoke all on public.profiles, public.plans, public.plan_prices, public.subscriptions, public.billing_events from anon, authenticated;
grant select on public.plans, public.plan_prices to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.subscriptions to authenticated;
grant select, insert, update, delete on public.profiles, public.plans, public.plan_prices, public.subscriptions, public.billing_events to service_role;
