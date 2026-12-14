-- The owner's panel reads the waitlist (ADR-026). Only the server's role gets to read; browsers still cannot.
-- Paste it into the Supabase SQL editor and run it. Safe to run again.
grant select on table public.waitlist to service_role;
