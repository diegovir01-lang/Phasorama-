-- Paddle's sandbox and live kept apart (ADR-029). Adds a function and relabels rows; deletes nothing.
-- Paste it into the Supabase SQL editor and run it, before Paddle goes live. Safe to run again.
--
-- Until now every row said provider = 'paddle', and every one of them came from the sandbox. From now on the
-- site files sandbox rows under 'paddle_sandbox' and live rows under 'paddle', so a test subscription can
-- never grant Pro once real charges start, and the owner's panel never adds test money to real money.

-- A record of one-time steps, so running this file again never relabels a live row.
create table if not exists public.schema_marks (
  name text primary key,
  at   timestamptz not null default now()
);
alter table public.schema_marks enable row level security;
revoke all on public.schema_marks from anon, authenticated;
grant select, insert on public.schema_marks to service_role;

do $$
begin
  if not exists (select 1 from public.schema_marks where name = 'paddle_rows_are_sandbox') then
    update public.subscriptions  set provider = 'paddle_sandbox' where provider = 'paddle';
    update public.plan_prices    set provider = 'paddle_sandbox' where provider = 'paddle';
    update public.billing_events set provider = 'paddle_sandbox' where provider = 'paddle';
    insert into public.schema_marks (name) values ('paddle_rows_are_sandbox');
  end if;
end $$;

-- current_plan() for one provider: the same rules (2 days of tolerance for a late renewal webhook, a 7-day
-- grace period while Paddle retries a failed card), counting only that environment's subscriptions.
create or replace function public.current_plan_in(p_provider text) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select s.plan_id
    from public.subscriptions s
    where s.user_id = (select auth.uid())
      and s.provider = p_provider
      and (   (s.status in ('active', 'trialing') and s.current_period_end > now() - interval '2 days')
           or (s.status = 'past_due'              and s.current_period_end > now() - interval '7 days'))
    order by s.current_period_end desc
    limit 1), 'free');
$$;
revoke execute on function public.current_plan_in(text) from public;
grant execute on function public.current_plan_in(text) to anon, authenticated, service_role;
