import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { lotkaVolterra } from "@phasorama/sims";
import { describe, expect, it } from "vitest";
import { LOCALES } from "../src/lib/learn/model";

/**
 * The predator–prey unit prints the starts, the fishing and the capacity its simulations load (ADR-035): a
 * lesson that says "the start (10, 2), with K = 3" next to a button must load (10, 2) and K = 3.
 */

const dir = fileURLToPath(new URL("../../../content/learn/lotka-volterra/", import.meta.url));
const lessons = (locale: string) =>
  readdirSync(dir)
    .filter((f) => f.endsWith(`.${locale}.mdx`))
    .sort()
    .map((f) => ({ file: f, src: readFileSync(dir + f, "utf8") }));

const num = (s: string) => Number(s.replace("{,}", ".").replace("−", "-"));
const NUM = String.raw`(-?\d+(?:\{,\}\d+|\.\d+)?)`;

/** Points printed as $(x, y)$ (or $(x;\ y)$ in Spanish). */
const points = (text: string) =>
  [...text.matchAll(new RegExp(String.raw`\$\(${NUM}(?:,|;\\ |;)\s*${NUM}\)\$`, "g"))].map((m) => [num(m[1]!), num(m[2]!)]);
/** A setting printed as $f = 0.3$ or $K = 10$. */
const setting = (text: string, name: string) =>
  [...text.matchAll(new RegExp(String.raw`\$${name} = ${NUM}\$`, "g"))].map((m) => num(m[1]!));
const object = (src: string | undefined) =>
  Object.fromEntries([...(src ?? "").matchAll(/(\w+):\s*(-?[\d.]+)/g)].map((m) => [m[1]!, Number(m[2])]));

describe("the predator–prey lessons print what their simulations load", () => {
  for (const locale of LOCALES) {
    it(`${locale}: the starts, the fishing and the capacity a lesson names beside a preset are that preset's`, () => {
      let checked = 0;
      for (const { file, src } of lessons(locale)) {
        for (const paragraph of src.split(/\n\s*\n/).filter((p) => /^(In|En) <Preset name="/.test(p))) {
          const name = /<Preset name="([^"]+)"/.exec(paragraph)![1]!;
          const preset = lotkaVolterra.presets[name]!;
          const params = { ...lotkaVolterra.defaults, ...preset.params };
          // The first points a paragraph names are its starts; those after "around" or the equilibrium are not.
          const starts = points(paragraph.split(/around|alrededor|equilibri/)[0]!);
          expect(starts.length, `${file}: ${name}`).toBeGreaterThan(0);
          for (const u of starts) {
            expect(
              preset.initial!.map((p) => [...p]),
              `${file}: ${name}`,
            ).toContainEqual(u);
            checked++;
          }
          for (const f of setting(paragraph, "f")) expect(f, `${file}: ${name}`).toBe(params.fishing);
          for (const K of setting(paragraph, "K")) expect(K, `${file}: ${name}`).toBe(params.capacity);
        }
      }
      expect(checked).toBeGreaterThanOrEqual(6);
    });

    it(`${locale}: every start, fishing rate and capacity an experiment's setup prints is the one its button loads`, () => {
      const lab = lessons(locale).find((l) => l.file.startsWith("05-"))!.src;
      const experiments = [...lab.matchAll(/<Experiment ([^>]*)>([\s\S]*?)<KnowledgeCheck/g)];
      expect(experiments).toHaveLength(6);
      for (const [, head, setup] of experiments) {
        const preset = lotkaVolterra.presets[/preset="([^"]+)"/.exec(head!)![1]!]!;
        const params = { ...lotkaVolterra.defaults, ...preset.params, ...object(/params=\{\{([^}]*)\}\}/.exec(head!)?.[1]) };
        const start = object(/start=\{\{([^}]*)\}\}/.exec(head!)?.[1]);
        const initial = preset.initial!.map((p) => [...p]);
        if (start.x0 !== undefined) initial[0] = [start.x0, start.y0 ?? initial[0]![1]!];
        // The setup's first points are its starts; one after "away from" or "del equilibrio" is a landmark.
        for (const u of points(setup!.split(/away from|del equilibrio/)[0]!)) expect(initial, head).toContainEqual(u);
        for (const f of setting(setup!, "f")) expect(f, head).toBe(params.fishing);
        for (const K of setting(setup!, "K")) expect(K, head).toBe(params.capacity);
        if (params.growth === "logistic") expect(setup, head).toMatch(/[Ll]ogistic|logísticas/);
      }
    });
  }
});
