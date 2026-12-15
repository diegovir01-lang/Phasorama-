import "katex/dist/katex.min.css";

import { parseRunConfig, type AnySimModule } from "@phasorama/sim-core";
import { registry } from "@phasorama/sims";
import type { MDXComponents } from "mdx/types";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { AccountSlot } from "@/components/billing/AccountSlot";
import { BillingNav } from "@/components/billing/BillingNav";
import { Mark } from "@/components/Mark";
import { SimPlayer } from "@/components/sim/SimPlayer";
import { robotsFor } from "@/lib/site";
import { ARTICLES } from "@/content/articles";
import { SIM_PAGES, type SimPage } from "@/content/sim-pages";
import { getPathname, Link } from "@/i18n/navigation";
import { routing, type AppLocale } from "@/i18n/routing";

type Params = Promise<{ locale: string; slug: string }>;

// Only the simulations listed in SIM_PAGES have pages; every other slug is a 404.
export const dynamicParams = false;

export function generateStaticParams({ params }: { params: { locale: string } }) {
  const locale = params.locale as AppLocale;
  return SIM_PAGES.map((p) => ({ slug: registry[p.simId].meta.slug[locale] }));
}

function pageFor(locale: string, slug: string): { page: SimPage; locale: AppLocale } | undefined {
  if (!hasLocale(routing.locales, locale)) return undefined;
  const page = SIM_PAGES.find((p) => registry[p.simId].meta.slug[locale] === slug);
  return page && { page, locale };
}

const pathFor = (page: SimPage, locale: AppLocale) =>
  getPathname({ locale, href: { pathname: "/simulations/[slug]", params: { slug: registry[page.simId].meta.slug[locale] } } });

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const found = pageFor(raw, slug);
  if (!found) return {};
  const { page, locale } = found;
  const t = await getTranslations({ locale });
  return {
    title: `${t(`sims.${page.simId}.title`)} · Phasorama`,
    description: t(`sims.${page.simId}.page.description`),
    alternates: {
      canonical: pathFor(page, locale),
      languages: { en: pathFor(page, "en"), es: pathFor(page, "es"), "x-default": pathFor(page, "en") },
    },
    robots: robotsFor(process.env.VERCEL_ENV),
  };
}

/**
 * A simulation's public page: the full player (presets, starting state, parameters, layers) and its article.
 * The article is MDX with KaTeX rendered at build time; its numbers come from SimPage.values, so a changed
 * model or preset cannot leave a stale number in the text.
 */
export default async function SimulationPage({ params }: { params: Params }) {
  const { locale: raw, slug } = await params;
  const found = pageFor(raw, slug);
  const article = found && ARTICLES[found.page.simId]?.[found.locale];
  if (!found || !article) notFound();
  const { page, locale } = found;
  setRequestLocale(locale);

  const t = await getTranslations();
  const mod: AnySimModule = registry[page.simId];
  const other: AppLocale = locale === "es" ? "en" : "es";
  const decimal = locale === "es" ? "," : ".";
  const { default: Article } = await article();

  // The text the canvas carries as its label, rendered on the server too: it stands in for the canvas until
  // the first frame is painted, and without JavaScript.
  const preset = mod.presets[page.preset];
  if (!preset) throw new Error(`${page.simId}: no preset ${page.preset}`);
  const run = mod.simulate(
    parseRunConfig(mod, { simId: mod.id, simVersion: mod.version, seed: 0, ...preset, params: { ...mod.defaults, ...preset.params } }),
  );
  const standIn = t(`sims.${page.simId}.describe`, mod.describe?.(run, { decimal, digits: 2 }) ?? {});

  const values = page.values(decimal);
  const components: MDXComponents = {
    Value: ({ of }: { of: string }) => {
      const value = values[of];
      if (value === undefined) throw new Error(`${page.simId} article: no value named "${of}"`);
      return <span className="whitespace-nowrap tabular-nums">{value}</span>;
    },
    Preset: ({ name }: { name: string }) => <strong className="font-bold">{t(`sims.${page.simId}.presets.${name}`)}</strong>,
    Checks: ({ children }: { children?: ReactNode }) => (
      <aside className="mt-12 rounded-2xl border border-border bg-surface p-6 [&>h2:first-child]:mt-0">{children}</aside>
    ),
  };

  const title = t(`sims.${page.simId}.title`);
  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-5 sm:px-8">
      <header className="flex items-center justify-between py-6">
        <Link href="/" className="flex items-center gap-2 sm:gap-3 rounded-lg text-primary">
          <Mark className="h-8 w-8 shrink-0 sm:h-9 sm:w-9" />
          <span className="font-display text-lg font-semibold tracking-tight text-ink max-[359px]:sr-only sm:text-xl">Phasorama</span>
        </Link>
        <div className="flex items-center gap-2 sm:gap-5">
        <BillingNav />
        <Link
          href={{ pathname: "/simulations/[slug]", params: { slug: mod.meta.slug[other] } }}
          locale={other}
          hrefLang={other}
          aria-label={t("nav.switchLocaleLabel")}
          className="rounded-full border border-border px-3 py-2 sm:px-4 text-sm text-ink hover:border-primary hover:text-primary"
        >
          <span className="sm:hidden">{t("nav.switchLocaleShort")}</span>
          <span className="hidden sm:inline">{t("nav.switchLocale")}</span>
        </Link>
        <AccountSlot />
        </div>
      </header>

      <main className="flex-1 pb-16">
        <nav aria-label={t("simPage.breadcrumb")}>
          <ol className="flex flex-wrap items-center gap-2 font-mono text-xs tracking-wider text-muted uppercase">
            <li>
              <Link href="/" className="hover:text-primary">
                {t("simPage.home")}
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>{t(`labs.${page.lab}.title`)}</li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-ink">
              {title}
            </li>
          </ol>
        </nav>
        <h1 className="mt-4 font-display text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">{title}</h1>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed">{t(`sims.${page.simId}.page.lead`)}</p>

        <section aria-label={t("simPage.simulation")} className="mt-8">
          <SimPlayer simId={page.simId} preset={page.preset} presets={page.presets} full aspect="aspect-[3/4] sm:aspect-[4/3] lg:aspect-[16/9]">
            <div className="grid h-full place-items-center p-6">
              <p className="max-w-prose text-sm leading-relaxed text-muted">{standIn}</p>
            </div>
          </SimPlayer>
        </section>

        <article className="mt-6 max-w-3xl">
          <Article components={components} />
        </article>
      </main>

      <footer className="border-t border-border py-6 text-sm text-muted">{t("footer.rights")}</footer>
    </div>
  );
}
