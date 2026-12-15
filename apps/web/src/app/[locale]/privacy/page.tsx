import type { MDXComponents, MDXContent } from "mdx/types";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { AccountSlot } from "@/components/billing/AccountSlot";
import { Mark } from "@/components/Mark";
import { getPathname, Link } from "@/i18n/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import { robotsFor } from "@/lib/site";
import { legalComponents } from "@/components/LegalPage";
import { billingLegalLive, LEGAL_APPROVED, legalLive } from "@/lib/legal";

const NOTICE: Record<AppLocale, () => Promise<{ default: MDXContent }>> = {
  en: () => import("../../../../../../content/legal/privacy/en.mdx"),
  es: () => import("../../../../../../content/legal/privacy/es.mdx"),
};

type Params = Promise<{ locale: string }>;
const pathFor = (locale: AppLocale) => getPathname({ locale, href: "/privacy" });

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "privacy" });
  return {
    title: `${t("title")} · Phasorama`,
    description: t("description"),
    alternates: { canonical: pathFor(locale), languages: { en: pathFor("en"), es: pathFor("es"), "x-default": pathFor("en") } },
    robots: robotsFor(process.env.VERCEL_ENV),
  };
}

/** The privacy notice (ADR-023). Until the owner approves it, production answers 404; previews show the draft. */
export default async function PrivacyPage({ params }: { params: Params }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale) || !legalLive(process.env.VERCEL_ENV)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations();
  const { default: Notice } = await NOTICE[locale]();
  // The section on accounts and payments (ADR-027) appears with the terms, once the owner approves them.
  const components: MDXComponents = {
    ...legalComponents(locale),
    Accounts: ({ children }: { children?: ReactNode }) => (billingLegalLive(process.env.VERCEL_ENV) ? <>{children}</> : null),
  };
  const other: AppLocale = locale === "es" ? "en" : "es";
  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-5 sm:px-8">
      <header className="flex items-center justify-between py-6">
        <Link href="/" className="flex items-center gap-2 sm:gap-3 rounded-lg text-primary">
          <Mark className="h-8 w-8 shrink-0 sm:h-9 sm:w-9" />
          <span className="font-display text-lg font-semibold tracking-tight text-ink max-[359px]:sr-only sm:text-xl">Phasorama</span>
        </Link>
        <div className="flex items-center gap-1 min-[400px]:gap-2 sm:gap-5">
          <Link href="/privacy" locale={other} hrefLang={other} aria-label={t("nav.switchLocaleLabel")} className="rounded-full border border-border px-3 py-2 sm:px-4 text-sm text-ink hover:border-primary hover:text-primary">
            <span className="sm:hidden">{t("nav.switchLocaleShort")}</span>
          <span className="hidden sm:inline">{t("nav.switchLocale")}</span>
          </Link>
          <AccountSlot />
        </div>
      </header>
      <main className="flex-1 pb-16">
        {!LEGAL_APPROVED && <p className="mb-6 rounded-xl border border-accent p-3 text-sm font-bold">{t("privacy.draft")}</p>}
        <h1 className="font-display text-3xl leading-tight font-semibold tracking-tight">{t("privacy.title")}</h1>
        <article className="mt-6">
          <Notice components={components} />
        </article>
      </main>
    </div>
  );
}
