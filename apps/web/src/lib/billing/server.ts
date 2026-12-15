import "server-only";
import { cookies } from "next/headers";
import { isOwnerPreview, OWNER_COOKIE } from "../admin-auth";
import { serviceClient } from "../supabase-server";
import { userClient } from "../supabase-user";
import { accountsVisible, billingMode, billingVisible, paddleEnvironment, pricingVisible, providerFor, type BillingMode } from "./mode";
import { currentPlan } from "./plan-query";
import { CURRENCY, INTERVALS, PRO_PRICES, type BillingInterval, type PlanId } from "./plans";

/**
 * Whether this request sees billing (ADR-027, ADR-029): the mode; `visible` for accounts, checkout and the Pro
 * gate; `pricing` for the pricing page, which "preview" shows to everyone.
 */
export async function billingHere(): Promise<{ mode: BillingMode; visible: boolean; accounts: boolean; pricing: boolean }> {
  const mode = billingMode(process.env);
  if (mode === "off") return { mode, visible: false, accounts: false, pricing: false };
  const owner = isOwnerPreview((await cookies()).get(OWNER_COOKIE)?.value, process.env.ADMIN_PASSWORD, Date.now());
  return { mode, visible: billingVisible(mode, owner), accounts: accountsVisible(mode, owner), pricing: pricingVisible(mode, owner) };
}

export interface SubscriptionView {
  subscriptionId: string;
  customerId: string | null;
  status: string;
  interval: BillingInterval | null;
  periodEnd: string | null;
  cancelAtPeriodEnd: boolean;
}
export interface Account {
  userId: string;
  email: string | null;
  plan: PlanId;
  subscription: SubscriptionView | null;
}

/** The signed-in visitor, their plan in this Paddle environment and their latest subscription there; null when signed out. */
export async function readAccount(): Promise<Account | null> {
  const supabase = await userClient();
  if (!supabase) return null;
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  const [plan, subs] = await Promise.all([
    currentPlan(supabase),
    supabase
      .from("subscriptions")
      .select("provider_subscription_id, provider_customer_id, status, billing_interval, current_period_end, cancel_at_period_end")
      .eq("provider", providerFor(paddleEnvironment(process.env)))
      .order("updated_at", { ascending: false })
      .limit(1),
  ]);
  const row = subs.data?.[0];
  return {
    userId: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    plan,
    subscription: row
      ? {
          subscriptionId: row.provider_subscription_id,
          customerId: row.provider_customer_id,
          status: row.status,
          interval: row.billing_interval,
          periodEnd: row.current_period_end,
          cancelAtPeriodEnd: row.cancel_at_period_end,
        }
      : null,
  };
}

export interface PriceOption {
  interval: BillingInterval;
  amountMinor: number;
  /** Paddle's price id; null until the owner syncs prices from the panel. */
  priceId: string | null;
}

/** Pro's active prices as mirrored from Paddle; plans.ts's amounts, with no id, where none is mirrored yet. */
export async function readPrices(): Promise<PriceOption[]> {
  const db = serviceClient();
  const { data, error } = db
    ? await db.from("plan_prices").select("provider_price_id, billing_interval, amount_minor, currency").eq("provider", providerFor(paddleEnvironment(process.env))).eq("plan_id", "pro").eq("active", true)
    : { data: [], error: null };
  if (error) console.error(`plan_prices read failed: ${error.code}`);
  return INTERVALS.map((interval) => {
    const row = (data ?? []).find((r) => r.billing_interval === interval && r.currency === CURRENCY);
    return { interval, amountMinor: row?.amount_minor ?? PRO_PRICES[interval], priceId: row?.provider_price_id ?? null };
  });
}
