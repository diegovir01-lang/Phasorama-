import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { createOdeRunner, ellipticK, simulateOde, timelineDigest, type RunConfig } from "../src/index";

interface PeriodFixture {
  cases: { deg: number; m: number; K: number; ratio: number }[];
}
const periods = JSON.parse(
  readFileSync(fileURLToPath(new URL("../../../science/fixtures/pendulum-period.json", import.meta.url)), "utf8"),
) as PeriodFixture;

describe("ellipticK", () => {
  it("matches SciPy's ellipk from m = 7.6e-5 to m = 1 − 7.6e-7 within 1e-15 (measured 2.1e-16)", () => {
    let worst = 0;
    for (const c of periods.cases) worst = Math.max(worst, Math.abs(ellipticK(c.m) - c.K) / c.K);
    expect(worst).toBeLessThan(1e-15);
  });

  it("has the known special values and edge cases", () => {
    expect(ellipticK(0)).toBe(Math.PI / 2);
    // K(1/2) = Γ(1/4)² / (4 √π).
    expect(Math.abs(ellipticK(0.5) - 1.8540746773013719)).toBeLessThan(4e-16);
    // Negative parameters are valid: K(−1) = K(1/2) / √2.
    expect(Math.abs(ellipticK(-1) - 1.8540746773013719 / Math.SQRT2)).toBeLessThan(4e-16);
    expect(ellipticK(1)).toBe(Number.POSITIVE_INFINITY);
    expect(ellipticK(1.0000001)).toBeNaN();
    expect(ellipticK(Number.NaN)).toBeNaN();
    // Logarithmic growth near 1: K ≈ ln(4 / √(1 − m)).
    const m = 1 - 1e-12;
    expect(Math.abs(ellipticK(m) - Math.log(4 / Math.sqrt(1 - m)))).toBeLessThan(1e-11);
  });
});

describe("ODE helpers with a lift", () => {
  // x' = v, v' = −x, carried next to a copy of itself: the lift turns [x, v] into [x, v, x, v].
  const f = (_t: number, y: Float64Array, out: Float64Array) => {
    out[0] = y[1]!;
    out[1] = -y[0]!;
    out[2] = y[3]!;
    out[3] = -y[2]!;
  };
  const lift = (y0: readonly number[]) => [y0[0]!, y0[1]!, y0[0]!, y0[1]!];
  const config: RunConfig<null> = { simId: "x", simVersion: "1", params: null, initial: [[1, 0], [0, 2]], seed: 0, dt: 0.01, substeps: 5, frames: 40 };

  it("integrates the lifted state and keeps the config as given", () => {
    const run = simulateOde(config, f, 4, null, lift);
    expect(run.dim).toBe(4);
    expect(run.config.initial).toEqual([[1, 0], [0, 2]]);
    for (const tl of run.timeline) {
      expect(tl.length).toBe(41 * 4);
      for (let k = 0; k <= 40; k++) {
        expect(tl[4 * k + 2]).toBe(tl[4 * k]);
        expect(tl[4 * k + 3]).toBe(tl[4 * k + 1]);
      }
    }
  });

  it("streams the same bytes as simulate", () => {
    const runner = createOdeRunner(config, f, 4, null, lift);
    while (runner.ready < 41) runner.advance(7);
    expect(timelineDigest(runner.run)).toBe(timelineDigest(simulateOde(config, f, 4, null, lift)));
  });
});
