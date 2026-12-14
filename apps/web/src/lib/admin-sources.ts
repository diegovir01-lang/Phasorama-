import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, passwordConfigured, verifySession } from "./admin-auth";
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
