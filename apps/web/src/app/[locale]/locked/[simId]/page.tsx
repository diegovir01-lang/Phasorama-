import { registry, type SimId } from "@phasorama/sims";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Shell } from "@/components/Shell";
import { SIM_PAGES } from "@/content/sim-pages";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { isProSim } from "@/lib/billing/plans";

type Params = Promise<{ locale: string; simId: string }>;
export const dynamicParams = false;

export function generateStaticParams() {
  return SIM_PAGES.filter((p) => isProSim(p.simId)).map((p) => ({ simId: p.simId }));
}

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * What a visitor without Pro sees at a Pro simulation's address (ADR-027). The proxy serves it in place of
 * the simulation; it is never linked, and the address in the browser stays the simulation's.
 */
export default async function LockedPage({ params }: { params: Params }) {
  const { locale, simId } = await params;
  const page = SIM_PAGES.find((p) => p.simId === simId);
  if (!hasLocale(routing.locales, locale) || !page || !isProSim(page.simId)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations();
  const title = t(`sims.${page.simId}.title`);
  const free = SIM_PAGES.filter((p) => !isProSim(p.simId));
  const slug = (id: SimId) => registry[id].meta.slug;

  return (
    <Shell locale={locale} switchHref={{ pathname: "/simulations/[slug]", params: { slug: slug(page.simId)[locale === "es" ? "en" : "es"] } }}>
      <p className="font-mono text-xs tracking-wider text-muted uppercase">{t(`labs.${page.lab}.title`)}</p>
      <h1 className="mt-3 font-display text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">{t("locked.title", { sim: title })}</h1>
      <p className="mt-4 text-lg leading-relaxed">{t(`sims.${page.simId}.page.lead`)}</p>
      <p className="mt-4 leading-relaxed">{t("locked.lead")}</p>
      <div className="mt-8 flex flex-wrap gap-4">
        <Link href="/pricing" className="rounded-full bg-primary px-5 py-2.5 font-bold text-on-primary hover:opacity-90">
          {t("locked.pricing")}
        </Link>
        <Link href="/account" className="rounded-full border border-primary px-5 py-2.5 font-bold text-primary">
          {t("locked.signIn")}
        </Link>
      </div>
      <h2 className="mt-12 text-sm font-bold tracking-wider text-muted uppercase">{t("locked.free")}</h2>
      <ul className="mt-3 grid gap-2">
        {free.map((p) => (
          <li key={p.simId}>
            <Link href={{ pathname: "/simulations/[slug]", params: { slug: slug(p.simId)[locale] } }} className="font-bold text-primary underline-offset-4 hover:underline">
              {t(`sims.${p.simId}.title`)} →
            </Link>
          </li>
        ))}
      </ul>
    </Shell>
  );
}
