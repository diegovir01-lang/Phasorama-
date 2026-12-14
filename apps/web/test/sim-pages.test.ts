import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { catalogue, lorenz, registry, taylor } from "@phasorama/sims";
import { formatScientific, parseRunConfig } from "@phasorama/sim-core";
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import es from "../messages/es.json";
import { LN_TARGET, SIM_PAGES } from "../src/content/sim-pages";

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

  it("taylor: the article's fixed inputs are the module's, and its worked example checks out by hand", () => {
    // The article writes the center's range, the maximum order and 5 × 10⁻⁷ in TeX, where no Value can go.
    expect(taylor.presets["log"]!.params).toEqual({ fn: "ln1p", center: 0, order: 20 });
    expect(taylor.presets["arctan"]!.params).toMatchObject({ fn: "atan", center: 0 });
    expect(taylor.presets["sine"]!.params).toMatchObject({ fn: "sin", center: 0, order: 15 });
    const shape = (taylor.schema as unknown as { shape: Record<string, { minValue: number; maxValue: number }> }).shape;
    expect([shape["center"]!.minValue, shape["center"]!.maxValue, shape["order"]!.maxValue]).toEqual([-0.9, 0.9, 20]);
    expect(LN_TARGET).toBe(5e-7);
    const v = SIM_PAGES.find((p) => p.simId === "taylor")!.values(".");
    // The smallest n with (1/2)^(n+1)/(n+1) ≤ 5 × 10⁻⁷, found by plain arithmetic.
    let n = 0;
    while (0.5 ** (n + 1) / (n + 1) > LN_TARGET) n++;
    expect(v.nNeeded).toBe(String(n));
    expect(v.nBefore).toBe(String(n - 1));
    // The alternating tail: (1/2)^17/17 − (1/2)^18/18 + … , summed directly.
    let tail = 0;
    for (let k = 60; k > n; k--) tail += ((k % 2 === 1 ? 1 : -1) * 0.5 ** k) / k;
    expect(v.errorAt).toBe(formatScientific(tail, 1, "."));
    expect(v.tn).toBe(v.ln15);
    expect(v.atanR).toBe(Math.sqrt(1.25).toFixed(3));
  });

  it("taylor: the description reads for every preset, with the interval only when the radius is finite", () => {
    for (const [locale, messages] of Object.entries(LOCALES)) {
      const t = createTranslator({ locale, messages }) as unknown as (key: string, values: Record<string, string>) => string;
      for (const name of Object.keys(taylor.presets)) {
        const run = taylor.simulate(parseRunConfig(taylor, { simId: "taylor", simVersion: taylor.version, seed: 0, ...taylor.presets[name]!, params: { ...taylor.defaults, ...taylor.presets[name]!.params } }));
        const text = t("sims.taylor.describe", taylor.describe!(run, { decimal: DECIMAL[locale as "en" | "es"], digits: 2 }));
        expect(text, `${locale} ${name}`).not.toMatch(/\{|\}|NaN/);
        expect(text.includes(" < x < "), `${locale} ${name}`).toBe(name !== "sine");
      }
    }
  });
});
