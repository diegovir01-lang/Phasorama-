import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseRunConfig, RecordingCtx, type RunConfig } from "@phasorama/sim-core";
import { describe, expect, it } from "vitest";
import { coupledOscillators, type CoupledParams } from "../src/index";
import { antiresonance, energies, envelopeAt, envelopeOf, exact, exchangeOf, layout, measureSwing, modes, normal, steady, swingSoFar } from "../src/coupled-oscillators";
import { configFor, STANDARD_THEME, STANDARD_VIEW } from "./harness";

const fixture = (name: string) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../../../science/fixtures/${name}.json`, import.meta.url)), "utf8")) as unknown;

interface Trajectory {
  params: CoupledParams;
  initial: number[];
  dt: number;
  substeps: number;
  frames: number;
  tolerance: number;
  states: number[][];
}

interface SwingRef {
  period: number | null;
  amplitude: number | null;
  maxima: number;
}

interface SteadyRef {
  amplitude: number;
  phase: number;
}

interface PresetRef {
  preset: string;
  params: CoupledParams;
  start: number[];
  frames: number;
  modes: { omega: number; damped: number | null; shape: [number, number] | null }[];
  run: { mass1: SwingRef; mass2: SwingRef; modeEnergy?: [number, number]; atTransfer?: { time: number; mass1: number; mass2: number; coupling: number } };
  steady?: [SteadyRef, SteadyRef];
  long?: { mass1: SwingRef; mass2: SwingRef };
}

interface Structure {
  presets: PresetRef[];
  grid: { omega0: number; kappa: number; modes: { omega: number; shape: [number, number] | null }[] }[];
  response: { params: CoupledParams; cases: { omega: number; swings: [SteadyRef, SteadyRef] }[] };
}
const structure = fixture("coupled-oscillators-structure") as Structure;

const P = (over: Partial<CoupledParams> = {}): CoupledParams => ({ omega0: 2, kappa: 2.5, gamma: 0, force: 0, omega: 2, ...over });

const config = (over: Partial<RunConfig<CoupledParams>> = {}): RunConfig<CoupledParams> =>
  parseRunConfig(coupledOscillators, {
    simId: "coupled-oscillators",
    simVersion: coupledOscillators.version,
    params: P({ kappa: 0.42 }),
    initial: [[1, 0, 0, 0]],
    seed: 0,
    dt: 0.001,
    substeps: 20,
    frames: 1600,
    ...over,
  });

const run = (preset: string) => coupledOscillators.simulate(configFor(coupledOscillators, preset));
const state = (tl: Float64Array, k: number) => [tl[4 * k]!, tl[4 * k + 1]!, tl[4 * k + 2]!, tl[4 * k + 3]!];
const angleGap = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

describe("coupled oscillators: physics", () => {
  it.each(["coupled-oscillators", "coupled-oscillators-driven"])("matches SciPy DOP853 (rtol = atol = 1e-12): %s", (name) => {
    const fx = fixture(name) as Trajectory;
    const r = coupledOscillators.simulate(config({ params: fx.params, initial: [fx.initial], dt: fx.dt, substeps: fx.substeps, frames: fx.frames }));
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

  it("the modes: ω₀ in step and √(ω₀² + 2κ) opposite, as NumPy's eigh finds on the whole grid", () => {
    expect(structure.grid.length).toBe(20);
    for (const g of structure.grid) {
      const [m1, m2] = modes(P({ omega0: g.omega0, kappa: g.kappa }));
      expect(m1.omega).toBeCloseTo(g.modes[0]!.omega, 13);
      expect(m2.omega).toBeCloseTo(g.modes[1]!.omega, 13);
      if (g.modes[0]!.shape) {
        expect(m1.shape).toEqual([1, 1]);
        expect(m2.shape).toEqual([1, -1]);
        expect(g.modes[1]!.shape![1]).toBeCloseTo(-1, 12);
      }
    }
    const [m1, m2] = modes(P({ gamma: 0.2 }));
    expect(m1.damped).toBeCloseTo(Math.sqrt(4 - 0.01), 14);
    expect(m2.period).toBeCloseTo((2 * Math.PI) / Math.sqrt(9 - 0.01), 13);
  });

  it("follows the exact solution, the sum and difference of two driven oscillators, on every preset", () => {
    for (const name of Object.keys(coupledOscillators.presets)) {
      const r = run(name);
      const u = new Float64Array(4);
      let err = 0;
      for (let k = 0; k <= r.config.frames; k += 7) {
        exact(r.config.params, k * r.config.dt * r.config.substeps, r.config.initial[0]!, u);
        for (let j = 0; j < 4; j++) err = Math.max(err, Math.abs(u[j]! - r.timeline[0]![4 * k + j]!));
      }
      expect(err, name).toBeLessThan(1e-9);
    }
  });

  it("splits the energy into the masses' and the coupling's, and into the two modes'", () => {
    const p = P({ kappa: 0.42 });
    const e = energies(p, [1, 0, 0, 0]);
    expect(e.mass1).toBeCloseTo(2, 14);
    expect(e.mass2).toBe(0);
    expect(e.coupling).toBeCloseTo(0.21, 14);
    expect(e.mode1 + e.mode2).toBeCloseTo(e.total, 13);
    expect(normal([1, 0.5, 0.2, -0.1])).toEqual([0.6, 0.2, 0.4, 0.3]);
  });

  it("without damping or drive, each mode keeps its energy while the masses pass theirs back and forth", () => {
    for (const name of ["exchange", "mixed"]) {
      const r = run(name);
      const ref = structure.presets.find((p) => p.preset === name)!;
      const tl = r.timeline[0]!;
      const e0 = energies(r.config.params, state(tl, 0));
      expect(e0.mode1).toBeCloseTo(ref.run.modeEnergy![0], 12);
      expect(e0.mode2).toBeCloseTo(ref.run.modeEnergy![1], 12);
      let drift = 0;
      let lowest = Infinity;
      for (let k = 0; k <= r.config.frames; k++) {
        const e = energies(r.config.params, state(tl, k));
        drift = Math.max(drift, Math.abs(e.mode1 - e0.mode1), Math.abs(e.mode2 - e0.mode2), Math.abs(e.total - e0.total));
        lowest = Math.min(lowest, e.mass1);
      }
      expect(drift, name).toBeLessThan(1e-9);
      // Frames are 0.02 s apart, so the nearest one to the exchange still holds a few millionths.
      if (name === "exchange") expect(lowest).toBeLessThan(1e-5 * e0.total);
    }
  });

  it("exchange: after π/(ω₂ − ω₁) mass 1 is still and mass 2 swings with all of it, as SciPy finds", () => {
    const r = run("exchange");
    const ex = exchangeOf(r.config.params);
    expect(ex.gap).toBeCloseTo(0.2, 14);
    expect(ex.transfer).toBeCloseTo(5 * Math.PI, 12);
    expect(ex.beat).toBeCloseTo(10 * Math.PI, 12);
    const ref = structure.presets.find((p) => p.preset === "exchange")!.run.atTransfer!;
    expect(ex.transfer).toBeCloseTo(ref.time, 12);
    const u = exact(r.config.params, ex.transfer, [1, 0, 0, 0]);
    const e = energies(r.config.params, u);
    expect(e.mass1 / r.scene.start.total).toBeLessThan(1e-12);
    expect(e.mass2 / r.scene.start.total).toBeCloseTo(ref.mass2, 10);
    // The run's nearest frame to 5π s: mass 1 within a hundredth of rest, mass 2 at its full swing.
    const k = Math.round(ex.transfer / 0.02);
    expect(Math.abs(r.timeline[0]![4 * k]!)).toBeLessThan(0.01);
    expect(Math.abs(r.timeline[0]![4 * k + 2]!)).toBeGreaterThan(0.99);
    expect(exchangeOf(P({ kappa: 0 })).transfer).toBe(Infinity);
  });

  it("the envelope bounds each mass's swing and touches it, and the modes' starts have a flat one", () => {
    for (const name of ["exchange", "mixed", "together", "opposite"]) {
      const r = run(name);
      const env = r.scene.envelope!;
      expect(env, name).not.toBeNull();
      const tl = r.timeline[0]!;
      let gap = [Infinity, Infinity];
      for (let k = 0; k <= r.config.frames; k++) {
        const [e1, e2] = envelopeAt(env, k * 0.02);
        expect(Math.abs(tl[4 * k]!)).toBeLessThanOrEqual(e1 + 1e-9);
        expect(Math.abs(tl[4 * k + 2]!)).toBeLessThanOrEqual(e2 + 1e-9);
        gap = [Math.min(gap[0]!, e1 - Math.abs(tl[4 * k]!)), Math.min(gap[1]!, e2 - Math.abs(tl[4 * k + 2]!))];
      }
      expect(gap[0]!, name).toBeLessThan(1e-3);
      expect(gap[1]!, name).toBeLessThan(1e-3);
    }
    const flat = envelopeOf(P(), [0.8, 0, 0.8, 0])!;
    expect(envelopeAt(flat, 1.234)).toEqual([0.8, 0.8]);
    expect(envelopeOf(P({ force: 0.5 }), [1, 0, 0, 0])).toBeNull();
    // Damped: it shrinks as e^(−γt/2).
    const d = envelopeOf(P({ gamma: 0.2 }), [0.8, 0, 0.8, 0])!;
    expect(envelopeAt(d, 10)[0] / envelopeAt(d, 0)[0]).toBeCloseTo(Math.exp(-1), 12);
  });

  it("steady swings match the complex 2 × 2 solve on the whole grid of drive frequencies", () => {
    const p = structure.response.params;
    expect(structure.response.cases.length).toBe(50);
    for (const c of structure.response.cases) {
      const s = steady(p, c.omega)!;
      for (const i of [0, 1] as const) {
        expect(Math.abs(s[i].amplitude - c.swings[i].amplitude) / c.swings[i].amplitude).toBeLessThan(1e-12);
        expect(angleGap(s[i].phase, c.swings[i].phase)).toBeLessThan(1e-11);
      }
    }
    expect(steady(P({ force: 0.5 }), 2)).toBeNull();
  });

  it("mass 1 stands still at √(ω₀² + κ) without damping, and mass 2 swings F/κ there", () => {
    const p = P({ force: 0.5 });
    const wa = antiresonance(p);
    expect(wa).toBeCloseTo(Math.sqrt(6.5), 15);
    const s = steady(p, wa)!;
    expect(s[0].amplitude).toBeLessThan(1e-15);
    expect(s[1].amplitude).toBeCloseTo(0.5 / 2.5, 14);
    expect(antiresonance(P({ kappa: 0 }))).toBeNaN();
  });

  it("measures each preset's swings as SciPy's event location does", () => {
    for (const ref of structure.presets) {
      const r = run(ref.preset);
      expect(r.config.frames).toBe(ref.frames);
      for (const [mass, key] of [
        [0, "mass1"],
        [1, "mass2"],
      ] as const) {
        const m = measureSwing(r.timeline[0]!, r.config, mass);
        const want = ref.run[key];
        expect(m.maxTimes.length, `${ref.preset} ${key}`).toBe(want.maxima);
        if (want.period !== null) expect(Math.abs(m.period - want.period), `${ref.preset} ${key}`).toBeLessThan(1e-6);
        if (want.amplitude !== null) expect(Math.abs(m.amplitude - want.amplitude), `${ref.preset} ${key}`).toBeLessThan(1e-7);
      }
    }
  });

  it("driven runs end close to the steady swing the theory predicts, which SciPy confirms after 60/γ", () => {
    for (const name of ["first", "second", "absorber"]) {
      const ref = structure.presets.find((p) => p.preset === name)!;
      const r = run(name);
      const s = r.scene.steady!;
      for (const [i, key] of [
        [0, "mass1"],
        [1, "mass2"],
      ] as const) {
        expect(Math.abs(s[i].amplitude - ref.steady![i].amplitude)).toBeLessThan(1e-13);
        expect(Math.abs(ref.long![key].amplitude! - s[i].amplitude)).toBeLessThan(1e-9);
        expect(Math.abs(measureSwing(r.timeline[0]!, r.config, i).amplitude - s[i].amplitude), name).toBeLessThan(0.002);
        expect(Math.abs(swingSoFar(r, r.config.frames, i) - s[i].amplitude), name).toBeLessThan(0.003);
      }
    }
  });
});

describe("coupled oscillators: presets", () => {
  it("together and opposite: one mode each, at 2 and 3 rad/s, both masses swinging 0.8", () => {
    for (const [name, w, sign] of [
      ["together", 2, 1],
      ["opposite", 3, -1],
    ] as const) {
      const r = run(name);
      const u = r.config.initial[0]!;
      expect(u[2]).toBe(sign * u[0]!);
      const m = measureSwing(r.timeline[0]!, r.config, 0);
      expect(m.period).toBeCloseTo((2 * Math.PI) / w, 8);
      expect(r.scene.modes[name === "together" ? 0 : 1].omega).toBeCloseTo(w, 14);
    }
  });

  it("exchange runs one full beat, 2π/0.2 s; mixed repeats every 2π s", () => {
    expect(run("exchange").config.frames * 0.02).toBeGreaterThan(10 * Math.PI);
    const r = run("mixed");
    const k = Math.round((2 * Math.PI) / 0.02);
    const u = exact(r.config.params, 2 * Math.PI, r.config.initial[0]!);
    expect(u[0]).toBeCloseTo(1, 12);
    expect(u[2]).toBeCloseTo(0, 12);
    expect(r.timeline[0]![4 * k]!).toBeGreaterThan(0.99);
  });

  it("first, second, absorber: driven at ω₁, at ω₂ and at √(ω₀² + κ), where mass 1 moves least", () => {
    const amp = (name: string) => run(name).scene.steady!;
    expect(run("first").config.params.omega).toBe(2);
    expect(run("second").config.params.omega).toBe(3);
    expect(run("absorber").config.params.omega).toBeCloseTo(Math.sqrt(6.5), 15);
    expect(amp("absorber")[0].amplitude).toBeLessThan(0.1 * amp("first")[0].amplitude);
    expect(amp("absorber")[1].amplitude).toBeGreaterThan(4 * amp("absorber")[0].amplitude);
    // At ω₁ the masses swing in step; at ω₂ in opposition.
    expect(angleGap(amp("first")[0].phase, amp("first")[1].phase)).toBeLessThan(0.3);
    expect(angleGap(amp("second")[0].phase, amp("second")[1].phase)).toBeGreaterThan(Math.PI - 0.3);
  });
});

describe("coupled oscillators: drawing", () => {
  it("puts the masses on top, then x(t) beside the panel when wide and above it when tall", () => {
    const wide = layout(800, 500, true);
    expect(wide.time.y).toBeGreaterThan(wide.picture.y + wide.picture.height);
    expect(wide.side!.x).toBeGreaterThan(wide.time.x + wide.time.width);
    const tall = layout(360, 480, true);
    expect(tall.side!.y).toBeGreaterThan(tall.time.y + tall.time.height);
    expect(layout(360, 480, false).side).toBeNull();
  });

  it("draws every preset in both layouts with finite coordinates, and each layer adds strokes", () => {
    for (const name of Object.keys(coupledOscillators.presets)) {
      const r = run(name);
      for (const [width, height] of [
        [360, 480],
        [800, 500],
        [350, 262],
      ] as const) {
        for (const k of [0, r.config.frames >> 1, r.config.frames]) {
          const ctx = new RecordingCtx();
          coupledOscillators.draw(ctx, r, k, { ...STANDARD_VIEW, width, height }, STANDARD_THEME);
          for (const [, ...args] of ctx.calls) for (const a of args) if (typeof a === "number") expect(Number.isFinite(a)).toBe(true);
        }
      }
    }
    for (const name of ["exchange", "first"]) {
      const r = run(name);
      const count = (layers: Record<string, boolean>) => {
        const ctx = new RecordingCtx();
        coupledOscillators.draw(ctx, r, 400, { ...STANDARD_VIEW, layers }, STANDARD_THEME);
        return ctx.calls.length;
      };
      const all = count({});
      for (const layer of coupledOscillators.layers!) expect(count({ [layer]: false }), `${name} ${layer}`).toBeLessThan(all);
    }
  });

  it("labels the plane's mode lines without a drive and the modes' frequencies with one", () => {
    const labels = (name: string) => {
      const ctx = new RecordingCtx();
      coupledOscillators.draw(ctx, run(name), 100, { ...STANDARD_VIEW, text: { mode1: "modo 1", mode2: "modo 2" } }, STANDARD_THEME);
      return ctx.calls.filter(([op]) => op === "fillText").map(([, t]) => t);
    };
    expect(labels("together")).toEqual(expect.arrayContaining(["modo 1", "modo 2", "x₁", "x₂", "E₁", "E₂"]));
    expect(labels("first")).toEqual(expect.arrayContaining(["ω₁", "ω₂", "A", "ω"]));
    expect(labels("first")).not.toContain("modo 1");
  });

  it("prints the clock in seconds", () => {
    const ctx = new RecordingCtx();
    coupledOscillators.draw(ctx, run("exchange"), 50, STANDARD_VIEW, STANDARD_THEME);
    expect(ctx.calls.some(([op, text]) => op === "fillText" && text === "t = 1.0 s")).toBe(true);
  });

  it("describes the run: the modes, the start, the exchange and the steady swings", () => {
    expect(coupledOscillators.describe!(run("exchange"), STANDARD_VIEW.number)).toMatchObject({ omega1: "2.00", omega2: "2.20", transfer: "15.7", start: "mixed", driven: "no" });
    expect(coupledOscillators.describe!(run("together"), STANDARD_VIEW.number)).toMatchObject({ omega2: "3.00", start: "together" });
    expect(coupledOscillators.describe!(run("opposite"), { decimal: ",", digits: 2 })).toMatchObject({ start: "opposite", x20: "−0,80" });
    expect(coupledOscillators.describe!(run("absorber"), STANDARD_VIEW.number)).toMatchObject({ start: "rest", driven: "yes", omega: "2.55", amplitude1: "0.04", amplitude2: "0.19" });
  });
});
