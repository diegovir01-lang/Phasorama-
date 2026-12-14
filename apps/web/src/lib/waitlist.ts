import { z } from "zod";
import { CONSENT_VERSION } from "./legal";

/** The roles a person may pick when joining (optional), as the database allows them. */
export const ROLES = ["hs_student", "uni_student", "teacher", "self_learner", "other"] as const;

/** A human needs at least this long to read the form and tick the consent box. */
export const MIN_FILL_MS = 2000;

export type WaitlistStatus = "idle" | "ok" | "invalid-email" | "consent" | "unavailable" | "error";
export interface WaitlistState {
  status: WaitlistStatus;
  /** What was entered, given back after an error: React clears a form once its action returns. */
  email?: string;
  role?: string;
  consent?: boolean;
}

export interface WaitlistRow {
  email: string;
  locale: "en" | "es";
  role: (typeof ROLES)[number] | null;
  source: string | null;
  consent_version: string;
}

const emailSchema = z.email().max(254);

/**
 * Reads the form. Spam (the hidden field filled in, or a form sent faster than a person could) is reported
 * apart, so the caller can answer it exactly like a success and give a bot nothing to learn from.
 */
export function parseWaitlistForm(
  form: FormData,
  now: number,
): { ok: true; row: WaitlistRow } | { ok: false; reason: "invalid-email" | "consent" | "spam" } {
  const text = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" ? v.trim() : "";
  };
  if (text("company") !== "") return { ok: false, reason: "spam" };
  const started = Number(text("started"));
  if (text("started") !== "" && (!Number.isFinite(started) || now - started < MIN_FILL_MS)) return { ok: false, reason: "spam" };

  const email = emailSchema.safeParse(text("email"));
  if (!email.success) return { ok: false, reason: "invalid-email" };
  if (text("consent") !== "yes") return { ok: false, reason: "consent" };

  const locale = text("locale") === "es" ? "es" : "en";
  const role = (ROLES as readonly string[]).includes(text("role")) ? (text("role") as WaitlistRow["role"]) : null;
  const source = /^[a-z0-9_.-]{1,64}$/i.test(text("source")) ? text("source").toLowerCase() : null;
  return { ok: true, row: { email: email.data, locale, role, source, consent_version: CONSENT_VERSION } };
}

/** Inserts a row; resolves to "duplicate" when the email is already there. Injected so tests need no database. */
export type InsertRow = (row: WaitlistRow) => Promise<"inserted" | "duplicate" | "failed">;

/**
 * The whole submission: closed unless live, spam answered like success, a repeated email answered like a new one
 * (so the form never reveals who is on the list), and nothing personal logged.
 */
export async function submitWaitlist(form: FormData, deps: { live: boolean; insert: InsertRow | null; now: number }): Promise<WaitlistState> {
  const field = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" ? v.slice(0, 254) : "";
  };
  const fail = (status: WaitlistStatus): WaitlistState => ({ status, email: field("email"), role: field("role"), consent: field("consent") === "yes" });
  if (!deps.live || !deps.insert) return fail("unavailable");
  const parsed = parseWaitlistForm(form, deps.now);
  if (!parsed.ok) return parsed.reason === "spam" ? { status: "ok" } : fail(parsed.reason);
  const result = await deps.insert(parsed.row);
  return result === "failed" ? fail("error") : { status: "ok" };
}
