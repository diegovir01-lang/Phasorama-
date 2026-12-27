import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { energyTrack, type EnergyParams } from "@phasorama/sims/energy-track";
import { describe, expect, it } from "vitest";
import { energyRun, UNIT_VALUES } from "../src/content/learn/values";
import { LOCALES } from "../src/lib/learn/model";

/**
 * The kinetic and potential energy unit says what each of its simulations loads (ADR-053): "a car of $m = 1$ kg
 * starts at $x_0 = 3$ m with $v_0 = 0$ m/s in a valley $H = 10$ m deep, for $t_{\max} = 6$ s" next to a preset must
 * load that mass, start, track, height, spring, zero of U_g and duration. Its descriptions in words ("E stays the
 * same", "the motion is unchanged", "it stays there", "back to 6 m/s", "up to 5 m on the other side", "twice the
 * speed, four times the height") are checked against the module that runs the laboratory.
 */

const dir = fileURLToPath(new URL("../../../content/learn/kinetic-potential-energy/", import.meta.url));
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
    car: (p: EnergyParams, l: string) => `a car of $m = ${tex(p.m, l)}$ kg starts at $x_0 = ${tex(p.x0, l)}$ m with $v_0 = ${tex(p.v0, l)}$ m/s`,
    track: {
      level: () => " on a level track",
      slide: (H: string) => ` on a slide $H = ${H}$ m high`,
      drop: (H: string) => ` on a drop $H = ${H}$ m high`,
      valley: (H: string) => ` in a valley $H = ${H}$ m deep`,
      hill: (H: string) => ` on a hill $H = ${H}$ m high`,
      step: (H: string) => ` before a rise $H = ${H}$ m high`,
      coaster: (H: string) => ` on a coaster $H = ${H}$ m high`,
    },
    spring: (p: EnergyParams) => `, with a spring of $k = ${p.k}$ N/m`,
    zero: (p: EnergyParams, l: string) => `, with $U_g = 0$ at $h_{\\text{ref}} = ${tex(p.href, l)}$ m`,
    end: (p: EnergyParams, l: string) => `, for $t_{\\max} = ${tex(p.duration, l)}$ s.`,
  },
  es: {
    car: (p: EnergyParams, l: string) => `un carrito de $m = ${tex(p.m, l)}$ kg parte de $x_0 = ${tex(p.x0, l)}$ m con $v_0 = ${tex(p.v0, l)}$ m/s`,
    track: {
      level: () => " sobre una pista plana",
      slide: (H: string) => ` sobre un tobogán de $H = ${H}$ m de alto`,
      drop: (H: string) => ` sobre una caída de $H = ${H}$ m de alto`,
      valley: (H: string) => ` en un valle de $H = ${H}$ m de profundidad`,
      hill: (H: string) => ` sobre una colina de $H = ${H}$ m de alto`,
      step: (H: string) => ` antes de una subida de $H = ${H}$ m de alto`,
      coaster: (H: string) => ` sobre una montaña rusa de $H = ${H}$ m de alto`,
    },
    spring: (p: EnergyParams) => `, con un resorte de $k = ${p.k}$ N/m`,
    zero: (p: EnergyParams, l: string) => `, con $U_g = 0$ en $h_{\\text{ref}} = ${tex(p.href, l)}$ m`,
    end: (p: EnergyParams, l: string) => `, durante $t_{\\max} = ${tex(p.duration, l)}$ s.`,
  },
} as const;
const paramsOf = (preset: string): EnergyParams => ({ ...energyTrack.defaults, ...energyTrack.presets[preset]!.params });
const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);

describe("the kinetic and potential energy lessons describe what their presets load", () => {
  for (const locale of LOCALES) {
    it(`${locale}: every simulation and experiment names the mass, start, track, height, spring, zero and duration`, () => {
      const w = WORDS[locale];
      let checked = 0;
      for (const { file, src } of lessons(locale)) {
        for (const { preset, text } of setups(src)) {
          const p = paramsOf(preset);
          const expected =
            w.car(p, locale) + w.track[p.track](tex(p.H, locale)) + (p.k > 0 ? w.spring(p) : "") + (p.href !== 0 ? w.zero(p, locale) : "") + w.end(p, locale);
          expect(text.includes(expected) || text.includes(capital(expected)), `${file} ${preset}: ${text}\n  expected: ${expected}`).toBe(true);
          checked++;
        }
      }
      // Lessons 1 to 4 run 13 simulations, the laboratory 6 experiments.
      expect(checked).toBe(19);
    });
  }
});

describe("the kinetic and potential energy lessons' descriptions hold", () => {
  const n = UNIT_VALUES["kinetic-potential-energy"]!(".").numbers;
  const g = 9.81;
  type ERun = ReturnType<typeof energyRun>;
  /** A run's frames [t, x, v, h, K, U_g, U_e, E]. */
  const frames = (run: ERun) => Array.from({ length: run.frameCount }, (_, k) => Array.from(run.timeline[0]!.subarray(k * run.dim, (k + 1) * run.dim)));
  const events = (run: ERun, kind: string) => run.scene.events.filter((e) => e.kind === kind);

  it("every run: E = K + U_g + U_e stays what it started at, and the car never goes where U > E", () => {
    for (const name of Object.keys(energyTrack.presets)) {
      const run = energyRun(name);
      const E0 = run.scene.start.E;
      for (const u of frames(run)) {
        expect(u[4]! + u[5]! + u[6]!, `${name} at ${u[0]}`).toBeCloseTo(u[7]!, 12);
        expect(u[7], `${name} at ${u[0]}`).toBeCloseTo(E0, 6);
        expect(u[4], `${name} at ${u[0]}`).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("lesson 1: ½mv²; twice the speed is four times the energy; the climb turns at v₀²/(2g) and comes back at 6 m/s", () => {
    expect(n.cruiseK).toBe(16);
    for (const u of frames(energyRun("cruise"))) expect(u[2]).toBe(4);
    expect(n.squareHigh).toBe(4 * n.squareLow!);
    expect(n.climbK).toBe(36);
    expect(n.climbH).toBeCloseTo(36 / (2 * g), 9);
    expect(n.climbBackV).toBeCloseTo(6, 9);
    const climb = energyRun("climb");
    expect(climb.scene.exit!.side).toBe("left");
    expect(n.heightCheck).toBeCloseTo(0.5 * 15 * 15 / g, 12);
  });

  it("lesson 2: m g h, whatever the path; every slide gives √(2gh); moving the zero moves E, not the motion", () => {
    expect(n.slideU).toBeCloseTo(g * 5, 12);
    expect(n.slideV).toBeCloseTo(Math.sqrt(2 * g * 5), 9);
    expect(n.dropV).toBeCloseTo(n.slideV!, 9);
    expect(n.dropTime).toBeLessThan(n.slideTime!);
    expect(n.valleyV).toBeCloseTo(n.slideV!, 9);
    expect(n.valleyTurnX).toBeCloseTo(9, 9);
    expect(n.valleyTurnH).toBeCloseTo(5, 9);
    expect(n.valleyE).toBeCloseTo(g * 5, 12);
    expect(n.zeroE).toBeCloseTo(0, 12);
    expect(n.zeroBottomU).toBeCloseTo(-g * 5, 12);
    const a = frames(energyRun("valley"));
    const b = frames(energyRun("zero"));
    expect(b.length).toBe(a.length);
    a.forEach((u, k) => {
      expect(b[k]![1]).toBe(u[1]);
      expect(b[k]![2]).toBe(u[2]);
      expect(b[k]![5]).toBeCloseTo(u[5]! - g * 5, 9);
    });
    expect(n.ugCheck).toBeCloseTo(294.3, 9);
  });

  it("lesson 3: ½kx², the same stretched or compressed; the spring launches at |x₀|√(k/m) and catches a car at √(2U/k)", () => {
    expect(n.launchU).toBeCloseTo(20, 12);
    expect(n.launchV).toBeCloseTo(0.2 * Math.sqrt(1000), 9);
    expect(n.launchupH).toBeCloseTo(20 / g, 9);
    expect(events(energyRun("launchup"), "turn")[1]!.x).toBeCloseTo(-0.2, 9);
    expect(n.bounceU).toBeCloseTo(g * 2, 12);
    expect(n.bounceC).toBeCloseTo(Math.sqrt((2 * g * 2) / 200), 9);
    expect(events(energyRun("bounce"), "turn")[1]!.x).toBeCloseTo(3, 9);
    expect(n.launchCheck).toBeCloseTo(Math.sqrt(8), 12);
    expect(n.bounceCheck).toBeCloseTo(15, 12);
  });

  it("lesson 4: turning points where U = E; over the hill with E above its top; a car rests on the top until it is nudged", () => {
    expect(n.trappedE).toBe(50);
    expect(n.hillU).toBeCloseTo(58.86, 12);
    expect(n.trappedH).toBeCloseTo(50 / g, 9);
    expect(n.trappedH).toBeLessThan(6);
    const trapped = energyRun("trapped");
    expect(trapped.scene.region.wall || trapped.scene.region.escapes).toBe(false);
    for (const u of frames(trapped)) expect(u[1]).toBeLessThan(6);
    expect(n.overE).toBe(72);
    expect(n.overTopV).toBeCloseTo(Math.sqrt(2 * (72 - 58.86)), 9);
    expect(n.overH).toBeCloseTo(72 / g, 9);
    expect(n.overRight).toBeGreaterThan(9);
    const perch = energyRun("perch");
    expect(perch.scene.events).toHaveLength(0);
    for (const u of frames(perch)) expect(u[1]).toBe(6);
    const eq = perch.scene.equilibria;
    expect(eq.map((e) => [e.x, e.kind])).toEqual([
      [3, "stable"],
      [6, "unstable"],
      [9, "stable"],
    ]);
    expect(n.nudgeK).toBeCloseTo(0.125, 12);
    expect(n.nudgeV).toBeCloseTo(Math.sqrt(2 * (0.125 + g * 4)), 9);
    expect(n.nudgeH).toBeCloseTo(6 + 0.125 / g, 9);
  });

  it("the laboratory: its six changes give what the lessons say", () => {
    expect(n.labFastK).toBe(4 * n.climbK!);
    expect(n.labFastH).toBeCloseTo(4 * n.climbH!, 9);
    expect(n.labHeavyU).toBeCloseTo(2 * n.slideU!, 12);
    expect(n.labHeavyV).toBeCloseTo(n.slideV!, 9);
    expect(n.labHalfU).toBeCloseTo(n.slideU! / 2, 12);
    expect(n.labHalfV).toBeCloseTo(n.slideV! / Math.SQRT2, 9);
    expect(n.labStiffC).toBeCloseTo(n.bounceC! / 2, 9);
    expect(n.labDeeperU).toBeCloseTo(4 * n.launchU!, 12);
    expect(n.labDeeperV).toBeCloseTo(2 * n.launchV!, 9);
    expect(energyRun("trapped", { v0: 12 }).scene.events.find((e) => e.kind === "pass" && e.x === 6)!.v).toBeCloseTo(n.overTopV!, 12);
  });
});
