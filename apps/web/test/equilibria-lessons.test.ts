import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { doubleWell, energy, fate } from "@phasorama/sims/double-well";
import { describe, expect, it } from "vitest";
import { UNIT_VALUES, wellRun } from "../src/content/learn/values";
import { LOCALES } from "../src/lib/learn/model";

/**
 * The equilibria and linearization unit says what each of its simulations loads (ADR-045): "$\gamma = 0.3$ and
 * $F = 0$, and the followed start is $(-1.7, 1)$" next to a preset must load that friction, that push and that start,
 * and every other start a setup names must be one of the preset's. Its descriptions in words ("rolls over the hump
 * once", "stays in the left valley", "R, L, R") are checked against the module that runs the laboratory.
 */

const dir = fileURLToPath(new URL("../../../content/learn/equilibria-and-linearization/", import.meta.url));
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

/** A number as a lesson writes it in TeX: 0.3 in English, 0{,}3 in Spanish. */
const tex = (x: number, locale: string) => (locale === "es" ? String(x).replace(".", "{,}") : String(x));
/** A point as a lesson writes it: (−1.7, 1) in English, (−1{,}7;\ 1) in Spanish. */
const point = ([x, y]: readonly number[], locale: string) => (locale === "es" ? `$(${tex(x!, locale)};\\ ${tex(y!, locale)})$` : `$(${x}, ${y})$`);
/** Every point a setup writes. */
const POINT = { en: /\$\((-?[\d.]+), (-?[\d.]+)\)\$/g, es: /\$\((-?[\d{},]+);\\ (-?[\d{},]+)\)\$/g } as const;
const num = (s: string) => Number(s.replace("{,}", "."));

describe("the equilibria lessons describe what their presets load", () => {
  for (const locale of LOCALES) {
    it(`${locale}: every simulation and experiment names its friction, its push and its starts`, () => {
      let checked = 0;
      for (const { file, src } of lessons(locale)) {
        for (const { preset, text } of setups(src)) {
          const p = doubleWell.presets[preset]!;
          const where = `${file} ${preset}`;
          expect(text, `${where}: γ`).toContain(`$\\gamma = ${tex(p.params!.gamma!, locale)}$`);
          expect(text, `${where}: F`).toContain(`$F = ${tex(p.params!.force!, locale)}$`);
          expect(text, `${where}: followed start`).toContain(point(p.initial![0]!, locale));
          for (const m of text.matchAll(POINT[locale])) {
            const at = [num(m[1]!), num(m[2]!)];
            expect(
              p.initial!.some(([x, y]) => x === at[0] && y === at[1]),
              `${where}: ${m[0]} is not one of the preset's starts`,
            ).toBe(true);
          }
          checked++;
        }
      }
      // Lessons 1 to 4 run 9 simulations, the laboratory 6 experiments.
      expect(checked).toBe(15);
    });
  }
});

describe("the equilibria lessons' descriptions hold", () => {
  const n = UNIT_VALUES["equilibria-and-linearization"]!(".").numbers;
  /** Where trajectory i of a run is at frame k, and where it ends. */
  const at = (run: ReturnType<typeof wellRun>, i: number, k: number) => [run.timeline[i]![2 * k]!, run.timeline[i]![2 * k + 1]!] as const;
  const end = (run: ReturnType<typeof wellRun>, i = 0) => at(run, i, run.config.frames);
  const ends = (run: ReturnType<typeof wellRun>, i = 0) => fate(run.config.params, ...end(run, i));
  /** How many times trajectory i crosses the vertical line x = c. */
  const crossings = (run: ReturnType<typeof wellRun>, c: number, i = 0) => {
    let count = 0;
    for (let k = 1; k <= run.config.frames; k++) if (Math.sign(at(run, i, k)[0] - c) !== Math.sign(at(run, i, k - 1)[0] - c)) count++;
    return count;
  };

  it("lesson 1: the followed ball of Two valleys rolls over the hump once and ends right; the other two end left", () => {
    const run = wellRun("wells");
    expect(crossings(run, 0)).toBe(1);
    expect(ends(run)).toBe("right");
    expect(ends(run, 1)).toBe("left");
    expect(ends(run, 2)).toBe("left");
  });

  it("lesson 1: with F = 0.3 the ball from (−1.3, 0) escapes to the right valley and the one from (−0.75, 0) stays left", () => {
    const run = wellRun("tilt");
    expect(ends(run)).toBe("right");
    expect(ends(run, 1)).toBe("left");
    expect(end(run, 1)[0]).toBeCloseTo(n.tiltLeft!, 2);
  });

  it("lesson 2: γ = 0.5 overshoots the bottom again and again; γ = 3 creeps in without crossing it", () => {
    expect(crossings(wellRun("spiral"), 1)).toBe(n.spiralCrossings);
    expect(n.spiralCrossings).toBeGreaterThan(5);
    expect(crossings(wellRun("node"), 1)).toBe(0);
    expect(crossings(wellRun("node"), 1, 1)).toBe(0);
  });

  it("lesson 3: without friction the energy stays level; (−0.6, 0) stays left and (1.6, 0) swings through both valleys", () => {
    const run = wellRun("center");
    for (let i = 0; i < 3; i++) {
      const e0 = energy(run.config.params, ...at(run, i, 0));
      for (let k = 0; k <= run.config.frames; k += 10) expect(Math.abs(energy(run.config.params, ...at(run, i, k)) - e0)).toBeLessThan(1e-5);
    }
    expect(crossings(run, 0)).toBe(0);
    expect(crossings(run, 0, 1)).toBe(0);
    expect(crossings(run, 0, 2)).toBeGreaterThan(4);
  });

  it("lesson 3: past the critical push the ball from the old left valley rolls to the only one left", () => {
    const run = wellRun("snap");
    expect(n.criticalForce).toBeLessThan(run.config.params.force);
    expect(end(run)[0]).toBeCloseTo(n.snapRight!, 2);
  });

  it("lesson 3: with negative friction the swings grow until the ball crosses the hump", () => {
    const run = wellRun("pumped");
    expect(n.pumpedE1).toBeGreaterThan(0);
    expect(n.pumpedE0).toBeLessThan(0);
    expect(crossings(run, 0)).toBeGreaterThan(0);
    // It stays in the right valley while its energy is below the hump's.
    const first = Array.from({ length: run.config.frames + 1 }, (_, k) => k).find((k) => at(run, 0, k)[0] < 0)!;
    for (let k = 0; k < first; k++) {
      if (energy(run.config.params, ...at(run, 0, k)) < -0.01) expect(at(run, 0, k)[0]).toBeGreaterThan(0);
    }
  });

  it("lesson 4: the starts on either side of the separatrix go to different valleys, and it crosses between them", () => {
    const run = wellRun("saddle");
    expect(ends(run)).toBe("left");
    expect(ends(run, 1)).toBe("right");
    expect(n.sepCross).toBeGreaterThan(0.5);
    expect(n.sepCross).toBeLessThan(0.55);
  });

  it("lesson 4: with γ = 0.15 the three starts end right, left, right; with γ = 0.3 all go right", () => {
    const run = wellRun("basins");
    expect([0, 1, 2].map((i) => ends(run, i))).toEqual(["right", "left", "right"]);
    const stiff = wellRun("basins", { gamma: 0.3 });
    expect([0, 1, 2].map((i) => ends(stiff, i))).toEqual(["right", "right", "right"]);
    // The basin edges along y = 0 lie between the starts.
    expect(n.basinEdgeOuter).toBeLessThan(-1.8);
    expect(n.basinEdgeOuter).toBeGreaterThan(-1.9);
    expect(n.basinEdgeInner).toBeLessThan(-1.6);
    expect(n.basinEdgeInner).toBeGreaterThan(-1.8);
  });

  it("laboratory: just below the critical push the second ball stays left; just above it every ball goes right", () => {
    const below = wellRun("tilt", { force: 0.38 });
    expect(ends(below, 1)).toBe("left");
    expect(end(below, 1)[0]).toBeCloseTo(n.tilt038Left!, 2);
    const above = wellRun("tilt", { force: 0.4 });
    for (let i = 0; i < 3; i++) expect(end(above, i)[0]).toBeCloseTo(n.tilt04End!, 1);
  });
});
