/**
 * The accounts and billing migration (ADR-027) in PGlite, with stand-ins for Supabase's auth schema and
 * roles. It proves the promises the app relies on: sign-up creates a profile, each user sees only their own
 * rows, only the webhook writes subscriptions, events are idempotent and never roll state back, and
 * current_plan() is the single answer to "is this person paying?".
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

const sql = (name: string) => readFileSync(fileURLToPath(new URL(`../../../supabase/migrations/${name}`, import.meta.url)), "utf8");
const migration = sql("20261215130000_accounts_billing.sql");

const SUPABASE = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb not null default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;`;

const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
let db: PGlite;

async function as(role: string, uid: string | null, query: string, params: unknown[] = []) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid ?? ""]);
  await db.exec(`set role ${role}`);
  try {
    return await db.query<Record<string, unknown>>(query, params);
  } finally {
    await db.exec("reset role");
  }
}
const planOf = async (uid: string | null) => (await as(uid ? "authenticated" : "anon", uid, "select public.current_plan() as p")).rows[0]!.p;

interface Ev {
  id: string;
  at: string;
  status?: string;
  user?: string | null;
  sub?: string;
  end?: string | null;
  cancel?: boolean;
}
const apply = async (e: Ev) =>
  (
    await as(
      "service_role",
      null,
      `select public.apply_subscription_event('paddle', $1, 'subscription.updated', $2::timestamptz, '{}'::jsonb, $3::uuid, 'pro',
         'ctm_1', $4, 'pri_1', 'month', $5::public.subscription_status, $2::timestamptz - interval '1 day', $6::timestamptz, $7, null) as r`,
      [e.id, e.at, e.user === undefined ? A : e.user, e.sub ?? "sub_1", e.status ?? "active", e.end === undefined ? "2099-01-01" : e.end, e.cancel ?? false],
    )
  ).rows[0]!.r;

describe("accounts and billing migration", () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(SUPABASE);
    await db.query("insert into auth.users (id, email) values ($1, 'old@example.com')", [B]);
    await db.exec(migration);
    await db.exec(migration); // safe to run again
  });

  it("creates a profile on sign-up and back-fills accounts made before", async () => {
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'a@example.com', '{"locale":"es"}')`, [A]);
    const { rows } = await db.query("select id, locale, decimal_separator from public.profiles order by id");
    expect(rows).toEqual([
      { id: A, locale: "es", decimal_separator: "," },
      { id: B, locale: "en", decimal_separator: "." },
    ]);
  });

  it("shows plans to everyone, and each user only their own profile", async () => {
    expect((await as("anon", null, "select id from public.plans order by sort")).rows.map((r) => r.id)).toEqual(["free", "pro"]);
    expect((await as("authenticated", A, "select id from public.profiles")).rows.map((r) => r.id)).toEqual([A]);
    expect((await as("authenticated", A, "update public.profiles set display_name = 'x' where id = $1", [B])).affectedRows).toBe(0);
    expect((await as("authenticated", A, "update public.profiles set display_name = 'Ana' where id = $1", [A])).affectedRows).toBe(1);
    await expect(as("anon", null, "select * from public.profiles")).rejects.toThrow(/permission denied/);
  });

  it("lets nobody but the webhook write subscriptions or read the billing log", async () => {
    await expect(
      as("authenticated", A, "insert into public.subscriptions (user_id, plan_id, provider, provider_subscription_id, status, last_event_at) values ($1, 'pro', 'paddle', 'sub_x', 'active', now())", [A]),
    ).rejects.toThrow(/permission denied/);
    for (const role of ["anon", "authenticated"]) {
      await expect(as(role, A, "select * from public.billing_events")).rejects.toThrow(/permission denied/);
      await expect(as(role, A, "select public.apply_subscription_event('paddle','e','t',now(),'{}',null,'pro',null,'s',null,null,'active',null,null,false,null)")).rejects.toThrow(/permission denied/);
    }
  });

  it("turns a subscription event into Pro for that user only", async () => {
    expect(await planOf(A)).toBe("free");
    expect(await apply({ id: "evt_1", at: "2026-12-15T10:00:00Z" })).toBe("applied");
    expect(await planOf(A)).toBe("pro");
    expect(await planOf(B)).toBe("free");
    expect(await planOf(null)).toBe("free");
    expect((await as("authenticated", B, "select * from public.subscriptions")).rows).toEqual([]);
    expect((await as("authenticated", A, "select status, billing_interval from public.subscriptions")).rows).toEqual([{ status: "active", billing_interval: "month" }]);
  });

  it("ignores a repeated event and never lets an older one roll state back", async () => {
    expect(await apply({ id: "evt_1", at: "2026-12-15T10:00:00Z", status: "canceled" })).toBe("duplicate");
    expect(await apply({ id: "evt_2", at: "2026-12-16T10:00:00Z", cancel: true })).toBe("applied");
    expect(await apply({ id: "evt_old", at: "2026-12-14T10:00:00Z", status: "canceled" })).toBe("stale");
    const { rows } = await as("service_role", null, "select status, cancel_at_period_end from public.subscriptions");
    expect(rows).toEqual([{ status: "active", cancel_at_period_end: true }]);
    expect(await planOf(A)).toBe("pro");
  });

  it("keeps Pro through a 7-day grace period after a failed payment, then not, and never once canceled", async () => {
    const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();
    expect(await apply({ id: "evt_3", at: "2026-12-17T10:00:00Z", status: "past_due", end: daysAgo(3) })).toBe("applied");
    expect(await planOf(A)).toBe("pro");
    expect(await apply({ id: "evt_4", at: "2026-12-18T10:00:00Z", status: "past_due", end: daysAgo(8) })).toBe("applied");
    expect(await planOf(A)).toBe("free");
    expect(await apply({ id: "evt_5", at: "2026-12-19T10:00:00Z", status: "active", end: "2099-01-01" })).toBe("applied");
    expect(await planOf(A)).toBe("pro");
    expect(await apply({ id: "evt_6", at: "2026-12-20T10:00:00Z", status: "canceled", end: null })).toBe("applied");
    expect(await planOf(A)).toBe("free");
  });

  it("follows an existing subscription without a user id, and logs one it cannot attach", async () => {
    expect(await apply({ id: "evt_7", at: "2026-12-21T10:00:00Z", status: "active", user: null })).toBe("applied");
    expect(await planOf(A)).toBe("pro");
    expect(await apply({ id: "evt_8", at: "2026-12-21T10:00:00Z", user: null, sub: "sub_unknown" })).toBe("unlinked");
    expect(await apply({ id: "evt_9", at: "2026-12-21T10:00:00Z", user: "00000000-0000-4000-8000-0000000000ff", sub: "sub_ghost" })).toBe("unlinked");
    const { rows } = await as("service_role", null, "select event_id, error, processed_at is null as pending from public.billing_events where error is not null order by event_id");
    expect(rows).toEqual([
      { event_id: "evt_8", error: "no account for this subscription", pending: true },
      { event_id: "evt_9", error: "no account for this subscription", pending: true },
    ]);
  });

  it("shows only active prices to visitors", async () => {
    await as("service_role", null, `insert into public.plan_prices (plan_id, provider, provider_price_id, billing_interval, currency, amount_minor, active)
      values ('pro', 'paddle', 'pri_m', 'month', 'USD', 600, true), ('pro', 'paddle', 'pri_old', 'month', 'USD', 500, false)`);
    expect((await as("anon", null, "select provider_price_id from public.plan_prices")).rows).toEqual([{ provider_price_id: "pri_m" }]);
    await expect(as("authenticated", A, "update public.plan_prices set amount_minor = 1")).rejects.toThrow(/permission denied/);
  });
});

describe("sandbox and live kept apart (ADR-029)", () => {
  const split = sql("20261216120000_paddle_environments.sql");
  const applyAs = async (provider: string, id: string, sub: string) =>
    (
      await as(
        "service_role",
        null,
        `select public.apply_subscription_event($1, $2, 'subscription.created', now(), '{}'::jsonb, $3::uuid, 'pro',
           'ctm_1', $4, 'pri_1', 'month', 'active', now() - interval '1 day', now() + interval '30 days', false, null) as r`,
        [provider, id, A, sub],
      )
    ).rows[0]!.r;
  const planIn = async (provider: string) => (await as("authenticated", A, "select public.current_plan_in($1) as p", [provider])).rows[0]!.p;

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(SUPABASE);
    await db.exec(migration);
    await db.query(`insert into auth.users (id, email) values ($1, 'a@example.com')`, [A]);
    // A sandbox test subscription, filed under the old name, before the split.
    expect(await applyAs("paddle", "evt_test", "sub_test")).toBe("applied");
    await db.exec("insert into public.plan_prices (plan_id, provider, provider_price_id, billing_interval, currency, amount_minor) values ('pro', 'paddle', 'pri_test', 'month', 'USD', 600)");
    await db.exec(split);
  });

  it("relabels the rows made before as sandbox", async () => {
    const rows = await db.query("select (select provider from public.subscriptions) s, (select provider from public.plan_prices) p, (select provider from public.billing_events) e");
    expect(rows.rows[0]).toEqual({ s: "paddle_sandbox", p: "paddle_sandbox", e: "paddle_sandbox" });
  });

  it("counts a subscription only in its own environment", async () => {
    expect(await planIn("paddle_sandbox")).toBe("pro");
    expect(await planIn("paddle")).toBe("free");
    expect(await applyAs("paddle", "evt_live", "sub_live")).toBe("applied");
    expect(await planIn("paddle")).toBe("pro");
  });

  it("never relabels a live row when run again", async () => {
    await db.exec(split);
    const { rows } = await db.query("select provider, provider_subscription_id from public.subscriptions order by provider_subscription_id");
    expect(rows).toEqual([
      { provider: "paddle", provider_subscription_id: "sub_live" },
      { provider: "paddle_sandbox", provider_subscription_id: "sub_test" },
    ]);
  });

  it("keeps the one-time marks out of visitors' reach", async () => {
    await expect(as("authenticated", A, "select * from public.schema_marks")).rejects.toThrow(/permission denied/);
    expect((await as("anon", null, "select public.current_plan_in('paddle') as p")).rows[0]!.p).toBe("free");
  });
});
