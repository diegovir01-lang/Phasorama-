import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { energies, pointCoefficient, POINTS, sceneFor, vibratingString, type StringParams } from "@phasorama/sims/vibrating-string";
import { describe, expect, it } from "vitest";
import { stringRun, UNIT_VALUES } from "../src/content/learn/values";
import { LOCALES } from "../src/lib/learn/model";

/**
 * The waves-on-a-string unit says what each of its simulations loads (ADR-048): "$T = 1$ N and $\mu = 1$ kg/m, so
 * $c = 1$ m/s, without damping ($\gamma = 0$); the string is released from rest from a bump $A = 5$ cm high centered at
 * $x_0 = 0.5$ m" next to a preset must load that tension, mass per length, damping, start shape, place or harmonic and
 * height. Its descriptions in words ("the fifth and tenth bars never move", "the middle of the string stays still") are
 * checked against the module that runs the laboratory.
 */

const dir = fileURLToPath(new URL("../../../content/learn/waves-on-a-string/", import.meta.url));
const lessons = (locale: string) =>
  readdirSync(dir)
    .filter((f) => f.endsWith(`.${locale}.mdx`))
    .sort()
    .map((f) => ({ file: f, src: readFileSync(dir + f, "utf8") }));

/** The setups a lesson describes, in order: the paragraph after a <Simulation>, or an experiment's setup. */
function setups(src: string) {
  const out: { at: number; preset: string; text: string }[] = [];
  for (const m of src.matchAll(/<Simulation preset="(\w+)" \/>\n\n([^\n]+)/g)) out.push({ at: m.index, preset: m[1]!, text: m[2]! });
  for (const m of src.matchAll(/<Experiment n=\{\d+\} title="[^"]*" preset="(\w+)">\n\n([\s\S]*?)\n\n<KnowledgeCheck/g)) out.push({ at: m.index, preset: m[1]!, text: m[2]! });
  return out.sort((a, b) => a.at - b.at);
}

/** A number as a lesson writes it in TeX: 0.5 in English, 0{,}5 in Spanish. */
const tex = (x: number, locale: string) => (locale === "es" ? String(x).replace(".", "{,}") : String(x));
const WORDS = {
  en: { still: "without damping ($\\gamma = 0$)", damped: "with damping", rest: "released from rest", bump: "bump", pluck: "plucked", harmonic: "harmonic" },
  es: { still: "sin amortiguamiento ($\\gamma = 0$)", damped: "con amortiguamiento", rest: "se suelta desde el reposo", bump: "bulto", pluck: "se pulsa", harmonic: "armónico" },
} as const;
const paramsOf = (preset: string): StringParams => ({ ...vibratingString.defaults, ...vibratingString.presets[preset]!.params });

describe("the waves-on-a-string lessons describe what their presets load", () => {
  for (const locale of LOCALES) {
    it(`${locale}: every simulation and experiment names its tension, mass, damping, start shape and height`, () => {
      const w = WORDS[locale];
      let checked = 0;
      for (const { file, src } of lessons(locale)) {
        for (const { preset, text } of setups(src)) {
          const p = paramsOf(preset);
          const where = `${file} ${preset}`;
          expect(text, `${where}: T`).toContain(`$T = ${tex(p.tension, locale)}$ N`);
          expect(text, `${where}: μ`).toContain(`$\\mu = ${tex(p.density, locale)}$ kg/m`);
          expect(text, `${where}: c`).toContain(`$c = ${tex(Math.sqrt(p.tension / p.density), locale)}$ m/s`);
          if (p.gamma === 0) expect(text, `${where}: no damping`).toContain(w.still);
          else expect(text, `${where}: γ`).toContain(`${w.damped} $\\gamma = ${tex(p.gamma, locale)}$ s⁻¹`);
          expect(text, `${where}: from rest`).toContain(w.rest);
          expect(text, `${where}: A`).toContain(`$A = ${tex(100 * p.height, locale)}$ cm`);
          if (p.shape === "harmonic") {
            expect(text, `${where}: n`).toContain(`${w.harmonic} $n = ${p.n}$`);
          } else {
            expect(text, `${where}: shape`).toContain(w[p.shape]);
            expect(text, `${where}: x₀`).toContain(`$x_0 = ${tex(p.at, locale)}$ m`);
          }
          checked++;
        }
      }
      // Lessons 1 to 4 run 5 simulations, the laboratory 6 experiments.
      expect(checked).toBe(11);
    });
  }
});

describe("the waves-on-a-string lessons' descriptions hold", () => {
  const n = UNIT_VALUES["waves-on-a-string"]!(".").numbers;
  /** A run's points, frame by frame. */
  const frames = (run: ReturnType<typeof stringRun>) => Array.from({ length: run.frameCount }, (_, f) => run.timeline[0]!.subarray(f * run.dim, f * run.dim + POINTS));
  /** The largest harmonic n over a run, relative to the height. */
  const most = (run: ReturnType<typeof stringRun>, k: number) => Math.max(...frames(run).map((y) => Math.abs(pointCoefficient(y, k)))) / run.config.params.height;

  it("lesson 1: the halves of the middle bump reach the ends at 0.5 s and the bump is back at 2 s", () => {
    expect([n.bumpReach, n.bumpMeet, n.bumpBack, n.bumpTimed]).toEqual([0.5, 1, 2, 2]);
  });

  it("lesson 2: the off-center halves reach the ends at 0.3 and 0.7 s, and the string is its mirror image at 1 s", () => {
    expect(n.offLeft).toBeCloseTo(0.3, 12);
    expect(n.offRight).toBeCloseTo(0.7, 12);
    expect(n.offMirror).toBeCloseTo(1, 6);
  });

  it("lesson 3: only the first bar moves in `fundamental`, only the third in `third`", () => {
    const fundamental = stringRun("fundamental");
    const third = stringRun("third");
    expect(most(fundamental, 1)).toBeCloseTo(1, 9);
    expect(most(third, 3)).toBeCloseTo(1, 9);
    for (let k = 1; k <= 10; k++) {
      if (k !== 1) expect(most(fundamental, k)).toBeLessThan(1e-12);
      if (k !== 3) expect(most(third, k)).toBeLessThan(1e-12);
    }
  });

  it("lesson 4: the fifth and tenth bars never move in `guitar` or `damped`, and the damped pluck fades without changing its proportions", () => {
    for (const preset of ["guitar", "damped"]) {
      const run = stringRun(preset);
      for (const k of [5, 10]) expect(most(run, k)).toBeLessThan(1e-12);
    }
    // Each harmonic's largest swing over each fundamental period falls by the same factor, e^(−γ·2 s).
    const damped = stringRun("damped");
    const ys = frames(damped);
    const peakIn = (k: number, from: number) => Math.max(...ys.slice(from, from + 100).map((y) => Math.abs(pointCoefficient(y, k))));
    for (const k of [1, 2, 3]) expect(peakIn(k, 300) / peakIn(k, 0)).toBeCloseTo(Math.exp(-0.4 * 6 / 2), 2);
  });

  it("laboratory: four times the tension halves the times, four times the mass halves the frequencies and keeps the shares", () => {
    expect(n.tightSpeed).toBe(2);
    expect(n.tightTimed).toBeCloseTo(1, 6);
    expect(n.heavyF1).toBeCloseTo(n.pluckF1! / 2, 12);
    expect(Array.from(sceneFor({ ...paramsOf("pluck"), density: 4 }).shares)).toEqual(Array.from(sceneFor(paramsOf("pluck")).shares));
  });

  it("laboratory: twice the height swings in the same time with four times the energy; harmonic 2 keeps the middle still", () => {
    expect(n.tallTimed).toBeCloseTo(n.fundamentalTimed!, 9);
    expect(n.tallEnergy).toBeCloseTo(4 * n.fundamentalEnergy!, 9);
    const second = stringRun("fundamental", { n: 2 });
    for (const y of frames(second)) expect(Math.abs(y[(POINTS - 1) / 2]!)).toBeLessThan(1e-12);
    expect(n.secondTimed).toBeCloseTo(1, 6);
  });

  it("laboratory: a pluck at a quarter leaves the 4th and 8th bars empty; twice the damping leaves about the square of the share", () => {
    const quarter = stringRun("guitar", { at: 0.25 });
    for (const k of [4, 8]) expect(most(quarter, k)).toBeLessThan(1e-12);
    expect(most(quarter, 5)).toBeGreaterThan(0.01);
    expect(n.doubleLeft! / 100).toBeCloseTo((n.dampedLeft! / 100) ** 2, 4);
    const double = stringRun("damped", { gamma: 0.8 });
    const end = frames(double).length - 1;
    const u = double.timeline[0]!.subarray(end * double.dim, (end + 1) * double.dim);
    expect((100 * energies(double.config.params, u).total) / sceneFor(double.config.params).energy).toBeCloseTo(n.doubleLeft!, 6);
  });
});
