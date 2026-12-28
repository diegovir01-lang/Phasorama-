import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { frictionHeightAt, frictionTrack, type FrictionParams } from "@phasorama/sims";
import { describe, expect, it } from "vitest";
import { conservationRun, UNIT_VALUES } from "../src/content/learn/values";
import { LOCALES } from "../src/lib/learn/model";

/**
 * The conservation of energy unit says what each of its simulations loads (ADR-054): "a car of $m = 1$ kg starts at
 * $x_0 = 3$ m with $v_0 = 0$ m/s in a valley $H = 10$ m deep, with friction $\mu = 0.1$ from $x_a = 0$ m to
 * $x_b = 12$ m, for $t_{\max} = 12$ s" next to a preset must load that mass, start, track, height, rough stretch,
 * spring and duration. Its descriptions in words ("it stays there", "twice as much", "a quarter of the distance",
 * "half the time", "it never crosses it again", "friction holds the car") are checked against the module that runs
 * the laboratory.
 */

const dir = fileURLToPath(new URL("../../../content/learn/energy-conservation/", import.meta.url));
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

/** A number as a lesson writes it in TeX: 0.2 in English, 0{,}2 in Spanish, and −0.2 with a hyphen-minus. */
const tex = (x: number, locale: string) => (locale === "es" ? String(x).replace(".", "{,}") : String(x));
const WORDS = {
  en: {
    car: (p: FrictionParams, l: string) => `a car of $m = ${tex(p.m, l)}$ kg starts at $x_0 = ${tex(p.x0, l)}$ m with $v_0 = ${tex(p.v0, l)}$ m/s`,
    track: {
      level: () => " on a level track",
      slide: (H: string) => ` on a slide $H = ${H}$ m high`,
      drop: (H: string) => ` on a drop $H = ${H}$ m high`,
      valley: (H: string) => ` in a valley $H = ${H}$ m deep`,
      hill: (H: string) => ` on a hill $H = ${H}$ m high`,
      step: (H: string) => ` before a rise $H = ${H}$ m high`,
      coaster: (H: string) => ` on a coaster $H = ${H}$ m high`,
    },
    rough: (p: FrictionParams, l: string) => `, with friction $\\mu = ${tex(p.mu, l)}$ from $x_a = ${tex(p.xa, l)}$ m to $x_b = ${tex(p.xb, l)}$ m`,
    smooth: () => ", without friction",
    spring: (p: FrictionParams) => `, and a spring of $k = ${p.k}$ N/m`,
    end: (p: FrictionParams, l: string) => `, for $t_{\\max} = ${tex(p.duration, l)}$ s.`,
  },
  es: {
    car: (p: FrictionParams, l: string) => `un carrito de $m = ${tex(p.m, l)}$ kg parte de $x_0 = ${tex(p.x0, l)}$ m con $v_0 = ${tex(p.v0, l)}$ m/s`,
    track: {
      level: () => " sobre una pista plana",
      slide: (H: string) => ` sobre un tobogán de $H = ${H}$ m de alto`,
      drop: (H: string) => ` sobre una caída de $H = ${H}$ m de alto`,
      valley: (H: string) => ` en un valle de $H = ${H}$ m de profundidad`,
      hill: (H: string) => ` sobre una colina de $H = ${H}$ m de alto`,
      step: (H: string) => ` antes de una subida de $H = ${H}$ m de alto`,
      coaster: (H: string) => ` sobre una montaña rusa de $H = ${H}$ m de alto`,
    },
    rough: (p: FrictionParams, l: string) => `, con rozamiento $\\mu = ${tex(p.mu, l)}$ de $x_a = ${tex(p.xa, l)}$ m a $x_b = ${tex(p.xb, l)}$ m`,
    smooth: () => ", sin rozamiento",
    spring: (p: FrictionParams) => `, y un resorte de $k = ${p.k}$ N/m`,
    end: (p: FrictionParams, l: string) => `, durante $t_{\\max} = ${tex(p.duration, l)}$ s.`,
  },
} as const;
const paramsOf = (preset: string): FrictionParams => ({ ...frictionTrack.defaults, ...frictionTrack.presets[preset]!.params });
const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);

describe("the conservation of energy lessons describe what their presets load", () => {
  for (const locale of LOCALES) {
    it(`${locale}: every simulation and experiment names the mass, start, track, height, friction, spring and duration`, () => {
      const w = WORDS[locale];
      let checked = 0;
      for (const { file, src } of lessons(locale)) {
        for (const { preset, text } of setups(src)) {
          const p = paramsOf(preset);
          const expected =
            w.car(p, locale) + w.track[p.track](tex(p.H, locale)) + (p.mu > 0 ? w.rough(p, locale) : w.smooth()) + (p.k > 0 ? w.spring(p) : "") + w.end(p, locale);
          expect(text.includes(expected) || text.includes(capital(expected)), `${file} ${preset}: ${text}\n  expected: ${expected}`).toBe(true);
          checked++;
        }
      }
      // Lessons 1 to 4 run 13 simulations, the laboratory 6 experiments.
      expect(checked).toBe(19);
    });
  }
});

describe("the conservation of energy lessons' descriptions hold", () => {
  const n = UNIT_VALUES["energy-conservation"]!(".").numbers;
  const g = 9.81;
  type CRun = ReturnType<typeof conservationRun>;
  /** A run's frames [t, x, v, h, K, U_g, U_e, Q, E]. */
  const frames = (run: CRun) => Array.from({ length: run.frameCount }, (_, k) => Array.from(run.timeline[0]!.subarray(k * run.dim, (k + 1) * run.dim)));
  const events = (run: CRun, kind: string) => run.scene.events.filter((e) => e.kind === kind);
  const slope = (run: CRun, x: number) => (frictionHeightAt(run.scene.profile, x + 1e-6) - frictionHeightAt(run.scene.profile, x - 1e-6)) / 2e-6;

  it("every run: E = K + U_g + U_e, E + Q stays E₀, Q never falls and K is never negative", () => {
    for (const name of Object.keys(frictionTrack.presets)) {
      const run = conservationRun(name);
      const E0 = run.scene.start.E;
      let Q = 0;
      for (const u of frames(run)) {
        expect(u[4]! + u[5]! + u[6]!, `${name} at ${u[0]}`).toBeCloseTo(u[8]!, 12);
        expect(u[8]! + u[7]!, `${name} at ${u[0]}`).toBeCloseTo(E0, 6);
        expect(u[7]!, `${name} at ${u[0]}`).toBeGreaterThanOrEqual(Q - 1e-12);
        expect(u[4], `${name} at ${u[0]}`).toBeGreaterThanOrEqual(0);
        Q = u[7]!;
      }
    }
  });

  it("lesson 1: without friction E stays and the car climbs back to 5 m; with it, each swing climbs less; the patch takes μmg·4 m", () => {
    expect(n.smoothE).toBeCloseTo(g * 5, 12);
    expect(n.smoothTurnH).toBeCloseTo(5, 9);
    expect(n.smoothTurnX).toBeCloseTo(9, 9);
    for (const u of frames(conservationRun("smooth"))) expect(u[7]).toBe(0);
    expect(n.valleyV).toBeLessThan(n.smoothV!);
    expect(n.valleyTurnH).toBeLessThan(5);
    expect(n.valleyQ).toBeCloseTo(n.smoothE! - n.valleyEnd!, 6);
    expect(n.valleyEnd).toBeLessThan(0.05);
    expect(n.patchK0).toBe(18);
    expect(n.patchQ).toBeCloseTo(0.2 * g * 4, 9);
    expect(n.patchV).toBeCloseTo(Math.sqrt(2 * (18 - 0.2 * g * 4)), 9);
    expect(n.patchEnter).toBeCloseTo(4 / 6, 9);
    for (const u of frames(conservationRun("patch"))) {
      if (u[1]! <= 4) expect(u[2]).toBeCloseTo(6, 12);
      if (u[1]! >= 8) expect(u[2]).toBeCloseTo(n.patchV!, 9);
    }
    expect(n.heatCheck).toBeCloseTo(58.86, 12);
  });

  it("lesson 2: the car stops at v₀²/(2μg) and stays; the slide stops it h/μ into the floor; the spring's ½kx² over μmg", () => {
    expect(n.stopD).toBeCloseTo(36 / (2 * 0.3 * g), 9);
    expect(n.stopTime).toBeCloseTo(6 / (0.3 * g), 9);
    expect(n.stopQ).toBeCloseTo(18, 9);
    for (const u of frames(conservationRun("stop"))) if (u[0]! >= n.stopTime!) expect(u[1]).toBeCloseTo(n.stopD!, 9);
    expect(n.slideH).toBeCloseTo(2, 9);
    expect(n.slideV).toBeCloseTo(Math.sqrt(2 * g * 2), 9);
    expect(n.slideD).toBeCloseTo(2 / 0.4, 9);
    expect(n.slideStopX).toBeCloseTo(11, 9);
    expect(n.launchU).toBeCloseTo(20, 12);
    expect(n.launchV).toBeCloseTo(0.2 * Math.sqrt(1000), 9);
    expect(n.launchD).toBeCloseTo(20 / (0.25 * g), 9);
    expect(n.sledCheck).toBeCloseTo(5, 12);
  });

  it("lesson 3: friction holds the car where the slope is under μ and not over it; curves cost more than μmgΔx; the hill turns it back", () => {
    const stick = conservationRun("stick");
    expect(stick.scene.events.map((e) => [e.kind, e.time])).toEqual([["stop", 0]]);
    for (const u of frames(stick)) expect(u[1]).toBe(0.6);
    const s = Math.abs(slope(stick, 0.6));
    expect(s).toBeGreaterThan(0.1);
    expect(s).toBeLessThan(0.3);
    expect(s.toFixed(2)).toBe("0.17");
    expect(conservationRun("slip").scene.exit!.side).toBe("right");
    expect(n.roughQ).toBeGreaterThan(n.roughFlat!);
    expect(n.roughV).toBeCloseTo(Math.sqrt(2 * (g * 5 - n.roughQ!)), 9);
    expect(n.hillFree).toBeCloseTo(Math.sqrt(2 * g * 4), 12);
    expect(n.hillTurnH).toBeLessThan(4);
    expect(n.hillTurnQ).toBeCloseTo(n.hillE! - g * n.hillTurnH!, 6);
    expect(conservationRun("hill").scene.exit!.side).toBe("left");
    expect(n.rampCheck).toBeCloseTo(0.2 * 2 * g * (Math.sqrt(3) / 2) * 4, 12);
  });

  it("lesson 4: the swings climb less each time; the stop dissipates μmgv, half its first value on average; the coaster crosses twice", () => {
    const valley = conservationRun("valley");
    const heights = events(valley, "turn").map((e) => frictionHeightAt(valley.scene.profile, e.x));
    expect(heights.length).toBeGreaterThanOrEqual(6);
    for (let k = 1; k < heights.length; k++) expect(heights[k]).toBeLessThan(heights[k - 1]!);
    expect(heights.slice(0, 6).map((h) => h.toFixed(2))).toEqual(["2.78", "1.52", "0.80", "0.37", "0.12", heights[5]!.toFixed(2)]);
    expect(Math.abs(slope(valley, n.valleyStopX!))).toBeLessThanOrEqual(0.1);
    expect(n.stopP0).toBeCloseTo(0.3 * g * 6, 12);
    expect(n.stopPMean).toBeCloseTo(n.stopP0! / 2, 9);
    const coaster = conservationRun("coaster");
    const over = coaster.scene.events.filter((e) => e.kind === "pass" && e.x === 6);
    expect(over).toHaveLength(2);
    expect(over[0]!.v).toBeGreaterThan(0);
    expect(over[1]!.v).toBeLessThan(0);
    expect(n.coasterQ! + n.coasterEnd!).toBeCloseTo(n.coasterE!, 6);
    expect(n.coasterEnd).toBeLessThan(g * 6);
    expect(n.powerCheck).toBe(150);
    expect(n.bounceCheck).toBeCloseTo(25, 12);
  });

  it("the laboratory: its six changes give what the lessons say", () => {
    expect(n.labLongerQ).toBeCloseTo(2 * n.patchQ!, 9);
    expect(n.labLongerV).toBeCloseTo(Math.sqrt(2 * (18 - n.labLongerQ!)), 9);
    expect(conservationRun("patch", { xb: 12 }).scene.exit!.side).toBe("right");
    expect(n.labHeavyD).toBeCloseTo(n.stopD!, 9);
    expect(n.labHeavyQ).toBeCloseTo(72, 9);
    expect(conservationRun("stop", { m: 4 }).scene.stop!.time).toBeCloseTo(n.stopTime!, 9);
    expect(n.labSlowD).toBeCloseTo(n.stopD! / 4, 9);
    expect(n.labSlowTime).toBeCloseTo(n.stopTime! / 2, 9);
    expect(n.labRougherD).toBeCloseTo(n.slideD! / 2, 9);
    expect(conservationRun("slide", { mu: 0.8 }).scene.events.find((e) => e.kind === "rough")!.v).toBeCloseTo(n.slideV!, 12);
    expect(n.labSofterU).toBeCloseTo(5, 12);
    expect(n.labSofterD).toBeCloseTo(n.launchD! / 4, 9);
    const faster = conservationRun("hill", { v0: 11 });
    expect(faster.scene.events.find((e) => e.kind === "pass")!.x).toBe(6);
    expect(n.labFasterTopV).toBeLessThan(n.labFasterFree!);
    expect(faster.scene.exit!.side).toBe("right");
    expect(n.labFasterTopV).toBeCloseTo(Math.sqrt(2 * (60.5 - g * 4 - n.labFasterTopQ!)), 9);
  });
});
