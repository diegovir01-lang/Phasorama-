import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseRunConfig, RecordingCtx, RunConfigError, type RunConfig } from "@phasorama/sim-core";
import { describe, expect, it } from "vitest";
import {
  linearExactError,
  linearFlow,
  linearKindOf,
  linearLayout,
  linearMeasuredPeriod,
  linearMeasuredRate,
  linearPlane,
  type LinearParams,
} from "../src/index";
import { configFor, STANDARD_THEME, STANDARD_VIEW } from "./harness";

interface Fixture {
  params: LinearParams;
  initial: number[];
  dt: number;
  substeps: number;
  frames: number;
  tolerance: number;
  states: number[][];
}
const fixture = (name: string) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../../../science/fixtures/${name}.json`, import.meta.url)), "utf8")) as Fixture;

const config = (over: Partial<RunConfig<LinearParams>> = {}): RunConfig<LinearParams> =>
  parseRunConfig(linearPlane, {
    simId: "linear-plane",
    simVersion: linearPlane.version,
    params: { a: 0, b: 1, c: -4, d: -1 },
    initial: [[2, 0]],
    seed: 0,
    dt: 0.002,
    substeps: 10,
    frames: 500,
    ...over,
  });

const PRESETS = ["saddle", "node", "spiral", "center"] as const;

describe("linear-plane: numbers", () => {
  it.each(["linear-plane", "linear-plane-saddle"])("matches SciPy DOP853 (rtol = atol = 1e-12) within 1e-9: %s", (name) => {
    const fx = fixture(name);
    const run = linearPlane.simulate(config({ params: fx.params, initial: [fx.initial], dt: fx.dt, substeps: fx.substeps, frames: fx.frames }));
    let err = 0;
    let ref = 0;
    fx.states.forEach((row, k) =>
      row.forEach((v, j) => {
        err = Math.max(err, Math.abs(run.timeline[0]![k * 2 + j]! - v));
        ref = Math.max(ref, Math.abs(v));
      }),
    );
    expect(err / ref).toBeLessThan(fx.tolerance);
  });

  it("the closed form agrees with SciPy, frame by frame", () => {
    for (const name of ["linear-plane", "linear-plane-saddle"]) {
      const fx = fixture(name);
      const u = [0, 0];
      let err = 0;
      let ref = 0;
      fx.states.forEach((row, k) => {
        linearFlow(fx.params, k * fx.substeps * fx.dt, fx.initial, u);
        err = Math.max(err, Math.abs(u[0]! - row[0]!), Math.abs(u[1]! - row[1]!));
        ref = Math.max(ref, Math.abs(row[0]!), Math.abs(row[1]!));
      });
      // The fixture's own scaled error against SciPy's expm is under 1e-11 (science/tests).
      expect(err / ref).toBeLessThan(1e-10);
    }
  });

  it.each(PRESETS)("every trajectory of the %s preset follows the exact solution e^{At}u₀ to 1e-9", (name) => {
    const c = configFor(linearPlane, name);
    const run = linearPlane.simulate(c);
    for (const tl of run.timeline) expect(linearExactError(tl, c)).toBeLessThan(1e-9);
  });

  it("the closed form solves u' = Au, starts at u₀ and composes (e^{A(s+t)} = e^{As} e^{At})", () => {
    const cases: LinearParams[] = [
      { a: 1, b: 1, c: 4, d: 1 },
      { a: -2, b: 1, c: 2, d: -3 },
      { a: 0, b: 1, c: -4, d: -1 },
      { a: 0, b: 1, c: -4, d: 0 },
      { a: -1, b: 1, c: 0, d: -1 }, // repeated eigenvalue, one direction
      { a: 0, b: 1, c: 0, d: 0 }, // Δ = 0
    ];
    const u0 = [0.7, -1.3];
    for (const p of cases) {
      expect(Array.from(linearFlow(p, 0, u0))).toEqual(u0);
      const h = 1e-5;
      for (const t of [0.3, 1.1]) {
        const plus = Array.from(linearFlow(p, t + h, u0));
        const minus = Array.from(linearFlow(p, t - h, u0));
        const u = Array.from(linearFlow(p, t, u0));
        const du = [(plus[0]! - minus[0]!) / (2 * h), (plus[1]! - minus[1]!) / (2 * h)];
        expect(du[0]).toBeCloseTo(p.a * u[0]! + p.b * u[1]!, 6);
        expect(du[1]).toBeCloseTo(p.c * u[0]! + p.d * u[1]!, 6);
        const twice = Array.from(linearFlow(p, 0.4, linearFlow(p, t, u0)));
        const once = Array.from(linearFlow(p, t + 0.4, u0));
        expect(twice[0]).toBeCloseTo(once[0]!, 12);
        expect(twice[1]).toBeCloseTo(once[1]!, 12);
      }
    }
  });
});

describe("linear-plane: theory in the scene", () => {
  const scene = (name: (typeof PRESETS)[number]) => linearPlane.simulate(configFor(linearPlane, name)).scene;

  it("saddle: λ = 3 along (1, 2), λ = −1 along (1, −2)", () => {
    const s = scene("saddle");
    expect(s.kind).toBe("saddle");
    expect([s.trace, s.det, s.discriminant]).toEqual([2, -3, 16]);
    expect(s.eigenvalues.map((z) => z.re)).toEqual([3, -1]);
    const [d1, d2] = s.directions;
    expect(d1!.lambda).toBe(3);
    expect(d1!.v[1] / d1!.v[0]).toBeCloseTo(2, 12);
    expect(d2!.lambda).toBe(-1);
    expect(d2!.v[1] / d2!.v[0]).toBeCloseTo(-2, 12);
  });

  it("node: λ = −1 along (1, 1), λ = −4 along (1, −2)", () => {
    const s = scene("node");
    expect(s.kind).toBe("stable-node");
    expect([s.trace, s.det, s.discriminant]).toEqual([-5, 4, 9]);
    expect(s.directions.map((d) => d.lambda)).toEqual([-1, -4]);
    expect(s.directions[0]!.v[1] / s.directions[0]!.v[0]).toBeCloseTo(1, 12);
    expect(s.directions[1]!.v[1] / s.directions[1]!.v[0]).toBeCloseTo(-2, 12);
  });

  it("spiral: λ = −1/2 ± i√15/2, no real direction", () => {
    const s = scene("spiral");
    expect(s.kind).toBe("stable-spiral");
    expect(s.eigenvalues[0].re).toBeCloseTo(-0.5, 14);
    expect(Math.abs(s.eigenvalues[0].im)).toBeCloseTo(Math.sqrt(15) / 2, 14);
    expect(s.directions).toEqual([]);
  });

  it("center: λ = ±2i", () => {
    const s = scene("center");
    expect(s.kind).toBe("center");
    expect(s.eigenvalues[0].re).toBe(0);
    expect(Math.abs(s.eigenvalues[0].im)).toBe(2);
  });

  it("classifies every region and border of the trace–determinant plane", () => {
    expect(linearKindOf(0, -1)).toEqual({ kind: "saddle", repeated: false });
    expect(linearKindOf(1, 0)).toEqual({ kind: "singular", repeated: false });
    expect(linearKindOf(0, 0)).toEqual({ kind: "singular", repeated: true });
    expect(linearKindOf(0, 2)).toEqual({ kind: "center", repeated: false });
    expect(linearKindOf(-1, 2)).toEqual({ kind: "stable-spiral", repeated: false });
    expect(linearKindOf(1, 2)).toEqual({ kind: "unstable-spiral", repeated: false });
    expect(linearKindOf(-3, 2)).toEqual({ kind: "stable-node", repeated: false });
    expect(linearKindOf(3, 2)).toEqual({ kind: "unstable-node", repeated: false });
    // τ² = 4Δ: the repeated eigenvalue, counted with the nodes, also when rounding leaves a tiny remainder.
    expect(linearKindOf(-2, 1)).toEqual({ kind: "stable-node", repeated: true });
    expect(linearKindOf(-0.6, 0.3 * 0.3)).toEqual({ kind: "stable-node", repeated: true });
  });

  it("a repeated eigenvalue has one direction, unless A = λI (every direction)", () => {
    const improper = linearPlane.simulate(config({ params: { a: -1, b: 1, c: 0, d: -1 }, frames: 1 })).scene;
    expect(improper.repeated).toBe(true);
    expect(improper.directions).toHaveLength(1);
    expect(improper.directions[0]!.v).toEqual([1, 0]);
    const star = linearPlane.simulate(config({ params: { a: -1, b: 0, c: 0, d: -1 }, frames: 1 })).scene;
    expect(star.everyDirection).toBe(true);
    expect(star.directions).toEqual([]);
  });

  it("sizes the window to the whole orbit when nothing grows, and to the starts otherwise", () => {
    // Center: the start (1.5, 0) lies on the ellipse 4x² + y² = 9, which reaches y = ±3.
    expect(scene("center").window).toEqual({ x0: -3.5, x1: 3.5, y0: -3.5, y1: 3.5 });
    expect(scene("saddle").window).toEqual({ x0: -3, x1: 3, y0: -3, y1: 3 });
    for (const name of PRESETS) {
      const s = scene(name);
      expect(s.planeWindow.x0).toBe(-s.planeWindow.x1);
      expect(s.trace).toBeGreaterThan(s.planeWindow.x0);
      expect(s.trace).toBeLessThan(s.planeWindow.x1);
      expect(s.det).toBeGreaterThan(s.planeWindow.y0);
      expect(s.det).toBeLessThan(s.planeWindow.y1);
    }
  });
});

describe("linear-plane: measurements against theory", () => {
  it("the period read from x(t) is 2π/β", () => {
    const spiral = configFor(linearPlane, "spiral");
    const run = linearPlane.simulate(spiral);
    expect(linearMeasuredPeriod(run.timeline[0]!, spiral)).toBeCloseTo((2 * Math.PI) / (Math.sqrt(15) / 2), 3);
    const center = configFor(linearPlane, "center");
    expect(linearMeasuredPeriod(linearPlane.simulate(center).timeline[0]!, center)).toBeCloseTo(Math.PI, 3);
    const node = configFor(linearPlane, "node");
    expect(linearMeasuredPeriod(linearPlane.simulate(node).timeline[0]!, node)).toBeNaN();
  });

  it("the growth rate of |u| tends to the largest real part of the eigenvalues", () => {
    const rate = (name: (typeof PRESETS)[number]) => {
      const c = configFor(linearPlane, name);
      return linearMeasuredRate(linearPlane.simulate(c).timeline[0]!, c);
    };
    expect(rate("saddle")).toBeCloseTo(3, 1);
    // Over a longer run the incoming part has died out and the slope is λ₁ = 3 to three decimals.
    const long = configFor(linearPlane, "saddle");
    const longer = { ...long, frames: 250 };
    expect(linearMeasuredRate(linearPlane.simulate(longer).timeline[0]!, longer)).toBeCloseTo(3, 3);
    expect(rate("node")).toBeCloseTo(-1, 1);
    expect(Math.abs(rate("spiral") + 0.5)).toBeLessThan(0.05);
    expect(Math.abs(rate("center"))).toBeLessThan(0.05);
    // Starting at the origin, there is nothing to measure.
    const c = config({ initial: [[0, 0]], frames: 50 });
    expect(linearMeasuredRate(linearPlane.simulate(c).timeline[0]!, c)).toBeNaN();
  });
});

describe("linear-plane: contract", () => {
  it("rejects entries outside [−5, 5] and too many trajectories", () => {
    expect(() => config({ params: { a: 6, b: 0, c: 0, d: 0 } })).toThrow(RunConfigError);
    expect(() => config({ initial: Array.from({ length: 9 }, () => [1, 0]) })).toThrow(RunConfigError);
  });

  it("lays out landscape and portrait without overlapping panels", () => {
    for (const [w, h] of [
      [800, 450],
      [390, 292],
      [360, 480],
      [390, 520],
    ] as const) {
      const lay = linearLayout(w, h);
      expect(lay.landscape).toBe(w > 1.25 * h);
      const rects = [lay.phase, lay.series, lay.plane];
      for (const r of rects) {
        expect(r.width).toBeGreaterThan(100);
        expect(r.height).toBeGreaterThan(90);
        expect(r.x + r.width).toBeLessThanOrEqual(w);
        expect(r.y + r.height).toBeLessThanOrEqual(h);
      }
      for (let i = 0; i < 3; i++)
        for (let j = i + 1; j < 3; j++) {
          const a = rects[i]!;
          const b = rects[j]!;
          const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
          expect(apart).toBe(true);
        }
    }
  });

  it("draws every frame of every preset, and the borderline matrices, without throwing", () => {
    for (const name of PRESETS) {
      const run = linearPlane.simulate(configFor(linearPlane, name));
      for (const k of [0, run.config.frames]) linearPlane.draw(new RecordingCtx(), run, k, STANDARD_VIEW, STANDARD_THEME);
    }
    for (const params of [
      { a: 0, b: 0, c: 0, d: 0 },
      { a: -1, b: 0, c: 0, d: -1 },
      { a: 0, b: 1, c: 0, d: 0 },
      { a: 5, b: 5, c: 5, d: 5 },
    ]) {
      const run = linearPlane.simulate(config({ params, frames: 100 }));
      linearPlane.draw(new RecordingCtx(), run, 100, { ...STANDARD_VIEW, width: 800, height: 450 }, STANDARD_THEME);
    }
  });

  it("describes the run with ICU-safe keys", () => {
    const d = linearPlane.describe!(linearPlane.simulate(configFor(linearPlane, "spiral")), { decimal: ",", digits: 2 });
    expect(d).toMatchObject({ kind: "stable_spiral", complex: "yes", re: "−0,50", im: "1,94", x0: "2,0", y0: "0,0", duration: "10,0" });
    const s = linearPlane.describe!(linearPlane.simulate(configFor(linearPlane, "saddle")), { decimal: ".", digits: 2 });
    expect(s).toMatchObject({ kind: "saddle", complex: "no", l1: "3.00", l2: "−1.00" });
  });
});
