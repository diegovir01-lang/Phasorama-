import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { LegalPage, legalMetadata, type LegalText } from "@/components/LegalPage";
import { routing } from "@/i18n/routing";
import { BILLING_LEGAL_APPROVED, billingLegalLive } from "@/lib/legal";

const TEXT: LegalText = {
  en: () => import("../../../../../../content/legal/terms/en.mdx"),
  es: () => import("../../../../../../content/legal/terms/es.mdx"),
};
type Params = Promise<{ locale: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  return hasLocale(routing.locales, locale) ? legalMetadata(locale, "/terms", "terms") : {};
}

/** Terms of service (ADR-027). Until the owner approves them, production answers 404; previews show the draft. */
export default async function TermsPage({ params }: { params: Params }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale) || !billingLegalLive(process.env.VERCEL_ENV)) notFound();
  setRequestLocale(locale);
  return <LegalPage locale={locale} href="/terms" namespace="terms" text={TEXT} approved={BILLING_LEGAL_APPROVED} />;
}
