"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getPathname } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { linkOrigin } from "@/lib/auth-links";
import { submitSignIn, type SignInState } from "@/lib/billing/account";
import { paddleEnvironment } from "@/lib/billing/mode";
import { PaddleError, paddleRequest, portalUrl } from "@/lib/billing/paddle-api";
import { billingHere, readAccount } from "@/lib/billing/server";
import { SITE_URL } from "@/lib/site";
import { userClient } from "@/lib/supabase-user";

const accountPath = (locale: AppLocale) => getPathname({ locale, href: "/account" });
const localeOf = (form: FormData): AppLocale => (form.get("locale") === "es" ? "es" : "en");

/** Sends the sign-in link. Supabase answers alike for new and existing emails, so nothing reveals which is which. */
export async function sendSignInLink(_previous: SignInState, form: FormData): Promise<SignInState> {
  const { accounts } = await billingHere();
  const supabase = await userClient();
  const origin = linkOrigin((await headers()).get("origin"), SITE_URL);
  return submitSignIn(form, {
    visible: accounts,
    send: supabase
      ? async ({ email, locale, metadata }) => {
          const { error } = await supabase.auth.signInWithOtp({
            email,
            options: { emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(accountPath(locale))}`, data: metadata, shouldCreateUser: true },
          });
          if (!error) return "sent";
          console.warn(`sign-in link failed: ${error.code ?? error.status}`);
          return error.status === 429 ? "rate" : "error";
        }
      : null,
  });
}

export async function signOut(form: FormData): Promise<void> {
  const supabase = await userClient();
  await supabase?.auth.signOut();
  redirect(accountPath(localeOf(form)));
}

/** Opens Paddle's customer portal for the visitor's subscription: cancel, switch monthly/yearly, change card. */
export async function openPortal(form: FormData): Promise<void> {
  const back = accountPath(localeOf(form));
  const { visible } = await billingHere();
  const subscription = visible ? (await readAccount())?.subscription : null;
  const key = process.env.PADDLE_API_KEY;
  if (!subscription?.customerId || !key) redirect(`${back}?portal=unavailable`);
  let url: string;
  try {
    url = await portalUrl(paddleRequest(key, paddleEnvironment(process.env)), subscription.customerId, subscription.subscriptionId);
  } catch (e) {
    console.error(`portal session failed: ${e instanceof PaddleError ? e.message : "unknown"}`);
    redirect(`${back}?portal=failed`);
  }
  redirect(url);
}
