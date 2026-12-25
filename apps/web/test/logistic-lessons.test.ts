import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { logisticMap, orbit, periodOf, settle, twinStart } from "@phasorama/sims/logistic-map";
import { describe, expect, it } from "vitest";
import { UNIT_VALUES } from "../src/content/learn/values";
import { LOCALES } from "../src/lib/learn/model";

/**
 * The logistic map unit says what each of its simulations loads (ADR-044): "$r = 3.7$ from $x_0 = 0.2$, with B
 * $10^{-9}$ above A" next to a preset must load that r, that start and that separation. Its descriptions in words
 * ("visited in the order", "one generation out of step", "lingers near three values") are checked against the
 * module that runs the laboratory.
 */

const dir = fileURLToPath(new URL("../../../content/learn/logistic-map/", import.meta.url));
const lessons = (locale: string) =>
  readdirSync(dir)
    .filter((f) => f.endsWith(`.${locale}.mdx`))
    .sort()
    .map((f) => ({ file: f, src: readFileSync(dir + f, "utf8") }));

/** The setup a lesson describes for a preset: the paragraph after a <Simulation>, or an experiment's setup. */
function setups(src: string) {
  const out: { preset: string; text: string }[] = [];
  for (const m of src.matchAll(/<Simulation preset="(\w+)" \/>\n\n([^\n]+)/g)) out.push({ preset: m[1]!, text: m[2]! });
  for (const m of src.matchAll(/<Experiment n=\{\d+\} title="[^"]*" preset="(\w+)">\n\n([\s\S]*?)\n\n<KnowledgeCheck/g)) out.push({ preset: m[1]!, text: m[2]! });
  return out;
}

/** A number as a lesson writes it in TeX: 3.835 in English, 3{,}835 in Spanish. */
const tex = (x: number, locale: string) => (locale === "es" ? String(x).replace(".", "{,}") : String(x));

describe("the logistic map lessons describe what their presets load", () => {
  for (const locale of LOCALES) {
    it(`${locale}: every simulation and experiment names its r, its start and, where it matters, B's distance`, () => {
      let checked = 0;
      for (const { file, src } of lessons(locale)) {
        for (const { preset, text } of setups(src)) {
          const p = logisticMap.presets[preset]!;
          const where = `${file} ${preset}`;
          expect(text, `${where}: r`).toContain(`$r = ${tex(p.params!.r!, locale)}$`);
          expect(text, `${where}: x0`).toContain(`$x_0 = ${tex(p.initial![0]![0]!, locale)}$`);
          const k = /B \$10\^\{(-\d+)\}\$/.exec(text);
          if (k) expect(Number(k[1]), `${where}: separation`).toBe(p.params!.separation);
          checked++;
        }
      }
      // Lessons 1 to 4 run 9 simulations, the laboratory 6 experiments.
      expect(checked).toBe(15);
    });
  }
});

describe("the logistic map lessons' descriptions hold", () => {
  const n = UNIT_VALUES["logistic-map"]!(".").numbers;
  const tail = (r: number, x0: number, count: number) => Array.from(orbit(r, settle(r, x0), count));

  it("lessons 1 and 2: growth climbs from below by steps a fifth of the last; settle alternates sides by less each time", () => {
    const growth = Array.from(orbit(1.8, 0.05, 40));
    // "grows by nearly the factor 1.8 a generation at first"
    expect(growth[1]! / growth[0]!).toBeGreaterThan(1.7);
    const fixed = 1 - 1 / 1.8;
    for (let k = 1; k < 25; k++) {
      expect(growth[k]!).toBeGreaterThan(growth[k - 1]!);
      expect(growth[k]!).toBeLessThan(fixed);
    }
    // "near the top, each step is a fifth of the one before"
    const ratio = (growth[16]! - growth[15]!) / (growth[15]! - growth[14]!);
    expect(ratio).toBeCloseTo(n.growthMultiplier!, 3);

    const settle28 = Array.from(orbit(2.8, 0.2, 40));
    const star = 1 - 1 / 2.8;
    for (let k = 2; k < settle28.length; k++) {
      expect(Math.sign(settle28[k]! - star)).toBe(-Math.sign(settle28[k - 1]! - star));
      expect(Math.abs(settle28[k]! - star)).toBeLessThan(Math.abs(settle28[k - 1]! - star));
    }
  });

  it("lesson 3: r = 3.5 visits its four values in the order four1, four3, four2, four4", () => {
    const four = [n.four1!, n.four2!, n.four3!, n.four4!];
    expect([...four].sort((a, b) => a - b)).toEqual(four);
    const xs = tail(3.5, 0.2, 12);
    const start = xs.findIndex((x) => Math.abs(x - n.four1!) < 1e-4);
    const visit = xs.slice(start, start + 5);
    expect(visit.map((x) => four.findIndex((v) => Math.abs(x - v) < 1e-4))).toEqual([0, 2, 1, 3, 0]);
    expect(periodOf(3.5, xs[0]!)).toBe(4);
  });

  it("lesson 4 and experiment 4: the twins at r = 3.7 hide for forty generations and are unrelated ten after they first part", () => {
    const a = Array.from(orbit(3.7, 0.2, 120));
    const b = Array.from(orbit(3.7, twinStart(0.2, -9), 120));
    for (let k = 0; k <= 40; k++) expect(Math.abs(a[k]! - b[k]!)).toBeLessThan(0.01);
    const apart = n.chaosApart9!;
    expect(Math.abs(a[apart]! - b[apart]!)).toBeGreaterThan(0.1);
    for (let k = apart + 10; k <= apart + 60; k++) expect(Math.abs(a[k]! - b[k]!)).toBeGreaterThan(0.05);
  });

  it("lesson 4: the exponent is negative on cycles and in the window, positive in chaos, ln 2 at r = 4", () => {
    expect(n.lambda28!).toBeLessThan(0);
    expect(n.lambda32!).toBeLessThan(0);
    expect(n.lambda35!).toBeLessThan(0);
    expect(n.lambda37!).toBeGreaterThan(0);
    expect(n.lambda4!).toBeCloseTo(Math.LN2, 2);
    expect(n.lambda3835!).toBeLessThan(0);
    expect(n.lambda3828!).toBeGreaterThan(0);
    expect(n.lambda383!).toBeLessThan(0);
  });

  it("experiment 6: at r = 3.835 the twins part, then end on the same cycle of period 3, one generation out of step", () => {
    const a = Array.from(orbit(3.835, 0.2, 400));
    const b = Array.from(orbit(3.835, twinStart(0.2, -9), 400));
    expect(a.findIndex((x, k) => Math.abs(x - b[k]!) > 0.1)).toBe(n.threeApart);
    expect(periodOf(3.835, a[399]!)).toBe(3);
    const end = 390;
    // Not in step, but B is A one generation along the cycle (or two, which is the same cycle one step back).
    expect(Math.abs(a[end]! - b[end]!)).toBeGreaterThan(0.1);
    const shift = [1, 2].find((s) => Math.abs(a[end + s]! - b[end]!) < 1e-6);
    expect(shift).toBeDefined();
  });

  it("experiment 6: just below the window, r = 3.828 nearly repeats three values for dozens of generations, then breaks away", () => {
    const xs = tail(3.828, 0.2, 4000);
    // Runs of generations in which the orbit nearly repeats every three: dozens long, broken by escapes.
    const near = xs.slice(3).map((x, k) => Math.abs(x - xs[k]!) < 0.01);
    const runs: number[] = [];
    let len = 0;
    for (const v of near) {
      if (v) len++;
      else if (len) {
        runs.push(len);
        len = 0;
      }
    }
    expect(Math.max(...runs)).toBeGreaterThan(24);
    expect(runs.length).toBeGreaterThan(20);
    expect(periodOf(3.828, xs.at(-1)!)).toBe(0);
    // 3.828 is a value the laboratory's slider can take.
    expect(Math.round(3.828 / 0.001) * 0.001).toBeCloseTo(3.828, 12);
  });
});
