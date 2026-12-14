/**
 * The owner's panel numbers for subscriptions (ADR-027), from rows read with the secret key. Who counts as
 * Pro follows the same rule as public.current_plan(), so the panel and the gate never disagree.
 */
import { DAY_MS } from "../admin-data";
import { monthlyEquivalent, PRO_PRICES, type BillingInterval } from "./plans";

export interface SubscriptionRow {
  user_id: string;
  status: string;
  billing_interval: string | null;
  provider_price_id: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  created_at: string;
  canceled_at: string | null;
}
export interface PriceRow {
  provider_price_id: string;
  billing_interval: string;
  amount_minor: number;
  currency: string;
  active: boolean;
}

/** Mirrors current_plan(): active or trialing (2 days' tolerance), or past_due within the 7-day grace. */
export function grantsPro(s: SubscriptionRow, now: number): boolean {
  const end = s.current_period_end ? Date.parse(s.current_period_end) : Number.NaN;
  if (s.status === "active" || s.status === "trialing") return end > now - 2 * DAY_MS;
  if (s.status === "past_due") return end > now - 7 * DAY_MS;
  return false;
}

export interface BillingSummary {
  accounts: number;
  pro: number;
  monthly: number;
  yearly: number;
  /** Monthly recurring revenue in US cents: active subscriptions only, yearly ones as a twelfth. */
  mrrMinor: number;
  /** Pro accounts as a share of all accounts, in percent; null with no accounts. */
  conversion: number | null;
  started: number;
  canceled: number;
  pastDue: number;
  ending: number;
}

export function summarizeBilling(subs: readonly SubscriptionRow[], prices: readonly PriceRow[], accounts: number, now: number, days: number): BillingSummary {
  const live = subs.filter((s) => grantsPro(s, now));
  const amount = new Map(prices.map((p) => [p.provider_price_id, p.amount_minor]));
  const since = now - days * DAY_MS;
  const interval = (s: SubscriptionRow): BillingInterval => (s.billing_interval === "year" ? "year" : "month");
  const pro = new Set(live.map((s) => s.user_id)).size;
  return {
    accounts,
    pro,
    monthly: live.filter((s) => interval(s) === "month").length,
    yearly: live.filter((s) => interval(s) === "year").length,
    mrrMinor: Math.round(
      live
        .filter((s) => s.status === "active")
        .reduce((sum, s) => sum + monthlyEquivalent((s.provider_price_id && amount.get(s.provider_price_id)) || PRO_PRICES[interval(s)], interval(s)), 0),
    ),
    conversion: accounts > 0 ? (100 * pro) / accounts : null,
    started: subs.filter((s) => Date.parse(s.created_at) >= since).length,
    canceled: subs.filter((s) => s.canceled_at && Date.parse(s.canceled_at) >= since).length,
    pastDue: subs.filter((s) => s.status === "past_due").length,
    ending: live.filter((s) => s.cancel_at_period_end).length,
  };
}
