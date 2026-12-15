import { paddleEnvironment, providerFor } from "@/lib/billing/mode";
import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, passwordConfigured, verifySession } from "./admin-auth";
import type { PriceRow, SubscriptionRow } from "./billing/metrics";
import { serviceClient } from "./supabase-server";
import { activeVisitors, bogotaMidnight, dailySeries, DAY_MS, lastDays, parsePoints, parseStats, type Count, type UmamiStats, type WaitlistEntry } from "./admin-data";

/** "unconfigured" (no ADMIN_PASSWORD), "out" (no valid session) or "in". */
export async function adminState(): Promise<"unconfigured" | "out" | "in"> {
  const password = process.env.ADMIN_PASSWORD;
  if (!passwordConfigured(password)) return "unconfigured";
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  return verifySession(token, password, Date.now()) ? "in" : "out";
}

export type Source<T> = { state: "missing" } | { state: "error"; detail: string } | { state: "ok"; data: T };

/** The whole waitlist, newest first, read with the secret key (service_role). */
export async function readWaitlist(): Promise<Source<WaitlistEntry[]>> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return { state: "missing" };
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { data, error } = await client
    .from("waitlist")
    .select("email, locale, role, source, created_at")
    .order("created_at", { ascending: false })
    .limit(10_000);
  if (error) {
    console.error(`admin waitlist read failed: ${error.code}`);
    return { state: "error", detail: error.code || "unknown" };
  }
  return { state: "ok", data: data as WaitlistEntry[] };
}

export interface UmamiReport {
  stats: UmamiStats;
  daily: Count[];
  pages: Count[];
  referrers: Count[];
  countries: Count[];
  events: Count[];
  active: number;
}

/** Umami Cloud's API; UMAMI_API_URL overrides it for a self-hosted Umami or a local stand-in. */
const UMAMI_API = process.env.UMAMI_API_URL ?? "https://api.umami.is/v1";

/** Umami Cloud's numbers for the last `days` days (Bogotá calendar days), with the API key from UMAMI_API_KEY. */
export async function readUmami(days: number): Promise<Source<UmamiReport>> {
  const key = process.env.UMAMI_API_KEY;
  const site = process.env.NEXT_PUBLIC_ANALYTICS_WEBSITE_ID;
  if (!key || !site) return { state: "missing" };
  const now = Date.now();
  const range = `startAt=${bogotaMidnight(now - (days - 1) * DAY_MS)}&endAt=${now}`;
  const get = async (path: string): Promise<unknown> => {
    const res = await fetch(`${UMAMI_API}/websites/${site}${path}`, {
      // Umami Cloud has used both headers; sending both works with either.
      headers: { Accept: "application/json", "x-umami-api-key": key, Authorization: `Bearer ${key}` },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} on ${path.split("?")[0]}`);
    return res.json();
  };
  try {
    const metric = (type: string) => get(`/metrics?${range}&type=${type}&limit=10`).then(parsePoints);
    const [stats, series, pages, referrers, countries, events, active] = await Promise.all([
      get(`/stats?${range}`).then(parseStats),
      get(`/pageviews?${range}&unit=day&timezone=America/Bogota`),
      metric("path"),
      metric("referrer"),
      metric("country"),
      metric("event"),
      get("/active").then(activeVisitors).catch(() => 0),
    ]);
    return { state: "ok", data: { stats, daily: dailySeries(series, lastDays(now, days)), pages, referrers, countries, events, active } };
  } catch (e) {
    const detail = e instanceof Error ? e.message : "unknown";
    console.error(`admin umami read failed: ${detail}`);
    return { state: "error", detail };
  }
}

export interface BillingEventRow {
  event_id: string;
  event_type: string;
  occurred_at: string;
  processed_at: string | null;
  error: string | null;
  subscription_id: string | null;
}
export interface BillingData {
  accounts: number;
  subscriptions: SubscriptionRow[];
  prices: PriceRow[];
  events: BillingEventRow[];
}

/** Accounts, subscriptions, prices and the latest Paddle events (ADR-027), with the secret key. */
export async function readBilling(): Promise<Source<BillingData>> {
  const client = serviceClient();
  if (!client) return { state: "missing" };
  // Only this deployment's Paddle environment: test money never mixes with real (ADR-029).
  const provider = providerFor(paddleEnvironment(process.env));
  const [accounts, subscriptions, prices, events] = await Promise.all([
    client.from("profiles").select("id", { count: "exact", head: true }),
    client.from("subscriptions").select("user_id, status, billing_interval, provider_price_id, current_period_end, cancel_at_period_end, created_at, canceled_at").eq("provider", provider).limit(10_000),
    client.from("plan_prices").select("provider_price_id, billing_interval, amount_minor, currency, active").eq("provider", provider),
    client.from("billing_events").select("event_id, event_type, occurred_at, processed_at, error, subscription_id").eq("provider", provider).order("received_at", { ascending: false }).limit(20),
  ]);
  const failed = [accounts, subscriptions, prices, events].find((r) => r.error);
  if (failed?.error) {
    console.error(`admin billing read failed: ${failed.error.code}`);
    return { state: "error", detail: failed.error.code || "unknown" };
  }
  return {
    state: "ok",
    data: {
      accounts: accounts.count ?? 0,
      subscriptions: (subscriptions.data ?? []) as SubscriptionRow[],
      prices: (prices.data ?? []) as PriceRow[],
      events: (events.data ?? []) as BillingEventRow[],
    },
  };
}
