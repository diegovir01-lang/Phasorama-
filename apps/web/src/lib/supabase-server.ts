import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { InsertRow } from "./waitlist";

/**
 * The server's own Supabase client, with the secret key (ADR-021): it acts as service_role, so it is created
 * only on the server and only when both variables are set (Production; previews have no database on purpose).
 */
export function waitlistInsert(): InsertRow | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  return async (row) => {
    const { error } = await client.from("waitlist").insert(row);
    if (!error) return "inserted";
    if (error.code === "23505") return "duplicate";
    // The code only: the message could echo the email.
    console.error(`waitlist insert failed: ${error.code}`);
    return "failed";
  };
}
