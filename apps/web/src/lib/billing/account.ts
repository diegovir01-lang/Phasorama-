/**
 * Signing in to an account (ADR-027): an email with a one-time link, no password. The form carries the
 * person's agreement to the terms and the privacy notice; Supabase creates the account on first use.
 */
import { z } from "zod";
import { CONSENT_VERSION, TERMS_VERSION } from "../legal";

export type SignInStatus = "idle" | "sent" | "invalid-email" | "consent" | "unavailable" | "rate" | "error";
export interface SignInState {
  status: SignInStatus;
  /** What was typed, given back after an error: React clears a form once its action returns. */
  email?: string;
  consent?: boolean;
}

export interface SignInRequest {
  email: string;
  locale: "en" | "es";
  /** Stored with the account (auth.users.raw_user_meta_data): which texts were accepted. */
  metadata: { locale: "en" | "es"; terms_version: string; privacy_version: string };
}
export type SendLink = (request: SignInRequest) => Promise<"sent" | "rate" | "error">;

const emailSchema = z.email().max(254);

export async function submitSignIn(form: FormData, deps: { visible: boolean; send: SendLink | null }): Promise<SignInState> {
  const typed = String(form.get("email") ?? "").slice(0, 254);
  const consent = form.get("consent") === "yes";
  const fail = (status: SignInStatus): SignInState => ({ status, email: typed, consent });
  if (!deps.visible || !deps.send) return fail("unavailable");
  const email = typed.trim().toLowerCase();
  if (!emailSchema.safeParse(email).success) return fail("invalid-email");
  if (!consent) return fail("consent");
  const locale = form.get("locale") === "es" ? "es" : "en";
  const status = await deps.send({ email, locale, metadata: { locale, terms_version: TERMS_VERSION, privacy_version: CONSENT_VERSION } });
  return status === "sent" ? { status } : fail(status);
}
