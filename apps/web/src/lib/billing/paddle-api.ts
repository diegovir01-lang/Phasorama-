/**
 * Paddle's API (ADR-027, ADR-029): the price sync the owner runs from the panel, and the customer portal link
 * on the account page. `fetch` is passed in so the tests can stand in for Paddle.
 */
import { keyFits, PADDLE_API, type PaddleEnvironment } from "./mode";
import { planPriceSync, type PaddlePrice } from "./paddle";
import { CURRENCY, INTERVALS, PRO_PRICES, type BillingInterval } from "./plans";

export class PaddleError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(`Paddle API ${status}: ${code}`);
  }
}

type Fetch = typeof fetch;
export type PaddleRequest = <T>(method: "GET" | "POST" | "PATCH", path: string, body?: unknown) => Promise<T>;

/** A client for one environment. A key from the other one is refused before any request is made. */
export function paddleRequest(apiKey: string, environment: PaddleEnvironment, fetchImpl: Fetch = fetch): PaddleRequest {
  if (!keyFits(apiKey, environment)) throw new PaddleError(0, `key_not_${environment}`);
  const base = PADDLE_API[environment];
  return async <T>(method: string, path: string, body?: unknown) => {
    const res = await fetchImpl(base + path, {
      method,
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      cache: "no-store",
    });
    const json = (await res.json().catch(() => null)) as { data?: T; error?: { code?: string } } | null;
    if (!res.ok || !json || json.data === undefined) throw new PaddleError(res.status, json?.error?.code ?? "bad_response");
    return json.data;
  };
}

interface ApiPrice {
  id: string;
  status: string;
  billing_cycle: { interval: string; frequency: number } | null;
  unit_price: { amount: string; currency_code: string };
}
interface ApiProduct {
  id: string;
  status: string;
  custom_data: Record<string, unknown> | null;
  prices?: ApiPrice[];
}

const toPrice = (p: ApiPrice): PaddlePrice => ({
  id: p.id,
  status: p.status,
  interval: p.billing_cycle?.interval ?? null,
  frequency: p.billing_cycle?.frequency ?? null,
  amount: Number(p.unit_price.amount),
  currency: p.unit_price.currency_code,
});

const LABEL: Record<BillingInterval, { name: string; description: string }> = {
  month: { name: "Monthly", description: "Phasorama Pro, billed monthly" },
  year: { name: "Yearly", description: "Phasorama Pro, billed yearly" },
};

export interface SyncedPrice {
  id: string;
  interval: BillingInterval;
  amountMinor: number;
  currency: string;
}
export interface SyncResult {
  productId: string;
  createdProduct: boolean;
  prices: SyncedPrice[];
  created: BillingInterval[];
  archived: string[];
}

/**
 * Makes Paddle match plans.ts: one product tagged phasorama_plan = "pro" (created if missing), and one active
 * price per interval at the configured amount (created if missing or changed; the old one archived).
 * Running it again changes nothing. Returns the active prices, to mirror into public.plan_prices.
 */
export async function syncProPrices(request: PaddleRequest, wanted: Readonly<Record<BillingInterval, number>> = PRO_PRICES): Promise<SyncResult> {
  const products = await request<ApiProduct[]>("GET", "/products?status=active&include=prices&per_page=200");
  let product = products.find((p) => p.custom_data?.phasorama_plan === "pro");
  const createdProduct = !product;
  if (!product) {
    product = await request<ApiProduct>("POST", "/products", {
      name: "Phasorama Pro",
      tax_category: "standard",
      description: "Every simulation, quizzes that explain each mistake, and course paths.",
      custom_data: { phasorama_plan: "pro" },
    });
  }
  const existing = (product.prices ?? []).map(toPrice);
  const plan = planPriceSync(existing, wanted, CURRENCY);

  const prices: SyncedPrice[] = [];
  for (const interval of INTERVALS) {
    const kept = plan.keep[interval];
    if (kept) {
      prices.push({ id: kept, interval, amountMinor: wanted[interval], currency: CURRENCY });
      continue;
    }
    const made = await request<ApiPrice>("POST", "/prices", {
      product_id: product.id,
      name: LABEL[interval].name,
      description: LABEL[interval].description,
      unit_price: { amount: String(wanted[interval]), currency_code: CURRENCY },
      billing_cycle: { interval, frequency: 1 },
      quantity: { minimum: 1, maximum: 1 },
      custom_data: { phasorama_plan: "pro", interval },
    });
    prices.push({ id: made.id, interval, amountMinor: wanted[interval], currency: CURRENCY });
  }
  // Archive only once the replacements exist, so checkout never finds Pro without a price.
  for (const id of plan.archive) await request("PATCH", `/prices/${encodeURIComponent(id)}`, { status: "archived" });
  return { productId: product.id, createdProduct, prices, created: plan.create, archived: plan.archive };
}

/** A one-time link to Paddle's customer portal, where the subscriber cancels, switches plan or changes card. */
export async function portalUrl(request: PaddleRequest, customerId: string, subscriptionId: string | null): Promise<string> {
  const session = await request<{ urls: { general: { overview: string } } }>(
    "POST",
    `/customers/${encodeURIComponent(customerId)}/portal-sessions`,
    subscriptionId ? { subscription_ids: [subscriptionId] } : {},
  );
  return session.urls.general.overview;
}
