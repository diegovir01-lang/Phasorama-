/**
 * Where the site lives and whether search engines may index it (ADR-024).
 *
 * The canonical host is www.phasorama.site: phasorama.site redirects there, and a canonical link must point
 * at the page that answers, not at a redirect. Only the production deployment is indexable; previews and
 * local builds tell crawlers to stay away, so a preview can never compete with the real page.
 */
import type { MetadataRoute } from "next";

export const SITE_URL = "https://www.phasorama.site";

export type Robots = { index: boolean; follow: boolean };

export function indexable(vercelEnv: string | undefined): boolean {
  return vercelEnv === "production";
}

export function robotsFor(vercelEnv: string | undefined): Robots {
  const open = indexable(vercelEnv);
  return { index: open, follow: open };
}

export function robotsTxt(vercelEnv: string | undefined): MetadataRoute.Robots {
  return indexable(vercelEnv)
    ? { rules: { userAgent: "*", allow: "/" }, sitemap: `${SITE_URL}/sitemap.xml`, host: SITE_URL }
    : { rules: { userAgent: "*", disallow: "/" } };
}
