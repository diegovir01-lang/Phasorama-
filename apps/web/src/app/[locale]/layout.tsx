import "../site-fonts.css";
import "../globals.css";

import type { Metadata } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import Script from "next/script";
import type { ReactNode } from "react";
import { preload } from "react-dom";
import { routing } from "@/i18n/routing";
import { ANALYTICS_DOMAIN, ANALYTICS_SCRIPT, analyticsWebsiteId } from "@/lib/analytics";
import { robotsFor, SITE_URL } from "@/lib/site";
import { SITE_FONT_DIR, SITE_FONTS } from "@/lib/site-fonts";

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
    robots: robotsFor(process.env.VERCEL_ENV),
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
  // The text's fonts arrive with the page instead of after it, so no paragraph rewraps (site-fonts.ts).
  for (const { file } of SITE_FONTS.filter((f) => f.preload)) preload(`${SITE_FONT_DIR}/${file}`, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  // The browser gets only the texts its interactive parts use; everything else is rendered on the server.
  // Pages with their own client texts (pricing, account) add them with a provider of their own.
  const messages = await getMessages();
  const client = { player: messages.player, sims: messages.sims, learnUi: messages.learnUi };

  return (
    <html lang={locale}>
      <body className="min-h-dvh">
        <NextIntlClientProvider messages={client}>{children}</NextIntlClientProvider>
        {ANALYTICS_ID && <Script src={ANALYTICS_SCRIPT} data-website-id={ANALYTICS_ID} data-domains={ANALYTICS_DOMAIN} strategy="afterInteractive" />}
      </body>
    </html>
  );
}
