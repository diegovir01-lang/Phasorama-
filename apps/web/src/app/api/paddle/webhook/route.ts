import { paddleEnvironment, providerFor } from "@/lib/billing/mode";
import { parsePaddleEvent, verifyPaddleSignature } from "@/lib/billing/paddle";
import type { PlanId } from "@/lib/billing/plans";
import { serviceClient } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

const text = (body: string, status: number) => new Response(body, { status, headers: { "Content-Type": "text/plain" } });

/**
 * Paddle's webhook (ADR-027). Only a delivery signed with PADDLE_WEBHOOK_SECRET is read. A subscription
 * event goes to apply_subscription_event, which ignores repeats and never lets an older event undo a newer
 * one; a payment is recorded for the owner's panel. Any answer but 2xx makes Paddle retry, so a database
 * error answers 500 and the event is processed again later.
 */
export async function POST(request: Request): Promise<Response> {
  const secret = process.env.PADDLE_WEBHOOK_SECRET;
  const db = serviceClient();
  if (!secret || !db) return text("Not configured", 503);
  // Events are filed under this deployment's Paddle environment (ADR-029); the secret is that environment's.
  const provider = providerFor(paddleEnvironment(process.env));

  const raw = await request.text();
  if (raw.length > 512 * 1024) return text("Too large", 413);
  if (!verifyPaddleSignature(request.headers.get("paddle-signature"), raw, secret, Date.now())) return text("Bad signature", 401);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return text("Bad JSON", 400);
  }

  const { data: prices, error: pricesError } = await db.from("plan_prices").select("provider_price_id, plan_id").eq("provider", provider);
  if (pricesError) {
    console.error(`paddle webhook: plan_prices read failed: ${pricesError.code}`);
    return text("Database error", 500);
  }
  const planOf = new Map((prices ?? []).map((p) => [p.provider_price_id as string, p.plan_id as PlanId]));
  const event = parsePaddleEvent(body, (id) => planOf.get(id) ?? null);

  if (event.kind === "invalid") {
    console.error("paddle webhook: unreadable event");
    return text("Unreadable event", 400);
  }
  if (event.kind === "ignored") return text("Ignored", 200);

  if (event.kind === "payment" || event.planId === null) {
    const { error } = await db.from("billing_events").upsert(
      {
        provider,
        event_id: event.eventId,
        event_type: event.eventType,
        occurred_at: event.occurredAt,
        subscription_id: event.subscriptionId,
        payload: event.payload,
        processed_at: event.kind === "payment" ? new Date().toISOString() : null,
        error: event.kind === "payment" ? null : "price not linked to a plan: sync prices in the panel, then replay the event in Paddle",
      },
      { onConflict: "provider,event_id", ignoreDuplicates: true },
    );
    if (error) {
      console.error(`paddle webhook: event insert failed: ${error.code}`);
      return text("Database error", 500);
    }
    return text("Recorded", 200);
  }

  const { data, error } = await db.rpc("apply_subscription_event", {
    p_provider: provider,
    p_event_id: event.eventId,
    p_event_type: event.eventType,
    p_occurred_at: event.occurredAt,
    p_payload: event.payload,
    p_user_id: event.userId,
    p_plan_id: event.planId,
    p_customer_id: event.customerId,
    p_subscription_id: event.subscriptionId,
    p_price_id: event.priceId,
    p_interval: event.interval,
    p_status: event.status,
    p_period_start: event.periodStart,
    p_period_end: event.periodEnd,
    p_cancel_at_period_end: event.cancelAtPeriodEnd,
    p_canceled_at: event.canceledAt,
  });
  if (error) {
    console.error(`paddle webhook: apply failed: ${error.code}`);
    return text("Database error", 500);
  }
  if (data === "unlinked") console.warn(`paddle webhook: ${event.eventType} for ${event.subscriptionId} has no account`);
  return text(String(data), 200);
}
