import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "@fontsource/dm-mono/400.css";
import "@fontsource/unbounded/600.css";
import "../globals.css";

import type { Metadata } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import Script from "next/script";
import type { ReactNode } from "react";
import { routing } from "@/i18n/routing";
import { ANALYTICS_DOMAIN, ANALYTICS_SCRIPT, analyticsWebsiteId } from "@/lib/analytics";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://phasorama.site";
const ANALYTICS_ID = analyticsWebsiteId({
  NEXT_PUBLIC_ANALYTICS_WEBSITE_ID: process.env.NEXT_PUBLIC_ANALYTICS_WEBSITE_ID,
  VERCEL_ENV: process.env.VERCEL_ENV,
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    metadataBase: new URL(SITE_URL),
    title: t("title"),
    description: t("description"),
    alternates: {
      canonical: `/${locale}`,
      languages: { en: "/en", es: "/es", "x-default": "/en" },
    },
    // Placeholder page: kept out of search results until the real landing page launches (roadmap week 3).
    robots: { index: false, follow: false },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <html lang={locale}>
      <body className="min-h-dvh">
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
        {ANALYTICS_ID && <Script src={ANALYTICS_SCRIPT} data-website-id={ANALYTICS_ID} data-domains={ANALYTICS_DOMAIN} strategy="afterInteractive" />}
      </body>
    </html>
  );
}
