import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { drivenOscillator } from "@phasorama/sims";
import { describe, expect, it } from "vitest";
import { LOCALES } from "../src/lib/learn/model";

/**
 * The resonance unit prints the frequencies, the damping and the starts its simulations load (ADR-036): a lesson
 * that says "$\gamma = 0.2$ s⁻¹" next to a button must load γ = 0.2.
 */

const dir = fileURLToPath(new URL("../../../content/learn/resonance/", import.meta.url));
const lessons = (locale: string) =>
  readdirSync(dir)
    .filter((f) => f.endsWith(`.${locale}.mdx`))
    .sort()
    .map((f) => ({ file: f, src: readFileSync(dir + f, "utf8") }));

const num = (s: string) => Number(s.replace("{,}", ".").replace("−", "-"));
const NUM = String.raw`(-?\d+(?:\{,\}\d+|\.\d+)?)`;
/** Each setting as the lessons print it, `$\omega_0 = 2$`, with the parameter it names. */
const SETTINGS = { omega0: String.raw`\\omega_0`, gamma: String.raw`\\gamma`, force: "F", omega: String.raw`\\omega` } as const;
const settings = (text: string) =>
  (Object.entries(SETTINGS) as [keyof typeof SETTINGS, string][]).flatMap(([key, tex]) =>
    // `\omega = \omega_0 = 2` sets both.
    [...text.matchAll(new RegExp(String.raw`\$${tex} = (?:\\omega_0 = )?${NUM}\$`, "g"))].map((m) => [key, num(m[1]!)] as const),
  );
const object = (src: string | undefined) =>
  Object.fromEntries([...(src ?? "").matchAll(/(\w+):\s*(-?[\d.]+)/g)].map((m) => [m[1]!, Number(m[2])]));

describe("the resonance lessons print what their simulations load", () => {
  for (const locale of LOCALES) {
    it(`${locale}: the frequencies and damping a paragraph names beside a preset are that preset's`, () => {
      let checked = 0;
      for (const { file, src } of lessons(locale)) {
        for (const paragraph of src.split(/\n\s*\n/).filter((p) => p.includes("<Preset name="))) {
          const names = [...paragraph.matchAll(/<Preset name="([^"]+)"/g)].map((m) => m[1]!);
          expect(new Set(names).size, `${file}: one preset per paragraph`).toBe(1);
          const preset = drivenOscillator.presets[names[0]!]!;
          const params = { ...drivenOscillator.defaults, ...preset.params };
          for (const [key, value] of settings(paragraph)) {
            expect(value, `${file}: ${names[0]} ${key}`).toBe(params[key]);
            checked++;
          }
        }
      }
      expect(checked).toBeGreaterThanOrEqual(6);
    });

    it(`${locale}: every setting and start an experiment's setup prints is the one its button loads`, () => {
      const lab = lessons(locale).find((l) => l.file.startsWith("05-"))!.src;
      const experiments = [...lab.matchAll(/<Experiment ([^>]*)>([\s\S]*?)<KnowledgeCheck/g)];
      expect(experiments).toHaveLength(6);
      let checked = 0;
      for (const [, head, setup] of experiments) {
        const preset = drivenOscillator.presets[/preset="([^"]+)"/.exec(head!)![1]!]!;
        const params = { ...drivenOscillator.defaults, ...preset.params, ...object(/params=\{\{([^}]*)\}\}/.exec(head!)?.[1]) };
        for (const [key, value] of settings(setup!)) {
          expect(value, `${head}: ${key}`).toBe(params[key]);
          checked++;
        }
        // A start "pulled to $x = 1.5$ m" is one of the preset's starts, at rest.
        for (const m of setup!.matchAll(new RegExp(String.raw`\$x = ${NUM}\$`, "g")))
          expect(preset.initial!.map((p) => [...p]), head).toContainEqual([num(m[1]!), 0]);
        if (/from rest|desde el reposo|at rest|en reposo/.test(setup!)) expect(preset.initial![0], head).toEqual([0, 0]);
      }
      expect(checked).toBeGreaterThanOrEqual(8);
    });
  }
});
