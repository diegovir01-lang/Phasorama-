import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth-links";
import { userClient } from "@/lib/supabase-user";

export const dynamic = "force-dynamic";

/**
 * The sign-in email's link lands here (ADR-027) with a one-time code; exchanging it sets the session cookies.
 * The exchange needs the code verifier stored when the link was requested, so the link works in the browser
 * that asked for it.
 */
export async function GET(request: NextRequest): Promise<Response> {
  const url = request.nextUrl;
  const next = safeNext(url.searchParams.get("next"));
  const code = url.searchParams.get("code");
  const supabase = await userClient();
  if (code && supabase) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
    console.warn(`sign-in link exchange failed: ${error.code ?? error.status}`);
  }
  return NextResponse.redirect(new URL(`${next}?signin=failed`, url.origin));
}
