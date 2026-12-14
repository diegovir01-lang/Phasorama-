import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

/**
 * Supabase as the signed-in visitor (ADR-027): the publishable key plus the visitor's session cookies, so
 * row-level security answers for them. Server components cannot write cookies; a token refreshed there is
 * kept for that render only, and the proxy writes refreshed cookies on the next request.
 */
export async function userClient(): Promise<SupabaseClient | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  const jar = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) jar.set(name, value, options);
        } catch {
          // Called from a server component: cookies are read-only there.
        }
      },
    },
  });
}
