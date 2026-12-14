/**
 * What each plan includes and what Pro costs (ADR-027). The one place to change either: the pricing page,
 * the Pro gate and the owner's "sync prices with Paddle" button all read from here. The database stores who
 * pays (public.subscriptions); it does not decide what paying opens.
 */
import type { SimId } from "@phasorama/sims";

export type PlanId = "free" | "pro";
export type BillingInterval = "month" | "year";
export const INTERVALS: readonly BillingInterval[] = ["month", "year"];

/** Simulations open to everyone. Every other simulation with a page is Pro. */
export const FREE_SIMS: readonly SimId[] = ["pendulum", "lorenz"];

export function isProSim(simId: SimId): boolean {
  return !FREE_SIMS.includes(simId);
}

/**
 * The features listed on the pricing page, in order (labels: pricing.features.<id>). `soon` marks what is
 * still being built, and the page says so: a plan never advertises something that does not exist yet.
 */
export const FEATURES: Readonly<Record<PlanId, readonly { id: string; soon?: boolean }[]>> = {
  free: [{ id: "freeSims" }, { id: "articles" }, { id: "bilingual" }],
  pro: [{ id: "allSims" }, { id: "newSims" }, { id: "quizzes", soon: true }, { id: "paths", soon: true }],
};

/** Pro's prices in US cents. Changing one here and pressing "sync" in the panel creates a new Paddle price. */
export const CURRENCY = "USD";
export const PRO_PRICES: Readonly<Record<BillingInterval, number>> = { month: 600, year: 4800 };

/** How much cheaper a year is than twelve months, in whole percent (rounded down: never overstated). */
export function yearlySavingsPercent(prices: Readonly<Record<BillingInterval, number>> = PRO_PRICES): number {
  const twelve = 12 * prices.month;
  return twelve > prices.year ? Math.floor(((twelve - prices.year) / twelve) * 100) : 0;
}

/** "US$6", "US$4.99" in English and "US$6", "US$4,99" in Spanish: the currency is always named. */
export function formatPrice(amountMinor: number, decimal: "." | ","): string {
  const whole = Math.floor(amountMinor / 100);
  const cents = amountMinor % 100;
  return `US$${whole}${cents === 0 ? "" : decimal + String(cents).padStart(2, "0")}`;
}

/** A subscription's price as a monthly amount, in cents: what it adds to monthly recurring revenue. */
export function monthlyEquivalent(amountMinor: number, interval: BillingInterval): number {
  return interval === "year" ? amountMinor / 12 : amountMinor;
}
