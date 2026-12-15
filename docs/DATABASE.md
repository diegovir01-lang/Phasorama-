# Database

Status: **draft for approval.** The full SQL is in [`database/schema-draft.sql`](database/schema-draft.sql).
On approval it is split into three Supabase migrations, one per phase.

| Migration | Phase | State |
|---|---|---|
| [`supabase/migrations/20261214120000_waitlist.sql`](../supabase/migrations/20261214120000_waitlist.sql): the `waitlist` table | 1 | written and tested (ADR-023); run in the Supabase SQL editor on 2026-12-14 |
| [`supabase/migrations/20261215120000_waitlist_read.sql`](../supabase/migrations/20261215120000_waitlist_read.sql): lets the server read the waitlist for the owner's panel | 1 | written and tested (ADR-026); you run it in the Supabase SQL editor |
| [`supabase/migrations/20261215130000_accounts_billing.sql`](../supabase/migrations/20261215130000_accounts_billing.sql): `profiles`, `plans`, `subscriptions`, `plan_prices`, `billing_events`, `current_plan()`, `apply_subscription_event()` | 2–3 | written and tested (ADR-027); you run it in the Supabase SQL editor |
| [`supabase/migrations/20261216120000_paddle_environments.sql`](../supabase/migrations/20261216120000_paddle_environments.sql): labels sandbox rows `paddle_sandbox`, adds `schema_marks` and `current_plan_in(provider)` | 3 | written and tested (ADR-029); you run it in the Supabase SQL editor before going live |
| `plan_entitlements`, experiments, quizzes, progress | 2 | draft |

The accounts and billing migration is tested by `apps/web/test/billing-db.test.ts` (PGlite, 8 checks): sign-up creates a profile and earlier accounts are back-filled; each user sees only their own profile and subscription; nobody but the webhook writes subscriptions or reads the billing log; an event makes only its own account Pro; a repeated event is ignored and an older one never rolls state back; Pro survives a failed payment for 7 days and ends with cancellation; an event with no account is logged, not applied; visitors see only active prices. What each plan opens lives in `apps/web/src/lib/billing/plans.ts` for now (only simulations are gated); `plan_entitlements` arrives with quotas.

The waitlist migration is tested on its own by `apps/web/test/waitlist-db.test.ts` (PGlite, part of `pnpm check`): the server inserts and the database stamps the consent time; duplicates in another letter case, malformed emails and unknown roles are refused; the anonymous and signed-in roles are refused reading, inserting and deleting.

## Verified

The draft was loaded into PGlite (Postgres 16 compiled to WebAssembly), with a minimal stand-in for Supabase's
`auth` schema and its `anon`, `authenticated` and `service_role` roles. The harness is
[`database/rls.test.mjs`](database/rls.test.mjs): **21 of 21 checks pass**. Two deliberate breakages (letting
clients set their share slug, removing the out-of-order guard) were each caught, so the tests are not vacuous.
Before Phase 2 these become real tests against the Supabase CLI in CI.

What the checks prove:
- Anonymous visitors and signed-in users can neither read nor write the waitlist. Only the server can insert, and invalid or case-variant duplicate emails are rejected.
- A profile is created on sign-up, and a bad `locale` in sign-up metadata falls back to `en` instead of breaking sign-up.
- Users see and edit only their own rows.
- The free quota (3 saved experiments) is enforced in the database. Paid users get unlimited saves and the public gallery, and lose them again after cancellation.
- Unlisted experiments cannot be listed. They are readable only by their exact, server-generated 12-character slug.
- Clients cannot choose a share slug or transfer ownership.
- Only the service role can apply billing events. Duplicate events are no-ops, and an older event arriving late never rolls a subscription back.
- `past_due` keeps paid access for a 7-day grace period.
- The free plan sees 30 days of quiz history.
- Streaks count consecutive days, and old days cannot be back-filled.

## Tables

| Table | Phase | Who can read | Who can write | Notes |
|---|---|---|---|---|
| `waitlist` | 1 | nobody (service role only) | server action via service role | `consent_version` + `consent_at` record the Law 1581 authorization |
| `profiles` | 2 | owner | owner (update); created by trigger | locale, decimal separator, time zone, role, country |
| `plans`, `plan_entitlements` | 2 | everyone | migrations only | **Configuration, not code**: features and quotas per plan |
| `subscriptions` | 2 (filled in 3) | owner | webhook only | one row per provider subscription, `last_event_at` ordering guard |
| `experiments` | 2 | owner; everyone if `public`; by slug if `unlisted` | owner, within quota | `script` is the deterministic RunConfig + view: it replays exactly |
| `quiz_attempts` | 2 | owner, within plan's history window | owner (insert only) | graded on the server from the YAML quiz |
| `progress` | 2 | owner | owner | `sim:`, `lesson:`, `quiz:` item ids |
| `activity_days` | 2 | owner | owner, only today ±1 | streak = `current_streak()` |
| `plan_prices` | 3 | everyone (active rows) | migrations only | provider price ids, interval, region (`global`/`latam`), currency, amount |
| `billing_events` | 3 | nobody | `apply_subscription_event` only | primary key `(provider, event_id)` = idempotency |

## Entitlements: one source of truth

```
current_plan()          → 'pro' while active/trialing (2-day late-webhook tolerance) or past_due (7-day grace), else 'free'
has_feature('x')        → boolean from plan_entitlements
feature_quota('x')      → 0 = no access · n = limit · null = unlimited
```

RLS policies call these functions, and server actions call them too before doing paid work. The frontend only
reads them to decide what to show, never to decide what is allowed.

Proposed features (all values are configuration, yours to change):

| Feature | Free | Pro |
|---|---|---|
| `experiments.max` | 3 | unlimited |
| `experiments.share` (unlisted links) | yes | yes |
| `experiments.public` (gallery) | no | yes |
| `quiz.history_days` | 30 | unlimited |
| `labs.advanced` (bifurcation, sweeps, Poincaré sections) | no | yes |
| `explorer.custom_system` | no | yes |
| `data.export_csv` | no | yes |

I recommend **free sharing**. Every shared link is an ad for the product, and it costs nothing to serve.

## Webhook flow (built, ADR-027)

1. `POST /api/paddle/webhook` reads the **raw body** and verifies Paddle's signature (`Paddle-Signature`, HMAC-SHA-256 over `ts:body` with `PADDLE_WEBHOOK_SECRET`, 5 minutes of tolerance). If verification fails, it returns 401 and nothing is stored.
2. `parsePaddleEvent` normalizes the event to `{event_id, occurred_at, user_id, plan_id, status, period, …}`. The `user_id` travels in the checkout's custom data; the plan comes from the price's custom data or `plan_prices`. Only ids and states are kept.
3. The route calls `apply_subscription_event(...)` with the service role. In one transaction, this function:
   - inserts into `billing_events`; if the row already exists it returns `duplicate`,
   - upserts the subscription only if this event is newer than `last_event_at`,
   - marks the event as processed.
4. The route returns 2xx quickly. Any failure rolls the whole transaction back, so the provider's retry is processed cleanly.

## Privacy and data rights

- **Waitlist (Phase 1):** collect only email, language, optional role and country, and the consent version. The form needs an unticked consent checkbox linking to the data-treatment notice (Law 1581: prior, express, informed authorization).
- **Account deletion:** deleting the `auth.users` row cascades to every user table. Billing records needed for accounting stay with the payment provider (merchant of record).
- **Data export:** a server action returns the user's rows as JSON (Phase 3, with the Privacy Policy).
- **Processors to disclose:** Supabase, Vercel, the analytics provider and the payment provider (international transfers).
