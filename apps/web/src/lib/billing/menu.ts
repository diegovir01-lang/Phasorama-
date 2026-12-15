import type { BillingMode } from "./mode";
import type { PlanId } from "./plans";

/**
 * A readable mark of the owner's preview for the account icon. It grants nothing: the server checks the signed,
 * HttpOnly owner cookie on every request. It only spares other visitors' browsers a request while billing is
 * the owner's alone.
 */
export const OWNER_HINT_COOKIE = "phasorama_owner_hint";

/**
 * What the account icon does before asking the server, from the mode (fixed at build time) and the browser's
 * readable cookies: nothing, a sign-in icon, or ask /api/me who is signed in. Supabase's session cookie
 * (`sb-…-auth-token`) is readable by scripts by design, so its presence is enough to know there may be a session.
 */
export function menuStart(
  mode: BillingMode,
  cookieHeader: string,
): "none" | "signin" | "ask" {
  if (mode === "off") return "none";
  const names = cookieHeader
    .split(";")
    .map((c) => c.trim().split("=")[0] ?? "");
  if (names.some((n) => /^sb-[a-z0-9-]+-auth-token(\.\d+)?$/.test(n)))
    return "ask";
  if (mode === "public" || mode === "preview") return "signin";
  return names.includes(OWNER_HINT_COOKIE) ? "signin" : "none";
}

/** What /api/me answers. */
export type Me =
  | { visible: false }
  | { visible: true; signedIn: false }
  | {
      visible: true;
      signedIn: true;
      initial: string;
      email: string | null;
      plan: PlanId;
    };

/** The letter on the account icon: the first letter or digit of the email, upper-cased; "?" without one. */
export function initialOf(email: string | null): string {
  const first = email?.match(/[\p{L}\p{N}]/u)?.[0];
  return first ? first.toLocaleUpperCase() : "?";
}
