import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createRk4, frameTime, parseRunConfig, RecordingCtx, RunConfigError, timelineDigest, type Run, type RunConfig, type View } from "@phasorama/sim-core";
import { describe, expect, it } from "vitest";
import { energy, measuredPeriod, motionFor, pendulum, pendulumLayout, swingPeriod, wrapAngle, type PendulumParams, type PendulumScene } from "../src/index";
import { derivative } from "../src/pendulum/model";
import { configFor, STANDARD_THEME, STANDARD_VIEW } from "./harness";

const fixture = <T>(id: string): T =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../../../science/fixtures/${id}.json`, import.meta.url)), "utf8")) as T;

interface OdeFixture {
  params: PendulumParams;
  initial: number[];
  dt: number;
  substeps: number;
  frames: number;
  tolerance: number;
  states: number[][];
}
interface PeriodFixture {
  cases: { deg: number; theta0: number; m: number; K: number; ratio: number }[];
}

const EARTH: PendulumParams = { g: 9.81, L: 1, gamma: 0 };
const deg = (d: number) => (d * Math.PI) / 180;

const config = (over: Partial<RunConfig<PendulumParams>> = {}): RunConfig<PendulumParams> =>
  parseRunConfig(pendulum, {
    simId: "pendulum",
    simVersion: pendulum.version,
    params: EARTH,
    initial: [[2, 0]],
    seed: 0,
    dt: 0.001,
    substeps: 20,
    frames: 500,
    ...over,
  });

type PRun = Run<PendulumParams, PendulumScene>;
const comp = (run: PRun, traj: number, c: number, k: number) => run.timeline[traj]![k * run.dim + c]!;

/** max |run − reference| / max |reference| over components 0 and 1 of trajectory 0. */
function scaledError(run: PRun, states: number[][]): number {
  let err = 0;
  let ref = 0;
  states.forEach((row, k) =>
    row.forEach((v, j) => {
      err = Math.max(err, Math.abs(comp(run, 0, j, k) - v));
      ref = Math.max(ref, Math.abs(v));
    }),
  );
  return err / ref;
}

/** Closed form of θ'' + γ θ' + Ω² θ = 0 in all three regimes. */
function linearExact(omega2: number, gamma: number, th0: number, om0: number, t: number): number {
  const a = gamma / 2;
  const d = a * a - omega2;
  if (d < 0) {
    const wd = Math.sqrt(-d);
    return Math.exp(-a * t) * (th0 * Math.cos(wd * t) + ((om0 + a * th0) / wd) * Math.sin(wd * t));
  }
  if (d === 0) return Math.exp(-a * t) * (th0 + (om0 + a * th0) * t);
  const b = Math.sqrt(d);
  const r1 = -a + b;
  const r2 = -a - b;
  const c1 = (om0 - r2 * th0) / (r1 - r2);
  return c1 * Math.exp(r1 * t) + (th0 - c1) * Math.exp(r2 * t);
}

/**
 * Times at which component c of trajectory 0 crosses `level` going in direction `dir`, located inside each
 * frame interval by a cubic Hermite interpolant built from θ and ω = θ' (accurate to O(h⁴)) and Newton.
 */
function crossings(run: PRun, level: number, dir: 1 | -1): number[] {
  const h = run.config.dt * run.config.substeps;
  const out: number[] = [];
  for (let f = 0; f + 1 < run.frameCount; f++) {
    const y0 = comp(run, 0, 0, f) - level;
    const y1 = comp(run, 0, 0, f + 1) - level;
    if (!(dir > 0 ? y0 < 0 && y1 >= 0 : y0 > 0 && y1 <= 0)) continue;
    const m0 = h * comp(run, 0, 1, f);
    const m1 = h * comp(run, 0, 1, f + 1);
    let s = y0 / (y0 - y1);
    for (let i = 0; i < 8; i++) {
      const s2 = s * s;
      const s3 = s2 * s;
      const p = (2 * s3 - 3 * s2 + 1) * y0 + (s3 - 2 * s2 + s) * m0 + (-2 * s3 + 3 * s2) * y1 + (s3 - s2) * m1;
      const dp = (6 * s2 - 6 * s) * y0 + (3 * s2 - 4 * s + 1) * m0 + (-6 * s2 + 6 * s) * y1 + (3 * s2 - 2 * s) * m1;
      s -= p / dp;
    }
    out.push((f + s) * h);
  }
  return out;
}

const meanPeriod = (times: number[]) => (times[times.length - 1]! - times[0]!) / (times.length - 1);

describe("pendulum: physics", () => {
  it("small-angle twin matches the closed form: underdamped, critically damped and overdamped", () => {
    const cases: [string, PendulumParams][] = [
      ["underdamped", { g: 9.81, L: 1, gamma: 0.5 }],
      ["critical", { g: 1, L: 1, gamma: 2 }], // γ = 2Ω exactly
      ["overdamped", { g: 1, L: 1, gamma: 5 }],
    ];
    for (const [name, params] of cases) {
      const run = pendulum.simulate(config({ params, initial: [[1, 0.5]], frames: 1000 }));
      let err = 0;
      let ref = 0;
      for (let k = 0; k <= 1000; k++) {
        const exact = linearExact(params.g / params.L, params.gamma, 1, 0.5, k * 0.02);
        err = Math.max(err, Math.abs(comp(run, 0, 2, k) - exact));
        ref = Math.max(ref, Math.abs(exact));
      }
      expect(err / ref, name).toBeLessThan(1e-9);
    }
  });

  it("the closed form used above solves its equation (guards the test itself)", () => {
    for (const [w2, g] of [[9.81, 0.5], [1, 2], [1, 5]] as const) {
      const x = (t: number) => linearExact(w2, g, 1, 0.5, t);
      const h = 1e-4;
      expect(x(0)).toBeCloseTo(1, 14);
      expect((x(h) - x(-h)) / (2 * h)).toBeCloseTo(0.5, 7);
      for (const t of [0.3, 1.7, 4.2]) {
        const d1 = (x(t + h) - x(t - h)) / (2 * h);
        const d2 = (x(t + h) - 2 * x(t) + x(t - h)) / (h * h);
        expect(Math.abs(d2 + g * d1 + w2 * x(t))).toBeLessThan(1e-5);
      }
    }
  });

  it("matches SciPy DOP853 (rtol = atol = 1e-12) within 1e-9: a damped swing and a spin over the top", () => {
    for (const id of ["pendulum", "pendulum-spin"]) {
      const fx = fixture<OdeFixture>(id);
      const run = pendulum.simulate(
        config({ params: fx.params, initial: [fx.initial], dt: fx.dt, substeps: fx.substeps, frames: fx.frames }),
      );
      expect(scaledError(run, fx.states), id).toBeLessThan(fx.tolerance);
    }
  });

  it("undamped swing period equals 4√(L/g)·K(sin²(θ₀/2)) within 1e-8, from 1° to 179.9°", () => {
    const { cases } = fixture<PeriodFixture>("pendulum-period");
    const T0 = 2 * Math.PI * Math.sqrt(1 / 9.81);
    for (const c of cases) {
      const run = pendulum.simulate(config({ initial: [[c.theta0, 0]], substeps: 4, frames: 6000 }));
      const exact = c.ratio * T0;
      const measured = meanPeriod(crossings(run, 0, -1));
      expect(Math.abs(measured - exact) / exact, `${c.deg}°`).toBeLessThan(1e-8);
      expect(Math.abs(swingPeriod(EARTH, c.theta0) - exact) / exact, `${c.deg}° formula`).toBeLessThan(1e-10);
    }
  });

  it("revolution time of a spin equals 2√(L/g)·K(1/m)/√m within 1e-8", () => {
    const run = pendulum.simulate(config({ initial: [[0, 7]], substeps: 4, frames: 2500 }));
    const tops = [1, 3, 5, 7, 9, 11].map((n) => crossings(run, n * Math.PI, 1)[0]!);
    const exact = run.scene.motions[0]!.period;
    expect(run.scene.motions[0]!.kind).toBe("spin");
    expect(Math.abs(meanPeriod(tops) - exact) / exact).toBeLessThan(1e-8);
  });

  it("conserves energy to 1e-9 over 100 s when γ = 0, swinging at 170° and spinning", () => {
    const run = pendulum.simulate(config({ initial: [[deg(170), 0], [0, 7]], frames: 5000 }));
    for (let i = 0; i < 2; i++) {
      const E = (k: number) => {
        const th = comp(run, i, 0, k);
        const om = comp(run, i, 1, k);
        return 0.5 * om * om + 9.81 * (1 - Math.cos(th));
      };
      const E0 = E(0);
      let drift = 0;
      for (let k = 0; k <= 5000; k++) drift = Math.max(drift, Math.abs(E(k) - E0) / E0);
      expect(drift).toBeLessThan(1e-9);
    }
  });

  it("converges with order 4: halving dt divides the error by about 16", () => {
    const fx = fixture<OdeFixture>("pendulum");
    const errs = [4, 8, 16].map((substeps) =>
      scaledError(pendulum.simulate(config({ params: fx.params, initial: [fx.initial], dt: 0.02 / substeps, substeps, frames: fx.frames })), fx.states),
    );
    for (let i = 0; i < 2; i++) {
      const ratio = errs[i]! / errs[i + 1]!;
      expect(ratio).toBeGreaterThan(14);
      expect(ratio).toBeLessThan(18);
    }
  });
});

describe("pendulum: scene", () => {
  it("names the motion from the energy", () => {
    const sep = 2 * 9.81;
    expect(motionFor(EARTH, 0).kind).toBe("rest");
    expect(motionFor(EARTH, 0.5 * sep).kind).toBe("swing");
    expect(motionFor(EARTH, sep).kind).toBe("separatrix");
    expect(motionFor(EARTH, sep).period).toBe(Number.POSITIVE_INFINITY);
    expect(motionFor(EARTH, 1.01 * sep).kind).toBe("spin");
    const m = pendulum.simulate(config({ initial: [[2, 0]], frames: 1 })).scene.motions[0]!;
    expect(Math.abs(m.amplitude - 2)).toBeLessThan(1e-14);
  });

  it("classifies the equilibria: the bottom is a center, a focus or a node; the top is always a saddle", () => {
    const kinds = (params: PendulumParams) =>
      pendulum.simulate(config({ params, frames: 1 })).scene.equilibria.map((e) => e.classification.kind);
    expect(kinds(EARTH)).toEqual(["center", "saddle", "saddle"]);
    expect(kinds({ ...EARTH, gamma: 0.5 })).toEqual(["stable-focus", "saddle", "saddle"]);
    expect(kinds({ g: 1, L: 1, gamma: 5 })).toEqual(["stable-node", "saddle", "saddle"]);
  });

  it("windows hold every state, and the separatrix is drawn where it is", () => {
    const runs: [string, RunConfig<PendulumParams>][] = Object.keys(pendulum.presets).map((n) => [n, configFor(pendulum, n)]);
    // Beyond the presets: a fast spin (|ω| far above the separatrix), a twin swinging wider than π, and L ≠ 1.
    runs.push(
      ["fast spin", config({ initial: [[0, 12]] })],
      ["wide twin", config({ initial: [[3, 9]], params: { ...EARTH, gamma: 1 } })],
      ["short rod", config({ initial: [[0, 14]], params: { ...EARTH, L: 0.5 } })],
    );
    for (const [name, c] of runs) {
      const run = pendulum.simulate(c);
      const { phaseWindow: pw, angleWindow: aw } = run.scene;
      for (let i = 0; i < run.timeline.length; i++) {
        for (let k = 0; k < run.frameCount; k++) {
          expect(Math.abs(comp(run, i, 1, k)), name).toBeLessThanOrEqual(pw.y1);
          expect(Math.abs(wrapAngle(comp(run, i, 0, k))), name).toBeLessThanOrEqual(aw.y1);
          expect(Math.abs(comp(run, i, 2, k)), name).toBeLessThanOrEqual(aw.y1);
        }
      }
      expect(aw.x1).toBeCloseTo(run.config.frames * run.config.substeps * run.config.dt, 12);
      const sep = run.scene.contours.find((c) => c.kind === "separatrix")!;
      const upper = sep.lines[0]!;
      const mid = upper.length / 2 - 1; // θ of the middle point, θ = 0; ω follows it
      expect(Math.abs(upper[mid]!)).toBeLessThan(1e-15);
      expect(Math.abs(upper[mid + 1]! - 2 * run.scene.omega0) / run.scene.omega0).toBeLessThan(1e-12);
    }
  });

  it("contours are the undamped orbits, traced without jumps", () => {
    // L = 2, so a slip between ω/L and ω/L² cannot hide.
    const run = pendulum.simulate(config({ params: { g: 9.81, L: 2, gamma: 0 }, frames: 1 }));
    const { contours, omega0 } = run.scene;
    expect(contours.map((c) => c.kind)).toEqual([...Array(4).fill("swing"), ...Array(4).fill("spin"), "separatrix"]);
    for (const c of contours) {
      for (const line of c.lines) {
        let maxStep = 0;
        for (let j = 0; j < line.length; j += 2) {
          const E = 0.5 * 4 * line[j + 1]! ** 2 + 9.81 * 2 * (1 - Math.cos(line[j]!));
          expect(Math.abs(E - c.energy)).toBeLessThan(1e-9 * c.energy);
          if (j > 0) maxStep = Math.max(maxStep, Math.hypot(line[j]! - line[j - 2]!, (line[j + 1]! - line[j - 1]!) / omega0));
        }
        // 96 segments around a loop no longer than about 4π in these units: no step may cross the plot.
        expect(maxStep, `${c.kind} ${c.energy}`).toBeLessThan(0.25);
      }
    }
  });

  it("small-angle period is 2π√(L/g), and at 170° the true one is 2.44 times longer", () => {
    const run = pendulum.simulate(configFor(pendulum, "large"));
    expect(run.scene.smallAnglePeriod).toBeCloseTo(2.00607, 5);
    expect(run.scene.motions[0]!.period / run.scene.smallAnglePeriod).toBeCloseTo(2.4394, 4);
  });
});

describe("pendulum: contract", () => {
  it("integrates the pendulum and its twin from one initial state, and keeps the config as given", () => {
    const c = configFor(pendulum, "swing-or-spin");
    const run = pendulum.simulate(c);
    expect(run.dim).toBe(4);
    expect(run.config).toBe(c);
    expect(run.config.initial).toEqual([[0, 6.1], [0, 6.4]]);
    expect([comp(run, 1, 2, 0), comp(run, 1, 3, 0)]).toEqual([0, 6.4]);
  });

  it("streams the same bytes as simulate", () => {
    const c = configFor(pendulum, "swing-or-spin");
    const runner = pendulum.createRunner!(c);
    while (runner.ready < c.frames + 1) runner.advance(61);
    expect(timelineDigest(runner.run)).toBe(timelineDigest(pendulum.simulate(c)));
    expect(runner.run.scene).toEqual(pendulum.simulate(c).scene);
  });

  it("draws purely, honours its layers and text, and shows the exact period only for an undamped swing", () => {
    const run = pendulum.simulate(configFor(pendulum, "large"));
    const before = timelineDigest(run);
    const calls = (view: View, r: PRun = run, k = 0) => {
      const ctx = new RecordingCtx();
      pendulum.draw(ctx, r, k, view, STANDARD_THEME);
      return ctx;
    };
    const a = calls(STANDARD_VIEW, run, 400);
    expect(calls(STANDARD_VIEW, run, 400).digest()).toBe(a.digest());
    expect(timelineDigest(run)).toBe(before);
    expect(calls({ ...STANDARD_VIEW, layers: { smallAngle: false } }, run, 400).calls.length).toBeLessThan(a.calls.length);
    expect(calls({ ...STANDARD_VIEW, layers: { contours: false } }, run, 400).calls.length).toBeLessThan(a.calls.length);

    const texts = (ctx: RecordingCtx) => ctx.calls.filter((c) => c[0] === "fillText").map((c) => c[1]);
    expect(texts(calls(STANDARD_VIEW))).toEqual(expect.arrayContaining(["t = 0.00 s", "θ = 170°", "T = 4.89 s", "2π√(L/g) = 2.01 s", "exact", "small-angle"]));
    const es = texts(calls({ ...STANDARD_VIEW, number: { decimal: ",", digits: 2 }, text: { exact: "exacto", smallAngle: "ángulo pequeño" } }));
    expect(es).toEqual(expect.arrayContaining(["T = 4,89 s", "exacto", "ángulo pequeño"]));
    const damped = texts(calls(STANDARD_VIEW, pendulum.simulate(configFor(pendulum, "damped"))));
    expect(damped.some((t) => String(t).startsWith("T = "))).toBe(false);
  });

  it("lays out four panels inside the view without overlap, in portrait and landscape", () => {
    for (const [w, h] of [[360, 480], [360, 640], [1080, 1920], [800, 450], [1920, 1080]] as const) {
      const lay = pendulumLayout(w, h);
      expect(lay.landscape).toBe(w > 1.25 * h);
      const rects = [lay.pendulum, lay.legend, lay.bars, lay.angle, lay.phase];
      for (const r of rects) {
        expect(r.width).toBeGreaterThan(40);
        expect(r.height).toBeGreaterThan(14);
        expect(r.x >= 0 && r.y >= 0 && r.x + r.width <= w && r.y + r.height <= h).toBe(true);
      }
      for (let i = 0; i < rects.length; i++) {
        for (let j = i + 1; j < rects.length; j++) {
          const p = rects[i]!;
          const q = rects[j]!;
          const apart = p.x + p.width <= q.x || q.x + q.width <= p.x || p.y + p.height <= q.y || q.y + q.height <= p.y;
          expect(apart, `${w}×${h}: panels ${i} and ${j}`).toBe(true);
        }
      }
    }
  });

  it("offers valid initial-state controls", () => {
    const keys = new Set<string>();
    for (const c of pendulum.initialControls!) {
      expect(keys.has(c.key)).toBe(false);
      keys.add(c.key);
      expect(c.index).toBeLessThan(pendulum.limits.dim);
      expect(c.traj).toBeLessThan(pendulum.limits.maxTrajectories);
      expect(c.min).toBeLessThan(c.max);
    }
    const theta = pendulum.initialControls!.find((c) => c.key === "theta0")!;
    expect(theta.max * theta.scale!).toBeLessThan(Math.PI);
  });

  it("rejects out-of-range parameters and oversized or inaccurate runs", () => {
    expect(() => config({ params: { ...EARTH, g: 30 } })).toThrow(RunConfigError);
    expect(() => config({ params: { ...EARTH, L: 0 } })).toThrow(RunConfigError);
    expect(() => config({ params: { ...EARTH, gamma: -1 } })).toThrow(RunConfigError);
    expect(() => config({ dt: 0.01 })).toThrow(RunConfigError);
    expect(() => config({ frames: 6001 })).toThrow(RunConfigError);
    // The twin is derived, never set: a 4-value initial state is refused.
    expect(() => config({ initial: [[1, 0, 1, 0]] })).toThrow(RunConfigError);
  });
});

describe("pendulum: the laboratory, as the reader sets it up", () => {
  // Built exactly as the web Player builds a run: a preset, then the parameter sliders and the start sliders.
  const play = (preset: string, params: PendulumParams, theta0Deg: number, omega0 = 0): PRun => {
    const p = pendulum.presets[preset]!;
    const initial = (p.initial ?? [[0, 0]]).map((s, i) => (i === 0 ? [deg(theta0Deg), omega0] : [...s]));
    return pendulum.simulate(parseRunConfig(pendulum, { simId: "pendulum", simVersion: pendulum.version, seed: 0, ...p, params, initial }));
  };
  // Every preset steps the same way, and the damped one runs longest, so its runs bound every other preset's.
  const LONGEST = "damped";
  const presets = Object.values(pendulum.presets);
  // The corners of the controls: the schema refuses anything outside them.
  const G = [1, 9.81, 25];
  const LS = [0.1, 1, 5];
  const corners = G.flatMap((g) => LS.map((L) => ({ g, L })));
  const RELEASES = [1, 10, 45, 90, 135, 170, 175, 178, 179, -179];

  it("covers the controls: every preset steps alike, and the sliders stop at the corners tested here", () => {
    for (const p of presets) {
      expect([p.dt, p.substeps]).toEqual([pendulum.presets[LONGEST]!.dt, pendulum.presets[LONGEST]!.substeps]);
      expect(p.frames).toBeLessThanOrEqual(pendulum.presets[LONGEST]!.frames!);
    }
    for (const bad of [{ g: 0.99 }, { g: 25.01 }, { L: 0.09 }, { L: 5.01 }, { gamma: 8.01 }])
      expect(() => pendulum.schema.parse({ ...EARTH, ...bad })).toThrow();
    const theta = pendulum.initialControls!.find((c) => c.key === "theta0")!;
    const omega = pendulum.initialControls!.find((c) => c.key === "omega0")!;
    expect([theta.min, theta.max, omega.min, omega.max]).toEqual([-179, 179, -30, 30]);
  });

  it("locates each crossing on the integrator's own steps: integrating a frame again reproduces the next bit for bit", () => {
    const run = play("large", EARTH, 170);
    const f = derivative(EARTH);
    const rk4 = createRk4(4);
    for (const k of [0, 137, 998]) {
      const y = Float64Array.from(run.timeline[0]!.subarray(k * run.dim, k * run.dim + 4));
      for (let j = 0; j < run.config.substeps; j++) rk4.step(f, frameTime(run.config, k) + j * run.config.dt, y, run.config.dt);
      expect([...y]).toEqual([...run.timeline[0]!.subarray((k + 1) * run.dim, (k + 2) * run.dim)]);
    }
  });

  it("measures the exact period 4√(L/g)K(m) within 1 part in 10⁹ for L ≥ 1 m and within 1 in 10⁶ for any setting, from 1° to 179°", () => {
    let worst = 0;
    let measuredCount = 0;
    for (const { g, L } of corners)
      for (const d of RELEASES) {
        const params = { g, L, gamma: 0 };
        const run = play(LONGEST, params, d);
        const exact = swingPeriod(params, deg(Math.abs(d)));
        const measured = measuredPeriod(run);
        if (Number.isNaN(measured)) {
          // Only when the run ends before the second downward crossing (a quarter or three quarters in, then one period).
          const duration = run.config.frames * run.config.substeps * run.config.dt;
          expect((d > 0 ? 1.25 : 1.75) * exact, `${d}°, g = ${g}, L = ${L} is long enough to measure`).toBeGreaterThan(duration);
          continue;
        }
        const err = Math.abs(measured - exact) / exact;
        expect(err, `${d}°, g = ${g}, L = ${L}`).toBeLessThan(L >= 1 ? 1e-9 : 1e-6);
        worst = Math.max(worst, err);
        measuredCount++;
      }
    // A start with speed swings too: its amplitude comes from the energy, as the results table's does.
    const run = play(LONGEST, EARTH, 30, -4);
    const m = run.scene.motions[0]!;
    expect(m.kind).toBe("swing");
    expect(Math.abs(measuredPeriod(run) - m.period) / m.period).toBeLessThan(1e-9);
    // Not a vacuous bound: most setups are measured, and the fastest corner near the top is where the 1 ms step shows.
    expect(measuredCount).toBeGreaterThan(0.8 * corners.length * RELEASES.length);
    expect(worst).toBeGreaterThan(1e-9);
  });

  it("measures the examples and the experiments of the laboratory lesson within 1 part in 10⁹", () => {
    const setups: [string, PendulumParams, number][] = [
      ["small", EARTH, 10],
      ["small", { ...EARTH, L: 4 }, 10],
      ["small", { ...EARTH, g: 1.62 }, 10],
      ["large", EARTH, 90],
      ["large", EARTH, 170],
    ];
    for (const [preset, params, d] of setups) {
      const exact = swingPeriod(params, deg(d));
      expect(Math.abs(measuredPeriod(play(preset, params, d)) - exact) / exact, `${preset} ${d}°`).toBeLessThan(1e-9);
    }
  });

  it("measures the small-angle twin at 2π/√(g/L − γ²/4) within 1 part in 10⁸, damped or not", () => {
    for (const { g, L } of corners)
      for (const gamma of [0, 0.3, 2, 8]) {
        const w2 = g / L - (gamma * gamma) / 4;
        if (w2 <= 0) continue;
        const T = (2 * Math.PI) / Math.sqrt(w2);
        const measured = measuredPeriod(play(LONGEST, { g, L, gamma }, 120), 0, true);
        if (Number.isNaN(measured)) continue; // decays or runs too slowly for two crossings
        expect(Math.abs(measured - T) / T, `g = ${g}, L = ${L}, γ = ${gamma}`).toBeLessThan(1e-8);
      }
  });

  it("keeps the energy within 1 part in 10¹⁰ over a run at L = 1 m on Earth, and within 1 in 10⁷ for any setting", () => {
    const starts: [number, number][] = [[1, 0], [90, 0], [179, 0], [-179, 0], [0, 30], [0, -30], [179, 30]];
    for (const { g, L } of corners)
      for (const [d, w0] of starts) {
        const params = { g, L, gamma: 0 };
        const run = play(LONGEST, params, d, w0);
        const tl = run.timeline[0]!;
        const E0 = energy(params, tl[0]!, tl[1]!);
        let drift = 0;
        for (let k = 1; k < run.frameCount; k++) drift = Math.max(drift, Math.abs(energy(params, tl[k * run.dim]!, tl[k * run.dim + 1]!) - E0) / E0);
        expect(drift, `${d}°, ${w0} rad/s, g = ${g}, L = ${L}`).toBeLessThan(g === 9.81 && L === 1 ? 1e-10 : 1e-7);
      }
  });

  it("keeps the small-angle twin on the linear equation's exact solution: within 10⁻⁹ of its largest angle at L = 1 m on Earth, 10⁻⁶ for any setting", () => {
    const starts: [number, number][] = [[1, 0], [179, 0], [0, 30], [-90, -30]];
    for (const { g, L } of corners)
      for (const gamma of [0, 0.3, 2, 8])
        for (const [d, w0] of starts) {
          const run = play(LONGEST, { g, L, gamma }, d, w0);
          let err = 0;
          let ref = 0;
          for (let k = 0; k < run.frameCount; k++) {
            const exact = linearExact(g / L, gamma, deg(d), w0, frameTime(run.config, k));
            err = Math.max(err, Math.abs(comp(run, 0, 2, k) - exact));
            ref = Math.max(ref, Math.abs(exact));
          }
          expect(err / ref, `${d}°, ${w0} rad/s, g = ${g}, L = ${L}, γ = ${gamma}`).toBeLessThan(g === 9.81 && L === 1 ? 1e-9 : 1e-6);
        }
  });

  it("is NaN for a spin, which never crosses θ = 0 downward twice", () => {
    expect(measuredPeriod(play("swing-or-spin", EARTH, 0, 6.4))).toBeNaN();
  });
});
