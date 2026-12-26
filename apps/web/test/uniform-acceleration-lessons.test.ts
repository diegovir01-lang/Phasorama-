import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { acceleratedMotion, strobeEvery, type MotionParams } from "@phasorama/sims/accelerated-motion";
import { describe, expect, it } from "vitest";
import { motionRun, UNIT_VALUES } from "../src/content/learn/values";
import { LOCALES } from "../src/lib/learn/model";

/**
 * The uniformly accelerated motion unit says what each of its simulations loads (ADR-049): "A starts at $x_0 = 0$ m
 * with $v_0 = 20$ m/s and $a = -5$ m/s², staying at rest once it stops, for up to $t_{\max} = 6$ s" next to a preset must
 * load that start, velocity, acceleration, rule at rest, reaction time, second mover and duration. Its descriptions in
 * words ("the odd numbers", "it stays at rest", "the way down replays the way up") are checked against the module that
 * runs the laboratory.
 */

const dir = fileURLToPath(new URL("../../../content/learn/uniform-acceleration/", import.meta.url));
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

/** A number as a lesson writes it in TeX: 9.81 in English, 9{,}81 in Spanish. */
const tex = (x: number, locale: string) => (locale === "es" ? String(x).replace(".", "{,}") : String(x));
const WORDS = {
  en: {
    a: (p: MotionParams, l: string) => `A starts at $x_0 = ${tex(p.x0, l)}$ m with $v_0 = ${tex(p.v0, l)}$ m/s and $a = ${tex(p.a, l)}$ m/s²`,
    delay: (p: MotionParams, l: string) => ` from $t_r = ${tex(p.reaction, l)}$ s on`,
    stops: ", staying at rest once it stops",
    turns: ", turning back when it comes to rest",
    b: (p: MotionParams, l: string) => `; B starts at $x_{\\mathrm B}(0) = ${tex(p.xB, l)}$ m with $v_{\\mathrm B}(0) = ${tex(p.vB, l)}$ m/s and $a_{\\mathrm B} = ${tex(p.aB, l)}$ m/s²`,
    end: (p: MotionParams, l: string) => `, for up to $t_{\\max} = ${tex(p.duration, l)}$ s.`,
  },
  es: {
    a: (p: MotionParams, l: string) => `A parte de $x_0 = ${tex(p.x0, l)}$ m con $v_0 = ${tex(p.v0, l)}$ m/s y $a = ${tex(p.a, l)}$ m/s²`,
    delay: (p: MotionParams, l: string) => ` desde $t_r = ${tex(p.reaction, l)}$ s`,
    stops: ", y se queda en reposo al detenerse",
    turns: ", y da la vuelta al llegar al reposo",
    b: (p: MotionParams, l: string) => `; B parte de $x_{\\mathrm B}(0) = ${tex(p.xB, l)}$ m con $v_{\\mathrm B}(0) = ${tex(p.vB, l)}$ m/s y $a_{\\mathrm B} = ${tex(p.aB, l)}$ m/s²`,
    end: (p: MotionParams, l: string) => `, durante como máximo $t_{\\max} = ${tex(p.duration, l)}$ s.`,
  },
} as const;
const paramsOf = (preset: string): MotionParams => ({ ...acceleratedMotion.defaults, ...acceleratedMotion.presets[preset]!.params });
/** Whether the acceleration works against the start velocity, so that the mover comes to rest at some point. */
const opposes = (p: MotionParams) => p.v0 !== 0 && p.a !== 0 && Math.sign(p.v0) !== Math.sign(p.a);

describe("the uniform acceleration lessons describe what their presets load", () => {
  for (const locale of LOCALES) {
    it(`${locale}: every simulation and experiment names A's start, velocity, acceleration, delay, rule at rest, B and duration`, () => {
      const w = WORDS[locale];
      let checked = 0;
      for (const { file, src } of lessons(locale)) {
        for (const { preset, text } of setups(src)) {
          const p = paramsOf(preset);
          const where = `${file} ${preset}`;
          const rest = opposes(p) ? (p.stops ? w.stops : w.turns) : "";
          const expected = w.a(p, locale) + (p.reaction > 0 ? w.delay(p, locale) : "") + rest + (p.second ? w.b(p, locale) : "") + w.end(p, locale);
          expect(text, where).toContain(expected);
          if (!opposes(p)) {
            expect(text, `${where}: no rule at rest`).not.toContain(w.stops);
            expect(text, `${where}: no rule at rest`).not.toContain(w.turns);
          }
          checked++;
        }
      }
      // Lessons 1 to 4 run 8 simulations, the laboratory 6 experiments.
      expect(checked).toBe(14);
    });
  }
});

describe("the uniform acceleration lessons' descriptions hold", () => {
  const n = UNIT_VALUES["uniform-acceleration"]!(".").numbers;
  const g = 9.81;
  type MRun = ReturnType<typeof motionRun>;
  /** A run's frames [t, xA, vA, aA, xB, vB, aB]. */
  const frames = (run: MRun) => Array.from({ length: run.frameCount }, (_, k) => Array.from(run.timeline[0]!.subarray(k * run.dim, (k + 1) * run.dim)));
  const at = (run: MRun, t: number) => frames(run)[Math.round(t / 0.02)]!;

  it("lesson 1: from rest at 2 m/s², the distances in successive seconds are the odd numbers, 2 m apart", () => {
    const run = motionRun("start");
    const xs = [0, 1, 2, 3, 4, 5].map((t) => at(run, t)[1]!);
    const gaps = xs.slice(1).map((x, i) => x - xs[i]!);
    gaps.forEach((d, i) => expect(d).toBeCloseTo(2 * i + 1, 9));
    expect([n.startGap1, n.startGap2, n.startGap3, n.startGap4]).toEqual([1, 3, 5, 7]);
    expect(n.startGapStep).toBe(2);
  });

  it("lesson 1: the ball on the ramp is at rest for an instant at 3 s and turns back; the braking car stays at rest with a = 0", () => {
    const ramp = motionRun("ramp");
    expect(ramp.scene.turnA!.time).toBeCloseTo(3, 12);
    expect(at(ramp, 3)[2]).toBeCloseTo(0, 9);
    expect(at(ramp, 3)[3]).toBe(-2);
    expect(at(ramp, 4)[2]).toBeLessThan(0);
    const brake = motionRun("brake");
    for (const u of frames(brake).filter((u) => u[0]! > brake.scene.stopA!.time + 1e-9)) {
      expect(u[2]).toBe(0);
      expect(u[3]).toBe(0);
      expect(u[1]).toBeCloseTo(brake.scene.stopA!.x, 12);
    }
  });

  it("lesson 2: the area is a trapezoid, the average is (v₀ + v)/2, x = t² from rest, and the runway follows v² = 2a(x − x₀)", () => {
    expect(n.movingX).toBeCloseTo(((10 + n.movingV!) / 2) * 8, 9);
    expect(n.movingAverage).toBeCloseTo(n.movingX! / 8, 9);
    expect(n.movingRect! + n.movingTriangle!).toBeCloseTo(n.movingX!, 9);
    expect([n.startX1, n.startX2, n.startX3, n.startX4]).toEqual([1, 4, 9, 16]);
    expect(n.runwayLength).toBeCloseTo((80 * 80) / (2 * 2), 9);
    expect(n.runwayTime).toBeCloseTo(80 / 2, 9);
  });

  it("lesson 3: braking distance and time, the reaction's share, and the ramp's way down replaying its way up", () => {
    expect(n.brakeX).toBeCloseTo((20 * 20) / (2 * 5), 9);
    expect(n.brakeTime).toBeCloseTo(20 / 5, 9);
    expect(n.reactionThinking! + n.reactionBraking!).toBeCloseTo(n.reactionX!, 9);
    expect(n.reactionX).toBeCloseTo(25 * 1 + (25 * 25) / 10, 9);
    const ramp = motionRun("ramp").scene;
    expect(ramp.endReason).toBe("ground");
    expect(ramp.end).toBeCloseTo(2 * ramp.turnA!.time, 9);
    expect(n.rampBackV).toBeCloseTo(-6, 9);
    expect(n.rampTurnX).toBeCloseTo((6 * 6) / (2 * 2), 9);
  });

  it("lesson 3: the car catches the truck at twice its speed, and the gap is widest when their speeds are equal", () => {
    const run = motionRun("chase");
    expect(n.chaseMeetV).toBeCloseTo(2 * 24, 9);
    expect(n.chaseMeet).toBeCloseTo((2 * 24) / 3, 9);
    expect(n.chaseEqual).toBeCloseTo(24 / 3, 9);
    const gaps = frames(run).map((u) => u[4]! - u[1]!);
    const widest = gaps.indexOf(Math.max(...gaps));
    expect(frames(run)[widest]![0]).toBeCloseTo(n.chaseEqual!, 9);
    expect(gaps[widest]).toBeCloseTo(n.chaseGap!, 9);
    // The truck leads until they meet.
    for (const u of frames(run).filter((u) => u[0]! > 0 && u[0]! < n.chaseMeet! - 1e-9)) expect(u[4]).toBeGreaterThan(u[1]!);
  });

  it("lesson 4: the fall in successive seconds is 1, 3, 5 times ½g; the drop lands after √(2h/g) at −√(2gh)", () => {
    expect(n.fallFirst).toBeCloseTo(g / 2, 2);
    expect(n.fallSecond! / n.fallFirst!).toBeCloseTo(3, 2);
    expect(n.fallThird! / n.fallFirst!).toBeCloseTo(5, 2);
    const drop = motionRun("drop").scene;
    expect(drop.endReason).toBe("ground");
    expect(drop.end).toBeCloseTo(Math.sqrt((2 * 45) / g), 9);
    expect(n.dropV).toBeCloseTo(-Math.sqrt(2 * g * 45), 2);
  });

  it("lesson 4: thrown up, the ball comes down as long as it went up, at its launch speed, and a = −g at every moment, the top too", () => {
    const run = motionRun("throw");
    const s = run.scene;
    expect(s.turnA!.time).toBeCloseTo(15 / g, 12);
    expect(s.turnA!.x).toBeCloseTo((15 * 15) / (2 * g), 12);
    expect(s.end).toBeCloseTo(2 * s.turnA!.time, 9);
    const last = frames(run)[run.frameCount - 1]!;
    expect(last[2]).toBeCloseTo(-15, 9);
    for (const u of frames(run)) expect(u[3]).toBe(-g);
  });

  it("laboratory: the strobe is every second in a long run and more often in a short one", () => {
    expect(strobeEvery(10)).toBe(1);
    expect(strobeEvery(5)).toBeLessThan(1);
    expect(strobeEvery(3)).toBeLessThan(strobeEvery(5));
  });

  it("laboratory: twice the acceleration doubles every gap; from rest only the triangle is left; half the speed stops in a quarter", () => {
    expect(n.labDoubleX).toBeCloseTo(2 * n.startX!, 9);
    expect([n.labDoubleGap1, n.labDoubleGap2, n.labDoubleGap3, n.labDoubleGap4]).toEqual([2, 6, 10, 14]);
    expect(n.labTriangleX).toBeCloseTo(n.movingTriangle!, 9);
    expect(n.labHalfX).toBeCloseTo(n.brakeX! / 4, 9);
    expect(n.labHalfTime).toBeCloseTo(n.brakeTime! / 2, 9);
  });

  it("laboratory: an extra second of reaction adds 25 m; thrown up or down at 10 m/s, the ball lands at the same speed; half the truck's speed halves the meeting time and quarters the widest gap", () => {
    expect(n.labReactionX! - n.reactionX!).toBeCloseTo(25, 9);
    expect(n.labReactionTime! - n.reactionTime!).toBeCloseTo(1, 9);
    const up = motionRun("drop", { v0: 10 });
    const down = motionRun("drop", { v0: -10 });
    expect(frames(up)[up.frameCount - 1]![2]).toBeCloseTo(frames(down)[down.frameCount - 1]![2]!, 9);
    expect(up.scene.end - down.scene.end).toBeCloseTo((2 * 10) / g, 9);
    expect(n.labChaseMeet).toBeCloseTo(n.chaseMeet! / 2, 9);
    expect(n.labChaseEqual).toBeCloseTo(n.chaseEqual! / 2, 9);
    expect(n.labChaseGap).toBeCloseTo(n.chaseGap! / 4, 9);
  });
});
