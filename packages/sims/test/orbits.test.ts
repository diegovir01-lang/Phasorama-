import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseRunConfig, RecordingCtx, type RunConfig } from "@phasorama/sim-core";
import { describe, expect, it } from "vitest";
import { orbits, type OrbitParams } from "../src/index";
import {
  apsidesOnRun,
  circularSpeed,
  conic,
  crashFrame,
  CRASH_RADIUS,
  effectivePotential,
  escapeSpeed,
  gm,
  kepler,
  layout,
  measurePeriod,
  orbitOf,
  potentialRange,
  sweptArea,
} from "../src/orbits";
import { configFor, STANDARD_THEME, STANDARD_VIEW } from "./harness";

const fixture = (name: string) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../../../science/fixtures/${name}.json`, import.meta.url)), "utf8")) as unknown;

interface Trajectory {
  params: OrbitParams;
  initial: number[];
  dt: number;
  substeps: number;
  frames: number;
  tolerance: number;
  states: number[][];
}

interface Elements {
  mass: number;
  start: number[];
  energy: number;
  angularMomentum: number;
  eccentricity: number;
  periapsisAngle: number;
  semiLatus: number;
  periapsis: number;
  semiMajor?: number;
  apoapsis?: number;
  period?: number;
}

interface Structure {
  symbolic: { gmSunValue: number };
  presets: { preset: string; mass: number; elements: Elements[] }[];
  grid: Elements[];
  kepler: { preset: string; mass: number; start: number[]; times: number[]; positions: number[][] }[];
  periods: { preset: string; mass: number; start: number[]; period: number }[];
}
const structure = fixture("orbits-structure") as Structure;

const config = (over: Partial<RunConfig<OrbitParams>> = {}): RunConfig<OrbitParams> =>
  parseRunConfig(orbits, {
    simId: "orbits",
    simVersion: orbits.version,
    params: { mass: 1 },
    initial: [[1, 0, 0, 7.5]],
    seed: 0,
    dt: 0.0005,
    substeps: 20,
    frames: 500,
    ...over,
  });

const run = (preset: string) => orbits.simulate(configFor(orbits, preset));
const P = (mass: number): OrbitParams => ({ mass });
/** The difference of two angles, wrapped to (−π, π]. */
const angleGap = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

describe("orbits: physics", () => {
  it.each(["orbits", "orbits-oblique"])("matches SciPy DOP853 (rtol = atol = 1e-12): %s", (name) => {
    const fx = fixture(name) as Trajectory;
    const r = orbits.simulate(config({ params: fx.params, initial: [fx.initial], dt: fx.dt, substeps: fx.substeps, frames: fx.frames }));
    let err = 0;
    let ref = 0;
    fx.states.forEach((row, k) =>
      row.forEach((v, j) => {
        err = Math.max(err, Math.abs(r.timeline[0]![k * 4 + j]! - v));
        ref = Math.max(ref, Math.abs(v));
      }),
    );
    expect(err / Math.max(1, ref)).toBeLessThan(fx.tolerance);
  });

  it("GM is 4π² M: the Earth at 1 AU goes round at 2π AU/yr, and escapes at √2 times that", () => {
    expect(gm(P(1))).toBeCloseTo(structure.symbolic.gmSunValue, 13);
    expect(gm(P(2))).toBe(2 * gm(P(1)));
    expect(circularSpeed(P(1), 1)).toBeCloseTo(2 * Math.PI, 14);
    expect(escapeSpeed(P(1), 1) / circularSpeed(P(1), 1)).toBeCloseTo(Math.SQRT2, 14);
  });

  it("finds mpmath's elements for every preset and the whole grid of starts", () => {
    const all = [...structure.presets.flatMap((p) => p.elements), ...structure.grid];
    expect(all.length).toBeGreaterThan(50);
    for (const el of all) {
      const [x, y, vx, vy] = el.start as [number, number, number, number];
      const o = orbitOf(P(el.mass), x, y, vx, vy);
      const rel = (a: number, b: number) => Math.abs(a - b) / Math.max(1, Math.abs(b));
      expect(rel(o.energy, el.energy)).toBeLessThan(1e-12);
      expect(rel(o.angularMomentum, el.angularMomentum)).toBeLessThan(1e-13);
      expect(Math.abs(o.eccentricity - el.eccentricity)).toBeLessThan(1e-12);
      expect(rel(o.semiLatus, el.semiLatus)).toBeLessThan(1e-12);
      expect(rel(o.periapsis, el.periapsis)).toBeLessThan(1e-12);
      if (el.eccentricity > 1e-9) expect(angleGap(o.periapsisAngle, el.periapsisAngle)).toBeLessThan(1e-10);
      if (el.period !== undefined) {
        expect(rel(o.semiMajor, el.semiMajor!)).toBeLessThan(1e-12);
        expect(rel(o.apoapsis, el.apoapsis!)).toBeLessThan(1e-12);
        expect(rel(o.period, el.period)).toBeLessThan(1e-12);
      } else {
        expect(o.period).toBe(Infinity);
        expect(o.apoapsis).toBe(Infinity);
      }
    }
  });

  it("names the shape by the eccentricity: circle, ellipse, parabola, hyperbola, and a fall into the star", () => {
    expect(orbitOf(P(1), 1, 0, 0, 2 * Math.PI).kind).toBe("circle");
    expect(orbitOf(P(1), 1, 0, 0, 7.5).kind).toBe("ellipse");
    expect(orbitOf(P(1), 1, 0, 0, escapeSpeed(P(1), 1)).kind).toBe("parabola");
    expect(orbitOf(P(1), 1, 0, 0, 10).kind).toBe("hyperbola");
    expect(orbitOf(P(1), 1, 0, 0, 0.3).kind).toBe("crash");
    expect(orbitOf(P(1), 1, 0, 0, 0.3).periapsis).toBeLessThan(CRASH_RADIUS);
  });

  it("follows Kepler's solution: every preset within 1e-5 AU of mpmath's positions, most within 1e-8", () => {
    for (const c of structure.kepler) {
      const frameDt = 0.01;
      const fine = c.preset === "heavy" ? 0.005 : frameDt;
      const frames = Math.round(c.times.at(-1)! / fine);
      const r = orbits.simulate(
        config({ params: P(c.mass), initial: [c.start], dt: fine / 20, substeps: 20, frames: Math.min(frames, orbits.limits.maxFrames) }),
      );
      const tl = r.timeline[0]!;
      c.times.forEach((t, i) => {
        const k = Math.round(t / fine);
        const err = Math.hypot(tl[4 * k]! - c.positions[i]![0]!, tl[4 * k + 1]! - c.positions[i]![1]!);
        // The fastest perihelion passages are the hardest part: the comet's 15.8 AU/yr at 0.3 AU, and the heavy star's
        // 18.8 AU/yr at 0.33 AU, eight times in three years.
        expect(err, `${c.preset} t = ${t}`).toBeLessThan(c.preset === "comet" ? 1e-5 : c.preset === "heavy" ? 1e-7 : 1e-8);
        // The model's own Kepler solver agrees with mpmath's to rounding.
        const [kx, ky] = kepler(P(c.mass), c.start, t);
        expect(Math.hypot(kx - c.positions[i]![0]!, ky - c.positions[i]![1]!), `${c.preset} kepler t = ${t}`).toBeLessThan(1e-11);
      });
    }
  });

  it("conserves energy and angular momentum along every closed preset", () => {
    for (const name of ["planets", "ellipse", "areas", "oblique", "heavy", "comet"]) {
      const r = run(name);
      r.timeline.forEach((tl, i) => {
        const o = r.scene.orbits[i]!;
        const F = r.config.frames;
        let worstE = 0;
        let worstL = 0;
        for (let k = 0; k <= F; k += 10) {
          const now = orbitOf(r.config.params, tl[4 * k]!, tl[4 * k + 1]!, tl[4 * k + 2]!, tl[4 * k + 3]!);
          worstE = Math.max(worstE, Math.abs(now.energy - o.energy) / Math.abs(o.energy));
          worstL = Math.max(worstL, Math.abs(now.angularMomentum - o.angularMomentum) / Math.abs(o.angularMomentum));
        }
        expect(worstE, `${name} #${i} energy`).toBeLessThan(name === "comet" ? 1e-7 : 1e-9);
        expect(worstL, `${name} #${i} angular momentum`).toBeLessThan(name === "comet" ? 1e-8 : 1e-9);
      });
    }
  });

  it("first law: every point of a closed run lies on the predicted conic r = p/(1 + e cos(θ − ω))", () => {
    for (const name of ["ellipse", "areas", "oblique", "heavy"]) {
      const r = run(name);
      const o = r.scene.orbits[0]!;
      const tl = r.timeline[0]!;
      for (let k = 0; k <= r.config.frames; k += 7) {
        const x = tl[4 * k]!;
        const y = tl[4 * k + 1]!;
        const predicted = o.semiLatus / (1 + o.eccentricity * Math.cos(Math.atan2(y, x) - o.periapsisAngle));
        expect(Math.abs(Math.hypot(x, y) - predicted), `${name} frame ${k}`).toBeLessThan(1e-7);
      }
    }
  });

  it("second law: the shaded sectors of equal time sweep equal areas, |L|/2 per year", () => {
    for (const name of ["areas", "comet", "ellipse", "oblique", "heavy", "escape"]) {
      const r = run(name);
      const span = r.scene.sectorFrames[0]!;
      const o = r.scene.orbits[0]!;
      const expected = o.arealVelocity * span * r.config.dt * r.config.substeps;
      for (let s = 0; (s + 1) * span <= r.config.frames; s++) {
        const area = sweptArea(r.config, r.timeline[0]!, s * span, (s + 1) * span);
        // The area is measured on the quintic through the frames: a few parts in a billion even at the fastest
        // perihelia, where one frame turns the planet through a quarter of a radian.
        expect(Math.abs(area - expected) / expected, `${name} sector ${s}`).toBeLessThan(1e-7);
      }
    }
  });

  it("third law: the periods timed on the runs are SciPy's, and T²/a³ is the same for every orbit of one star", () => {
    for (const c of structure.periods) {
      const preset = Object.entries(orbits.presets).find(([n]) => n === c.preset)!;
      const cfg = configFor(orbits, preset[0]);
      const i = cfg.initial.findIndex((s) => s.every((v, j) => v === c.start[j]));
      expect(i, `${c.preset} start`).toBeGreaterThanOrEqual(0);
      const r = orbits.simulate(cfg);
      const T = measurePeriod(cfg, r.timeline[i]!);
      expect(T, `${c.preset} #${i}`).not.toBeNull();
      expect(Math.abs(T! - c.period) / c.period, `${c.preset} #${i}`).toBeLessThan(1e-7);
      expect(Math.abs(r.scene.orbits[i]!.period - c.period) / c.period).toBeLessThan(1e-10);
    }
    const ratio = (name: string, i: number) => {
      const o = run(name).scene.orbits[i]!;
      return (o.period * o.period) / (o.semiMajor * o.semiMajor * o.semiMajor);
    };
    for (const [name, i] of [["planets", 0], ["planets", 1], ["planets", 2], ["ellipse", 0], ["comet", 0], ["oblique", 0]] as const)
      expect(ratio(name, i)).toBeCloseTo(1, 12);
    // Around the star twice as heavy, T²/a³ halves.
    expect(ratio("heavy", 0)).toBeCloseTo(0.5, 12);
    expect(ratio("heavy", 1)).toBeCloseTo(0.5, 12);
  });

  it("the effective potential: E meets −GM/r + L²/(2r²) at the perihelion and the aphelion, and its minimum is the circle", () => {
    const o = orbitOf(P(1), 1, 0, 0, 7.5);
    const L = o.angularMomentum;
    expect(effectivePotential(P(1), L, o.periapsis)).toBeCloseTo(o.energy, 11);
    expect(effectivePotential(P(1), L, o.apoapsis)).toBeCloseTo(o.energy, 11);
    expect(effectivePotential(P(1), L, (o.periapsis + o.apoapsis) / 2)).toBeLessThan(o.energy);
    // The minimum is at r = L²/GM (the circle with this angular momentum), with value −GM²/(2L²).
    const rc = (L * L) / gm(P(1));
    const min = effectivePotential(P(1), L, rc);
    expect(min).toBeCloseTo(-(gm(P(1)) ** 2) / (2 * L * L), 11);
    expect(effectivePotential(P(1), L, rc * 1.01)).toBeGreaterThan(min);
    expect(effectivePotential(P(1), L, rc * 0.99)).toBeGreaterThan(min);
    // The plotted range holds both the well's bottom and the energy line.
    const [lo, hi] = potentialRange(P(1), o, 1);
    expect(lo).toBeLessThan(min);
    expect(hi).toBeGreaterThan(o.energy);
  });

  it("a conic: the whole ellipse closes on itself; an open orbit is cut at the view's reach", () => {
    const o = orbitOf(P(1), 1, 0, 0, 7.5);
    const pts = conic(o, 5);
    expect(pts[0]).toBeCloseTo(pts[pts.length - 2]!, 12);
    expect(pts[1]).toBeCloseTo(pts[pts.length - 1]!, 12);
    const h = orbitOf(P(1), 1, 0, 0, 10);
    const open = conic(h, 5);
    for (let i = 0; i < open.length; i += 2) expect(Math.hypot(open[i]!, open[i + 1]!)).toBeLessThan(5 + 1e-9);
    expect(Math.hypot(open[0]!, open[1]!)).toBeCloseTo(5, 9);
    expect(conic(orbitOf(P(1), 1, 0, 0, 0.3), 5).length).toBe(0);
  });

  it("measures the nearest and farthest points on the run: q and Q, at speeds |L|/q and |L|/Q, half a period apart", () => {
    for (const name of ["ellipse", "areas", "comet", "oblique", "heavy"]) {
      const r = run(name);
      const o = r.scene.orbits[0]!;
      const { near, far } = apsidesOnRun(r.config, r.timeline[0]!);
      // The quintic between frames is good to a few 1e-8 AU even at the heavy star's perihelion, a quarter of a radian
      // per frame; the comet's own integration error, a few 1e-7 AU at aphelion, is the larger one there.
      const tol = name === "comet" ? 1e-6 : 1e-7;
      expect(Math.abs(near.distance - o.periapsis), `${name} q`).toBeLessThan(tol);
      expect(Math.abs(far.distance - o.apoapsis), `${name} Q`).toBeLessThan(tol);
      expect(Math.abs(near.speed - o.speedPeriapsis) / o.speedPeriapsis, `${name} v_q`).toBeLessThan(1e-7);
      expect(Math.abs(far.speed - o.speedApoapsis) / o.speedApoapsis, `${name} v_Q`).toBeLessThan(1e-7);
      const gap = (((far.time - near.time) % o.period) + o.period) % o.period;
      // An extreme is flat, so its time is the least sharp of the three: within 1e-6 years.
      expect(Math.abs(gap - o.period / 2), `${name} half a period`).toBeLessThan(1e-6);
    }
    // The oblique start is neither: both apsides fall between frames, and the search finds them there.
    const r = run("oblique");
    const { near } = apsidesOnRun(r.config, r.timeline[0]!);
    expect(near.time).toBeGreaterThan(0);
    expect((near.time / 0.01) % 1).not.toBe(0);
  });

  it("a planet started too slow falls into the star and stops there", () => {
    const r = orbits.simulate(config({ initial: [[1, 0, 0, 0.3]], frames: 300 }));
    const k = crashFrame(r.timeline[0]!, 300);
    expect(k).toBeGreaterThan(0);
    const tl = r.timeline[0]!;
    expect(Array.from(tl.slice(4 * 300, 4 * 300 + 4))).toEqual(Array.from(tl.slice(4 * (k + 1), 4 * (k + 1) + 4)));
    // About half the period of the degenerate ellipse of semi-major axis ½ AU: (½)^{3/2}/2 = 0.18 years.
    expect(k * 0.01).toBeGreaterThan(0.15);
    expect(k * 0.01).toBeLessThan(0.19);
  });
});

describe("orbits: presets", () => {
  it("planets: Venus, the Earth and Mars on circles with periods 0.61, 1 and 1.88 years", () => {
    const r = run("planets");
    expect(r.scene.orbits.map((o) => o.kind)).toEqual(["circle", "circle", "circle"]);
    expect(r.scene.orbits.map((o) => Number(o.period.toFixed(2)))).toEqual([1, 0.61, 1.88]);
  });

  it("ellipse, areas, comet: from perihelion on the x axis, e = 0.42, 0.53, 0.90", () => {
    for (const [name, e, q] of [["ellipse", 0.42, 1], ["areas", 0.53, 0.5], ["comet", 0.9, 0.3]] as const) {
      const o = run(name).scene.orbits[0]!;
      expect(o.kind).toBe("ellipse");
      expect(Number(o.eccentricity.toFixed(2))).toBe(e);
      expect(o.periapsis).toBeCloseTo(q, 12);
      expect(o.periapsisAngle).toBe(0);
    }
    // The comet reaches past Jupiter's distance (5.2 AU) and takes about five years.
    const comet = run("comet").scene.orbits[0]!;
    expect(comet.apoapsis).toBeGreaterThan(5.2);
    expect(Number(comet.period.toFixed(1))).toBe(5);
    expect(run("comet").config.frames * 0.01).toBeGreaterThan(comet.period);
  });

  it("every closed preset runs at least one full period of its followed orbit", () => {
    for (const name of ["planets", "ellipse", "areas", "comet", "oblique", "heavy"]) {
      const r = run(name);
      const T = r.scene.orbits[0]!.period;
      expect(r.config.frames * r.config.dt * r.config.substeps, name).toBeGreaterThan(T);
    }
  });

  it("oblique: a start that is not an apsis turns the ellipse, its perihelion off the x axis", () => {
    const o = run("oblique").scene.orbits[0]!;
    expect(o.kind).toBe("ellipse");
    expect(Math.abs(o.periapsisAngle)).toBeGreaterThan(0.5);
    expect(o.periapsis).toBeLessThan(1);
    expect(o.apoapsis).toBeGreaterThan(1);
  });

  it("heavy: the Earth's start around a star twice as heavy is an ellipse with 1 AU its aphelion; √2 times faster is a circle", () => {
    const [earth, circle] = run("heavy").scene.orbits;
    expect(earth!.eccentricity).toBeCloseTo(0.5, 12);
    expect(earth!.apoapsis).toBeCloseTo(1, 12);
    expect(circle!.kind).toBe("circle");
    expect(circle!.period).toBeCloseTo(Math.SQRT1_2, 12);
  });

  it("escape: at √2 times circular a parabola, faster a hyperbola; both leave the view and never come back", () => {
    const r = run("escape");
    expect(r.scene.orbits.map((o) => o.kind)).toEqual(["parabola", "hyperbola"]);
    for (const tl of r.timeline) {
      const F = r.config.frames;
      expect(Math.hypot(tl[4 * F]!, tl[4 * F + 1]!)).toBeGreaterThan(r.scene.window.x1);
      expect(measurePeriod(r.config, tl)).toBeNull();
    }
  });

  it("frames the closed orbits: the view holds every aphelion and start", () => {
    for (const name of Object.keys(orbits.presets)) {
      const r = run(name);
      const w = r.scene.window;
      expect(w.x1).toBe(-w.x0);
      expect(w.y1).toBe(w.x1);
      r.scene.orbits.forEach((o, i) => {
        if (Number.isFinite(o.apoapsis)) expect(o.apoapsis, `${name} #${i}`).toBeLessThan(w.x1);
        const s = r.config.initial[i]!;
        expect(Math.hypot(s[0]!, s[1]!)).toBeLessThan(w.x1);
      });
    }
  });
});

describe("orbits: drawing", () => {
  it("lays the plane beside the potential when wide, above it when tall, alone when the potential is off", () => {
    const wide = layout(800, 500, true);
    expect(wide.potential!.x).toBeGreaterThan(wide.plane.x + wide.plane.width);
    const tall = layout(360, 480, true);
    expect(tall.potential!.y).toBeGreaterThan(tall.plane.y + tall.plane.height);
    expect(layout(360, 480, false).potential).toBeNull();
  });

  it("draws every preset in both layouts with finite coordinates, and each layer adds strokes", () => {
    for (const name of Object.keys(orbits.presets)) {
      const r = run(name);
      for (const [width, height] of [
        [360, 480],
        [800, 500],
      ] as const) {
        for (const k of [0, r.config.frames >> 1, r.config.frames]) {
          const ctx = new RecordingCtx();
          orbits.draw(ctx, r, k, { ...STANDARD_VIEW, width, height }, STANDARD_THEME);
          for (const [, ...args] of ctx.calls) for (const a of args) if (typeof a === "number") expect(Number.isFinite(a)).toBe(true);
        }
      }
    }
    const r = run("areas");
    const count = (layers: Record<string, boolean>) => {
      const ctx = new RecordingCtx();
      orbits.draw(ctx, r, 100, { ...STANDARD_VIEW, layers }, STANDARD_THEME);
      return ctx.calls.length;
    };
    const all = count({});
    for (const layer of orbits.layers!.filter((l) => l !== "potential")) expect(count({ [layer]: false }), layer).toBeLessThan(all);
    const labels = (layers: Record<string, boolean>) => {
      const ctx = new RecordingCtx();
      orbits.draw(ctx, r, 100, { ...STANDARD_VIEW, layers }, STANDARD_THEME);
      return ctx.calls.filter(([op]) => op === "fillText").map(([, t]) => t);
    };
    expect(labels({})).toContain("E");
    expect(labels({ potential: false })).not.toContain("E");
  });

  it("prints the clock in years", () => {
    const ctx = new RecordingCtx();
    orbits.draw(ctx, run("planets"), 50, { ...STANDARD_VIEW, text: { years: "años" } }, STANDARD_THEME);
    expect(ctx.calls.some(([op, text]) => op === "fillText" && text === "t = 0.50 años")).toBe(true);
  });

  it("describes the run: the followed orbit's kind, eccentricity and period", () => {
    expect(orbits.describe!(run("planets"), STANDARD_VIEW.number)).toEqual({ mass: "1.00", kind: "circle", eccentricity: "0.000", period: "1.00", distance: "1.00" });
    expect(orbits.describe!(run("ellipse"), { decimal: ",", digits: 2 })).toMatchObject({ kind: "ellipse", eccentricity: "0,425", period: "2,29" });
    expect(orbits.describe!(run("escape"), STANDARD_VIEW.number)).toMatchObject({ kind: "parabola", period: "∞" });
  });
});
