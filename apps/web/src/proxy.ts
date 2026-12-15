import { createServerClient, type CookieOptions } from "@supabase/ssr";
import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import { isOwnerPreview, OWNER_COOKIE } from "./lib/admin-auth";
import { legacyRedirect, lockedPath, proLessonAt } from "./lib/billing/gate";
import { billingMode, billingVisible } from "./lib/billing/mode";
import { currentPlan } from "./lib/billing/plan-query";

// Sends "/" to /en or /es (Accept-Language on the first visit, then the NEXT_LOCALE cookie).
const intl = createMiddleware(routing);

/**
 * Every page request passes here. With billing off (the default) it only picks the language. With billing
 * on (ADR-027) it also keeps a signed-in visitor's Supabase session fresh, and serves the "this is Pro" page
 * in place of a Pro lesson to anyone without Pro. That check happens on every request, before any cache.
 */
export default async function proxy(request: NextRequest) {
  // The simulation pages became laboratories inside units (ADR-030): their old addresses move for good.
  const moved = legacyRedirect(request.nextUrl.pathname);
  if (moved) return NextResponse.redirect(new URL(moved, request.url), 308);

  const mode = billingMode(process.env);
  if (mode === "off") return intl(request);

  const owner = isOwnerPreview(request.cookies.get(OWNER_COOKIE)?.value, process.env.ADMIN_PASSWORD, Date.now());
  const pro = billingVisible(mode, owner) ? proLessonAt(request.nextUrl.pathname) : null;
  const signedIn = request.cookies.getAll().some((c) => c.name.startsWith("sb-"));
  if (!pro && !signedIn) return intl(request);

  const refreshed: { name: string; value: string; options: CookieOptions }[] = [];
  let refreshHeaders: Record<string, string> = {};
  let plan = "free";
  if (signedIn) {
    const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list, headers) => {
          refreshed.push(...list);
          refreshHeaders = { ...refreshHeaders, ...headers };
        },
      },
    });
    // Verifies the session, refreshing it when the access token has expired.
    const { data } = await supabase.auth.getClaims();
    if (pro && data?.claims) {
      plan = await currentPlan(supabase);
    }
  }

  const response = pro && plan !== "pro" ? NextResponse.rewrite(new URL(lockedPath(pro.locale, pro.unitId), request.url)) : intl(request);
  if (pro) response.headers.set("Cache-Control", "private, no-store");
  for (const { name, value, options } of refreshed) response.cookies.set(name, value, options);
  for (const [key, value] of Object.entries(refreshHeaders)) response.headers.set(key, value);
  return response;
}

export const config = {
  // Not the API, Next's files, the owner's panel (ADR-026), the sign-in callback, or files with an extension.
  matcher: "/((?!api|_next|_vercel|admin|auth|.*\\..*).*)",
};
