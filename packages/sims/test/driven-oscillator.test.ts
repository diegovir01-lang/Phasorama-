import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseRunConfig, RecordingCtx, RunConfigError, timelineDigest, type RunConfig } from "@phasorama/sim-core";
import { describe, expect, it } from "vitest";
import { drivenOscillator, type DrivenParams } from "../src/index";
import { averagePower, exact, freeMotion, halfPowerPoints, layout, measureSwing, peakOf, quality, response, swingSoFar, transient } from "../src/driven-oscillator";
import { configFor, STANDARD_THEME, STANDARD_VIEW } from "./harness";

interface Trajectory {
  params: DrivenParams;
  initial: number[];
  dt: number;
  substeps: number;
  frames: number;
  tolerance: number;
  states: number[][];
}
interface Swing {
  period: number;
  amplitude: number;
  phase: number;
}
interface ResponseCase {
  params: DrivenParams;
  duration: number;
  run: Swing;
  long: Swing & { powerIn: number; powerOut: number };
  theory: { amplitude: number; phase: number };
}
const fixture = (name: string) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../../../science/fixtures/${name}.json`, import.meta.url)), "utf8")) as unknown;
const cases = (fixture("driven-oscillator-response") as { cases: ResponseCase[] }).cases;

const BASE: DrivenParams = { omega0: 2, gamma: 0.4, force: 1, omega: 1.5 };

const config = (over: Partial<RunConfig<DrivenParams>> = {}): RunConfig<DrivenParams> =>
  parseRunConfig(drivenOscillator, {
    simId: "driven-oscillator",
    simVersion: drivenOscillator.version,
    params: BASE,
    initial: [[0, 0]],
    seed: 0,
    dt: 0.0025,
    substeps: 8,
    frames: 2000,
    ...over,
  });

const scaledError = (run: { timeline: Float64Array[] }, ref: (i: number, k: number) => [number, number]) => {
  let err = 0;
  let size = 0;
  run.timeline.forEach((tl, i) => {
    for (let k = 0; 2 * k < tl.length; k++) {
      const [x, v] = ref(i, k);
      err = Math.max(err, Math.abs(tl[2 * k]! - x), Math.abs(tl[2 * k + 1]! - v));
      size = Math.max(size, Math.abs(x), Math.abs(v));
    }
  });
  return err / size;
};

describe("driven-oscillator: physics", () => {
  it.each(["driven-oscillator", "driven-oscillator-beats"])("matches SciPy DOP853 (rtol = atol = 1e-12): %s", (name) => {
    const fx = fixture(name) as Trajectory;
    const run = drivenOscillator.simulate(config({ params: fx.params, initial: [fx.initial], dt: fx.dt, substeps: fx.substeps, frames: fx.frames }));
    expect(scaledError(run, (_, k) => [fx.states[k]![0]!, fx.states[k]![1]!])).toBeLessThan(fx.tolerance);
  });

  it.each(Object.keys(drivenOscillator.presets))("matches the exact solution, steady swing plus transient: %s", (name) => {
    const c = configFor(drivenOscillator, name);
    const run = drivenOscillator.simulate(c);
    const u = new Float64Array(2);
    expect(scaledError(run, (i, k) => {
      exact(c.params, k * c.substeps * c.dt, c.initial[i]!, u);
      return [u[0]!, u[1]!];
    })).toBeLessThan(1e-9);
  });

  it("follows (F/2ω₀) t sin ω₀t with no damping at exactly ω = ω₀, growing without bound", () => {
    const c = config({ params: { omega0: 2, gamma: 0, force: 1, omega: 2 }, frames: 1500 });
    const run = drivenOscillator.simulate(c);
    expect(run.scene.steady).toBeNull();
    expect(scaledError(run, (_, k) => {
      const t = k * c.substeps * c.dt;
      return [0.25 * t * Math.sin(2 * t), 0.25 * (Math.sin(2 * t) + 2 * t * Math.cos(2 * t))];
    })).toBeLessThan(1e-9);
    const tl = run.timeline[0]!;
    const late = Math.max(...Array.from({ length: 200 }, (_, j) => Math.abs(tl[2 * (1300 + j)]!)));
    expect(late).toBeGreaterThan(6.5);
  });

  it("lets the transient die at γ/2, leaving the same swing from any start", () => {
    const c = configFor(drivenOscillator, "transient");
    const run = drivenOscillator.simulate(c);
    const end = c.frames;
    expect(Math.abs(run.timeline[0]![2 * end]! - run.timeline[1]![2 * end]!)).toBeLessThan(1e-3);
    const u = new Float64Array(2);
    for (const t of [5, 10, 20]) {
      transient(c.params, t, c.initial[1]!, u);
      const envelope = Math.hypot(u[0]!, u[1]! / 2);
      transient(c.params, t + 5, c.initial[1]!, u);
      // e^{-γ t/2}: over 5 s with γ = 0.4 the transient shrinks by e^-1, give or take its oscillation within a period.
      expect(Math.hypot(u[0]!, u[1]! / 2) / envelope).toBeGreaterThan(Math.exp(-1) * 0.5);
      expect(Math.hypot(u[0]!, u[1]! / 2) / envelope).toBeLessThan(Math.exp(-1) * 2);
    }
  });
});

describe("driven-oscillator: the response the lessons derive", () => {
  it("amplitude and lag agree with the long SciPy runs for every drive", () => {
    for (const c of cases) {
      const s = response(c.params)!;
      expect(s.amplitude).toBeCloseTo(c.long.amplitude, 9);
      expect(s.phase).toBeCloseTo(c.long.phase, 7);
      expect(averagePower(c.params)).toBeCloseTo(c.long.powerIn, 9);
    }
  });

  it("starts at the static value F/ω₀², is a quarter period behind at ω₀ and nearly opposite far above", () => {
    const p = { omega0: 2, gamma: 0.4, force: 1, omega: 1 };
    expect(response(p, 1e-6)!.amplitude).toBeCloseTo(0.25, 9);
    expect(response(p, 1e-6)!.phase).toBeCloseTo(0, 6);
    expect(response(p, 2)!.amplitude).toBeCloseTo(1 / (0.4 * 2), 12);
    expect(response(p, 2)!.phase).toBeCloseTo(Math.PI / 2, 12);
    expect(response(p, 60)!.phase).toBeGreaterThan(0.99 * Math.PI);
    expect(response(p, 60)!.amplitude * 3600).toBeCloseTo(1, 2);
  });

  it("peaks at √(ω₀² − γ²/2) when γ < √2 ω₀, and nowhere above ω = 0 otherwise", () => {
    const p = { omega0: 2, gamma: 0.4, force: 1, omega: 1 };
    const peak = peakOf(p)!;
    expect(peak.omega).toBeCloseTo(Math.sqrt(4 - 0.08), 14);
    expect(peak.amplitude).toBeCloseTo(response(p, peak.omega)!.amplitude, 12);
    for (const d of [-1e-3, 1e-3]) expect(response(p, peak.omega + d)!.amplitude).toBeLessThan(peak.amplitude);
    expect(peakOf({ ...p, gamma: 2 * Math.SQRT2 + 0.01 })).toBeNull();
    expect(peakOf({ ...p, gamma: 0 })!.amplitude).toBe(Infinity);
    expect(quality(p)).toBe(5);
  });

  it("halves the average power at two drives exactly γ apart, lagging 45° and 135°", () => {
    const p = { omega0: 2, gamma: 0.4, force: 1, omega: 1 };
    const [lo, hi] = halfPowerPoints(p);
    expect(hi - lo).toBeCloseTo(0.4, 14);
    const top = averagePower(p, 2);
    expect(top).toBeCloseTo(1 / (2 * 0.4), 14);
    expect(averagePower(p, lo) / top).toBeCloseTo(0.5, 13);
    expect(averagePower(p, hi) / top).toBeCloseTo(0.5, 13);
    expect(response(p, lo)!.phase).toBeCloseTo(Math.PI / 4, 13);
    expect(response(p, hi)!.phase).toBeCloseTo((3 * Math.PI) / 4, 13);
  });

  it("classifies the free motion and its decay", () => {
    expect(freeMotion(BASE)).toEqual({ regime: "underdamped", omegaD: Math.sqrt(4 - 0.04), decay: 0.2 });
    expect(freeMotion({ ...BASE, gamma: 3, omega0: 1.5 }).regime).toBe("critical");
    const over = freeMotion({ ...BASE, gamma: 3, omega0: 1 });
    expect(over.regime).toBe("overdamped");
    expect(over.decay).toBeCloseTo(1.5 - Math.sqrt(1.25), 14);
  });
});

describe("driven-oscillator: measuring the swing", () => {
  it.each(cases.slice(0, 4).map((c, i) => [i, c] as const))("matches SciPy's event location on preset %i", (_, c) => {
    const name = Object.keys(drivenOscillator.presets).find((n) => {
      const p = drivenOscillator.presets[n]!.params as DrivenParams;
      return p.gamma === c.params.gamma && p.omega === c.params.omega;
    })!;
    const cfg = configFor(drivenOscillator, name);
    expect(cfg.frames * cfg.substeps * cfg.dt).toBeCloseTo(c.duration, 9);
    const m = measureSwing(drivenOscillator.simulate(cfg).timeline[0]!, cfg);
    expect(m.period).toBeCloseTo(c.run.period, 7);
    expect(m.amplitude).toBeCloseTo(c.run.amplitude, 7);
    expect(m.phase).toBeCloseTo(c.run.phase, 6);
  });

  it("finds a maximum per drive period once the swing has settled", () => {
    const cfg = configFor(drivenOscillator, "fast");
    const m = measureSwing(drivenOscillator.simulate(cfg).timeline[0]!, cfg);
    const T = (2 * Math.PI) / cfg.params.omega;
    // By t = 25 s the transient is down to e^-5 of its size; successive maxima are one drive period apart.
    const late = m.maxTimes.filter((t) => t > 25);
    expect(late.length).toBeGreaterThanOrEqual(2);
    late.slice(1).forEach((t, i) => expect(Math.abs(t - late[i]! - T)).toBeLessThan(2e-3));
  });

  it("returns NaN with too few extrema", () => {
    const m = measureSwing(drivenOscillator.simulate(config({ frames: 10 })).timeline[0]!, config({ frames: 10 }));
    expect(m.period).toBeNaN();
    expect(m.amplitude).toBeNaN();
  });

  it("tracks the swing so far: it climbs toward the steady amplitude at resonance", () => {
    const cfg = configFor(drivenOscillator, "resonance");
    const run = drivenOscillator.simulate(cfg);
    const a = [500, 1000, 2000, 3000].map((k) => swingSoFar(run, k));
    a.slice(1).forEach((v, i) => expect(v).toBeGreaterThan(a[i]!));
    expect(a[3]).toBeLessThan(2.5);
    expect(a[3]).toBeGreaterThan(2.45);
  });
});

describe("driven-oscillator: scene and drawing", () => {
  const within = (r: { x: number; y: number; width: number; height: number }, w: number, h: number) =>
    r.x >= 0 && r.y >= 0 && r.x + r.width <= w && r.y + r.height <= h;
  const apart = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
    a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

  it("puts the response beside the time plot on a wide canvas and below it on a tall one, without overlap", () => {
    for (const [w, h] of [
      [720, 450],
      [1100, 619],
      [366, 488],
      [342, 456],
    ] as const) {
      const lay = layout(w, h, true);
      expect(within(lay.time, w, h) && within(lay.response!, w, h) && apart(lay.time, lay.response!)).toBe(true);
      if (w > 1.25 * h) expect(lay.response!.x).toBeGreaterThan(lay.time.x + lay.time.width);
      else expect(lay.response!.y).toBeGreaterThan(lay.time.y + lay.time.height);
    }
    expect(layout(600, 400, false).response).toBeNull();
  });

  it("sizes the windows to hold every trajectory, the steady swing and the resonance peak", () => {
    for (const name of Object.keys(drivenOscillator.presets)) {
      const c = configFor(drivenOscillator, name);
      const run = drivenOscillator.simulate(c);
      const { timeWindow: tw, responseWindow: rw, steady, peak } = run.scene;
      for (const tl of run.timeline) for (let k = 0; k <= c.frames; k++) expect(Math.abs(tl[2 * k]!)).toBeLessThanOrEqual(tw.y1);
      expect(tw.y0).toBe(-tw.y1);
      expect(rw.y1).toBeGreaterThan(Math.max(steady!.amplitude, peak!.amplitude));
      expect(rw.x1).toBeGreaterThan(Math.max(c.params.omega, c.params.omega0));
    }
  });

  it("draws the steady swing and ω dashed, and drops the steady swing when its layer is off", () => {
    const run = drivenOscillator.simulate(configFor(drivenOscillator, "transient"));
    const dashes = (layers: Record<string, boolean>) => {
      const c = new RecordingCtx();
      drivenOscillator.draw(c, run, 400, { ...STANDARD_VIEW, layers }, STANDARD_THEME);
      return c.calls.filter((call) => call[0] === "setLineDash" && (call[1] as number[]).length > 0).length;
    };
    // Steady swing, ω₀, the drive's ω.
    expect(dashes({ drive: true, steady: true, response: true })).toBe(3);
    expect(dashes({ drive: true, steady: false, response: true })).toBe(2);
    expect(dashes({ drive: true, steady: false, response: false })).toBe(0);
  });

  it("keeps the undamped resonance drawable: no steady swing, a finite panel", () => {
    const c = config({ params: { omega0: 2, gamma: 0, force: 1, omega: 2 }, frames: 1500 });
    const run = drivenOscillator.simulate(c);
    expect(Number.isFinite(run.scene.responseWindow.y1)).toBe(true);
    expect(Number.isFinite(run.scene.timeWindow.y1)).toBe(true);
    const ctx = new RecordingCtx();
    drivenOscillator.draw(ctx, run, 1500, STANDARD_VIEW, STANDARD_THEME);
    expect(ctx.calls.length).toBeGreaterThan(100);
  });
});

describe("driven-oscillator: contract", () => {
  it("streams the same bytes as simulate", () => {
    const c = configFor(drivenOscillator, "beats");
    const runner = drivenOscillator.createRunner!(c);
    while (runner.ready < c.frames + 1) runner.advance(97);
    expect(timelineDigest(runner.run)).toBe(timelineDigest(drivenOscillator.simulate(c)));
    expect(runner.run.scene).toEqual(drivenOscillator.simulate(c).scene);
  });

  it("rejects parameters outside the schema", () => {
    expect(() => config({ params: { ...BASE, omega: 0 } })).toThrow(RunConfigError);
    expect(() => config({ params: { ...BASE, gamma: -0.1 } })).toThrow(RunConfigError);
    expect(() => config({ params: { ...BASE, mass: 1 } as never })).toThrow(RunConfigError);
  });

  it("describes the drive and the steady swing for the accessible text", () => {
    expect(drivenOscillator.describe!(drivenOscillator.simulate(configFor(drivenOscillator, "resonance")), STANDARD_VIEW.number)).toEqual({
      duration: "60",
      omega0: "2.00",
      omega: "2.00",
      amplitude: "2.50",
      phase: "90",
      steady: "yes",
    });
  });
});
