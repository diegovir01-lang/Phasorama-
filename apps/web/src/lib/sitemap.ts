import type { MetadataRoute } from "next";
import { registry } from "@phasorama/sims";
import { SIM_PAGES } from "../content/sim-pages";
import { routing, type AppLocale } from "../i18n/routing";
import { SITE_URL } from "./site";

type Pathname = keyof typeof routing.pathnames;

/**
 * A page's path in one language, read from the same localized-pathname table the router uses (next-intl's
 * getPathname needs Next's runtime, which the tests do not load). "/" is the language's home, /en or /es.
 */
export function localPath(locale: AppLocale, pathname: Pathname, slug?: string): string {
  const entry = routing.pathnames[pathname];
  const pattern = typeof entry === "string" ? entry : entry[locale];
  const path = slug === undefined ? pattern : pattern.replace("[slug]", encodeURIComponent(slug));
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}

/**
 * Every public page, once per language, each entry naming its translations (hreflang) and the English page
 * as x-default. No lastModified: the site has no honest per-page date to give.
 */
export function sitemapEntries(includePrivacy: boolean): MetadataRoute.Sitemap {
  const pages: ((locale: AppLocale) => string)[] = [
    (locale) => localPath(locale, "/"),
    ...SIM_PAGES.map((page) => (locale: AppLocale) => localPath(locale, "/simulations/[slug]", registry[page.simId].meta.slug[locale])),
    ...(includePrivacy ? [(locale: AppLocale) => localPath(locale, "/privacy")] : []),
  ];
  return pages.flatMap((path) => {
    const url = (locale: AppLocale) => SITE_URL + path(locale);
    const languages = { en: url("en"), es: url("es"), "x-default": url("en") };
    return routing.locales.map((locale) => ({ url: url(locale), alternates: { languages } }));
  });
}
