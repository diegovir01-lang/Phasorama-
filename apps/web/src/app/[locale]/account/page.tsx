import type { Metadata } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { SandboxNote } from "@/components/billing/SandboxNote";
import { SignInForm } from "@/components/billing/SignInForm";
import { Shell } from "@/components/Shell";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { billingHere, readAccount } from "@/lib/billing/server";
import { openPortal, signOut } from "./actions";

export const dynamic = "force-dynamic";
type Params = Promise<{ locale: string }>;
type Search = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "account" });
  return { title: `${t("title")} · Phasorama`, description: t("description"), robots: { index: false, follow: false } };
}

const STATUSES = ["trialing", "active", "past_due", "paused", "canceled", "expired"] as const;

/** Sign in, see the plan, open Paddle's portal, sign out (ADR-027). A 404 while billing is not visible here. */
export default async function AccountPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const { accounts } = await billingHere();
  if (!accounts) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("account");
  const search = await searchParams;
  const account = await readAccount();
  const date = (iso: string) => new Intl.DateTimeFormat(locale === "es" ? "es-CO" : "en-US", { dateStyle: "long", timeZone: "UTC" }).format(new Date(iso));

  if (!account) {
    const messages = await getMessages();
    return (
      <Shell locale={locale} switchHref="/account">
        <SandboxNote />
        <h1 className="font-display text-3xl leading-tight font-semibold tracking-tight">{t("title")}</h1>
        <div className="mt-8">
          <NextIntlClientProvider messages={{ account: { signIn: messages.account.signIn } }}>
            <SignInForm failed={search.signin === "failed"} />
          </NextIntlClientProvider>
        </div>
      </Shell>
    );
  }

  const sub = account.subscription;
  const status = sub && (STATUSES as readonly string[]).includes(sub.status) ? (sub.status as (typeof STATUSES)[number]) : null;
  const notice =
    search.checkout === "success" ? { role: "status", text: t(account.plan === "pro" ? "welcomePro" : "welcome") } : search.portal === "unavailable" ? { role: "alert", text: t("portalUnavailable") } : search.portal === "failed" ? { role: "alert", text: t("portalFailed") } : null;

  return (
    <Shell locale={locale} switchHref="/account">
      <SandboxNote />
      <h1 className="font-display text-3xl leading-tight font-semibold tracking-tight">{t("title")}</h1>
      {account.email && <p className="mt-2 text-muted">{t("signedInAs", { email: account.email })}</p>}
      {notice && (
        <p role={notice.role} className="mt-6 rounded-xl border border-primary bg-surface p-4 leading-relaxed">
          {notice.text}
        </p>
      )}

      <section aria-labelledby="plan" className="mt-8 rounded-2xl border border-border bg-surface p-6">
        <h2 id="plan" className="text-sm font-bold tracking-wider text-muted uppercase">
          {t("planHeading")}
        </h2>
        <p className="mt-2 font-display text-3xl font-semibold">{t(`plan.${account.plan}`)}</p>
        {sub && status && (
          <div className="mt-4 space-y-1 leading-relaxed">
            <p>
              {sub.interval ? `${t(`interval.${sub.interval}`)} · ` : ""}
              {t(`status.${status}`)}
            </p>
            {sub.periodEnd && (status === "active" || status === "trialing") && <p>{sub.cancelAtPeriodEnd ? t("ends", { date: date(sub.periodEnd) }) : t("renews", { date: date(sub.periodEnd) })}</p>}
          </div>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-4">
          {sub?.customerId && status !== "canceled" && (
            <form action={openPortal}>
              <input type="hidden" name="locale" value={locale} />
              <button className="rounded-full bg-primary px-5 py-2.5 font-bold text-on-primary hover:opacity-90">{t("manage")}</button>
            </form>
          )}
          {account.plan === "free" && (
            <Link href="/pricing" className="rounded-full border border-primary px-5 py-2.5 font-bold text-primary">
              {t("upgrade")}
            </Link>
          )}
        </div>
        {sub?.customerId && status !== "canceled" && <p className="mt-3 text-sm text-muted">{t("manageHelp")}</p>}
      </section>

      <form action={signOut} className="mt-8">
        <input type="hidden" name="locale" value={locale} />
        <button className="rounded-full border border-border px-4 py-2 text-sm hover:border-primary hover:text-primary">{t("signOut")}</button>
      </form>
    </Shell>
  );
}
