/**
 * Paddle Billing, the parts that need no network (ADR-027): checking a webhook's signature, turning a
 * webhook into the change it makes, and deciding what a price sync must create or archive. The network
 * calls are in paddle-api.ts, the database calls in the webhook route.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { BillingInterval, PlanId } from "./plans";

/**
 * Paddle signs each delivery: header "ts=<unix seconds>;h1=<hex HMAC-SHA256 of `${ts}:${raw body}`>", keyed
 * with the endpoint's secret (two h1 while a secret is being rotated). Old timestamps are refused so a
 * captured delivery cannot be replayed later; a replay inside the window is a duplicate event and is ignored.
 */
export const SIGNATURE_TOLERANCE_S = 300;

export function verifyPaddleSignature(header: string | null, rawBody: string, secret: string, nowMs: number, toleranceS = SIGNATURE_TOLERANCE_S): boolean {
  if (!header || !secret) return false;
  let ts: string | undefined;
  const signatures: string[] = [];
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    const key = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim();
    if (key === "ts") ts = value;
    else if (key === "h1") signatures.push(value);
  }
  if (!ts || !/^\d{1,12}$/.test(ts) || signatures.length === 0) return false;
  if (Math.abs(nowMs / 1000 - Number(ts)) > toleranceS) return false;
  const expected = createHmac("sha256", secret).update(`${ts}:${rawBody}`, "utf8").digest();
  return signatures.some((sig) => /^[0-9a-f]{64}$/i.test(sig) && timingSafeEqual(Buffer.from(sig, "hex"), expected));
}

/** Events that change a subscription. Subscribe the webhook destination to these and the two below. */
export const SUBSCRIPTION_EVENTS = [
  "subscription.created",
  "subscription.activated",
  "subscription.updated",
  "subscription.trialing",
  "subscription.past_due",
  "subscription.paused",
  "subscription.resumed",
  "subscription.canceled",
] as const;
/** Payments: recorded for the owner's panel, but access follows the subscription events alone. */
export const TRANSACTION_EVENTS = ["transaction.completed", "transaction.payment_failed"] as const;

const customData = z.record(z.string(), z.unknown()).nullish();
const price = z.object({
  id: z.string().min(1),
  billing_cycle: z.object({ interval: z.string(), frequency: z.number() }).nullish(),
  custom_data: customData,
});
const subscription = z.object({
  id: z.string().min(1),
  status: z.enum(["trialing", "active", "past_due", "paused", "canceled"]),
  customer_id: z.string().nullish(),
  items: z.array(z.object({ price })).default([]),
  current_billing_period: z.object({ starts_at: z.string(), ends_at: z.string() }).nullish(),
  scheduled_change: z.object({ action: z.string() }).nullish(),
  canceled_at: z.string().nullish(),
  custom_data: customData,
});
const transaction = z.object({
  id: z.string().min(1),
  status: z.string(),
  subscription_id: z.string().nullish(),
  origin: z.string().nullish(),
});
const envelope = z.object({
  event_id: z.string().min(1),
  event_type: z.string().min(1),
  occurred_at: z.iso.datetime({ offset: true }),
  data: z.unknown(),
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const asPlan = (v: unknown): PlanId | null => (v === "pro" || v === "free" ? v : null);

/** A subscription event, reduced to what the database stores. The arguments of apply_subscription_event. */
export interface SubscriptionChange {
  kind: "subscription";
  eventId: string;
  eventType: string;
  occurredAt: string;
  userId: string | null;
  planId: PlanId | null;
  customerId: string | null;
  subscriptionId: string;
  priceId: string | null;
  interval: BillingInterval | null;
  status: z.infer<typeof subscription>["status"];
  periodStart: string | null;
  periodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  canceledAt: string | null;
  /** What is kept of the event: ids and states, never names, emails or addresses. */
  payload: Record<string, unknown>;
}
export interface PaymentRecord {
  kind: "payment";
  eventId: string;
  eventType: string;
  occurredAt: string;
  subscriptionId: string | null;
  payload: Record<string, unknown>;
}
export type ParsedEvent = SubscriptionChange | PaymentRecord | { kind: "ignored"; eventType: string } | { kind: "invalid" };

/**
 * A verified delivery, parsed. The plan comes from the price's custom_data (prices made by the sync carry
 * phasorama_plan), else from the prices mirrored in the database (planOfPrice); the account from the
 * checkout's custom_data.user_id, which Paddle copies onto the subscription.
 */
export function parsePaddleEvent(body: unknown, planOfPrice: (priceId: string) => PlanId | null = () => null): ParsedEvent {
  const env = envelope.safeParse(body);
  if (!env.success) return { kind: "invalid" };
  const { event_id: eventId, event_type: eventType, occurred_at: occurredAt } = env.data;

  if ((SUBSCRIPTION_EVENTS as readonly string[]).includes(eventType)) {
    const sub = subscription.safeParse(env.data.data);
    if (!sub.success) return { kind: "invalid" };
    const s = sub.data;
    const item = s.items[0]?.price;
    const cycle = item?.billing_cycle;
    const interval = cycle?.frequency === 1 && (cycle.interval === "month" || cycle.interval === "year") ? cycle.interval : null;
    const userId = typeof s.custom_data?.user_id === "string" && UUID.test(s.custom_data.user_id) ? s.custom_data.user_id.toLowerCase() : null;
    const planId = item ? (asPlan(item.custom_data?.phasorama_plan) ?? planOfPrice(item.id)) : null;
    const cancelAtPeriodEnd = s.scheduled_change?.action === "cancel";
    return {
      kind: "subscription",
      eventId,
      eventType,
      occurredAt,
      userId,
      planId,
      customerId: s.customer_id ?? null,
      subscriptionId: s.id,
      priceId: item?.id ?? null,
      interval,
      status: s.status,
      periodStart: s.current_billing_period?.starts_at ?? null,
      periodEnd: s.current_billing_period?.ends_at ?? null,
      cancelAtPeriodEnd,
      canceledAt: s.canceled_at ?? null,
      payload: {
        subscription_id: s.id,
        status: s.status,
        price_id: item?.id ?? null,
        scheduled_change: s.scheduled_change?.action ?? null,
        period_end: s.current_billing_period?.ends_at ?? null,
      },
    };
  }

  if ((TRANSACTION_EVENTS as readonly string[]).includes(eventType)) {
    const tx = transaction.safeParse(env.data.data);
    if (!tx.success) return { kind: "invalid" };
    return {
      kind: "payment",
      eventId,
      eventType,
      occurredAt,
      subscriptionId: tx.data.subscription_id ?? null,
      payload: { transaction_id: tx.data.id, status: tx.data.status, subscription_id: tx.data.subscription_id ?? null, origin: tx.data.origin ?? null },
    };
  }

  return { kind: "ignored", eventType };
}

/** A price as Paddle lists it, reduced to what the sync compares. */
export interface PaddlePrice {
  id: string;
  status: string;
  interval: string | null;
  frequency: number | null;
  amount: number;
  currency: string;
}

export interface SyncPlan {
  /** Prices that already match, by interval. */
  keep: Partial<Record<BillingInterval, string>>;
  /** Intervals that need a new price. */
  create: BillingInterval[];
  /** Active prices for an interval whose amount no longer matches: archived, so new checkouts cannot use them. */
  archive: string[];
}

/**
 * What a sync must do so that Pro has exactly one active price per interval at the configured amount.
 * Prices in other currencies or with other cycles are left alone. Archiving a price does not touch the
 * subscriptions already on it: they renew at their price until changed.
 */
export function planPriceSync(existing: readonly PaddlePrice[], wanted: Readonly<Record<BillingInterval, number>>, currency: string): SyncPlan {
  const plan: SyncPlan = { keep: {}, create: [], archive: [] };
  for (const interval of Object.keys(wanted) as BillingInterval[]) {
    const same = existing.filter((p) => p.status === "active" && p.interval === interval && p.frequency === 1 && p.currency === currency);
    const match = same.find((p) => p.amount === wanted[interval]);
    if (match) plan.keep[interval] = match.id;
    else plan.create.push(interval);
    plan.archive.push(...same.filter((p) => p !== match).map((p) => p.id));
  }
  return plan;
}
