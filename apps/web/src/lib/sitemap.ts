import type { MetadataRoute } from "next";
import { routing, type AppLocale } from "../i18n/routing";
import { learnPages } from "./learn/catalog";
import { SITE_URL } from "./site";

type Pathname = keyof typeof routing.pathnames;

/**
 * A page's path in one language, read from the same localized-pathname table the router uses (next-intl's
 * getPathname needs Next's runtime, which the tests do not load). "/" is the language's home, /en or /es.
 */
export function localPath(locale: AppLocale, pathname: Pathname): string {
  const entry = routing.pathnames[pathname];
  const path = typeof entry === "string" ? entry : entry[locale];
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}

/**
 * Every public page, once per language, each entry naming its translations (hreflang) and the English page
 * as x-default. Learning pages are listed when anyone can read them: Pro lessons answer visitors without Pro
 * with the locked page, which has nothing to index. No lastModified: the site has no honest per-page date.
 */
export function sitemapEntries(includePrivacy: boolean): MetadataRoute.Sitemap {
  const pages: ((locale: AppLocale) => string)[] = [
    (locale) => localPath(locale, "/"),
    ...learnPages()
      .filter((p) => p.free)
      .map((p) => p.path),
    ...(includePrivacy ? [(locale: AppLocale) => localPath(locale, "/privacy")] : []),
  ];
  return pages.flatMap((path) => {
    const url = (locale: AppLocale) => SITE_URL + path(locale);
    const languages = { en: url("en"), es: url("es"), "x-default": url("en") };
    return routing.locales.map((locale) => ({ url: url(locale), alternates: { languages } }));
  });
}
