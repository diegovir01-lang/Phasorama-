import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseRunConfig, RecordingCtx, RunConfigError, timelineDigest, type RunConfig } from "@phasorama/sim-core";
import { describe, expect, it } from "vitest";
import { vanDerPol, type VdpParams } from "../src/index";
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
