import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { newtonBlock, type BlockParams } from "@phasorama/sims/newton-block";
import { describe, expect, it } from "vitest";
import { blockRun, UNIT_VALUES } from "../src/content/learn/values";
import { LOCALES } from "../src/lib/learn/model";

/**
 * The Newton's laws unit says what each of its simulations loads (ADR-051): "a block of $m = 5$ kg starts with
 * $v_0 = 0$ m/s on a level floor with $\mu_s = 0.4$ and $\mu_k = 0.3$, pushed with $F = 15$ N throughout, for
 * $t_{\max} = 4$ s" next to a preset must load that mass, start velocity, slope, friction, push and duration. Its
 * descriptions in words ("the block does not move", "the friction vanishes", "it slides back down", "the mass
 * cancels") are checked against the module that runs the laboratory.
 */

const dir = fileURLToPath(new URL("../../../content/learn/newtons-laws/", import.meta.url));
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

/** A number as a lesson writes it in TeX: 0.4 in English, 0{,}4 in Spanish. */
const tex = (x: number, locale: string) => (locale === "es" ? String(x).replace(".", "{,}") : String(x));
const WORDS = {
  en: {
    block: (p: BlockParams, l: string) => `a block of $m = ${tex(p.m, l)}$ kg starts with $v_0 = ${tex(p.v0, l)}$ m/s`,
    level: " on a level floor",
    slope: (p: BlockParams) => ` on a slope of $\\theta = ${p.theta}^\\circ$`,
    smooth: " without friction",
    rough: (p: BlockParams, l: string) => ` with $\\mu_s = ${tex(p.muS, l)}$ and $\\mu_k = ${tex(p.muK, l)}$`,
    none: ", with no push",
    always: (p: BlockParams, l: string) => `, pushed with $F = ${tex(p.F, l)}$ N throughout`,
    pushed: (p: BlockParams, l: string) => `, pushed with $F = ${tex(p.F, l)}$ N for the first $T = ${tex(p.push, l)}$ s`,
    end: (p: BlockParams, l: string) => `, for $t_{\\max} = ${tex(p.duration, l)}$ s.`,
  },
  es: {
    block: (p: BlockParams, l: string) => `un bloque de $m = ${tex(p.m, l)}$ kg parte con $v_0 = ${tex(p.v0, l)}$ m/s`,
    level: " sobre un piso horizontal",
    slope: (p: BlockParams) => ` sobre una pendiente de $\\theta = ${p.theta}^\\circ$`,
    smooth: " sin rozamiento",
    rough: (p: BlockParams, l: string) => ` con $\\mu_s = ${tex(p.muS, l)}$ y $\\mu_k = ${tex(p.muK, l)}$`,
    none: ", sin empujón",
    always: (p: BlockParams, l: string) => `, empujado con $F = ${tex(p.F, l)}$ N todo el tiempo`,
    pushed: (p: BlockParams, l: string) => `, empujado con $F = ${tex(p.F, l)}$ N durante los primeros $T = ${tex(p.push, l)}$ s`,
    end: (p: BlockParams, l: string) => `, durante $t_{\\max} = ${tex(p.duration, l)}$ s.`,
  },
} as const;
const paramsOf = (preset: string): BlockParams => ({ ...newtonBlock.defaults, ...newtonBlock.presets[preset]!.params });
const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);

describe("the Newton's laws lessons describe what their presets load", () => {
  for (const locale of LOCALES) {
    it(`${locale}: every simulation and experiment names the mass, start velocity, slope, friction, push and duration`, () => {
      const w = WORDS[locale];
      let checked = 0;
      for (const { file, src } of lessons(locale)) {
        for (const { preset, text } of setups(src)) {
          const p = paramsOf(preset);
          const push = p.F === 0 || p.push === 0 ? w.none : p.push >= p.duration ? w.always(p, locale) : w.pushed(p, locale);
          const expected =
            w.block(p, locale) + (p.theta === 0 ? w.level : w.slope(p)) + (p.muS === 0 && p.muK === 0 ? w.smooth : w.rough(p, locale)) + push + w.end(p, locale);
          expect(text.includes(expected) || text.includes(capital(expected)), `${file} ${preset}: ${text}\n  expected: ${expected}`).toBe(true);
          checked++;
        }
      }
      // Lessons 1 to 4 run 9 simulations, the laboratory 6 experiments.
      expect(checked).toBe(15);
    });
  }
});

describe("the Newton's laws lessons' descriptions hold", () => {
  const n = UNIT_VALUES["newtons-laws"]!(".").numbers;
  const g = 9.81;
  type BRun = ReturnType<typeof blockRun>;
  /** A run's frames [t, x, v, a, F, f]. */
  const frames = (run: BRun) => Array.from({ length: run.frameCount }, (_, k) => Array.from(run.timeline[0]!.subarray(k * run.dim, (k + 1) * run.dim)));
  const after = (run: BRun, t: number) => frames(run).filter((u) => u[0]! > t + 1e-9);

  it("lesson 1: with no net force the block keeps its velocity; a push changes it only while it acts", () => {
    for (const u of frames(blockRun("coast"))) {
      expect(u[2]).toBe(3);
      expect(u[3]).toBe(0);
    }
    expect(n.coastX).toBeCloseTo(3 * 6, 9);
    const nudge = blockRun("nudge");
    expect(n.nudgeA).toBe(8 / 2);
    for (const u of after(nudge, 1)) {
      expect(u[2]).toBeCloseTo(4, 12);
      expect(u[4]).toBe(0);
    }
    expect(n.nudgeV3).toBe(n.nudgeV);
  });

  it("lesson 1: friction alone slows the block to rest, then vanishes, and the block stays put", () => {
    const rough = blockRun("rough");
    const stop = rough.scene.stops[0]!;
    expect(stop.time).toBeCloseTo(3 / (0.15 * g), 12);
    expect(stop.x).toBeCloseTo(9 / (2 * 0.15 * g), 12);
    expect(n.roughFriction).toBeCloseTo(0.15 * 2 * g, 12);
    for (const u of after(rough, stop.time)) {
      expect(u[2]).toBe(0);
      expect(u[5]).toBe(0);
      expect(u[1]).toBeCloseTo(stop.x, 12);
    }
  });

  it("lesson 2: ΣF = ma, on ice and with friction; twice the mass, half the acceleration", () => {
    expect(n.pushA).toBe(5);
    expect(n.pushV).toBeCloseTo(20, 9);
    expect(n.pushX).toBeCloseTo(40, 9);
    expect(n.heavyA).toBe(n.pushA! / 2);
    expect(n.slideFriction).toBeCloseTo(0.3 * 5 * g, 12);
    expect(n.slideNet).toBeCloseTo(25 - 0.3 * 5 * g, 12);
    expect(n.slideA).toBeCloseTo(n.slideNet! / 5, 12);
    expect(n.netExample).toBe(4);
    expect(n.netCheck).toBe(6);
    expect(n.impulseCheck).toBe(4);
  });

  it("lesson 3: on a level floor N = mg; the held block does not move and friction matches the push", () => {
    const hold = blockRun("hold");
    expect(hold.scene.normal).toBe(hold.scene.weight);
    for (const u of frames(hold)) {
      expect(u[1]).toBe(0);
      expect(u[2]).toBe(0);
      expect(u[5]).toBe(-15);
    }
  });

  it("lesson 3: on the 20° slope N = mg cos θ, and static friction holds the weight's part along it", () => {
    const perch = blockRun("perch");
    const th = (20 * Math.PI) / 180;
    expect(perch.scene.normal).toBeCloseTo(2 * g * Math.cos(th), 12);
    expect(perch.scene.along).toBeCloseTo(2 * g * Math.sin(th), 12);
    for (const u of frames(perch)) {
      expect(u[2]).toBe(0);
      expect(u[5]).toBeCloseTo(perch.scene.along, 12);
    }
    expect(n.normalCheck).toBeCloseTo(8 * g * Math.cos(Math.PI / 6), 9);
  });

  it("lesson 4: static friction holds up to μₛN; past it the block slides against μₖN; the stop does not depend on the mass", () => {
    expect(n.holdMax).toBeCloseTo(0.4 * 5 * g, 12);
    expect(blockRun("hold", { F: 19.5 }).scene.pieces[0]!.motion).toBe(0);
    expect(blockRun("hold", { F: 20 }).scene.pieces[0]!.motion).toBe(1);
    const release = blockRun("release");
    expect(n.releaseDecel).toBeCloseTo(0.3 * g, 12);
    const stop = release.scene.stops[0]!;
    expect(stop.time).toBeCloseTo(2 + n.releaseV! / (0.3 * g), 9);
    for (const u of after(release, stop.time)) expect(u[5]).toBe(0);
    for (const m of [0.5, 2, 10, 20]) {
      const s = blockRun("rough", { m }).scene.stops[0]!;
      expect(s.time).toBeCloseTo(n.roughStopTime!, 9);
      expect(s.x).toBeCloseTo(n.roughStopX!, 9);
    }
    expect(n.stopCheck).toBeCloseTo(36 / (2 * 0.1 * g), 9);
  });

  it("lesson 4: on a slope the block holds while tan θ ≤ μₛ, slides at g(sin θ − μₖ cos θ), and turns back after going up", () => {
    expect(n.reposeAngle).toBeCloseTo((Math.atan(0.5) * 180) / Math.PI, 12);
    expect(blockRun("perch", { theta: 26 }).scene.pieces[0]!.motion).toBe(0);
    expect(blockRun("perch", { theta: 27 }).scene.pieces[0]!.motion).toBe(-1);
    const th = Math.PI / 6;
    expect(n.slopeA).toBeCloseTo(g * (Math.sin(th) - 0.4 * Math.cos(th)), 12);
    const up = blockRun("upslope");
    const turn = up.scene.turns[0]!;
    expect(n.upslopeDecel).toBeCloseTo(g * (Math.sin(th) + 0.4 * Math.cos(th)), 12);
    expect(turn.time).toBeCloseTo(6 / n.upslopeDecel!, 12);
    for (const u of after(up, turn.time)) expect(u[2]).toBeLessThan(0);
    expect(n.angleCheck).toBeCloseTo((Math.atan(0.7) * 180) / Math.PI, 12);
  });

  it("the laboratory: its six changes give what the lessons say", () => {
    expect(n.labHeavyA).toBe(2.5);
    expect(n.labHeavyX).toBeCloseTo(n.pushX! / 2, 9);
    expect(n.labLongerV).toBeCloseTo(2 * n.nudgeV!, 9);
    expect(n.labHarderNet).toBeCloseTo(20 - 0.3 * 5 * g, 12);
    expect(n.labHalfX).toBeCloseTo(2 * n.roughStopX!, 9);
    expect(n.labHalfTime).toBeCloseTo(2 * n.roughStopTime!, 9);
    expect(n.labHeavySlopeA).toBeCloseTo(n.slopeA!, 12);
    expect(n.labSteepA).toBeCloseTo(n.slopeA!, 12);
    expect(n.labAlmostFriction).toBeLessThan(n.labAlmostMax!);
    expect(blockRun("perch", { theta: 25 }).scene.pieces[0]!.motion).toBe(0);
  });
});
