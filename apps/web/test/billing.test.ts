import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { accountsVisible, billingMode, billingVisible, keyEnvironment, keyFits, paddleConfig, paddleEnvironment, pricingVisible, providerFor } from "../src/lib/billing/mode";
import { parsePaddleEvent, planPriceSync, verifyPaddleSignature, type PaddlePrice } from "../src/lib/billing/paddle";
import { PaddleError, paddleRequest, portalUrl, syncProPrices } from "../src/lib/billing/paddle-api";
import { formatPrice, monthlyEquivalent, PRO_PRICES, yearlySavingsPercent } from "../src/lib/billing/plans";
import { unitById } from "../src/content/learn/units";

describe("plans", () => {
  it("opens the pendulum and Lorenz units to everyone and keeps Taylor for Pro, with its first lesson as a preview", () => {
    expect(unitById("simple-pendulum")?.access).toBe("free");
    expect(unitById("lorenz-attractor")?.access).toBe("free");
    const taylor = unitById("taylor-polynomials")!;
    expect(taylor.access).toBe("pro");
    expect(taylor.lessons.map((l) => l.preview === true)).toEqual([true, false, false, false, false]);
  });

  it("prices Pro at US$6 a month or US$48 a year, a third off, never overstated", () => {
    expect(PRO_PRICES).toEqual({ month: 600, year: 4800 });
    expect(yearlySavingsPercent()).toBe(33);
    expect(yearlySavingsPercent({ month: 500, year: 6000 })).toBe(0);
    expect(formatPrice(600, ".")).toBe("US$6");
    expect(formatPrice(499, ",")).toBe("US$4,99");
    expect(formatPrice(4805, ".")).toBe("US$48.05");
    expect(monthlyEquivalent(4800, "year")).toBe(400);
  });
});

describe("billing mode", () => {
  const db = { NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_x", SUPABASE_SECRET_KEY: "sb_secret_x" };

  it("is off unless asked for, and off without the database", () => {
    expect(billingMode(db)).toBe("off");
    expect(billingMode({ ...db, BILLING: "yes" })).toBe("off");
    expect(billingMode({ BILLING: "public" }, true)).toBe("off");
  });

  it("stays with the owner until the legal texts are approved", () => {
    expect(billingMode({ ...db, BILLING: "owner" }, true)).toBe("owner");
    expect(billingMode({ ...db, BILLING: "public" }, false)).toBe("owner");
    expect(billingMode({ ...db, BILLING: " public " }, true)).toBe("public");
    expect(billingVisible("owner", false)).toBe(false);
    expect(billingVisible("owner", true)).toBe(true);
    expect(billingVisible("public", false)).toBe(true);
    expect(billingVisible("off", true)).toBe(false);
  });

  it("shows the pricing page to everyone in preview, but accounts and payment only to the owner", () => {
    expect(billingMode({ ...db, BILLING: "preview" }, true)).toBe("preview");
    expect(billingMode({ ...db, BILLING: "preview" }, false)).toBe("owner");
    expect(pricingVisible("preview", false)).toBe(true);
    expect(billingVisible("preview", false)).toBe(false);
    expect(accountsVisible("preview", false)).toBe(true);
    expect(accountsVisible("owner", false)).toBe(false);
    expect(accountsVisible("owner", true)).toBe(true);
    expect(accountsVisible("off", true)).toBe(false);
    expect(billingVisible("preview", true)).toBe(true);
    expect(pricingVisible("owner", false)).toBe(false);
    expect(pricingVisible("public", false)).toBe(true);
    expect(pricingVisible("off", true)).toBe(false);
  });

  it("runs the sandbox unless live is asked for in so many words", () => {
    expect(paddleEnvironment({})).toBe("sandbox");
    expect(paddleEnvironment({ PADDLE_ENVIRONMENT: "production" })).toBe("sandbox");
    expect(paddleEnvironment({ PADDLE_ENVIRONMENT: " live " })).toBe("live");
    expect(providerFor("live")).toBe("paddle");
    expect(providerFor("sandbox")).toBe("paddle_sandbox");
  });

  it("tells sandbox keys from live ones, and refuses a key from the other environment", () => {
    expect(keyEnvironment("live_7d279f61a3499fed520f7cd8c08")).toBe("live");
    expect(keyEnvironment("pdl_live_apikey_01abc")).toBe("live");
    expect(keyEnvironment("test_7d279f61a3499fed520f7cd8c08")).toBe("sandbox");
    expect(keyEnvironment("pdl_sdbx_apikey_01abc")).toBe("sandbox");
    expect(keyFits(undefined, "sandbox")).toBe(false);
    expect(paddleConfig({ PADDLE_API_KEY: "pdl_sdbx_apikey_1", NEXT_PUBLIC_PADDLE_CLIENT_TOKEN: "live_1" })).toEqual({
      environment: "sandbox",
      apiKey: "ok",
      webhookSecret: "missing",
      clientToken: "wrong",
    });
    expect(paddleConfig({ PADDLE_ENVIRONMENT: "live", PADDLE_API_KEY: "pdl_sdbx_apikey_1", PADDLE_WEBHOOK_SECRET: "x", NEXT_PUBLIC_PADDLE_CLIENT_TOKEN: "live_1" })).toEqual({
      environment: "live",
      apiKey: "wrong",
      webhookSecret: "ok",
      clientToken: "ok",
    });
  });
});

describe("webhook signature", () => {
  const secret = "pdl_ntfset_01_test_secret";
  const body = '{"event_id":"evt_1","event_type":"subscription.created"}';
  const now = 1_765_800_000_000;
  const sign = (ts: number, b = body, key = secret) => createHmac("sha256", key).update(`${ts}:${b}`).digest("hex");
  const ts = now / 1000;

  it("accepts Paddle's signature over the raw body", () => {
    expect(verifyPaddleSignature(`ts=${ts};h1=${sign(ts)}`, body, secret, now)).toBe(true);
    expect(verifyPaddleSignature(`ts=${ts}; h1=${sign(ts).toUpperCase()}`, body, secret, now + 60_000)).toBe(true);
  });

  it("accepts either signature while a secret is rotated", () => {
    expect(verifyPaddleSignature(`ts=${ts};h1=${sign(ts, body, "old")};h1=${sign(ts)}`, body, secret, now)).toBe(true);
  });

  it("refuses a changed body, another secret, an old or future timestamp and malformed headers", () => {
    expect(verifyPaddleSignature(`ts=${ts};h1=${sign(ts)}`, body.replace("evt_1", "evt_2"), secret, now)).toBe(false);
    expect(verifyPaddleSignature(`ts=${ts};h1=${sign(ts, body, "other")}`, body, secret, now)).toBe(false);
    expect(verifyPaddleSignature(`ts=${ts};h1=${sign(ts)}`, body, secret, now + 301_000)).toBe(false);
    expect(verifyPaddleSignature(`ts=${ts};h1=${sign(ts)}`, body, secret, now - 301_000)).toBe(false);
    expect(verifyPaddleSignature(`h1=${sign(ts)}`, body, secret, now)).toBe(false);
    expect(verifyPaddleSignature(`ts=${ts};h1=abc`, body, secret, now)).toBe(false);
    expect(verifyPaddleSignature(null, body, secret, now)).toBe(false);
    expect(verifyPaddleSignature(`ts=${ts};h1=${sign(ts, body, "")}`, body, "", now)).toBe(false);
  });
});

const USER = "3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f";
function subEvent(overrides: Record<string, unknown> = {}, type = "subscription.created") {
  return {
    event_id: "evt_01",
    event_type: type,
    occurred_at: "2026-12-15T10:18:49.621022Z",
    notification_id: "ntf_01",
    data: {
      id: "sub_01",
      status: "active",
      customer_id: "ctm_01",
      address_id: "add_01",
      items: [{ status: "active", quantity: 1, price: { id: "pri_m", billing_cycle: { interval: "month", frequency: 1 }, custom_data: { phasorama_plan: "pro" } } }],
      current_billing_period: { starts_at: "2026-12-15T10:18:47Z", ends_at: "2027-01-15T10:18:47Z" },
      scheduled_change: null,
      canceled_at: null,
      custom_data: { user_id: USER.toUpperCase() },
      ...overrides,
    },
  };
}

describe("webhook events", () => {
  it("turns a new subscription into Pro for the account that paid, keeping no personal data", () => {
    const e = parsePaddleEvent(subEvent());
    expect(e).toEqual({
      kind: "subscription",
      eventId: "evt_01",
      eventType: "subscription.created",
      occurredAt: "2026-12-15T10:18:49.621022Z",
      userId: USER,
      planId: "pro",
      customerId: "ctm_01",
      subscriptionId: "sub_01",
      priceId: "pri_m",
      interval: "month",
      status: "active",
      periodStart: "2026-12-15T10:18:47Z",
      periodEnd: "2027-01-15T10:18:47Z",
      cancelAtPeriodEnd: false,
      canceledAt: null,
      payload: { subscription_id: "sub_01", status: "active", price_id: "pri_m", scheduled_change: null, period_end: "2027-01-15T10:18:47Z" },
    });
  });

  it("reads a cancellation, a failed renewal and a yearly price", () => {
    const cancel = parsePaddleEvent(subEvent({ scheduled_change: { action: "cancel", effective_at: "2027-01-15T10:18:47Z" } }, "subscription.updated"));
    expect(cancel).toMatchObject({ status: "active", cancelAtPeriodEnd: true });
    const ended = parsePaddleEvent(subEvent({ status: "canceled", current_billing_period: null, canceled_at: "2027-01-15T10:18:47Z" }, "subscription.canceled"));
    expect(ended).toMatchObject({ status: "canceled", periodEnd: null, canceledAt: "2027-01-15T10:18:47Z" });
    expect(parsePaddleEvent(subEvent({ status: "past_due" }, "subscription.past_due"))).toMatchObject({ status: "past_due" });
    const yearly = subEvent({ items: [{ price: { id: "pri_y", billing_cycle: { interval: "year", frequency: 1 }, custom_data: null } }] });
    expect(parsePaddleEvent(yearly, (id) => (id === "pri_y" ? "pro" : null))).toMatchObject({ interval: "year", planId: "pro" });
  });

  it("leaves the plan and the account empty when it cannot tell them, rather than guessing", () => {
    const unknown = subEvent({ items: [{ price: { id: "pri_x", billing_cycle: { interval: "week", frequency: 1 } } }], custom_data: { user_id: "not-a-uuid" } });
    expect(parsePaddleEvent(unknown)).toMatchObject({ planId: null, userId: null, interval: null });
  });

  it("records payments, ignores other events and rejects malformed ones", () => {
    const failed = { event_id: "evt_02", event_type: "transaction.payment_failed", occurred_at: "2026-12-15T10:00:00Z", data: { id: "txn_01", status: "past_due", subscription_id: "sub_01", origin: "subscription_recurring", customer_id: "ctm_01", billing_details: null } };
    expect(parsePaddleEvent(failed)).toEqual({
      kind: "payment",
      eventId: "evt_02",
      eventType: "transaction.payment_failed",
      occurredAt: "2026-12-15T10:00:00Z",
      subscriptionId: "sub_01",
      payload: { transaction_id: "txn_01", status: "past_due", subscription_id: "sub_01", origin: "subscription_recurring" },
    });
    expect(parsePaddleEvent({ ...failed, event_type: "customer.updated" })).toEqual({ kind: "ignored", eventType: "customer.updated" });
    expect(parsePaddleEvent({ ...subEvent(), occurred_at: "yesterday" })).toEqual({ kind: "invalid" });
    expect(parsePaddleEvent(subEvent({ status: "unknown" }))).toEqual({ kind: "invalid" });
    expect(parsePaddleEvent("nope")).toEqual({ kind: "invalid" });
  });
});

describe("price sync", () => {
  const price = (id: string, interval: string, amount: number, extra: Partial<PaddlePrice> = {}): PaddlePrice => ({ id, status: "active", interval, frequency: 1, amount, currency: "USD", ...extra });

  it("keeps matching prices, creates missing ones and archives changed ones", () => {
    expect(planPriceSync([], PRO_PRICES, "USD")).toEqual({ keep: {}, create: ["month", "year"], archive: [] });
    expect(planPriceSync([price("a", "month", 600), price("b", "year", 4800)], PRO_PRICES, "USD")).toEqual({ keep: { month: "a", year: "b" }, create: [], archive: [] });
    const changed = [price("a", "month", 500), price("b", "year", 4800), price("c", "year", 4800), price("d", "month", 600, { currency: "EUR" }), price("e", "month", 1, { status: "archived" })];
    expect(planPriceSync(changed, PRO_PRICES, "USD")).toEqual({ keep: { year: "b" }, create: ["month"], archive: ["a", "c"] });
  });

  /** A stand-in for Paddle's sandbox: products and prices in memory, every call recorded. */
  function fakePaddle() {
    const products: { id: string; status: string; custom_data: unknown; prices: Record<string, unknown>[] }[] = [];
    const calls: string[] = [];
    let n = 0;
    const json = (data: unknown, status = 200) => new Response(JSON.stringify(status < 300 ? { data } : { error: data }), { status });
    const fetchImpl = (async (url: string | URL, init?: RequestInit) => {
      const path = String(url).replace("https://sandbox-api.paddle.com", "");
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push(`${init?.method} ${path.split("?")[0]}`);
      if (new Headers(init?.headers).get("Authorization") !== "Bearer pdl_sdbx_apikey_test") return json({ code: "authentication_malformed" }, 403);
      if (init?.method === "GET" && path.startsWith("/products")) return json(products);
      if (init?.method === "POST" && path === "/products") {
        const p = { id: `pro_${++n}`, status: "active", custom_data: body.custom_data, prices: [] };
        products.push(p);
        return json(p, 201);
      }
      if (init?.method === "POST" && path === "/prices") {
        const p = { id: `pri_${++n}`, status: "active", billing_cycle: body.billing_cycle, unit_price: body.unit_price, custom_data: body.custom_data };
        products.find((x) => x.id === body.product_id)!.prices.push(p);
        return json(p, 201);
      }
      if (init?.method === "PATCH" && path.startsWith("/prices/")) {
        const p = products.flatMap((x) => x.prices).find((x) => x.id === path.slice(8))!;
        p.status = body.status;
        return json(p);
      }
      if (init?.method === "POST" && /^\/customers\/ctm_1\/portal-sessions$/.test(path)) {
        return json({ id: "cpls_1", urls: { general: { overview: `https://sandbox-customer-portal.paddle.com/cpl_1?sub=${body.subscription_ids?.[0]}` } } }, 201);
      }
      return json({ code: "not_found" }, 404);
    }) as typeof fetch;
    return { fetchImpl, calls, products };
  }

  it("creates the product and both prices once; a second run changes nothing", async () => {
    const paddle = fakePaddle();
    const request = paddleRequest("pdl_sdbx_apikey_test", "sandbox", paddle.fetchImpl);
    const first = await syncProPrices(request);
    expect(first).toEqual({
      productId: "pro_1",
      createdProduct: true,
      prices: [
        { id: "pri_2", interval: "month", amountMinor: 600, currency: "USD" },
        { id: "pri_3", interval: "year", amountMinor: 4800, currency: "USD" },
      ],
      created: ["month", "year"],
      archived: [],
    });
    expect(paddle.products[0]!.prices[0]).toMatchObject({ unit_price: { amount: "600", currency_code: "USD" }, custom_data: { phasorama_plan: "pro", interval: "month" } });
    paddle.calls.length = 0;
    const again = await syncProPrices(request);
    expect(again).toMatchObject({ productId: "pro_1", createdProduct: false, created: [], archived: [] });
    expect(paddle.calls).toEqual(["GET /products"]);
  });

  it("replaces a changed price, archiving the old one only after the new one exists", async () => {
    const paddle = fakePaddle();
    const request = paddleRequest("pdl_sdbx_apikey_test", "sandbox", paddle.fetchImpl);
    await syncProPrices(request);
    paddle.calls.length = 0;
    const result = await syncProPrices(request, { month: 700, year: 4800 });
    expect(result.prices).toEqual([
      { id: "pri_4", interval: "month", amountMinor: 700, currency: "USD" },
      { id: "pri_3", interval: "year", amountMinor: 4800, currency: "USD" },
    ]);
    expect(result.archived).toEqual(["pri_2"]);
    expect(paddle.calls).toEqual(["GET /products", "POST /prices", "PATCH /prices/pri_2"]);
  });

  it("opens the customer portal for one subscription", async () => {
    const request = paddleRequest("pdl_sdbx_apikey_test", "sandbox", fakePaddle().fetchImpl);
    await expect(portalUrl(request, "ctm_1", "sub_9")).resolves.toBe("https://sandbox-customer-portal.paddle.com/cpl_1?sub=sub_9");
  });

  it("reports Paddle's error code, and refuses a key from the other environment before any call", async () => {
    const request = paddleRequest("pdl_sdbx_apikey_wrong", "sandbox", fakePaddle().fetchImpl);
    await expect(syncProPrices(request)).rejects.toEqual(new PaddleError(403, "authentication_malformed"));
    expect(() => paddleRequest("pdl_live_apikey_x", "sandbox")).toThrow(/key_not_sandbox/);
    expect(() => paddleRequest("pdl_sdbx_apikey_x", "live")).toThrow(/key_not_live/);
  });

  it("talks to Paddle's live API only with a live key", async () => {
    const urls: string[] = [];
    const fetchImpl = (async (url: string) => {
      urls.push(url);
      return new Response(JSON.stringify({ data: { urls: { general: { overview: "https://customer-portal.paddle.com/x" } } } }), { status: 200 });
    }) as unknown as typeof fetch;
    await portalUrl(paddleRequest("pdl_live_apikey_x", "live", fetchImpl), "ctm_1", null);
    expect(urls).toEqual(["https://api.paddle.com/customers/ctm_1/portal-sessions"]);
  });
});

describe("panel numbers", async () => {
  const { summarizeBilling, grantsPro } = await import("../src/lib/billing/metrics");
  const NOW = Date.parse("2026-12-20T12:00:00Z");
  const day = 86_400_000;
  const at = (d: number) => new Date(NOW + d * day).toISOString();
  const row = (o: Partial<Parameters<typeof grantsPro>[0]>) => ({
    user_id: "u1",
    status: "active",
    billing_interval: "month",
    provider_price_id: "pri_m",
    current_period_end: at(20),
    cancel_at_period_end: false,
    created_at: at(-40),
    canceled_at: null,
    ...o,
  });

  it("counts Pro by the same rule as current_plan()", () => {
    expect(grantsPro(row({}), NOW)).toBe(true);
    expect(grantsPro(row({ current_period_end: at(-1) }), NOW)).toBe(true);
    expect(grantsPro(row({ current_period_end: at(-3) }), NOW)).toBe(false);
    expect(grantsPro(row({ status: "past_due", current_period_end: at(-6) }), NOW)).toBe(true);
    expect(grantsPro(row({ status: "past_due", current_period_end: at(-8) }), NOW)).toBe(false);
    expect(grantsPro(row({ status: "canceled" }), NOW)).toBe(false);
    expect(grantsPro(row({ current_period_end: null }), NOW)).toBe(false);
  });

  it("sums monthly revenue from active subscriptions only, a year as a twelfth", () => {
    const subs = [
      row({ user_id: "u1" }),
      row({ user_id: "u2", billing_interval: "year", provider_price_id: "pri_y", created_at: at(-3) }),
      row({ user_id: "u3", status: "past_due", current_period_end: at(-2) }),
      row({ user_id: "u4", status: "canceled", canceled_at: at(-5), current_period_end: null }),
      row({ user_id: "u5", cancel_at_period_end: true, provider_price_id: "pri_old" }),
    ];
    const prices = [
      { provider_price_id: "pri_m", billing_interval: "month", amount_minor: 600, currency: "USD", active: true },
      { provider_price_id: "pri_y", billing_interval: "year", amount_minor: 4800, currency: "USD", active: true },
      { provider_price_id: "pri_old", billing_interval: "month", amount_minor: 500, currency: "USD", active: false },
    ];
    expect(summarizeBilling(subs, prices, 8, NOW, 30)).toEqual({
      accounts: 8,
      pro: 4,
      monthly: 3,
      yearly: 1,
      mrrMinor: 600 + 400 + 500,
      conversion: 50,
      started: 1,
      canceled: 1,
      pastDue: 1,
      ending: 1,
    });
    expect(summarizeBilling([], [], 0, NOW, 30).conversion).toBeNull();
  });
});
