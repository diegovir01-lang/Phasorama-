/**
 * Whether subscriptions are switched on, and for whom (ADR-027). Read from the BILLING variable:
 *
 * - off (default): no pricing page, no accounts, every simulation open; the site as it was.
 * - owner: everything works, but only for a browser signed in to the owner's panel. Everyone else sees "off".
 *   This is how the owner tests the Paddle sandbox on the real domain.
 * - public: everyone. Needs the terms and refund policy approved (BILLING_LEGAL_APPROVED); until then it acts
 *   as "owner".
 *
 * Paddle runs in its sandbox only: no real card can be charged. Going live is a separate, explicit change to
 * PADDLE_ENVIRONMENT, made only with the owner's approval.
 */
import { BILLING_LEGAL_APPROVED } from "../legal";

export type BillingMode = "off" | "owner" | "public";

export const PADDLE_ENVIRONMENT = "sandbox" as const;
export const PADDLE_API = "https://sandbox-api.paddle.com";

export interface BillingEnv {
  [name: string]: string | undefined;
  BILLING?: string;
  NEXT_PUBLIC_SUPABASE_URL?: string;
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string;
  SUPABASE_SECRET_KEY?: string;
}

export function billingMode(env: BillingEnv, legalApproved = BILLING_LEGAL_APPROVED): BillingMode {
  const wanted = env.BILLING?.trim();
  if (wanted !== "owner" && wanted !== "public") return "off";
  // Accounts need the database; previews have none (ADR-021), so there billing stays off whatever is asked.
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || !env.SUPABASE_SECRET_KEY) return "off";
  return wanted === "public" && legalApproved ? "public" : "owner";
}

/** Whether this request sees billing: everyone in "public", only the owner's browser in "owner". */
export function billingVisible(mode: BillingMode, isOwner: boolean): boolean {
  return mode === "public" || (mode === "owner" && isOwner);
}

/**
 * Keys that could charge a real card are refused, so a live key pasted by mistake cannot turn the sandbox
 * live. Paddle marks them: client tokens start with live_ (test_ in the sandbox), API keys carry _live_
 * (_sdbx_ in the sandbox).
 */
export function isLiveKey(key: string | undefined): boolean {
  return !!key && (key.startsWith("live_") || key.includes("_live_"));
}

export interface PaddleEnv {
  [name: string]: string | undefined;
  PADDLE_API_KEY?: string;
  PADDLE_WEBHOOK_SECRET?: string;
  NEXT_PUBLIC_PADDLE_CLIENT_TOKEN?: string;
}

/** Which Paddle settings are in place, for the owner's panel; never the values. */
export function paddleConfig(env: PaddleEnv) {
  const status = (key: string | undefined) => (!key ? "missing" : isLiveKey(key) ? "live" : "ok");
  return {
    apiKey: status(env.PADDLE_API_KEY),
    webhookSecret: env.PADDLE_WEBHOOK_SECRET ? "ok" : "missing",
    clientToken: status(env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN),
  } as const;
}
