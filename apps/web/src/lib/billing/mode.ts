/**
 * Whether subscriptions are switched on, and for whom (ADR-027, ADR-029). Read from the BILLING variable:
 *
 * - off (default): no pricing page, no accounts, every simulation open; the site as it was.
 * - owner: everything works, but only for a browser signed in to the owner's panel. Everyone else sees "off".
 * - preview: everyone sees the pricing page (what Paddle's website review asks for) and can create an account
 *   and sign in, but checkout and the Pro gate work only in the owner's browser. Nobody else can pay, and every
 *   simulation stays open to them.
 * - public: everyone.
 * preview and public need the legal texts approved (BILLING_LEGAL_APPROVED); until then they act as "owner".
 *
 * Which Paddle runs is a separate setting, PADDLE_ENVIRONMENT: "sandbox" (default, test cards only) or
 * "live" (real charges). Every key must belong to the environment chosen; a key from the other one is refused.
 */
import { BILLING_LEGAL_APPROVED } from "../legal";

export type BillingMode = "off" | "owner" | "preview" | "public";
export type PaddleEnvironment = "sandbox" | "live";

export interface BillingEnv {
  [name: string]: string | undefined;
  BILLING?: string;
  NEXT_PUBLIC_SUPABASE_URL?: string;
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string;
  SUPABASE_SECRET_KEY?: string;
}

export function billingMode(env: BillingEnv, legalApproved = BILLING_LEGAL_APPROVED): BillingMode {
  const wanted = env.BILLING?.trim();
  if (wanted !== "owner" && wanted !== "preview" && wanted !== "public") return "off";
  // Accounts need the database; previews have none (ADR-021), so there billing stays off whatever is asked.
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || !env.SUPABASE_SECRET_KEY) return "off";
  return wanted !== "owner" && legalApproved ? wanted : "owner";
}

/** Whether this request gets accounts, checkout and the Pro gate: everyone in "public", else only the owner. */
export function billingVisible(mode: BillingMode, isOwner: boolean): boolean {
  return mode === "public" || ((mode === "owner" || mode === "preview") && isOwner);
}

/** Whether this request can sign in and see its account: everyone in "preview" and "public", only the owner in "owner". */
export function accountsVisible(mode: BillingMode, isOwner: boolean): boolean {
  return mode === "public" || mode === "preview" || (mode === "owner" && isOwner);
}

/** Whether this request sees the pricing page: everyone in "preview" and "public", only the owner in "owner". */
export function pricingVisible(mode: BillingMode, isOwner: boolean): boolean {
  return mode === "public" || mode === "preview" || (mode === "owner" && isOwner);
}

/** The Paddle environment asked for; anything but "live" is the sandbox. */
export function paddleEnvironment(env: { [name: string]: string | undefined }): PaddleEnvironment {
  return env.PADDLE_ENVIRONMENT?.trim() === "live" ? "live" : "sandbox";
}

export const PADDLE_API: Record<PaddleEnvironment, string> = {
  sandbox: "https://sandbox-api.paddle.com",
  live: "https://api.paddle.com",
};

/**
 * The provider name stored with every price, subscription and event. Sandbox and live are kept apart, so
 * test subscriptions never grant Pro once real charges start, and the panel never mixes test money with real.
 */
export function providerFor(environment: PaddleEnvironment): "paddle" | "paddle_sandbox" {
  return environment === "live" ? "paddle" : "paddle_sandbox";
}

/**
 * Which environment a key belongs to. Paddle marks them: client tokens start with live_ or test_; API keys
 * carry _live_ or _sdbx_ (older sandbox keys carry neither).
 */
export function keyEnvironment(key: string): PaddleEnvironment {
  return key.startsWith("live_") || key.includes("_live_") ? "live" : "sandbox";
}

/** Whether a key belongs to the chosen environment. */
export function keyFits(key: string | undefined, environment: PaddleEnvironment): key is string {
  return !!key && keyEnvironment(key) === environment;
}

export interface PaddleEnv {
  [name: string]: string | undefined;
  PADDLE_ENVIRONMENT?: string;
  PADDLE_API_KEY?: string;
  PADDLE_WEBHOOK_SECRET?: string;
  NEXT_PUBLIC_PADDLE_CLIENT_TOKEN?: string;
}

/** Which Paddle settings are in place, for the owner's panel; never the values. */
export function paddleConfig(env: PaddleEnv) {
  const environment = paddleEnvironment(env);
  const status = (key: string | undefined) => (!key ? "missing" : keyFits(key, environment) ? "ok" : "wrong");
  return {
    environment,
    apiKey: status(env.PADDLE_API_KEY),
    webhookSecret: env.PADDLE_WEBHOOK_SECRET ? "ok" : "missing",
    clientToken: status(env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN),
  } as const;
}
