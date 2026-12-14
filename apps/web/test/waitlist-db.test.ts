/**
 * The waitlist migration, loaded into PGlite (Postgres compiled to WebAssembly) with stand-ins for Supabase's
 * roles. It proves what the migration promises: browsers can neither read nor write, the server can insert,
 * and bad or case-variant duplicate emails are refused by the database itself.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { citext } from "@electric-sql/pglite/contrib/citext";
import { beforeAll, describe, expect, it } from "vitest";

const migration = readFileSync(fileURLToPath(new URL("../../../supabase/migrations/20261214120000_waitlist.sql", import.meta.url)), "utf8");
const readGrant = readFileSync(fileURLToPath(new URL("../../../supabase/migrations/20261215120000_waitlist_read.sql", import.meta.url)), "utf8");

// Supabase gives every role usage on public and, by default, all privileges on new tables; the migration must
// take them away from anon and authenticated itself.
const SUPABASE = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;`;

let db: PGlite;
async function as(role: string, sql: string) {
  await db.exec(`set role ${role}`);
  try {
    return await db.query(sql);
  } finally {
    await db.exec("reset role");
  }
}
const insert = (email: string, extra = "") => `insert into public.waitlist (email, locale, consent_version${extra ? ", role" : ""}) values ('${email}', 'es', '2026-12-14'${extra ? `, '${extra}'` : ""})`;

describe("waitlist migration", () => {
  beforeAll(async () => {
    db = new PGlite({ extensions: { citext } });
    await db.exec(SUPABASE);
    await db.exec(migration);
    await db.exec("grant usage on schema extensions to anon, authenticated, service_role");
  });

  it("lets the server insert, with the consent time set by the database", async () => {
    await as("service_role", insert("Ana@Example.com", "teacher"));
    const { rows } = await as("service_role", "select email, locale, role, consent_version, consent_at <= now() as stamped from public.waitlist");
    expect(rows).toEqual([{ email: "Ana@Example.com", locale: "es", role: "teacher", consent_version: "2026-12-14", stamped: true }]);
  });

  it("refuses a case-variant duplicate, a malformed email and an unknown role", async () => {
    await expect(as("service_role", insert("ana@example.COM"))).rejects.toThrow(/duplicate key/);
    await expect(as("service_role", insert("not-an-email"))).rejects.toThrow(/check constraint/);
    await expect(as("service_role", insert("b@example.com", "admin"))).rejects.toThrow(/check constraint/);
  });

  it("gives browsers nothing: anon and authenticated can neither read nor write", async () => {
    for (const role of ["anon", "authenticated"]) {
      await expect(as(role, "select * from public.waitlist"), role).rejects.toThrow(/permission denied/);
      await expect(as(role, insert(`${role}@example.com`)), role).rejects.toThrow(/permission denied/);
      await expect(as(role, "delete from public.waitlist"), role).rejects.toThrow(/permission denied/);
    }
  });

  it("can be run again without harm", async () => {
    await db.exec(migration);
    const { rows } = await as("service_role", "select count(*)::int as n from public.waitlist");
    expect(rows).toEqual([{ n: 1 }]);
  });

  it("lets the server insert even in a project that gives new tables no privileges", async () => {
    const bare = new PGlite({ extensions: { citext } });
    await bare.exec("create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; grant usage on schema public to anon, authenticated, service_role;");
    await bare.exec(migration);
    await bare.exec("grant usage on schema extensions to service_role; set role service_role");
    await bare.exec(insert("c@example.com"));
    await bare.close();
  });

  it("lets the server read once the panel's grant is applied, and still nobody else", async () => {
    const bare = new PGlite({ extensions: { citext } });
    await bare.exec("create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; grant usage on schema public to anon, authenticated, service_role;");
    await bare.exec(migration);
    await bare.exec("grant usage on schema extensions to service_role");
    await bare.exec("set role service_role");
    await expect(bare.query("select email from public.waitlist")).rejects.toThrow(/permission denied/);
    await bare.exec("reset role");
    await bare.exec(readGrant);
    await bare.exec(readGrant); // safe to repeat
    await bare.exec("set role service_role");
    await bare.exec(insert("d@example.com"));
    expect((await bare.query("select email from public.waitlist")).rows).toEqual([{ email: "d@example.com" }]);
    await bare.exec("reset role; set role anon");
    await expect(bare.query("select email from public.waitlist")).rejects.toThrow(/permission denied/);
    await bare.close();
  });

  it("keeps row level security on, as the second lock", async () => {
    const { rows } = await db.query<{ relrowsecurity: boolean }>("select relrowsecurity from pg_class where relname = 'waitlist'");
    expect(rows[0]?.relrowsecurity).toBe(true);
  });
});
