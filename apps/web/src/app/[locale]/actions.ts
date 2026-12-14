"use server";

import { legalLive } from "@/lib/legal";
import { waitlistInsert } from "@/lib/supabase-server";
import { submitWaitlist, type WaitlistState } from "@/lib/waitlist";

export async function joinWaitlist(_previous: WaitlistState, form: FormData): Promise<WaitlistState> {
  return submitWaitlist(form, { live: legalLive(process.env.VERCEL_ENV), insert: waitlistInsert(), now: Date.now() });
}
