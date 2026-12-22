import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { numericJacobian, parseRunConfig, RecordingCtx, RunConfigError, timelineDigest, type RunConfig } from "@phasorama/sim-core";
import { describe, expect, it } from "vitest";
import { lotkaVolterra, type LvParams } from "../src/index";
import { equilibria, jacobian, layout, lyapunov, measureCycle, smallPeriod, vectorField } from "../src/lotka-volterra";
import { configFor, STANDARD_THEME, STANDARD_VIEW } from "./harness";

interface Trajectory {
  params: { alpha: number; beta: number; gamma: number; delta: number; fishing: number; capacity: number; logistic: number };
  initial: number[];
  dt: number;
  substeps: number;
  frames: number;
  tolerance: number;
  states: number[][];
}
const fixture = (name: string) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../../../science/fixtures/${name}.json`, import.meta.url)), "utf8")) as unknown;

interface CycleCase {
  params: { alpha: number; beta: number; gamma: number; delta: number; fishing: number };
  start: [number, number];
  period: number;
  lag: number;
  meanX: number;
  meanY: number;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  V: number;
}
const cycles = (fixture("lotka-volterra-cycle") as { cases: CycleCase[] }).cases;

const BASE: LvParams = { alpha: 1, beta: 0.5, gamma: 1, delta: 0.25, fishing: 0, growth: "unlimited", capacity: 10 };

const config = (over: Partial<RunConfig<LvParams>> = {}): RunConfig<LvParams> =>
  parseRunConfig(lotkaVolterra, {
    simId: "lotka-volterra",
    simVersion: lotkaVolterra.version,
    params: BASE,
    initial: [[10, 2]],
    seed: 0,
    dt: 0.005,
    substeps: 5,
    frames: 1200,
    ...over,
  });

describe("lotka-volterra: physics", () => {
  it.each(["lotka-volterra", "lotka-volterra-logistic"])("matches SciPy DOP853 (rtol = atol = 1e-12): %s", (name) => {
    const fx = fixture(name) as Trajectory;
    const { logistic, ...rest } = fx.params;
    const params: LvParams = { ...rest, growth: logistic ? "logistic" : "unlimited" };
    const run = lotkaVolterra.simulate(config({ params, initial: [fx.initial], dt: fx.dt, substeps: fx.substeps, frames: fx.frames }));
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

  it("finds the equilibria from their formulas, and f vanishes at each", () => {
    const out = new Float64Array(2);
    for (const p of [
      BASE,
      { ...BASE, fishing: 0.3 },
      { ...BASE, growth: "logistic" as const },
      { ...BASE, growth: "logistic" as const, capacity: 3 },
      { ...BASE, fishing: 1 },
    ]) {
      for (const e of equilibria(p)) {
        vectorField(p)(Float64Array.of(e.x, e.y), out);
        expect(Math.hypot(out[0]!, out[1]!)).toBeLessThan(1e-12);
      }
    }
    expect(equilibria(BASE).map((e) => [e.role, e.x, e.y])).toEqual([
      ["extinction", 0, 0],
      ["coexistence", 4, 2],
    ]);
    const fished = equilibria({ ...BASE, fishing: 0.3 }).find((e) => e.role === "coexistence")!;
    expect(fished.x).toBeCloseTo(5.2, 12);
    expect(fished.y).toBeCloseTo(1.4, 12);
    const limited = equilibria({ ...BASE, growth: "logistic" });
    expect(limited.map((e) => e.role)).toEqual(["extinction", "prey-only", "coexistence"]);
    expect(limited[2]!.y).toBeCloseTo(1.2, 12);
    // K below γ/δ: the predators cannot persist.
    expect(equilibria({ ...BASE, growth: "logistic", capacity: 3 }).map((e) => e.role)).toEqual(["extinction", "prey-only"]);
    // Fishing as fast as the prey breed: nothing but extinction.
    expect(equilibria({ ...BASE, fishing: 1 }).map((e) => e.role)).toEqual(["extinction"]);
  });

  it("its Jacobian matches a finite-difference one", () => {
    for (const p of [BASE, { ...BASE, growth: "logistic" as const, fishing: 0.2 }]) {
      for (const [x, y] of [
        [3, 1.5],
        [8, 0.4],
      ] as const) {
        const out = numericJacobian(vectorField(p), [x, y], 2);
        jacobian(p, x, y).forEach((v, i) => expect(v).toBeCloseTo(out[i]!, 6));
      }
    }
  });

  it("classifies: the origin a saddle, coexistence a center (unlimited) or a stable spiral (logistic, K = 10)", () => {
    const kinds = (p: LvParams) => equilibria(p).map((e) => e.classification.kind);
    expect(kinds(BASE)).toEqual(["saddle", "center"]);
    expect(kinds({ ...BASE, growth: "logistic" })).toEqual(["saddle", "saddle", "stable-focus"]);
    expect(kinds({ ...BASE, growth: "logistic", capacity: 3 })).toEqual(["saddle", "stable-node"]);
    // The center's frequency is √((α − f)(γ + f)): 1 for the base rates, √(0.7 · 1.3) with f = 0.3.
    expect(equilibria(BASE)[1]!.eigenvalues[0].im).toBeCloseTo(1, 12);
    expect(Math.abs(equilibria({ ...BASE, fishing: 0.3 })[1]!.eigenvalues[0].im)).toBeCloseTo(Math.sqrt(0.91), 12);
  });

  it("keeps V constant with unlimited prey, and lowers it with logistic prey", () => {
    const run = lotkaVolterra.simulate(configFor(lotkaVolterra, "cycles"));
    const V = lyapunov(run.config.params)!;
    for (const tl of run.timeline) {
      const v0 = V(tl[0]!, tl[1]!);
      for (let k = 0; k <= run.config.frames; k++) expect(Math.abs(V(tl[2 * k]!, tl[2 * k + 1]!) - v0)).toBeLessThan(1e-9);
    }
    const lim = lotkaVolterra.simulate(configFor(lotkaVolterra, "limited"));
    const L = lyapunov(lim.config.params)!;
    const tl = lim.timeline[0]!;
    for (let k = 1; k <= lim.config.frames; k++) expect(L(tl[2 * k]!, tl[2 * k + 1]!)).toBeLessThanOrEqual(L(tl[2 * k - 2]!, tl[2 * k - 1]!) + 1e-12);
  });

  it("starved (K = 3 < γ/δ): the predators die out and the prey settle at K", () => {
    const run = lotkaVolterra.simulate(config({ params: { ...BASE, growth: "logistic", capacity: 3 }, initial: [[2, 2]], frames: 1600 }));
    const tl = run.timeline[0]!;
    const n = run.config.frames;
    expect(tl[2 * n + 1]!).toBeLessThan(1e-3);
    expect(Math.abs(tl[2 * n]! - 3)).toBeLessThan(1e-3);
    expect(run.scene.coexistence).toBeNull();
  });

  it("sizes the window to the positive quadrant around every orbit", () => {
    expect(lotkaVolterra.simulate(configFor(lotkaVolterra, "cycles")).scene.window).toEqual({ x0: 0, x1: 12, y0: 0, y1: 6 });
    expect(lotkaVolterra.simulate(configFor(lotkaVolterra, "small")).scene.window).toEqual({ x0: 0, x1: 5, y0: 0, y1: 2.5 });
  });
});

describe("lotka-volterra: the cycle measured on the run", () => {
  it("gives SciPy's period, lag and averages (event detection, rtol = 1e-12) within 1e-6 on every reference orbit", () => {
    for (const c of cycles) {
      const params: LvParams = { ...BASE, ...c.params };
      const run = lotkaVolterra.simulate(config({ params, initial: [c.start], frames: 1600 }));
      const m = measureCycle(run.timeline[0]!, run.config);
      expect(m.preyTimes.length).toBeGreaterThanOrEqual(4);
      expect(Math.abs(m.period - c.period) / c.period).toBeLessThan(1e-6);
      expect(Math.abs(m.lag - c.lag) / c.lag).toBeLessThan(1e-6);
      expect(Math.abs(m.meanX - c.meanX) / c.meanX).toBeLessThan(1e-6);
      expect(Math.abs(m.meanY - c.meanY) / c.meanY).toBeLessThan(1e-6);
      expect(Math.abs(m.preyPeaks.at(-1)! - c.xMax) / c.xMax).toBeLessThan(1e-6);
    }
  });

  it("finds the maxima to order h⁴ in the frame spacing h: halving h divides the error by more than 10", () => {
    const at = (substeps: number, frames: number) => {
      const run = lotkaVolterra.simulate(config({ initial: [[12, 2]], dt: 0.0025, substeps, frames }));
      return measureCycle(run.timeline[0]!, run.config);
    };
    const [a, b, ref] = [at(16, 600), at(8, 1200), at(4, 2400)];
    const worst = (m: typeof ref) => Math.max(...m.preyTimes.map((v, i) => Math.abs(v - ref.preyTimes[i]!)));
    expect(worst(a)).toBeLessThan(1e-5);
    expect(worst(a) / worst(b)).toBeGreaterThan(10);
  });

  it("the small orbit's period is within 0.1 % of 2π/√(αγ); larger orbits take longer", () => {
    const run = lotkaVolterra.simulate(configFor(lotkaVolterra, "small"));
    const small = measureCycle(run.timeline[0]!, run.config).period;
    expect(smallPeriod(BASE)).toBeCloseTo(2 * Math.PI, 12);
    expect(Math.abs(small / smallPeriod(BASE) - 1)).toBeLessThan(1e-3);
    const all = lotkaVolterra.simulate(configFor(lotkaVolterra, "cycles"));
    const periods = all.timeline.map((tl) => measureCycle(tl, all.config).period);
    expect(periods[0]!).toBeGreaterThan(periods[1]!);
    expect(periods[1]!).toBeGreaterThan(periods[2]!);
    expect(periods[2]!).toBeGreaterThan(small);
  });

  it("limited preset: each prey maximum is lower than the one before, toward x* = 4", () => {
    const run = lotkaVolterra.simulate(configFor(lotkaVolterra, "limited"));
    const m = measureCycle(run.timeline[0]!, run.config);
    expect(m.preyPeaks.length).toBeGreaterThanOrEqual(3);
    m.preyPeaks.slice(1).forEach((v, i) => expect(v).toBeLessThan(m.preyPeaks[i]!));
    expect(m.change).toBeLessThan(0);
    expect(Math.abs(m.preyPeaks.at(-1)! - 4)).toBeLessThan(0.05);
  });

  it("returns NaN rather than a number when the run is too short for two prey maxima", () => {
    const m = measureCycle(lotkaVolterra.simulate(config({ frames: 100 })).timeline[0]!, config({ frames: 100 }));
    expect(m.period).toBeNaN();
    expect(m.meanX).toBeNaN();
  });
});

describe("lotka-volterra: layout and drawing", () => {
  const within = (r: { x: number; y: number; width: number; height: number }, w: number, h: number) =>
    r.x >= 0 && r.y >= 0 && r.x + r.width <= w && r.y + r.height <= h;
  const apart = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
    a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

  it("puts the populations beside the plane on a wide canvas and below it on a tall one, without overlap", () => {
    for (const [w, h] of [
      [720, 450],
      [1100, 619],
      [366, 488],
      [342, 456],
    ] as const) {
      const lay = layout(w, h, true);
      expect(within(lay.phase, w, h) && within(lay.series!, w, h) && apart(lay.phase, lay.series!)).toBe(true);
      if (w > 1.25 * h) expect(lay.series!.x).toBeGreaterThan(lay.phase.x + lay.phase.width);
      else expect(lay.series!.y).toBeGreaterThan(lay.phase.y + lay.phase.height);
    }
    expect(layout(600, 400, false).series).toBeNull();
  });

  it("draws the nullclines and the predators' curve dashed, and nothing dashed once both are off", () => {
    const run = lotkaVolterra.simulate(configFor(lotkaVolterra, "cycles"));
    const dashes = (layers: Record<string, boolean>) => {
      const c = new RecordingCtx();
      lotkaVolterra.draw(c, run, 300, { ...STANDARD_VIEW, layers }, STANDARD_THEME);
      return c.calls.filter((call) => call[0] === "setLineDash" && (call[1] as number[]).length > 0).length;
    };
    expect(dashes({ field: true, nullclines: true, series: true })).toBe(2);
    expect(dashes({ field: true, nullclines: false, series: true })).toBe(1);
    expect(dashes({ field: true, nullclines: false, series: false })).toBe(0);
  });
});

describe("lotka-volterra: contract", () => {
  it("streams the same bytes as simulate", () => {
    const c = configFor(lotkaVolterra, "cycles");
    const runner = lotkaVolterra.createRunner!(c);
    while (runner.ready < c.frames + 1) runner.advance(97);
    expect(timelineDigest(runner.run)).toBe(timelineDigest(lotkaVolterra.simulate(c)));
    expect(runner.run.scene).toEqual(lotkaVolterra.simulate(c).scene);
  });

  it("rejects parameters outside the schema", () => {
    expect(() => config({ params: { ...BASE, alpha: 0 } })).toThrow(RunConfigError);
    expect(() => config({ params: { ...BASE, growth: "exponential" as never } })).toThrow(RunConfigError);
  });

  it("describes the coexistence equilibrium for the accessible text", () => {
    expect(lotkaVolterra.describe!(lotkaVolterra.simulate(configFor(lotkaVolterra, "cycles")), STANDARD_VIEW.number)).toEqual({
      duration: "30",
      kind: "center",
      growth: "unlimited",
    });
    expect(lotkaVolterra.describe!(lotkaVolterra.simulate(configFor(lotkaVolterra, "limited")), STANDARD_VIEW.number).kind).toBe("stable_focus");
  });
});
