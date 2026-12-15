/**
 * What each plan includes and what Pro costs (ADR-027, ADR-030). The pricing page and the owner's "sync prices
 * with Paddle" button read from here. What Pro opens is set per unit, by its `access` in
 * src/content/learn/units.ts (a Pro unit's preview lessons stay open); the Pro gate reads it there. The
 * database stores who pays (public.subscriptions); it does not decide what paying opens.
 */

export type PlanId = "free" | "pro";
export type BillingInterval = "month" | "year";
export const INTERVALS: readonly BillingInterval[] = ["month", "year"];

/**
 * The features listed on the pricing page, in order (labels: pricing.features.<id>). `soon` marks what is
 * still being built, and the page says so: a plan never advertises something that does not exist yet.
 */
export const FEATURES: Readonly<Record<PlanId, readonly { id: string; soon?: boolean }[]>> = {
  free: [{ id: "freeUnits" }, { id: "noAccount" }, { id: "quizzes" }, { id: "computed" }, { id: "bilingual" }],
  pro: [{ id: "allUnits" }, { id: "newUnits" }],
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
