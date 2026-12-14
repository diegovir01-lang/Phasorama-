import type { MDXComponents, MDXContent } from "mdx/types";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Shell } from "@/components/Shell";
import { getPathname, Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { CONSENT_VERSION, CONTROLLER, TERMS_VERSION, type Controller } from "@/lib/legal";
import { robotsFor } from "@/lib/site";

export type LegalHref = "/terms" | "/refunds";
export type LegalText = Record<AppLocale, () => Promise<{ default: MDXContent }>>;

export async function legalMetadata(locale: AppLocale, href: LegalHref, namespace: "terms" | "refunds"): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace });
  const path = (l: AppLocale) => getPathname({ locale: l, href });
  return {
    title: `${t("title")} · Phasorama`,
    description: t("description"),
    alternates: { canonical: path(locale), languages: { en: path("en"), es: path("es"), "x-default": path("en") } },
    robots: robotsFor(process.env.VERCEL_ENV),
  };
}

/** The pieces the legal texts may use: the controller's details, the versions, links between the texts. */
export function legalComponents(locale: AppLocale): MDXComponents {
  const pending = locale === "es" ? "[pendiente]" : "[pending]";
  const link = "font-bold text-primary underline underline-offset-2";
  return {
    Controller: ({ field }: { field: keyof Controller }) =>
      CONTROLLER?.[field] ? <span>{CONTROLLER[field]}</span> : <mark className="bg-accent/20 px-1 text-ink">{pending}</mark>,
    ConsentVersion: () => <span className="font-mono">{CONSENT_VERSION}</span>,
    TermsVersion: () => <span className="font-mono">{TERMS_VERSION}</span>,
    TermsLink: ({ children }: { children?: React.ReactNode }) => (
      <Link href="/terms" className={link}>
        {children}
      </Link>
    ),
    RefundsLink: ({ children }: { children?: React.ReactNode }) => (
      <Link href="/refunds" className={link}>
        {children}
      </Link>
    ),
    PrivacyLink: ({ children }: { children?: React.ReactNode }) => (
      <Link href="/privacy" className={link}>
        {children}
      </Link>
    ),
  };
}

/** A legal text's page: the draft banner until approved, the title, the MDX. */
export async function LegalPage({ locale, href, namespace, text, approved }: { locale: AppLocale; href: LegalHref; namespace: "terms" | "refunds"; text: LegalText; approved: boolean }) {
  const t = await getTranslations(namespace);
  const { default: Text } = await text[locale]();
  return (
    <Shell locale={locale} switchHref={href}>
      {!approved && <p className="mb-6 rounded-xl border border-accent p-3 text-sm font-bold">{t("draft")}</p>}
      <h1 className="font-display text-3xl leading-tight font-semibold tracking-tight">{t("title")}</h1>
      <article className="mt-6">
        <Text components={legalComponents(locale)} />
      </article>
    </Shell>
  );
}
