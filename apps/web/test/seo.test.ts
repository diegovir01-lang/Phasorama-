import { describe, expect, it } from "vitest";
import { SIM_PAGES } from "../src/content/sim-pages";
import { robotsFor, robotsTxt, SITE_URL } from "../src/lib/site";
import { sitemapEntries } from "../src/lib/sitemap";

describe("search engines", () => {
  it("index production only", () => {
    expect(robotsFor("production")).toEqual({ index: true, follow: true });
    for (const env of ["preview", "development", undefined]) expect(robotsFor(env), String(env)).toEqual({ index: false, follow: false });
    expect(robotsTxt("production")).toEqual({ rules: { userAgent: "*", allow: "/" }, sitemap: "https://www.phasorama.site/sitemap.xml", host: SITE_URL });
    expect(robotsTxt("preview")).toEqual({ rules: { userAgent: "*", disallow: "/" } });
  });

  it("list every public page in both languages, on the canonical host, with its translations", () => {
    const entries = sitemapEntries(true);
    const urls = entries.map((e) => e.url);
    expect(urls).toHaveLength(2 * (2 + SIM_PAGES.length));
    expect(new Set(urls).size).toBe(urls.length);
    for (const u of urls) expect(u.startsWith("https://www.phasorama.site/")).toBe(true);
    expect(urls).toEqual(expect.arrayContaining([
      "https://www.phasorama.site/en",
      "https://www.phasorama.site/es",
      "https://www.phasorama.site/en/simulations/pendulum",
      "https://www.phasorama.site/es/simulaciones/pendulo",
      "https://www.phasorama.site/en/simulations/taylor-polynomials",
      "https://www.phasorama.site/es/simulaciones/polinomios-de-taylor",
      "https://www.phasorama.site/en/privacy",
      "https://www.phasorama.site/es/privacidad",
    ]));
    for (const e of entries) {
      const langs = e.alternates!.languages!;
      expect(Object.values(langs)).toContain(e.url);
      expect(langs["x-default"]).toBe(langs.en);
      expect(e).not.toHaveProperty("lastModified");
    }
  });

  it("leave the privacy notice out while it is not published", () => {
    expect(sitemapEntries(false).map((e) => e.url).some((u) => /privac/.test(u))).toBe(false);
  });
});
