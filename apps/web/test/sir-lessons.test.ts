import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sir } from "@phasorama/sims";
import { describe, expect, it } from "vitest";
import { LOCALES } from "../src/lib/learn/model";

/**
 * The epidemic unit prints the rates and the starts its simulations load (ADR-035): a lesson that says
 * "β = 0.3, one start (0.999, 0.001)" next to a button must load β = 0.3 and that start.
 */

const dir = fileURLToPath(new URL("../../../content/learn/sir/", import.meta.url));
const lessons = (locale: string) =>
  readdirSync(dir)
    .filter((f) => f.endsWith(`.${locale}.mdx`))
    .sort()
    .map((f) => ({ file: f, src: readFileSync(dir + f, "utf8") }));

const num = (s: string) => Number(s.replace("{,}", ".").replace("−", "-"));
const NUM = String.raw`(-?\d+(?:\{,\}\d+|\.\d+)?)`;
const escape = (s: string) => s.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");

/** Points printed as $(s, i)$ (or $(s;\ i)$ in Spanish). */
const points = (text: string) =>
  [...text.matchAll(new RegExp(String.raw`\$\(${NUM}(?:,|;\\ |;)\s*${NUM}\)\$`, "g"))].map((m) => [num(m[1]!), num(m[2]!)]);
/** A setting printed as $\beta = 0.3$ or $s_0 = 0.999$. */
const setting = (text: string, name: string) =>
  [...text.matchAll(new RegExp(String.raw`\$${escape(name)} = ${NUM}\$`, "g"))].map((m) => num(m[1]!));
const object = (src: string | undefined) =>
  Object.fromEntries([...(src ?? "").matchAll(/(\w+):\s*(-?[\d.]+)/g)].map((m) => [m[1]!, Number(m[2])]));

/** Every rate and start a piece of text prints must be the run's. Returns how many it checked. */
function check(text: string, params: { beta: number; gamma: number }, initial: number[][], where: string) {
  const found = {
    beta: setting(text, "\\beta"),
    gamma: setting(text, "\\gamma"),
    s0: setting(text, "s_0"),
    i0: setting(text, "i_0"),
    starts: points(text),
  };
  for (const b of found.beta) expect(b, where).toBe(params.beta);
  for (const g of found.gamma) expect(g, where).toBe(params.gamma);
  for (const s of found.s0) expect(s, where).toBeCloseTo(initial[0]![0]!, 12);
  for (const i of found.i0) expect(i, where).toBeCloseTo(initial[0]![1]!, 12);
  for (const u of found.starts) expect(initial, where).toContainEqual(u);
  return Object.values(found).reduce((sum, list) => sum + list.length, 0);
}

describe("the epidemic lessons print what their simulations load", () => {
  for (const locale of LOCALES) {
    it(`${locale}: the rates and starts a lesson names beside a preset are that preset's`, () => {
      let checked = 0;
      for (const { file, src } of lessons(locale)) {
        // What a paragraph says from a preset's button on is about that preset.
        for (const paragraph of src.split(/\n\s*\n/).filter((p) => p.includes("<Preset name="))) {
          for (const part of paragraph.split(/(?=<Preset name=)/).slice(1)) {
            const name = /<Preset name="([^"]+)"/.exec(part)![1]!;
            const preset = sir.presets[name]!;
            const params = { ...sir.defaults, ...preset.params };
            checked += check(part, params, preset.initial!.map((p) => [...p]), `${file}: ${name}`);
          }
        }
      }
      expect(checked).toBeGreaterThanOrEqual(6);
    });

    it(`${locale}: every rate and start an experiment's setup prints is the one its button loads`, () => {
      const lab = lessons(locale).find((l) => l.file.startsWith("05-"))!.src;
      const experiments = [...lab.matchAll(/<Experiment ([^>]*)>([\s\S]*?)<KnowledgeCheck/g)];
      expect(experiments).toHaveLength(6);
      let checked = 0;
      for (const [, head, setup] of experiments) {
        const preset = sir.presets[/preset="([^"]+)"/.exec(head!)![1]!]!;
        const params = { ...sir.defaults, ...preset.params, ...object(/params=\{\{([^}]*)\}\}/.exec(head!)?.[1]) };
        const start = object(/start=\{\{([^}]*)\}\}/.exec(head!)?.[1]);
        const initial = preset.initial!.map((p) => [...p]);
        // A start is given in the control's display units, percent of the population.
        const s0 = sir.initialControls!.find((c) => c.key === "s0")!;
        if (start.s0 !== undefined) initial[0] = [start.s0 * s0.scale!, initial[0]![1]!];
        checked += check(setup!, params, initial, head!);
      }
      expect(checked).toBeGreaterThanOrEqual(15);
    });
  }

  it("the starts and rates the lessons describe in words: 0.1 % infectious, 40 % and 65 % vaccinated, R₀", () => {
    // Every start is a state of the population: inside the triangle s, i ≥ 0, s + i ≤ 1.
    for (const p of Object.values(sir.presets)) for (const u of p.initial!) expect(Math.min(u[0]!, u[1]!, 1 - u[0]! - u[1]! + 1e-12)).toBeGreaterThanOrEqual(0);
    expect(sir.presets.outbreak!.initial).toEqual([[0.999, 0.001]]);
    expect(sir.presets.vaccination!.initial!.map((u) => +(1 - u[0]! - u[1]!).toFixed(12))).toEqual([0, 0.4, 0.65]);
    const r0 = (name: string) => {
      const q = { ...sir.defaults, ...sir.presets[name]!.params };
      return q.beta / q.gamma;
    };
    expect([r0("outbreak"), r0("distancing"), r0("slow")].map((x) => +x.toFixed(12))).toEqual([2.5, 1.5, 2.5]);
  });
});
