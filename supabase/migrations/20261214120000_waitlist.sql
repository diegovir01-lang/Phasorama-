-- Phase 1: the waitlist (docs/DATABASE.md, ADR-023). Adds one table; changes and deletes nothing.
-- Paste it into the Supabase SQL editor and run it. It is safe to run again: every statement can repeat.

create schema if not exists extensions;
create extension if not exists citext with schema extensions;

create table if not exists public.waitlist (
  id              uuid primary key default gen_random_uuid(),
  email           extensions.citext not null unique
                  check (length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  locale          text not null check (locale in ('en', 'es')),
  role            text check (role in ('hs_student', 'uni_student', 'teacher', 'self_learner', 'other')),
  country         text check (country ~ '^[A-Z]{2}$'),
  source          text check (length(source) <= 64),
  consent_version text not null check (length(consent_version) <= 32),
  consent_at      timestamptz not null default now(),
  created_at      timestamptz not null default now()
);

comment on table public.waitlist is
  'Launch waitlist. Personal data under Law 1581 and the GDPR: read and written only by the server (secret key).';

-- Row level security with no policies: browsers, with the publishable key, can neither read nor write.
-- The server action inserts with the secret key, which acts as service_role and bypasses RLS.
alter table public.waitlist enable row level security;
-- A second lock: the anonymous and signed-in roles get no privileges on the table at all.
revoke all on table public.waitlist from anon, authenticated;
-- The server's role gets exactly what it uses, without relying on the project's default privileges
-- (a project can be set not to expose new tables to the API, and then service_role gets nothing).
grant insert on table public.waitlist to service_role;
