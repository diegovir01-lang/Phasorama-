import type { Metadata } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { PricingTable } from "@/components/billing/PricingTable";
import { SandboxNote } from "@/components/billing/SandboxNote";
import { Shell } from "@/components/Shell";
import { getPathname, Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { keyFits, paddleEnvironment } from "@/lib/billing/mode";
import { yearlySavingsPercent } from "@/lib/billing/plans";
import { billingHere, readAccount, readPrices } from "@/lib/billing/server";
import { robotsFor, SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";
type Params = Promise<{ locale: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "pricing" });
  const { mode } = await billingHere();
  return { title: `${t("title")} · Phasorama`, description: t("description"), robots: mode === "public" || mode === "preview" ? robotsFor(process.env.VERCEL_ENV) : { index: false, follow: false } };
}

/**
 * Plans and prices (ADR-027). Exists only while pricing is visible to this visitor; a 404 otherwise. In
 * "preview" (ADR-029) everyone sees it, but only the owner can sign in and pay.
 */
export default async function PricingPage({ params }: { params: Params }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const { visible, accounts, pricing } = await billingHere();
  if (!pricing) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("pricing");
  const [account, prices, messages] = await Promise.all([accounts ? readAccount() : null, readPrices(), getMessages()]);

  const token = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN;
  const environment = paddleEnvironment(process.env);
  const checkout =
    visible && account?.email && keyFits(token, environment)
      ? {
          token,
          environment,
          email: account.email,
          userId: account.userId,
          locale,
          successUrl: `${SITE_URL}${getPathname({ locale, href: "/account" })}?checkout=success`,
        }
      : null;

  return (
    <Shell locale={locale} switchHref="/pricing" width="max-w-5xl">
      <SandboxNote />
      <h1 className="text-center font-display text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">{t("title")}</h1>
      <p className="mx-auto mt-4 max-w-2xl text-center text-lg leading-relaxed">{t("lead")}</p>
      <div className="mt-10">
        <NextIntlClientProvider messages={{ pricing: messages.pricing }}>
          <PricingTable prices={prices} savings={yearlySavingsPercent()} decimal={locale === "es" ? "," : "."} viewer={!visible ? "preview" : account ? account.plan : "signed-out"} checkout={checkout} />
        </NextIntlClientProvider>
      </div>
      <div className="mx-auto mt-10 max-w-2xl space-y-2 text-center text-sm text-muted">
        <p>{t("fineprint")}</p>
        <p>{t("merchant")}</p>
        <p className="flex flex-wrap justify-center gap-x-4 gap-y-1">
          <Link href="/terms" className="underline underline-offset-2 hover:text-primary">
            {t("termsLink")}
          </Link>
          <Link href="/refunds" className="underline underline-offset-2 hover:text-primary">
            {t("refundsLink")}
          </Link>
          <Link href="/privacy" className="underline underline-offset-2 hover:text-primary">
            {t("privacyLink")}
          </Link>
        </p>
      </div>
    </Shell>
  );
}
