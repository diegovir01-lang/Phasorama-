"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, OWNER_COOKIE, passwordConfigured, passwordMatches, SESSION_MS, signSession } from "@/lib/admin-auth";
import { adminState } from "@/lib/admin-sources";
import { OWNER_HINT_COOKIE } from "@/lib/billing/menu";
import { paddleEnvironment, providerFor } from "@/lib/billing/mode";
import { PaddleError, paddleRequest, syncProPrices } from "@/lib/billing/paddle-api";
import { serviceClient } from "@/lib/supabase-server";

export async function login(form: FormData): Promise<void> {
  const password = process.env.ADMIN_PASSWORD;
  if (!passwordConfigured(password)) redirect("/admin");
  const given = form.get("password");
  if (typeof given !== "string" || !passwordMatches(given, password)) {
    // A pause per wrong guess; the password's length does the rest.
    await new Promise((r) => setTimeout(r, 800));
    console.warn("admin login failed");
    redirect("/admin?error=1");
  }
  const jar = await cookies();
  const now = Date.now();
  jar.set(ADMIN_COOKIE, signSession(password, now), { httpOnly: true, secure: true, sameSite: "strict", path: "/admin", maxAge: SESSION_MS / 1000 });
  jar.set(OWNER_COOKIE, signSession(password, now, "owner-preview"), { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: SESSION_MS / 1000 });
  jar.set(OWNER_HINT_COOKIE, "1", { httpOnly: false, secure: true, sameSite: "lax", path: "/", maxAge: SESSION_MS / 1000 });
  redirect("/admin");
}

export async function logout(): Promise<void> {
  const jar = await cookies();
  jar.delete({ name: ADMIN_COOKIE, path: "/admin" });
  jar.delete({ name: OWNER_COOKIE, path: "/" });
  jar.delete({ name: OWNER_HINT_COOKIE, path: "/" });
  redirect("/admin");
}

/**
 * Makes Paddle's sandbox match plans.ts (product and prices) and mirrors the active prices into
 * public.plan_prices, where the pricing page and the webhook read them (ADR-027).
 */
export async function syncPrices(): Promise<void> {
  if ((await adminState()) !== "in") redirect("/admin");
  const key = process.env.PADDLE_API_KEY;
  const db = serviceClient();
  if (!key || !db) redirect("/admin?sync=missing#suscripciones");
  let outcome: string;
  try {
    const environment = paddleEnvironment(process.env);
    const provider = providerFor(environment);
    const result = await syncProPrices(paddleRequest(key, environment));
    const rows = result.prices.map((p) => ({
      plan_id: "pro",
      provider,
      provider_price_id: p.id,
      billing_interval: p.interval,
      currency: p.currency,
      amount_minor: p.amountMinor,
      active: true,
    }));
    const upsert = await db.from("plan_prices").upsert(rows, { onConflict: "provider,provider_price_id" });
    if (upsert.error) throw new Error(`db ${upsert.error.code}`);
    const retire = await db
      .from("plan_prices")
      .update({ active: false })
      .eq("provider", provider)
      .not("provider_price_id", "in", `(${result.prices.map((p) => p.id).join(",")})`);
    if (retire.error) throw new Error(`db ${retire.error.code}`);
    outcome = `ok-${result.created.length}-${result.archived.length}`;
  } catch (e) {
    const code = e instanceof PaddleError ? `paddle ${e.status} ${e.code}` : e instanceof Error ? e.message : "unknown";
    console.error(`price sync failed: ${code}`);
    outcome = `error-${encodeURIComponent(code)}`;
  }
  redirect(`/admin?sync=${outcome}#suscripciones`);
}
