-- =====================================================================
-- Phasorama: initial database schema, DRAFT for approval.
-- Not applied anywhere. On approval it is split into supabase/migrations:
--   0001_waitlist.sql (Phase 1) · 0002_core.sql (Phase 2) · 0003_billing.sql (Phase 3)
-- Target: Supabase Postgres (auth.users, auth.uid(), roles anon / authenticated / service_role).
-- Conventions: RLS on every table; (select auth.uid()) for per-statement caching;
-- SECURITY DEFINER functions always pin search_path = '' and fully qualify names.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. Extensions and helpers
-- ---------------------------------------------------------------------
create schema if not exists extensions;
create extension if not exists citext with schema extensions;
create extension if not exists pgcrypto with schema extensions;   -- gen_random_bytes

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- =====================================================================
-- PHASE 1: waitlist
-- =====================================================================
create table public.waitlist (
  id              uuid primary key default gen_random_uuid(),
  email           extensions.citext not null unique
                  check (length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  locale          text not null check (locale in ('en', 'es')),
  role            text check (role in ('hs_student', 'uni_student', 'teacher', 'self_learner', 'other')),
  country         text check (country ~ '^[A-Z]{2}$'),          -- self-reported, optional
  source          text check (length(source) <= 64),            -- utm_source or referrer bucket
  consent_version text not null check (length(consent_version) <= 32), -- version of the notice accepted
  consent_at      timestamptz not null default now(),
  created_at      timestamptz not null default now()
);
alter table public.waitlist enable row level security;
-- No policies on purpose: anon and authenticated can neither read nor write.
-- The landing page's server action validates input (zod, honeypot, timing) and inserts
-- with the service-role key, which bypasses RLS and exists only on the server.
revoke all on table public.waitlist from anon, authenticated;

-- =====================================================================
-- PHASE 2: accounts, plans and entitlements, experiments, quizzes, progress
-- =====================================================================

-- ---------- profiles ----------
create table public.profiles (
  id                uuid primary key references auth.users(id) on delete cascade,
  display_name      text check (length(display_name) <= 80),
  locale            text not null default 'en' check (locale in ('en', 'es')),
  decimal_separator text not null default '.' check (decimal_separator in ('.', ',')),
  time_zone         text not null default 'UTC' check (length(time_zone) <= 64),   -- IANA name, validated in the app
  role              text check (role in ('hs_student', 'uni_student', 'teacher', 'self_learner', 'other')),
  country           text check (country ~ '^[A-Z]{2}$'),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy profiles_select_own on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy profiles_update_own on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Profile row created on sign-up. Never trusts metadata beyond a whitelist,
-- so a malformed value can't make sign-up fail.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_es boolean := coalesce(new.raw_user_meta_data ->> 'locale', '') = 'es';
begin
  insert into public.profiles (id, locale, decimal_separator)
  values (new.id, case when v_es then 'es' else 'en' end, case when v_es then ',' else '.' end);
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- plans and entitlements (configuration, written only by migrations) ----------
create table public.plans (
  id     text primary key check (id ~ '^[a-z0-9_]{2,32}$'),
  name   jsonb not null,                      -- {"en": "...", "es": "..."}
  sort   integer not null default 0,
  active boolean not null default true
);
create table public.plan_entitlements (
  plan_id text not null references public.plans(id) on delete cascade,
  feature text not null check (feature ~ '^[a-z0-9_.]{2,64}$'),
  enabled boolean not null default true,
  quota   integer check (quota is null or quota >= 0),   -- null = unlimited
  primary key (plan_id, feature)
);
alter table public.plans enable row level security;
alter table public.plan_entitlements enable row level security;
create policy plans_read on public.plans for select to anon, authenticated using (active);
create policy plan_entitlements_read on public.plan_entitlements for select to anon, authenticated using (true);

-- ---------- subscriptions (rows written only by the billing webhook, Phase 3) ----------
create type public.subscription_status as enum ('trialing', 'active', 'past_due', 'paused', 'canceled', 'expired');
create table public.subscriptions (
  id                       uuid primary key default gen_random_uuid(),
  user_id                  uuid not null references auth.users(id) on delete cascade,
  plan_id                  text not null references public.plans(id),
  provider                 text not null,
  provider_customer_id     text,
  provider_subscription_id text not null,
  provider_price_id        text,
  status                   public.subscription_status not null,
  current_period_start     timestamptz,
  current_period_end       timestamptz,
  cancel_at_period_end     boolean not null default false,
  canceled_at              timestamptz,
  last_event_at            timestamptz not null,   -- provider event time; guards against out-of-order webhooks
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  unique (provider, provider_subscription_id)
);
create index subscriptions_user_idx on public.subscriptions (user_id);
alter table public.subscriptions enable row level security;
create policy subscriptions_select_own on public.subscriptions
  for select to authenticated using ((select auth.uid()) = user_id);
-- No insert/update/delete policies: only service-role code (the webhook) writes.

-- ---------- entitlement functions (the single source of truth for paid access) ----------
-- Paid while active/trialing (2-day tolerance for a late renewal webhook),
-- or past_due within a 7-day grace period while the provider retries the card.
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

create or replace function public.has_feature(p_feature text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select e.enabled from public.plan_entitlements e
    where e.plan_id = public.current_plan() and e.feature = p_feature), false);
$$;

-- 0 = no access, n = limit, null = unlimited
create or replace function public.feature_quota(p_feature text) returns integer
language plpgsql stable security definer set search_path = '' as $$
declare
  r record;
begin
  select e.enabled, e.quota into r
  from public.plan_entitlements e
  where e.plan_id = public.current_plan() and e.feature = p_feature;
  if not found or not r.enabled then
    return 0;
  end if;
  return r.quota;
end $$;

-- ---------- experiments (saved, replayable simulation scripts) ----------
create type public.visibility as enum ('private', 'unlisted', 'public');
create table public.experiments (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users(id) on delete cascade,
  sim_id      text not null check (sim_id ~ '^[a-z0-9-]{2,40}$'),
  sim_version text not null check (length(sim_version) <= 20),
  title       text not null check (length(title) between 1 and 120),
  notes       text check (length(notes) <= 4000),
  script      jsonb not null check (pg_column_size(script) <= 32768),   -- the deterministic RunConfig + view
  visibility  public.visibility not null default 'private',
  share_slug  text unique,                                             -- set by trigger, never by clients
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index experiments_owner_idx on public.experiments (owner_id, updated_at desc);
create index experiments_public_idx on public.experiments (created_at desc) where visibility = 'public';

create or replace function public.experiments_before_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    new.owner_id   := old.owner_id;       -- ownership is immutable
    new.created_at := old.created_at;
    new.share_slug := old.share_slug;     -- clients cannot choose or change a slug
  else
    new.share_slug := null;
  end if;
  if new.visibility <> 'private' and new.share_slug is null then
    new.share_slug := translate(encode(extensions.gen_random_bytes(9), 'base64'), '+/', '-_');  -- 12 chars, 72 bits
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger experiments_before_write before insert or update on public.experiments
  for each row execute function public.experiments_before_write();

create or replace function public.can_save_experiment() returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  v_quota integer := public.feature_quota('experiments.max');
begin
  if v_quota is null then
    return true;   -- unlimited
  end if;
  return (select count(*) from public.experiments e where e.owner_id = (select auth.uid())) < v_quota;
end $$;

-- Sharing rule used by insert and update: private always allowed; unlisted needs
-- 'experiments.share'; public (listed in a gallery) needs 'experiments.public'.
create or replace function public.can_use_visibility(v public.visibility) returns boolean
language sql stable security definer set search_path = '' as $$
  select case v
    when 'private'  then true
    when 'unlisted' then public.has_feature('experiments.share')
    when 'public'   then public.has_feature('experiments.public')
  end;
$$;

alter table public.experiments enable row level security;
create policy experiments_select_own on public.experiments
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy experiments_select_public on public.experiments
  for select to anon, authenticated using (visibility = 'public');
create policy experiments_insert_own on public.experiments
  for insert to authenticated
  with check ((select auth.uid()) = owner_id
              and public.can_save_experiment()
              and public.can_use_visibility(visibility));
create policy experiments_update_own on public.experiments
  for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id and public.can_use_visibility(visibility));
create policy experiments_delete_own on public.experiments
  for delete to authenticated using ((select auth.uid()) = owner_id);

-- Unlisted experiments are readable only by exact slug. A plain RLS policy would let
-- anyone list every unlisted row, so access goes through this function instead.
create or replace function public.get_shared_experiment(p_slug text)
returns table (id uuid, sim_id text, sim_version text, title text, notes text, script jsonb, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select e.id, e.sim_id, e.sim_version, e.title, e.notes, e.script, e.created_at
  from public.experiments e
  where e.share_slug = p_slug and e.visibility in ('unlisted', 'public');
$$;
grant execute on function public.get_shared_experiment(text) to anon, authenticated;

-- ---------- quizzes ----------
-- Questions live in content/quizzes/*.yaml (versioned, verified by /science).
-- The server action grades the attempt and stores the result here.
create table public.quiz_attempts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  quiz_id      text not null check (quiz_id ~ '^[a-z0-9-]{2,60}$'),
  quiz_version text not null,
  locale       text not null check (locale in ('en', 'es')),
  score        integer not null check (score >= 0),
  max_score    integer not null check (max_score > 0),
  answers      jsonb not null,   -- [{question_id, answer, correct}]
  started_at   timestamptz not null,
  completed_at timestamptz not null default now(),
  check (score <= max_score),
  check (started_at <= completed_at)
);
create index quiz_attempts_user_idx on public.quiz_attempts (user_id, completed_at desc);
alter table public.quiz_attempts enable row level security;
-- History window depends on the plan ('quiz.history_days': free 30, paid unlimited).
create policy quiz_attempts_select_own on public.quiz_attempts
  for select to authenticated
  using ((select auth.uid()) = user_id
         and ((select public.feature_quota('quiz.history_days')) is null
              or completed_at > now() - make_interval(days => (select public.feature_quota('quiz.history_days')))));
-- Attempts are immutable. A user could insert a fake score for themselves; that only
-- affects their own self-assessment, and it keeps grading out of service-role code.
create policy quiz_attempts_insert_own on public.quiz_attempts
  for insert to authenticated with check ((select auth.uid()) = user_id);

-- ---------- progress and streaks ----------
create table public.progress (
  user_id    uuid not null references auth.users(id) on delete cascade,
  item_id    text not null check (item_id ~ '^(sim|lesson|quiz):[a-z0-9/-]{2,80}$'),
  status     text not null check (status in ('started', 'completed')),
  updated_at timestamptz not null default now(),
  primary key (user_id, item_id)
);
alter table public.progress enable row level security;
create policy progress_select_own on public.progress for select to authenticated using ((select auth.uid()) = user_id);
create policy progress_insert_own on public.progress for insert to authenticated with check ((select auth.uid()) = user_id);
create policy progress_update_own on public.progress for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table public.activity_days (
  user_id uuid not null references auth.users(id) on delete cascade,
  day     date not null,   -- the user's local date, computed by the server from profiles.time_zone
  primary key (user_id, day)
);
alter table public.activity_days enable row level security;
create policy activity_select_own on public.activity_days for select to authenticated using ((select auth.uid()) = user_id);
-- Only today or yesterday/tomorrow (time-zone slack): streaks can't be back-filled.
create policy activity_insert_own on public.activity_days for insert to authenticated
  with check ((select auth.uid()) = user_id and day between current_date - 1 and current_date + 1);

-- Length of the run of consecutive days ending today or yesterday.
create or replace function public.current_streak() returns integer
language sql stable security invoker set search_path = '' as $$
  with d as (
    select a.day, a.day - (row_number() over (order by a.day))::integer as grp
    from public.activity_days a
    where a.user_id = (select auth.uid())
  ), runs as (
    select max(day) as last_day, count(*)::integer as len from d group by grp
  )
  select coalesce((select len from runs where last_day >= current_date - 1 order by last_day desc limit 1), 0);
$$;

-- ---------- seed: plans and entitlements (values are a proposal; you decide) ----------
insert into public.plans (id, name, sort) values
  ('free', '{"en": "Free", "es": "Gratis"}', 0),
  ('pro',  '{"en": "Pro",  "es": "Pro"}',    1);
insert into public.plan_entitlements (plan_id, feature, enabled, quota) values
  ('free', 'experiments.max',        true,  3),
  ('free', 'experiments.share',      true,  null),   -- free sharing = growth loop
  ('free', 'quiz.history_days',      true,  30),
  ('pro',  'experiments.max',        true,  null),
  ('pro',  'experiments.share',      true,  null),
  ('pro',  'experiments.public',     true,  null),
  ('pro',  'quiz.history_days',      true,  null),
  ('pro',  'labs.advanced',          true,  null),
  ('pro',  'explorer.custom_system', true,  null),
  ('pro',  'data.export_csv',        true,  null);

-- =====================================================================
-- PHASE 3: prices and billing events
-- =====================================================================
create table public.plan_prices (
  id                uuid primary key default gen_random_uuid(),
  plan_id           text not null references public.plans(id),
  provider          text not null,
  provider_price_id text not null,
  billing_interval  text not null check (billing_interval in ('month', 'year')),
  region            text not null default 'global' check (region in ('global', 'latam')),
  currency          text not null check (currency ~ '^[A-Z]{3}$'),
  amount_minor      integer not null check (amount_minor > 0),   -- cents
  active            boolean not null default true,
  unique (provider, provider_price_id)
);
alter table public.plan_prices enable row level security;
create policy plan_prices_read on public.plan_prices for select to anon, authenticated using (active);

create table public.billing_events (
  provider     text not null,
  event_id     text not null,
  event_type   text not null,
  occurred_at  timestamptz not null,
  payload      jsonb not null,
  received_at  timestamptz not null default now(),
  processed_at timestamptz,
  error        text,
  primary key (provider, event_id)   -- idempotency key
);
alter table public.billing_events enable row level security;   -- no policies: service role only

-- Called by the webhook route after signature verification, with the event already
-- normalized by the provider adapter. Runs as one transaction: if anything fails,
-- the event row is rolled back too, so the provider's retry is processed again.
create or replace function public.apply_subscription_event(
  p_provider text, p_event_id text, p_event_type text, p_occurred_at timestamptz, p_payload jsonb,
  p_user_id uuid, p_plan_id text, p_customer_id text, p_subscription_id text, p_price_id text,
  p_status public.subscription_status, p_period_start timestamptz, p_period_end timestamptz,
  p_cancel_at_period_end boolean, p_canceled_at timestamptz
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_new integer;
begin
  insert into public.billing_events (provider, event_id, event_type, occurred_at, payload)
  values (p_provider, p_event_id, p_event_type, p_occurred_at, p_payload)
  on conflict (provider, event_id) do nothing;
  get diagnostics v_new = row_count;
  if v_new = 0 then
    return 'duplicate';
  end if;

  insert into public.subscriptions as s
    (user_id, plan_id, provider, provider_customer_id, provider_subscription_id, provider_price_id,
     status, current_period_start, current_period_end, cancel_at_period_end, canceled_at, last_event_at)
  values
    (p_user_id, p_plan_id, p_provider, p_customer_id, p_subscription_id, p_price_id,
     p_status, p_period_start, p_period_end, coalesce(p_cancel_at_period_end, false), p_canceled_at, p_occurred_at)
  on conflict (provider, provider_subscription_id) do update set
    plan_id              = excluded.plan_id,
    provider_customer_id = coalesce(excluded.provider_customer_id, s.provider_customer_id),
    provider_price_id    = coalesce(excluded.provider_price_id, s.provider_price_id),
    status               = excluded.status,
    current_period_start = excluded.current_period_start,
    current_period_end   = excluded.current_period_end,
    cancel_at_period_end = excluded.cancel_at_period_end,
    canceled_at          = excluded.canceled_at,
    last_event_at        = excluded.last_event_at,
    updated_at           = now()
  where s.last_event_at <= excluded.last_event_at;   -- an older event never rolls state back

  update public.billing_events set processed_at = now()
  where provider = p_provider and event_id = p_event_id;
  return 'applied';
end $$;
revoke execute on function public.apply_subscription_event(
  text, text, text, timestamptz, jsonb, uuid, text, text, text, text,
  public.subscription_status, timestamptz, timestamptz, boolean, timestamptz) from public, anon, authenticated;
grant execute on function public.apply_subscription_event(
  text, text, text, timestamptz, jsonb, uuid, text, text, text, text,
  public.subscription_status, timestamptz, timestamptz, boolean, timestamptz) to service_role;
