import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import es from "../messages/es.json";
import { CONSENT_VERSION, CONTROLLER, controllerComplete, LEGAL_APPROVED, legalLive } from "../src/lib/legal";
import { MIN_FILL_MS, parseWaitlistForm, ROLES, submitWaitlist, type InsertRow, type WaitlistRow } from "../src/lib/waitlist";

const NOW = 1_800_000_000_000;
const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries({ email: "ana@example.com", consent: "yes", locale: "es", started: String(NOW - 10_000), company: "", ...fields })) f.set(k, v);
  return f;
};
const recorder = (result: Awaited<ReturnType<InsertRow>> = "inserted") => {
  const rows: WaitlistRow[] = [];
  const insert: InsertRow = async (row) => {
    rows.push(row);
    return result;
  };
  return { rows, insert };
};

describe("waitlist form", () => {
  it("reads a valid sign-up into the row the database expects", () => {
    expect(parseWaitlistForm(form({ role: "teacher", source: "YouTube" }), NOW)).toEqual({
      ok: true,
      row: { email: "ana@example.com", locale: "es", role: "teacher", source: "youtube", consent_version: CONSENT_VERSION },
    });
    // Unknown role, odd source and locale fall back to nothing and English.
    expect(parseWaitlistForm(form({ role: "admin", source: "<script>", locale: "fr" }), NOW)).toMatchObject({ ok: true, row: { role: null, source: null, locale: "en" } });
  });

  it("refuses a bad email and a sign-up without the consent box", () => {
    for (const email of ["", "ana", "ana@", "a b@example.com", `${"a".repeat(250)}@example.com`]) {
      expect(parseWaitlistForm(form({ email }), NOW), email).toEqual({ ok: false, reason: "invalid-email" });
    }
    expect(parseWaitlistForm(form({ consent: "" }), NOW)).toEqual({ ok: false, reason: "consent" });
    expect(parseWaitlistForm(form({ consent: "on" }), NOW)).toEqual({ ok: false, reason: "consent" });
  });

  it("flags bots: the hidden field filled, or the form sent faster than a person could", () => {
    expect(parseWaitlistForm(form({ company: "ACME" }), NOW)).toEqual({ ok: false, reason: "spam" });
    expect(parseWaitlistForm(form({ started: String(NOW - MIN_FILL_MS + 1) }), NOW)).toEqual({ ok: false, reason: "spam" });
    expect(parseWaitlistForm(form({ started: "soon" }), NOW)).toEqual({ ok: false, reason: "spam" });
    // Without JavaScript the time is missing; the form still works.
    expect(parseWaitlistForm(form({ started: "" }), NOW)).toMatchObject({ ok: true });
  });

  it("answers spam and repeated emails exactly like a new sign-up, and stores nothing for spam", async () => {
    const r = recorder();
    expect(await submitWaitlist(form({ company: "x" }), { live: true, insert: r.insert, now: NOW })).toEqual({ status: "ok" });
    expect(r.rows).toEqual([]);
    expect(await submitWaitlist(form({}), { live: true, insert: recorder("duplicate").insert, now: NOW })).toEqual({ status: "ok" });
    expect(await submitWaitlist(form({}), { live: true, insert: recorder("failed").insert, now: NOW })).toMatchObject({ status: "error" });
    expect(await submitWaitlist(form({ email: "x" }), { live: true, insert: r.insert, now: NOW })).toMatchObject({ status: "invalid-email" });
    // After an error the entries come back, so the form can show them again instead of clearing them.
    const typed = new FormData();
    typed.set("email", "ana@ejemplo");
    typed.set("role", "teacher");
    typed.set("started", "0");
    expect(await submitWaitlist(typed, { live: true, insert: r.insert, now: NOW })).toEqual({ status: "invalid-email", email: "ana@ejemplo", role: "teacher", consent: false });
    expect(r.rows).toEqual([]);
  });

  it("stays closed when not live or without a database", async () => {
    const r = recorder();
    expect(await submitWaitlist(form({}), { live: false, insert: r.insert, now: NOW })).toMatchObject({ status: "unavailable" });
    expect(await submitWaitlist(form({}), { live: true, insert: null, now: NOW })).toMatchObject({ status: "unavailable" });
    expect(r.rows).toEqual([]);
  });

  it("offers the roles the database allows, each with a label in both languages", () => {
    const migration = readFileSync(fileURLToPath(new URL("../../../supabase/migrations/20261214120000_waitlist.sql", import.meta.url)), "utf8");
    const allowed = /role\s+text check \(role in \(([^)]*)\)\)/.exec(migration)![1]!.split(",").map((s) => s.trim().replace(/'/g, ""));
    expect([...ROLES]).toEqual(allowed);
    for (const m of [en, es]) for (const r of ROLES) expect(m.waitlist.roles[r]).toBeTruthy();
  });
});

describe("legal gate", () => {
  it("keeps the privacy page and the form out of production until approved and filled in", () => {
    const filled = { name: "x", city: "x", address: "x", email: "x@y.co", phone: "1" };
    expect(legalLive("production", false, filled)).toBe(false);
    expect(legalLive("production", true, null)).toBe(false);
    expect(legalLive("production", true, filled)).toBe(true);
    expect(legalLive("production", true, { ...filled, address: " " })).toBe(false);
    expect(legalLive("preview", false, null)).toBe(true);
    expect(legalLive(undefined, false, null)).toBe(true);
    // As committed today: not approved, so production shows neither.
    expect(legalLive("production")).toBe(LEGAL_APPROVED && controllerComplete(CONTROLLER));
  });

  it("has the same sections and fields in both languages of the notice", () => {
    const read = (l: string) => readFileSync(fileURLToPath(new URL(`../../../content/legal/privacy/${l}.mdx`, import.meta.url)), "utf8");
    const shape = (s: string) => ({
      sections: s.match(/^## /gm)?.length,
      items: s.match(/^- /gm)?.length,
      fields: [...s.matchAll(/<Controller field="(\w+)" \/>/g)].map((m) => m[1]),
      version: s.includes("<ConsentVersion />"),
    });
    expect(shape(read("es"))).toEqual(shape(read("en")));
    expect(shape(read("en")).fields).toEqual(["name", "city", "address", "email", "phone"]);
  });
});
