import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseRunConfig, RecordingCtx, RunConfigError, timelineDigest, type RunConfig } from "@phasorama/sim-core";
import { describe, expect, it } from "vitest";
import { vanDerPol, type VdpParams } from "../src/index";
import { largeMuPeriod, layout, measureCycle, smallMuPeriod } from "../src/van-der-pol";
import { configFor, STANDARD_THEME, STANDARD_VIEW } from "./harness";

interface Fixture {
  params: { mu: number };
  initial: number[];
  dt: number;
  substeps: number;
  frames: number;
  tolerance: number;
  states: number[][];
}
const fx = JSON.parse(
  readFileSync(fileURLToPath(new URL("../../../science/fixtures/van-der-pol.json", import.meta.url)), "utf8"),
) as Fixture;

interface CycleFixture {
  cases: { mu: number; period: number; amplitude: number; yMax: number }[];
}
const cycles = JSON.parse(
  readFileSync(fileURLToPath(new URL("../../../science/fixtures/van-der-pol-cycle.json", import.meta.url)), "utf8"),
) as CycleFixture;

const config = (over: Partial<RunConfig<VdpParams>> = {}): RunConfig<VdpParams> =>
  parseRunConfig(vanDerPol, {
    simId: "van-der-pol",
    simVersion: vanDerPol.version,
    params: { mu: 1.5 },
    initial: [[0.1, 0]],
    seed: 0,
    dt: 0.002,
    substeps: 10,
    frames: 1000,
    ...over,
  });

describe("van-der-pol: physics", () => {
  it("matches SciPy DOP853 (rtol = atol = 1e-12) within 1e-9", () => {
    const run = vanDerPol.simulate(
      config({ params: fx.params, initial: [fx.initial], dt: fx.dt, substeps: fx.substeps, frames: fx.frames }),
    );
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

  it("settles on a limit cycle of x-amplitude ≈ 2 for every μ > 0, from inside and outside", () => {
    for (const mu of [0.5, 1.5, 3]) {
      const run = vanDerPol.simulate(config({ params: { mu }, initial: [[0.1, 0], [3, 3]], dt: 0.002, substeps: 10, frames: 2500 }));
      for (const tl of run.timeline) {
        let amp = 0;
        for (let k = 2000; k <= 2500; k++) amp = Math.max(amp, Math.abs(tl[2 * k]!));
        expect(amp).toBeGreaterThan(1.98);
        expect(amp).toBeLessThan(2.03);
      }
    }
  });

  it("classifies the origin: center at μ = 0, unstable focus below 2, unstable node from 2", () => {
    const kind = (mu: number) => vanDerPol.simulate(config({ params: { mu }, frames: 1 })).scene.equilibrium.classification.kind;
    expect(kind(0)).toBe("center");
    expect(kind(1.5)).toBe("unstable-focus");
    expect(kind(1.99)).toBe("unstable-focus");
    expect(kind(2)).toBe("unstable-node");
    expect(kind(4)).toBe("unstable-node");
  });

  it("conserves x² + y² when μ = 0 (harmonic oscillator)", () => {
    const run = vanDerPol.simulate(config({ params: { mu: 0 }, initial: [[2, 0]], frames: 700 }));
    const tl = run.timeline[0]!;
    for (let k = 0; k <= 700; k++) expect(Math.abs(tl[2 * k]! ** 2 + tl[2 * k + 1]! ** 2 - 4)).toBeLessThan(1e-9);
  });

  it("sizes the window to cover the cycle and every start", () => {
    const { window: w } = vanDerPol.simulate(configFor(vanDerPol, "portrait")).scene;
    expect(w).toEqual({ x0: -4, x1: 4, y0: -5, y1: 5 });
    const big = vanDerPol.simulate(config({ params: { mu: 5 }, frames: 1 })).scene.window;
    expect(big.x1).toBeGreaterThanOrEqual(2.3);
    expect(big.y1).toBeGreaterThan(5); // fast jumps reach large |y| at large μ
  });
});

describe("van-der-pol: the cycle measured on the run", () => {
  it("gives SciPy's period and amplitude (event detection, rtol = 1e-12) within 1e-6 for every μ the slider reaches", () => {
    const cases = cycles.cases.filter((c) => c.mu <= 5);
    expect(cases.map((c) => c.mu)).toEqual([0.1, 0.25, 0.5, 1, 1.5, 2, 3, 4, 5]);
    for (const c of cases) {
      // From (2, 0), on or near the cycle; 100 time units let even μ = 0.1 settle (deviations decay like e^{−μt}).
      const run = vanDerPol.simulate(config({ params: { mu: c.mu }, initial: [[2, 0]], dt: 0.005, substeps: 4, frames: 5000 }));
      const m = measureCycle(run.timeline[0]!, run.config);
      expect(m.times.length).toBeGreaterThan(5);
      expect(Math.abs(m.period - c.period) / c.period).toBeLessThan(1e-6);
      expect(Math.abs(m.amplitude - c.amplitude) / c.amplitude).toBeLessThan(1e-6);
    }
  });

  it("finds the maxima to order h⁴ in the frame spacing h: halving h divides the error by more than 10", () => {
    // The same RK4 steps (dt fixed) sampled every 16, 8 and 4 steps; the finest sampling is the reference.
    const at = (substeps: number, frames: number) => {
      const run = vanDerPol.simulate(config({ params: { mu: 3 }, initial: [[2, 0]], dt: 0.0025, substeps, frames }));
      return measureCycle(run.timeline[0]!, run.config);
    };
    const [a, b, ref] = [at(16, 1000), at(8, 2000), at(4, 4000)];
    const worst = (m: typeof ref, key: "times" | "peaks") => Math.max(...m[key].map((v, i) => Math.abs(v - ref[key][i]!)));
    for (const key of ["times", "peaks"] as const) {
      expect(worst(a, key)).toBeLessThan(1e-5);
      expect(worst(a, key) / worst(b, key)).toBeGreaterThan(10);
    }
  });

  it("weak preset: the start near the origin grows, the one outside shrinks, both to amplitude ≈ 2", () => {
    const run = vanDerPol.simulate(configFor(vanDerPol, "weak"));
    const [inner, outer] = run.timeline.map((tl) => measureCycle(tl, run.config));
    expect(inner!.change).toBeGreaterThan(0);
    expect(outer!.change).toBeLessThan(0);
    for (const m of [inner!, outer!]) expect(Math.abs(m.amplitude - 2)).toBeLessThan(0.005);
    expect(Math.abs(inner!.period - smallMuPeriod(0.25)) / smallMuPeriod(0.25)).toBeLessThan(1e-3);
  });

  it("harmonic preset (μ = 0): period 2π and the amplitude it started with, whatever that was", () => {
    const run = vanDerPol.simulate(configFor(vanDerPol, "harmonic"));
    run.timeline.forEach((tl, i) => {
      const m = measureCycle(tl, run.config);
      expect(m.period).toBeCloseTo(2 * Math.PI, 8);
      expect(m.amplitude).toBeCloseTo([1, 2.5][i]!, 8);
    });
  });

  it("returns NaN rather than a number when the run is too short for two maxima", () => {
    const run = vanDerPol.simulate(config({ frames: 100 }));
    const m = measureCycle(run.timeline[0]!, run.config);
    expect(m.period).toBeNaN();
    expect(m.change).toBeNaN();
  });

  it("the two estimates the lessons use: 2π(1 + μ²/16) within 1 % up to μ = 1.5; (3 − 2 ln 2)μ always below", () => {
    for (const c of cycles.cases) {
      if (c.mu <= 1.5) expect(Math.abs(smallMuPeriod(c.mu) - c.period) / c.period).toBeLessThan(0.01);
      expect(largeMuPeriod(c.mu)).toBeLessThan(c.period);
    }
    // ...and approached from above, slowly: at μ = 10 the period is still 18 % longer than the leading term.
    const ten = cycles.cases.find((c) => c.mu === 10)!;
    expect(ten.period / largeMuPeriod(10)).toBeCloseTo(1.18, 2);
  });
});

describe("van-der-pol: layout", () => {
  const within = (r: { x: number; y: number; width: number; height: number }, w: number, h: number) =>
    r.x >= 0 && r.y >= 0 && r.x + r.width <= w && r.y + r.height <= h;
  const apart = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
    a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
  const win = { x0: -4, x1: 4, y0: -5, y1: 5 };

  it("puts x(t) beside the plane on a wide canvas and below it on a tall one, without overlap", () => {
    for (const [w, h] of [
      [720, 450],
      [1100, 619],
      [366, 488],
      [342, 456],
    ] as const) {
      const lay = layout(w, h, win, true);
      expect(lay.series).not.toBeNull();
      expect(within(lay.phase, w, h) && within(lay.series!, w, h) && apart(lay.phase, lay.series!)).toBe(true);
      if (w > 1.25 * h) expect(lay.series!.x).toBeGreaterThan(lay.phase.x + lay.phase.width);
      else expect(lay.series!.y).toBeGreaterThan(lay.phase.y + lay.phase.height);
    }
  });

  it("with the series layer off draws exactly what version 1.0.0 drew (the home page's hero)", () => {
    const run = vanDerPol.simulate(configFor(vanDerPol, "portrait"));
    const digest = (w: number, h: number, k: number, field: boolean) => {
      const c = new RecordingCtx();
      vanDerPol.draw(c, run, k, { ...STANDARD_VIEW, width: w, height: h, layers: { field, series: false } }, STANDARD_THEME);
      return c.digest();
    };
    expect(digest(366, 488, 137, true)).toBe("f7d0f0e646fcf70656a4a96fcc3e9f382f9a44fddbac8f401aa1bd7821e4bd6a");
    expect(digest(640, 360, 1000, false)).toBe("88d8894843852d2a5232c2a42240050219d0f3fd1a430c35af95a11662649cd7");
  });
});

describe("van-der-pol: contract", () => {
  it("streams the same bytes as simulate", () => {
    const c = configFor(vanDerPol, "portrait");
    const runner = vanDerPol.createRunner!(c);
    expect(runner.ready).toBe(1);
    while (runner.ready < c.frames + 1) runner.advance(97);
    expect(timelineDigest(runner.run)).toBe(timelineDigest(vanDerPol.simulate(c)));
    expect(runner.run.scene).toEqual(vanDerPol.simulate(c).scene);
  });

  it("draws purely: same calls twice, and the run is not modified", () => {
    const run = vanDerPol.simulate(configFor(vanDerPol, "portrait"));
    const before = timelineDigest(run);
    const a = new RecordingCtx();
    const b = new RecordingCtx();
    vanDerPol.draw(a, run, 500, STANDARD_VIEW, STANDARD_THEME);
    vanDerPol.draw(b, run, 500, STANDARD_VIEW, STANDARD_THEME);
    expect(a.digest()).toBe(b.digest());
    expect(timelineDigest(run)).toBe(before);
    const noField = new RecordingCtx();
    vanDerPol.draw(noField, run, 500, { ...STANDARD_VIEW, layers: { field: false } }, STANDARD_THEME);
    expect(noField.calls.length).toBeLessThan(a.calls.length);
    const noSeries = new RecordingCtx();
    vanDerPol.draw(noSeries, run, 500, { ...STANDARD_VIEW, layers: { series: false } }, STANDARD_THEME);
    expect(noSeries.calls.length).toBeLessThan(a.calls.length);
    expect(a.calls.filter((c) => c[0] === "fillText").map((c) => c[1])).toContain("t");
    expect(a.calls.filter((c) => c[0] === "fillText").map((c) => c[1])).toContain("μ = 1.50   t = 10.0");
  });

  it("rejects out-of-range parameters and oversized runs from share links", () => {
    expect(() => config({ params: { mu: 6 } })).toThrow(RunConfigError);
    expect(() => config({ params: { mu: -0.1 } })).toThrow(RunConfigError);
    expect(() => config({ initial: [[0, 0], [1, 0], [2, 0], [3, 0]] })).toThrow(RunConfigError);
    expect(() => config({ dt: 0.05 })).toThrow(RunConfigError);
    expect(() => config({ frames: 5001 })).toThrow(RunConfigError);
  });
});
