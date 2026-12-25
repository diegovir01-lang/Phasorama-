import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseRunConfig, RecordingCtx, type Run, type RunConfig } from "@phasorama/sim-core";
import { describe, expect, it } from "vitest";
import { vibratingString, type StringParams, type StringScene } from "../src/index";
import {
  coefficient,
  createStepper,
  energies,
  exact,
  halves,
  harmonic,
  harmonicEnergy,
  layout,
  LENGTH,
  measureTiming,
  mirrored,
  pointAt,
  pointCoefficient,
  POINTS,
  SPACING,
  speed,
  startEnergy,
  startPoints,
  stepsPerFrame,
} from "../src/vibrating-string";
import { configFor, STANDARD_THEME, STANDARD_VIEW } from "./harness";

const fixture = (name: string) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../../../science/fixtures/${name}.json`, import.meta.url)), "utf8")) as unknown;

interface PresetRef {
  preset: string;
  params: StringParams;
  frames: number;
  everyPoint: number;
  sampleFrames: number[];
  states: number[][];
  coefficients: number[];
  shares: number[];
  startEnergy: number;
  speed: number;
  fundamental: number;
  period: number;
}

interface Structure {
  presets: PresetRef[];
  grid: { params: StringParams; coefficients: number[] }[];
  eigen: { frequencies: number[] };
  chain: { name: string; params: StringParams; times: number[]; states: number[][] }[];
}
const structure = fixture("vibrating-string-structure") as Structure;

const P = (over: Partial<StringParams> = {}): StringParams => ({ ...vibratingString.defaults, ...over });

const config = (params: Partial<StringParams>, frames = 100, over: Partial<RunConfig<StringParams>> = {}): RunConfig<StringParams> =>
  parseRunConfig(vibratingString, {
    simId: "vibrating-string",
    simVersion: vibratingString.version,
    params: P(params),
    initial: [[]],
    seed: 0,
    dt: 0.02,
    substeps: 1,
    frames,
    ...over,
  });

type StringRun = Run<StringParams, StringScene>;
const run = (name: string): StringRun => vibratingString.simulate(configFor(vibratingString, name));
const at = (r: StringRun, k: number) => r.timeline[0]!.subarray(k * r.dim, (k + 1) * r.dim);

/** The largest gap between the run's points and the continuous string at every frame, as a share of the height. */
function gapToExact(r: StringRun, every = 1): number {
  const p = r.config.params;
  let worst = 0;
  for (let k = 0; k < r.frameCount; k += every) {
    const t = k * r.config.dt * r.config.substeps;
    const u = at(r, k);
    for (let j = 1; j <= POINTS; j++) worst = Math.max(worst, Math.abs(u[j - 1]! - exact(p, pointAt(j), t)));
  }
  return worst / p.height;
}

describe("vibrating string: the laboratory's points", () => {
  it("takes the fewest steps that keep a wave within one spacing per step, exactly one at c = 1 m/s", () => {
    expect(stepsPerFrame({ tension: 1, density: 1 }, 0.02)).toBe(4);
    expect(stepsPerFrame({ tension: 4, density: 0.25 }, 0.02)).toBe(16);
    expect(stepsPerFrame({ tension: 0.25, density: 4 }, 0.02)).toBe(1);
    for (const [T, mu] of [
      [2, 1],
      [1, 3],
      [3.7, 0.4],
      [0.3, 2.2],
    ] as const) {
      const m = stepsPerFrame({ tension: T, density: mu }, 0.02);
      const sigma = (speed({ tension: T, density: mu }) * (0.02 / m)) / SPACING;
      expect(sigma).toBeLessThanOrEqual(1);
      expect((speed({ tension: T, density: mu }) * (0.02 / (m - 1))) / SPACING).toBeGreaterThan(1);
    }
  });

  it("at one spacing per step it is d'Alembert's solution on every point and every frame", () => {
    for (const name of ["bump", "offcenter", "fundamental", "third", "pluck", "guitar"]) expect(gapToExact(run(name)), name).toBeLessThan(1e-12);
    // Heavier and lighter strings whose wave also moves a whole number of spacings per frame.
    expect(gapToExact(vibratingString.simulate(config({ shape: "bump", at: 0.42, tension: 4, density: 1 }, 150)))).toBeLessThan(1e-12);
    expect(gapToExact(vibratingString.simulate(config({ shape: "pluck", at: 0.31, tension: 0.25, density: 1 }, 150)))).toBeLessThan(1e-12);
  });

  it("matches NumPy's exact motion of every preset at its sampled frames and points", () => {
    for (const ref of structure.presets) {
      const r = run(ref.preset);
      expect(r.config.params).toEqual(ref.params);
      expect(r.config.frames).toBe(ref.frames);
      let worst = 0;
      ref.sampleFrames.forEach((k, i) => {
        const u = at(r, k);
        ref.states[i]!.forEach((y, s) => (worst = Math.max(worst, Math.abs(u[(s + 1) * ref.everyPoint - 1]! - y))));
      });
      // With damping the step is no longer exact: each harmonic's frequency √(ω² − γ²/4) no longer fits the grid.
      expect(worst / ref.params.height, ref.preset).toBeLessThan(ref.params.gamma === 0 ? 1e-12 : 3e-4);
    }
  });

  it("its step converges at order 2 to the points' own equations, as SciPy's DOP853 solves them", () => {
    for (const ref of structure.chain) {
      // From a tenth of a spacing per step down: at larger steps the highest harmonics, which a pluck's corner feeds, are not yet in the asymptotic range.
      const errors = [0.1, 0.05, 0.025].map((sigma) => {
        let worst = 0;
        const u = new Float64Array(2 * POINTS);
        u.set(startPoints(ref.params));
        const stepper = createStepper(ref.params);
        const dt = (sigma * SPACING) / speed(ref.params);
        let t = 0;
        ref.times.forEach((target, i) => {
          const steps = Math.round((target - t) / dt);
          stepper(u, (target - t) / steps, steps);
          t = target;
          for (let j = 0; j < POINTS; j++) worst = Math.max(worst, Math.abs(u[j]! - ref.states[i]![j]!));
        });
        return worst / ref.params.height;
      });
      expect(errors[2]!, ref.name).toBeLessThan(1e-4);
      for (let i = 0; i < 2; i++) expect(Math.log2(errors[i]! / errors[i + 1]!), ref.name).toBeGreaterThan(1.9);
    }
  });

  it("stays close to the continuous string when a wave moves less than a spacing per step", () => {
    // c = √2 m/s: six steps per frame of 0.02 s, a wave moving 0.94 of a spacing each.
    expect(gapToExact(vibratingString.simulate(config({ shape: "harmonic", n: 2, tension: 2 }, 150)), 5)).toBeLessThan(2e-4);
    expect(gapToExact(vibratingString.simulate(config({ shape: "bump", at: 0.3, tension: 2 }, 150)), 5)).toBeLessThan(0.03);
  });

  it("keeps its energy without damping and loses it as e^(−γt) with it", () => {
    for (const name of ["bump", "pluck", "guitar", "third"]) {
      const r = run(name);
      const p = r.config.params;
      const E0 = energies(p, at(r, 0)).total;
      let lo = Infinity;
      let hi = 0;
      for (let k = 0; k < r.frameCount; k++) {
        const E = energies(p, at(r, k)).total;
        lo = Math.min(lo, E);
        hi = Math.max(hi, E);
      }
      expect((hi - lo) / E0, name).toBeLessThan(1e-2);
      expect(energies(p, at(r, r.frameCount - 1)).total / E0, name).toBeCloseTo(1, 6);
    }
    const r = run("damped");
    const p = r.config.params;
    const ratio = energies(p, at(r, 500)).total / energies(p, at(r, 0)).total;
    expect(ratio / Math.exp(-p.gamma * 10)).toBeCloseTo(1, 1);
  });

  it("the plucks' start holds the continuous start's energy; the bump's, within 0.3 % on 199 points", () => {
    for (const name of ["pluck", "guitar", "bump", "fundamental"]) {
      const r = run(name);
      const ref = structure.presets.find((x) => x.preset === name)!;
      expect(startEnergy(r.config.params)).toBeCloseTo(ref.startEnergy, 14);
      const E = energies(r.config.params, at(r, 0));
      expect(E.kinetic).toBe(0);
      expect(Math.abs(E.potential / ref.startEnergy - 1), name).toBeLessThan(name === "bump" ? 3e-3 : 1e-4);
    }
  });
});

describe("vibrating string: the harmonics", () => {
  it("their frequencies are n c / 2L, and the points' own lag behind only for high n", () => {
    const h = harmonic(P(), 3);
    expect(h.frequency).toBeCloseTo(1.5, 14);
    expect(h.period).toBeCloseTo(2 / 3, 14);
    expect(harmonic(P({ tension: 4 }), 1).frequency).toBeCloseTo(1, 14);
    expect(structure.eigen.frequencies[0]).toBeCloseTo(Math.PI, 4);
  });

  it("the coefficients are SciPy's quadratures on a grid of starts, the bump's tenth included", () => {
    for (const g of structure.grid) g.coefficients.forEach((B, i) => expect(coefficient(g.params, i + 1)).toBeCloseTo(B, 13));
  });

  it("a pluck at x₀ lacks every harmonic with a node at x₀, the guitar's fifth and tenth", () => {
    const guitar = P({ shape: "pluck", at: 0.2 });
    expect(Math.abs(coefficient(guitar, 5))).toBeLessThan(1e-17);
    expect(Math.abs(coefficient(guitar, 10))).toBeLessThan(1e-17);
    const middle = P({ shape: "pluck", at: 0.5 });
    for (const n of [2, 4, 6, 8]) expect(Math.abs(coefficient(middle, n))).toBeLessThan(1e-17);
  });

  it("each harmonic keeps a share of the energy, as NumPy finds", () => {
    for (const ref of structure.presets) {
      const r = run(ref.preset);
      r.scene.shares.forEach((s, i) => expect(s, `${ref.preset} ${i + 1}`).toBeCloseTo(ref.shares[i]!, 12));
      expect(harmonicEnergy(r.config.params, 1) / startEnergy(r.config.params)).toBeCloseTo(ref.shares[0]!, 12);
    }
    expect(run("pluck").scene.shares[0]).toBeCloseTo(8 / Math.PI ** 2, 12);
  });

  it("the points' sine transform finds a harmonic start exactly and a pluck's first harmonics closely", () => {
    const third = startPoints(P({ shape: "harmonic", n: 3 }));
    expect(pointCoefficient(third, 3)).toBeCloseTo(0.05, 15);
    expect(Math.abs(pointCoefficient(third, 2))).toBeLessThan(1e-16);
    const guitar = P({ shape: "pluck", at: 0.2 });
    const y = startPoints(guitar);
    for (let n = 1; n <= 10; n++) expect(Math.abs(pointCoefficient(y, n) - coefficient(guitar, n)) / 0.05).toBeLessThan(1e-3);
  });

  it("released from rest, the string is two halves moving apart, each half the start", () => {
    const p = P({ shape: "bump", at: 0.5 });
    const [r0, l0] = halves(p, 0.5, 0);
    expect(r0).toBeCloseTo(0.025, 15);
    expect(l0).toBeCloseTo(0.025, 15);
    // At 0.3 s the right-moving half is centered at 0.8 m and the left-moving one at 0.2 m.
    expect(halves(p, 0.8, 0.3)[0]).toBeCloseTo(0.025, 15);
    expect(halves(p, 0.2, 0.3)[1]).toBeCloseTo(0.025, 15);
    expect(exact(p, 0.5, 0.3)).toBe(0);
  });
});

describe("vibrating string: presets", () => {
  it("every preset has c = 1 m/s, so f₁ = 0.5 Hz and the start comes back every 2 s", () => {
    for (const ref of structure.presets) {
      const r = run(ref.preset);
      expect(r.scene.speed).toBe(1);
      expect(r.scene.fundamental).toBe(ref.fundamental);
      expect(r.scene.period).toBeCloseTo(ref.period, 14);
    }
  });

  it("the run measures the start back at 2L/c and mirrored at L/c", () => {
    for (const name of ["bump", "offcenter", "pluck", "guitar"]) {
      const r = run(name);
      const t = measureTiming(r);
      expect(t.period, name).toBeCloseTo(2, 9);
      expect(t.mirror, name).toBeCloseTo(1, 9);
      const u = at(r, 50);
      const m = mirrored(r.scene.start);
      for (let j = 0; j < POINTS; j++) expect(u[j]).toBeCloseTo(m[j]!, 13);
    }
    expect(measureTiming(run("fundamental")).period).toBeCloseTo(2, 9);
    expect(measureTiming(run("third")).period).toBeCloseTo(2 / 3, 4);
    expect(Number.isNaN(measureTiming(run("third")).mirror)).toBe(true);
    // With damping each harmonic swings a little slower, √(ω² − γ²/4): the shape comes back within 0.3 % of 2 s.
    const damped = measureTiming(run("damped"));
    expect(Math.abs(damped.period - 2)).toBeLessThan(6e-3);
    // A harmonic's own damped period is exact.
    const slow = vibratingString.simulate(config({ shape: "harmonic", n: 1, gamma: 1 }, 150));
    expect(measureTiming(slow).period).toBeCloseTo(slow.scene.period, 4);
    expect(slow.scene.period).toBeGreaterThan(2);
  });

  it("the bump and the middle pluck hold only odd harmonics; the guitar, all but the fifth and tenth", () => {
    for (const name of ["bump", "pluck"]) for (const n of [2, 4, 6, 8, 10]) expect(run(name).scene.shares[n - 1]).toBeLessThan(1e-30);
    const g = run("guitar").scene.shares;
    expect(g[4]).toBeLessThan(1e-30);
    expect(g[9]).toBeLessThan(1e-30);
    for (const n of [1, 2, 3, 4, 6, 7, 8, 9]) expect(g[n - 1]).toBeGreaterThan(1e-3);
  });
});

describe("vibrating string: drawing", () => {
  it("puts the string on top and the harmonics' bars below it when that layer is on", () => {
    const on = layout(360, 480, true);
    expect(on.bars!.y).toBeGreaterThan(on.string.y + on.string.height);
    expect(layout(360, 480, false).bars).toBeNull();
    expect(layout(360, 480, false).string.height).toBeGreaterThan(on.string.height);
  });

  it("draws every preset in three sizes with finite coordinates, and each layer adds strokes", () => {
    for (const name of Object.keys(vibratingString.presets)) {
      const r = run(name);
      for (const [width, height] of [
        [360, 480],
        [800, 500],
        [350, 262],
      ] as const) {
        for (const k of [0, r.config.frames >> 1, r.config.frames]) {
          const ctx = new RecordingCtx();
          vibratingString.draw(ctx, r, k, { ...STANDARD_VIEW, width, height }, STANDARD_THEME);
          for (const [, ...args] of ctx.calls) for (const a of args) if (typeof a === "number") expect(Number.isFinite(a)).toBe(true);
        }
      }
    }
    const r = run("guitar");
    const count = (layers: Record<string, boolean>) => {
      const ctx = new RecordingCtx();
      vibratingString.draw(ctx, r, 37, { ...STANDARD_VIEW, layers }, STANDARD_THEME);
      return ctx.calls.length;
    };
    const all = count({});
    for (const layer of vibratingString.layers!) expect(count({ [layer]: false }), layer).toBeLessThan(all);
  });

  it("labels the two halves only without damping, in the page's language", () => {
    const labels = (name: string) => {
      const ctx = new RecordingCtx();
      vibratingString.draw(ctx, run(name), 20, { ...STANDARD_VIEW, text: { toRight: "→ derecha", toLeft: "← izquierda", harmonics: "armónicos n" } }, STANDARD_THEME);
      return ctx.calls.filter(([op]) => op === "fillText").map(([, t]) => t);
    };
    expect(labels("bump")).toEqual(expect.arrayContaining(["→ derecha", "← izquierda", "armónicos n", "x", "y"]));
    expect(labels("damped")).not.toContain("→ derecha");
    expect(labels("damped")).toContain("armónicos n");
  });

  it("prints the clock in seconds, to the hundredth", () => {
    const ctx = new RecordingCtx();
    vibratingString.draw(ctx, run("pluck"), 50, STANDARD_VIEW, STANDARD_THEME);
    expect(ctx.calls.some(([op, text]) => op === "fillText" && text === "t = 1.00 s")).toBe(true);
  });

  it("describes the run: the shape, the speed, the fundamental and the period", () => {
    expect(vibratingString.describe!(run("guitar"), STANDARD_VIEW.number)).toMatchObject({ shape: "pluck", speed: "1.00", fundamental: "0.50", period: "2.00", at: "0.20", height: "5.0", damped: "no", duration: "6" });
    expect(vibratingString.describe!(run("third"), { decimal: ",", digits: 2 })).toMatchObject({ shape: "harmonic", n: "3", period: "0,67" });
    expect(vibratingString.describe!(run("damped"), STANDARD_VIEW.number)).toMatchObject({ gamma: "0.40", damped: "yes", duration: "10" });
  });

  it("rejects a start outside the string and a harmonic that is not whole", () => {
    expect(() => config({ at: 0.95 })).toThrow();
    expect(() => config({ n: 2.5 })).toThrow();
    expect(LENGTH).toBe(1);
  });
});
