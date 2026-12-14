import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { catalogue, lorenz, registry } from "@phasorama/sims";
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import es from "../messages/es.json";
import { SIM_PAGES } from "../src/content/sim-pages";

const LOCALES = { en, es } as const;
const DECIMAL = { en: ".", es: "," } as const;
const repo = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));
const article = (simId: string, locale: string) => readFileSync(repo(`content/sims/${simId}/${locale}.mdx`), "utf8");
const names = (src: string, tag: string, attr: string) => [...src.matchAll(new RegExp(`<${tag} ${attr}="([^"]+)" />`, "g"))].map((m) => m[1]!);

describe("simulation pages", () => {
  it("are unique, and each points at real presets", () => {
    expect(new Set(SIM_PAGES.map((p) => p.simId)).size).toBe(SIM_PAGES.length);
    for (const page of SIM_PAGES) {
      const mod = registry[page.simId];
      expect(page.presets).toContain(page.preset);
      for (const name of page.presets) expect(mod.presets, `${page.simId}: ${name}`).toHaveProperty([name]);
    }
  });

  it("have distinct slugs per locale, safe in a URL", () => {
    for (const locale of ["en", "es"] as const) {
      const slugs = SIM_PAGES.map((p) => registry[p.simId].meta.slug[locale]);
      expect(new Set(slugs).size).toBe(slugs.length);
      for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });

  for (const [locale, messages] of Object.entries(LOCALES)) {
    // Keys are built from simulation ids at run time, so the translator is used untyped here.
    const t = createTranslator({ locale, messages }) as unknown as { has: (key: string) => boolean };
    it(`${locale}: every page has its title, lead, description and preset names`, () => {
      for (const page of SIM_PAGES) {
        for (const key of ["title", "page.lead", "page.description"]) expect(t.has(`sims.${page.simId}.${key}`), `${page.simId}.${key}`).toBe(true);
        for (const name of page.presets) expect(t.has(`sims.${page.simId}.presets.${name}`), `${page.simId} preset ${name}`).toBe(true);
        expect(t.has(`labs.${page.lab}.title`)).toBe(true);
      }
    });

    it(`${locale}: every layer a simulation offers has a label`, () => {
      for (const mod of catalogue) {
        for (const layer of mod.layers ?? []) expect(t.has(`sims.${mod.id}.layers.${layer}`), `${mod.id} layer ${layer}`).toBe(true);
      }
    });
  }
});

describe("simulation articles", () => {
  for (const page of SIM_PAGES) {
    it(`${page.simId}: has an article in every locale`, () => {
      for (const locale of Object.keys(LOCALES)) expect(existsSync(repo(`content/sims/${page.simId}/${locale}.mdx`)), locale).toBe(true);
    });

    it(`${page.simId}: every <Value> and <Preset> the articles name exists`, () => {
      for (const locale of ["en", "es"] as const) {
        const src = article(page.simId, locale);
        const values = page.values(DECIMAL[locale]);
        for (const name of names(src, "Value", "of")) expect(values, `${locale}: <Value of="${name}" />`).toHaveProperty([name]);
        for (const name of names(src, "Preset", "name")) expect(page.presets, `${locale}: <Preset name="${name}" />`).toContain(name);
        // Article numbers come from values, never NaN or a hole.
        for (const [k, v] of Object.entries(values)) expect(v, k).not.toMatch(/NaN|undefined|Infinity|^$/);
      }
    });

    it(`${page.simId}: the translations have the same structure (sections, equations, values, presets)`, () => {
      const shape = (src: string) => ({
        sections: src.match(/^## /gm)?.length ?? 0,
        equations: src.match(/^\$\$$/gm)?.length ?? 0,
        inlineMath: src.match(/(?<!\$)\$(?!\$)/g)?.length ?? 0,
        values: names(src, "Value", "of"),
        presets: names(src, "Preset", "name"),
        listItems: src.match(/^(- |\d+\. )/gm)?.length ?? 0,
      });
      expect(shape(article(page.simId, "es"))).toEqual(shape(article(page.simId, "en")));
    });

    it(`${page.simId}: values use the locale's decimal separator`, () => {
      const en = page.values(".");
      const es = page.values(",");
      for (const [k, v] of Object.entries(en)) {
        // Spanish lists use "; " because the comma is the decimal separator.
        expect(es[k]!.replace(/; /g, "|").replace(/,/g, ".").replace(/\|/g, ", ").replace("\u00a0%", "%"), k).toBe(v);
        expect(es[k], k).not.toMatch(/\d\.\d/);
      }
    });
  }

  it("lorenz: the article's fixed values are the module's defaults, and its numbers match the SciPy divergence reference", () => {
    // The article writes σ = 10, β = 8/3 and ρ = 28 in TeX, where no Value can go.
    expect(lorenz.defaults).toMatchObject({ sigma: 10, rho: 28, beta: 8 / 3, separation: -9 });
    expect(lorenz.presets["butterfly"]!.params).toMatchObject({ rho: 28 });
    const fx = JSON.parse(readFileSync(repo("science/fixtures/lorenz-divergence.json"), "utf8")) as { rate: number; firstAboveOne: number };
    const v = SIM_PAGES.find((p) => p.simId === "lorenz")!.values(".");
    expect(v.rate).toBe(`${fx.rate.toFixed(2)}\u00a0s⁻¹`);
    expect(v.measured9).toBe(`${fx.firstAboveOne.toFixed(1)}\u00a0s`);
    expect(v.rhoH).toBe("24.74");
  });

  it("pendulum: the worked example agrees with the SciPy period reference", () => {
    const fx = JSON.parse(readFileSync(repo("science/fixtures/pendulum-period.json"), "utf8")) as {
      cases: { deg: number; m: number; K: number; ratio: number }[];
    };
    const at = (deg: number) => fx.cases.find((c) => c.deg === deg)!;
    const v = SIM_PAGES.find((p) => p.simId === "pendulum")!.values(".");
    expect(v.m170).toBe(at(170).m.toFixed(4));
    expect(v.K170).toBe(at(170).K.toFixed(4));
    expect(v.ratio170).toBe(at(170).ratio.toFixed(2));
    expect(v.ratio10).toBe(at(10).ratio.toFixed(4));
    expect(v.error10).toBe(`${((at(10).ratio - 1) * 100).toFixed(2)}%`);
    expect(v.T0).toBe(`${(2 * Math.PI * Math.sqrt(1 / 9.81)).toFixed(3)}\u00a0s`);
    expect(v.T170).toBe(`${((2 * Math.PI * Math.sqrt(1 / 9.81)) * at(170).ratio).toFixed(3)}\u00a0s`);
  });
});
