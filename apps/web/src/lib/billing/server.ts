import "server-only";
import { cookies } from "next/headers";
import { isOwnerPreview, OWNER_COOKIE } from "../admin-auth";
import { serviceClient } from "../supabase-server";
import { userClient } from "../supabase-user";
import { billingMode, billingVisible, type BillingMode } from "./mode";
import { CURRENCY, INTERVALS, PRO_PRICES, type BillingInterval, type PlanId } from "./plans";

/** Whether this request sees billing (ADR-027): the mode, and the owner-preview cookie while it is "owner". */
export async function billingHere(): Promise<{ mode: BillingMode; visible: boolean }> {
  const mode = billingMode(process.env);
  if (mode === "off") return { mode, visible: false };
  const owner = isOwnerPreview((await cookies()).get(OWNER_COOKIE)?.value, process.env.ADMIN_PASSWORD, Date.now());
  return { mode, visible: billingVisible(mode, owner) };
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

/** The signed-in visitor, their plan (public.current_plan) and their latest subscription; null when signed out. */
export async function readAccount(): Promise<Account | null> {
  const supabase = await userClient();
  if (!supabase) return null;
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  const [plan, subs] = await Promise.all([
    supabase.rpc("current_plan"),
    supabase
      .from("subscriptions")
      .select("provider_subscription_id, provider_customer_id, status, billing_interval, current_period_end, cancel_at_period_end")
      .order("updated_at", { ascending: false })
      .limit(1),
  ]);
  if (plan.error) console.error(`current_plan failed: ${plan.error.code}`);
  const row = subs.data?.[0];
  return {
    userId: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    plan: plan.data === "pro" ? "pro" : "free",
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
    ? await db.from("plan_prices").select("provider_price_id, billing_interval, amount_minor, currency").eq("provider", "paddle").eq("plan_id", "pro").eq("active", true)
    : { data: [], error: null };
  if (error) console.error(`plan_prices read failed: ${error.code}`);
  return INTERVALS.map((interval) => {
    const row = (data ?? []).find((r) => r.billing_interval === interval && r.currency === CURRENCY);
    return { interval, amountMinor: row?.amount_minor ?? PRO_PRICES[interval], priceId: row?.provider_price_id ?? null };
  });
}
