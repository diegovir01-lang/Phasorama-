import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseRunConfig, RecordingCtx, RunConfigError, timelineDigest, type RunConfig } from "@phasorama/sim-core";
import { describe, expect, it } from "vitest";
import { sir, type SirParams } from "../src/index";
import {
  attackRate,
  conserved,
  fieldInTriangle,
  finalSusceptible,
  growthRate,
  herdThreshold,
  layout,
  measureOutbreak,
  peak,
  reproductionNumber,
  trajectory,
} from "../src/sir";
import { configFor, STANDARD_THEME, STANDARD_VIEW } from "./harness";

interface Trajectory {
  params: SirParams;
  initial: number[];
  dt: number;
  substeps: number;
  frames: number;
  tolerance: number;
  states: number[][];
}
interface OutbreakCase {
  params: SirParams;
  start: [number, number];
  peakTime: number | null;
  peakI: number | null;
  sEnd: number;
}
const fixture = (name: string) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../../../science/fixtures/${name}.json`, import.meta.url)), "utf8")) as unknown;
const outbreaks = (fixture("sir-outbreak") as { cases: OutbreakCase[] }).cases;

const BASE: SirParams = { beta: 0.5, gamma: 0.2 };

const config = (over: Partial<RunConfig<SirParams>> = {}): RunConfig<SirParams> =>
  parseRunConfig(sir, {
    simId: "sir",
    simVersion: sir.version,
    params: BASE,
    initial: [[0.999, 0.001]],
    seed: 0,
    dt: 0.05,
    substeps: 4,
    frames: 600,
    ...over,
  });

describe("sir: the model", () => {
  it("matches SciPy DOP853 (rtol = atol = 1e-12) on the outbreak preset", () => {
    const fx = fixture("sir") as Trajectory;
    const run = sir.simulate(config({ params: fx.params, initial: [fx.initial], dt: fx.dt, substeps: fx.substeps, frames: fx.frames }));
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

  it("R₀, the herd threshold and the early growth rate from their formulas", () => {
    expect(reproductionNumber(BASE)).toBeCloseTo(2.5, 14);
    expect(herdThreshold(BASE)).toBeCloseTo(0.6, 14);
    expect(herdThreshold({ beta: 0.15, gamma: 0.2 })).toBe(0);
    expect(growthRate(BASE, 1)).toBeCloseTo(0.3, 14);
    expect(growthRate(BASE, 0.4)).toBeCloseTo(0, 14);
  });

  it("gives SciPy's peak height and final size on every reference outbreak, from the formulas", () => {
    for (const c of outbreaks) {
      const [s0, i0] = c.start;
      const pk = peak(c.params, s0, i0);
      if (c.peakI === null) {
        expect(pk.grows).toBe(false);
        expect(pk.i).toBe(i0);
      } else {
        expect(pk.grows).toBe(true);
        expect(pk.s).toBeCloseTo(c.params.gamma / c.params.beta, 14);
        expect(Math.abs(pk.i - c.peakI) / c.peakI).toBeLessThan(1e-10);
      }
      expect(Math.abs(finalSusceptible(c.params, s0, i0) - c.sEnd) / c.sEnd).toBeLessThan(1e-8);
    }
  });

  it("the final-size root solves its equation, and nothing happens without infectious people", () => {
    for (const [p, s0, i0] of [
      [BASE, 0.999, 0.001],
      [{ beta: 0.8, gamma: 0.1 }, 0.9999, 0.0001],
      [{ beta: 0.15, gamma: 0.2 }, 0.99, 0.01],
    ] as const) {
      const x = finalSusceptible(p, s0, i0);
      expect(Math.abs(Math.log(x / s0) + reproductionNumber(p) * (s0 + i0 - x))).toBeLessThan(1e-12);
      expect(x).toBeLessThanOrEqual(Math.min(s0, 1 / reproductionNumber(p)) + 1e-15);
    }
    expect(finalSusceptible(BASE, 0.7, 0)).toBe(0.7);
    expect(attackRate(BASE, 0.999, 0.001)).toBeCloseTo(1 - finalSusceptible(BASE, 0.999, 0.001), 14);
  });

  it("keeps H = s + i − ln(s)/R₀ and the population: s, i ≥ 0, s + i ≤ 1, s never rises", () => {
    for (const name of Object.keys(sir.presets)) {
      const run = sir.simulate(configFor(sir, name));
      const H = conserved(run.config.params);
      for (const tl of run.timeline) {
        const h0 = H(tl[0]!, tl[1]!);
        for (let k = 0; k <= run.config.frames; k++) {
          const s = tl[2 * k]!;
          const i = tl[2 * k + 1]!;
          expect(Math.abs(H(s, i) - h0)).toBeLessThan(1e-9);
          expect(s >= 0 && i >= 0 && s + i <= 1 + 1e-12).toBe(true);
          if (k > 0) expect(s).toBeLessThanOrEqual(tl[2 * k - 2]!);
        }
      }
    }
  });

  it("the field is NaN outside the triangle of possible states", () => {
    const out = new Float64Array(2);
    fieldInTriangle(BASE)(Float64Array.of(0.8, 0.3), out);
    expect(out.every(Number.isNaN)).toBe(true);
    fieldInTriangle(BASE)(Float64Array.of(0.5, 0.2), out);
    expect(out[0]).toBeCloseTo(-0.05, 14);
    expect(out[1]).toBeCloseTo(0.01, 14);
  });

  it("sizes the window to the highest peak, and records where each start will end", () => {
    expect(sir.simulate(configFor(sir, "outbreak")).scene.window).toEqual({ x0: 0, x1: 1, y0: 0, y1: 0.3 });
    expect(sir.simulate(configFor(sir, "distancing")).scene.window).toEqual({ x0: 0, x1: 1, y0: 0, y1: 0.08 });
    const vac = sir.simulate(configFor(sir, "vaccination")).scene;
    expect(vac.starts.map((s) => s.peak.grows)).toEqual([true, true, false]);
    expect(vac.starts[2]!.sEnd).toBeCloseTo(finalSusceptible(BASE, 0.349, 0.001), 14);
  });
});

describe("sir: the outbreak measured on the run", () => {
  it("gives SciPy's peak time and height (event location, rtol = 1e-12) within 1e-7 on every reference that peaks", () => {
    for (const c of outbreaks) {
      if (c.peakTime === null) continue;
      const run = sir.simulate(config({ params: c.params, initial: [c.start], frames: 2000 }));
      const m = measureOutbreak(run.timeline[0]!, run.config);
      expect(Math.abs(m.peakTime - c.peakTime) / c.peakTime).toBeLessThan(1e-7);
      expect(Math.abs(m.peakI - c.peakI!) / c.peakI!).toBeLessThan(1e-7);
    }
  });

  it("finds the peak far inside a frame: 0.4 days between frames, within 1e-6 days of frames 0.025 days apart", () => {
    // The steps are the same (dt = 0.025); only how often the run is sampled changes. The cubic Hermite error is of
    // order h⁴ times θ²(1 − θ)², θ being where the peak falls inside its interval, so it does not halve regularly.
    const at = (substeps: number, frames: number) => {
      const run = sir.simulate(config({ dt: 0.025, substeps, frames }));
      return measureOutbreak(run.timeline[0]!, run.config);
    };
    const ref = at(1, 2400);
    for (const [substeps, frames] of [
      [16, 150],
      [8, 300],
      [4, 600],
    ] as const) {
      const m = at(substeps, frames);
      expect(Math.abs(m.peakTime - ref.peakTime)).toBeLessThan(1e-6);
      expect(Math.abs(m.peakI - ref.peakI)).toBeLessThan(1e-8);
    }
  });

  it("the same R₀ with infections twice as long peaks twice as late, as high, and ends the same", () => {
    const fast = sir.simulate(configFor(sir, "outbreak"));
    const slow = sir.simulate(configFor(sir, "slow"));
    const mf = measureOutbreak(fast.timeline[0]!, fast.config);
    const ms = measureOutbreak(slow.timeline[0]!, slow.config);
    expect(ms.peakTime / mf.peakTime).toBeCloseTo(2, 6);
    expect(ms.peakI).toBeCloseTo(mf.peakI, 8);
    expect(ms.end.s).toBeCloseTo(mf.end.s, 5);
  });

  it("returns NaN for the peak when the infections only fall, and the end state either way", () => {
    const run = sir.simulate(config({ initial: [[0.349, 0.001]] }));
    const m = measureOutbreak(run.timeline[0]!, run.config);
    expect(m.peakTime).toBeNaN();
    expect(m.peakI).toBeNaN();
    expect(m.end.s + m.end.i + m.end.r).toBeCloseTo(1, 14);
    expect(m.infected).toBeGreaterThan(0);
  });

  it("trajectory() is the module's own integration", () => {
    const tl = trajectory(BASE, 0.999, 0.001, 120);
    expect(Array.from(tl)).toEqual(Array.from(sir.simulate(configFor(sir, "outbreak")).timeline[0]!));
  });
});

describe("sir: layout and drawing", () => {
  const within = (r: { x: number; y: number; width: number; height: number }, w: number, h: number) =>
    r.x >= 0 && r.y >= 0 && r.x + r.width <= w && r.y + r.height <= h;
  const apart = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
    a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

  it("puts the shares against time beside the plane on a wide canvas and below it on a tall one", () => {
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

  it("draws the threshold, i(t) and r(t) dashed, and only the curves once the threshold is off", () => {
    const run = sir.simulate(configFor(sir, "outbreak"));
    const dashes = (layers: Record<string, boolean>) => {
      const c = new RecordingCtx();
      sir.draw(c, run, 300, { ...STANDARD_VIEW, layers }, STANDARD_THEME);
      return c.calls.filter((call) => call[0] === "setLineDash" && (call[1] as number[]).length > 0).length;
    };
    expect(dashes({ field: true, threshold: true, series: true })).toBe(3);
    expect(dashes({ field: true, threshold: false, series: true })).toBe(2);
    expect(dashes({ field: true, threshold: false, series: false })).toBe(0);
  });

  it("draws every frame of every preset with finite coordinates", () => {
    for (const name of Object.keys(sir.presets)) {
      const run = sir.simulate(configFor(sir, name));
      for (const k of [0, Math.floor(run.config.frames / 2), run.config.frames]) {
        const c = new RecordingCtx();
        sir.draw(c, run, k, STANDARD_VIEW, STANDARD_THEME);
        for (const call of c.calls) for (const v of call.slice(1)) if (typeof v === "number") expect(Number.isFinite(v), `${name} ${call[0]}`).toBe(true);
      }
    }
  });
});

describe("sir: contract", () => {
  it("streams the same bytes as simulate", () => {
    const c = configFor(sir, "vaccination");
    const runner = sir.createRunner!(c);
    while (runner.ready < c.frames + 1) runner.advance(97);
    expect(timelineDigest(runner.run)).toBe(timelineDigest(sir.simulate(c)));
    expect(runner.run.scene).toEqual(sir.simulate(c).scene);
  });

  it("rejects parameters outside the schema", () => {
    expect(() => config({ params: { ...BASE, beta: 0 } })).toThrow(RunConfigError);
    expect(() => config({ params: { ...BASE, gamma: 2 } })).toThrow(RunConfigError);
  });

  it("describes the outbreak for the accessible text", () => {
    expect(sir.describe!(sir.simulate(configFor(sir, "outbreak")), STANDARD_VIEW.number)).toEqual({ duration: "120", r0: "2.50", grows: "yes", final: "89" });
    expect(sir.describe!(sir.simulate(configFor(sir, "vaccination")), STANDARD_VIEW.number).grows).toBe("yes");
    expect(sir.describe!(sir.simulate(config({ initial: [[0.349, 0.001]] })), STANDARD_VIEW.number).grows).toBe("no");
  });
});
