import { describe, expect, it } from "vitest";
import { learnPages } from "../src/lib/learn/catalog";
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
    expect(urls).toHaveLength(2 * (2 + learnPages().filter((p) => p.free).length));
    expect(new Set(urls).size).toBe(urls.length);
    for (const u of urls) expect(u.startsWith("https://www.phasorama.site/")).toBe(true);
    expect(urls).toEqual(expect.arrayContaining([
      "https://www.phasorama.site/en",
      "https://www.phasorama.site/es",
      "https://www.phasorama.site/en/learn",
      "https://www.phasorama.site/es/aprender",
      "https://www.phasorama.site/en/learn/physics/classical-mechanics/simple-pendulum/laboratory",
      "https://www.phasorama.site/es/aprender/fisica/mecanica-clasica/pendulo-simple/laboratorio",
      // A Pro unit's page and its preview lesson are public; its other lessons answer with the locked page.
      "https://www.phasorama.site/en/learn/mathematics/differential-calculus/taylor-polynomials",
      "https://www.phasorama.site/es/aprender/matematicas/calculo-diferencial/polinomios-de-taylor/aproximar-con-polinomios",
      "https://www.phasorama.site/en/privacy",
      "https://www.phasorama.site/es/privacidad",
    ]));
    expect(urls).not.toContain("https://www.phasorama.site/en/learn/mathematics/differential-calculus/taylor-polynomials/laboratory");
    // A course with an available unit has its own page; one with only planned units has none.
    expect(urls).toContain("https://www.phasorama.site/en/learn/biophysics-and-mathematical-biology/species-interactions");
    expect(urls).toContain("https://www.phasorama.site/en/learn/biophysics-and-mathematical-biology/species-interactions/predator-and-prey-the-lotka-volterra-model");
    expect(urls).toContain("https://www.phasorama.site/en/learn/biophysics-and-mathematical-biology/epidemiological-models/the-sir-model-of-an-epidemic");
    expect(urls).toContain("https://www.phasorama.site/en/learn/mathematics/linear-algebra/matrices-as-transformations");
    expect(urls).toContain("https://www.phasorama.site/es/aprender/matematicas/algebra-lineal/matrices-como-transformaciones/a-donde-van-los-vectores-de-la-base");
    expect(urls).not.toContain("https://www.phasorama.site/en/learn/mathematics/linear-algebra/matrices-as-transformations/laboratory");
    expect(urls.some((u) => u.includes("/learn/biophysics-and-mathematical-biology/mathematical-ecology"))).toBe(false);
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
