import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { vanDerPol } from "@phasorama/sims";
import { describe, expect, it } from "vitest";
import { LOCALES } from "../src/lib/learn/model";

/**
 * The Van der Pol unit prints the μ and the starts its simulations load (ADR-034): a lesson that says
 * "μ = 3" next to a button must load μ = 3, and the starts it names must be the preset's.
 */

const dir = fileURLToPath(new URL("../../../content/learn/van-der-pol/", import.meta.url));
const lessons = (locale: string) =>
  readdirSync(dir)
    .filter((f) => f.endsWith(`.${locale}.mdx`))
    .sort()
    .map((f) => ({ file: f, src: readFileSync(dir + f, "utf8") }));

const num = (s: string) => Number(s.replace("{,}", ".").replace("−", "-"));
const NUM = String.raw`(-?\d+(?:\{,\}\d+|\.\d+)?)`;

/** Values printed as $\mu = 0.25$ (or $\mu = 0{,}25$). */
const mus = (text: string) => [...text.matchAll(new RegExp(String.raw`\$\\mu = ${NUM}\$`, "g"))].map((m) => num(m[1]!));
/** Points printed as $(x, y)$ (or $(x;\ y)$ in Spanish). */
const points = (text: string) =>
  [...text.matchAll(new RegExp(String.raw`\$\(${NUM}(?:,|;\\ |;)\s*${NUM}\)\$`, "g"))].map((m) => [num(m[1]!), num(m[2]!)]);
const object = (src: string | undefined) =>
  Object.fromEntries([...(src ?? "").matchAll(/(\w+):\s*(-?[\d.]+)/g)].map((m) => [m[1]!, Number(m[2])]));

describe("the Van der Pol lessons print what their simulations load", () => {
  for (const locale of LOCALES) {
    it(`${locale}: the starts a lesson names beside a preset are that preset's`, () => {
      let checked = 0;
      for (const { file, src } of lessons(locale)) {
        for (const paragraph of src.split(/\n\s*\n/).filter((p) => /^(In|En) <Preset name="/.test(p))) {
          const name = /<Preset name="([^"]+)"/.exec(paragraph)![1]!;
          const initial = vanDerPol.presets[name]!.initial!.map((u) => [...u]);
          for (const u of points(paragraph)) {
            expect(initial, `${file}: ${name}`).toContainEqual(u);
            checked++;
          }
        }
      }
      expect(checked).toBeGreaterThanOrEqual(5);
    });

    it(`${locale}: every μ and start an experiment's setup prints is the one its button loads`, () => {
      const lab = lessons(locale).find((l) => l.file.startsWith("04-"))!.src;
      const experiments = [...lab.matchAll(/<Experiment ([^>]*)>([\s\S]*?)<KnowledgeCheck/g)];
      expect(experiments).toHaveLength(6);
      for (const [, head, setup] of experiments) {
        const preset = vanDerPol.presets[/preset="([^"]+)"/.exec(head!)![1]!]!;
        const mu = object(/params=\{\{([^}]*)\}\}/.exec(head!)?.[1]).mu ?? preset.params!.mu!;
        // The setup opens with the μ it loads; a later μ is a landmark ("past μ = 2"), not a setting.
        const printed = mus(setup!);
        expect(printed[0], head).toBe(mu);
        for (const u of points(setup!)) expect(preset.initial!.map((p) => [...p]), head).toContainEqual(u);
      }
    });
  }
});
