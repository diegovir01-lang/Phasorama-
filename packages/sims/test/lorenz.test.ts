import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { frameTime, parseRunConfig, RecordingCtx, RunConfigError, timelineDigest, type Run, type RunConfig, type View } from "@phasorama/sim-core";
import { describe, expect, it } from "vitest";
import {
  hopfRho,
  lorenz,
  lorenzCamera,
  lorenzEquilibria,
  lorenzLayout,
  powerLabel,
  powerOfTen,
  separationAt,
  separationRate,
  type LorenzParams,
  type LorenzScene,
} from "../src/index";
import { configFor, STANDARD_THEME, STANDARD_VIEW } from "./harness";

const fixture = <T>(id: string): T =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../../../science/fixtures/${id}.json`, import.meta.url)), "utf8")) as T;

interface OdeFixture {
  params: Omit<LorenzParams, "separation">;
  initial: number[];
  dt: number;
  substeps: number;
  frames: number;
  tolerance: number;
  states: number[][];
}
interface EquilibriaFixture {
  tolerance: number;
  hopf: { sigma: number; beta: number; rho: number | null }[];
  cases: { sigma: number; rho: number; beta: number; id: string; point: number[]; eig: [number, number][] }[];
}
interface DivergenceFixture {
  rate: number;
  rateFrom: number;
  rateCeiling: number;
  rateTolerance: number;
  firstAboveOne: number;
  separation: number[];
}

const CLASSIC: LorenzParams = { sigma: 10, rho: 28, beta: 8 / 3, separation: -9 };
type LRun = Run<LorenzParams, LorenzScene>;

const config = (over: Partial<RunConfig<LorenzParams>> = {}): RunConfig<LorenzParams> =>
  parseRunConfig(lorenz, {
    simId: "lorenz",
    simVersion: lorenz.version,
    params: CLASSIC,
    initial: [[1, 1, 20]],
    seed: 0,
    dt: 0.001,
    substeps: 10,
    frames: 500,
    ...over,
  });

const comp = (run: LRun, c: number, k: number) => run.timeline[0]![k * run.dim + c]!;

/** max |A − reference| / max |reference| over x, y, z. */
function scaledError(run: LRun, states: number[][]): number {
  let err = 0;
  let ref = 0;
  states.forEach((row, k) =>
    row.forEach((v, j) => {
      err = Math.max(err, Math.abs(comp(run, j, k) - v));
      ref = Math.max(ref, Math.abs(v));
    }),
  );
  return err / ref;
}

const separations = (run: LRun) => Array.from({ length: run.frameCount }, (_, k) => separationAt(run.timeline[0]!, k));
const times = (run: LRun) => Array.from({ length: run.frameCount }, (_, k) => frameTime(run.config, k));

describe("lorenz: equilibria and stability", () => {
  const fx = fixture<EquilibriaFixture>("lorenz-equilibria");

  it("finds the origin and C± where the closed form puts them, and they are zeros of the field", () => {
    for (const c of fx.cases) {
      const eq = lorenzEquilibria(c).find((e) => e.id === c.id);
      expect(eq, `${c.id} at ρ = ${c.rho}`).toBeDefined();
      eq!.point.forEach((v, i) => expect(Math.abs(v - c.point[i]!)).toBeLessThanOrEqual(1e-14 * Math.max(1, Math.abs(c.point[i]!))));
      const [x, y, z] = eq!.point;
      const f = [c.sigma * (y - x), x * (c.rho - z) - y, x * y - c.beta * z];
      for (const v of f) expect(Math.abs(v)).toBeLessThan(1e-12 * Math.max(1, c.rho));
    }
    expect(lorenzEquilibria({ sigma: 10, rho: 1, beta: 8 / 3 }).map((e) => e.id)).toEqual(["origin"]);
  });

  it("computes the eigenvalues at every equilibrium within 1e-12 of numpy.linalg.eigvals", () => {
    let worst = 0;
    for (const c of fx.cases) {
      const eq = lorenzEquilibria(c).find((e) => e.id === c.id)!;
      const scale = Math.max(1, ...c.eig.map(([re, im]) => Math.hypot(re, im)));
      eq.eigenvalues.forEach((z, i) => {
        worst = Math.max(worst, Math.abs(z.re - c.eig[i]![0]) / scale, Math.abs(z.im - c.eig[i]![1]) / scale);
      });
    }
    expect(fx.tolerance).toBe(1e-12);
    expect(worst).toBeLessThan(fx.tolerance);
  });

  it("C± lose stability at the Hopf value ρ_H = σ(σ + β + 3)/(σ − β − 1), computed from the eigenvalues", () => {
    for (const h of fx.hopf) {
      expect(hopfRho(h) === Number.POSITIVE_INFINITY ? null : hopfRho(h)).toBe(h.rho);
      if (h.rho === null) continue;
      const pairRe = (rho: number) => {
        const cPlus = lorenzEquilibria({ sigma: h.sigma, rho, beta: h.beta }).find((e) => e.id === "cPlus")!;
        return Math.max(...cPlus.eigenvalues.filter((z) => z.im !== 0).map((z) => z.re));
      };
      expect(pairRe(h.rho * (1 - 1e-6))).toBeLessThan(0);
      expect(pairRe(h.rho * (1 + 1e-6))).toBeGreaterThan(0);
      expect(Math.abs(pairRe(h.rho))).toBeLessThan(1e-9);
    }
  });

  it("classifies: the origin attracts below ρ = 1 and is a saddle above; C± are stable foci below ρ_H and saddle-foci above", () => {
    const kinds = (rho: number) => Object.fromEntries(lorenzEquilibria({ ...CLASSIC, rho }).map((e) => [e.id, e.classification.kind]));
    expect(kinds(0.5)).toEqual({ origin: "stable-node" });
    expect(kinds(10)).toEqual({ origin: "saddle", cPlus: "stable-focus", cMinus: "stable-focus" });
    expect(kinds(28)).toEqual({ origin: "saddle", cPlus: "saddle-focus", cMinus: "saddle-focus" });
    expect(lorenz.simulate(configFor(lorenz, "butterfly")).scene.rhoHopf).toBeCloseTo(24.7368, 4);
  });
});

describe("lorenz: dynamics", () => {
  it("matches SciPy DOP853 (rtol = atol = 1e-12) within 1e-8 over the first 5 s", () => {
    const fx = fixture<OdeFixture>("lorenz");
    const run = lorenz.simulate(config({ params: { ...CLASSIC, ...fx.params }, initial: [fx.initial], dt: fx.dt, substeps: fx.substeps, frames: fx.frames }));
    expect(fx.tolerance).toBe(1e-8);
    expect(scaledError(run, fx.states)).toBeLessThan(fx.tolerance);
  });

  it("converges with order 4: halving dt divides the error by about 16", () => {
    // Over the first second: later, chaos amplifies the error and hides the method's order.
    const fx = fixture<OdeFixture>("lorenz");
    const frames = 100;
    const errs = [5, 10, 20].map((substeps) =>
      scaledError(lorenz.simulate(config({ initial: [fx.initial], dt: 0.01 / substeps, substeps, frames })), fx.states.slice(0, frames + 1)),
    );
    for (let i = 0; i < 2; i++) {
      const ratio = errs[i]! / errs[i + 1]!;
      expect(ratio).toBeGreaterThan(14);
      expect(ratio).toBeLessThan(18);
    }
  });

  it("starts B exactly 10^separation from A along x, for every separation offered", () => {
    for (let n = -12; n <= -1; n++) {
      const run = lorenz.simulate(config({ params: { ...CLASSIC, separation: n }, initial: [[0, 1, 20]], frames: 1 }));
      expect(comp(run, 3, 0)).toBe(powerOfTen(n));
      expect([comp(run, 4, 0), comp(run, 5, 0)]).toEqual([1, 20]);
    }
  });

  it("10^n is exact, the same double as the decimal literal", () => {
    for (let n = -22; n <= 22; n++) expect(powerOfTen(n)).toBe(Number(`1e${n}`));
    expect(() => powerOfTen(0.5)).toThrow(RangeError);
    expect(() => powerOfTen(23)).toThrow(RangeError);
    expect([powerLabel(-9), powerLabel(-12), powerLabel(-1)]).toEqual(["10⁻⁹", "10⁻¹²", "10⁻¹"]);
  });

  it("butterfly: the starts part at the rate SciPy measures (within 5%), and reach 1 apart at the same time", () => {
    const fx = fixture<DivergenceFixture>("lorenz-divergence");
    const run = lorenz.simulate(configFor(lorenz, "butterfly"));
    const d = separations(run);
    const rate = separationRate(times(run), d, fx.rateFrom, fx.rateCeiling);
    expect(Math.abs(rate - fx.rate) / fx.rate).toBeLessThan(fx.rateTolerance);
    const above = d.findIndex((v) => v >= 1);
    expect(Math.abs(frameTime(run.config, above) - fx.firstAboveOne)).toBeLessThan(0.5);
    // While the separation is small, it follows the reference closely, not just its slope.
    d.forEach((v, k) => {
      if (fx.separation[k]! < fx.rateCeiling) expect(Math.abs(v - fx.separation[k]!) / fx.separation[k]!, `frame ${k}`).toBeLessThan(0.01);
    });
  });

  it("spiral and rest: the two starts come together instead", () => {
    for (const name of ["spiral", "rest"]) {
      const d = separations(lorenz.simulate(configFor(lorenz, name)));
      expect(d[d.length - 1]!, name).toBeLessThan(d[0]! / 100);
    }
  });

  it("estimates the rate as the least-squares slope of ln|δ|", () => {
    const t = [0, 1, 2, 3, 4, 5, 6];
    expect(separationRate(t, t.map((s) => 1e-9 * Math.exp(0.7 * s)), 2, 1)).toBeCloseTo(0.7, 12);
    expect(separationRate(t, t.map((s) => 1e-9 * Math.exp(0.7 * s)), 0, 1e-8)).toBeCloseTo(0.7, 12); // stops at 1e-8
    expect(separationRate([0, 1], [1e-9, 1e-8])).toBeNaN();
  });
});

describe("lorenz: contract", () => {
  it("integrates both starts from one initial state, and keeps the config as given", () => {
    const c = configFor(lorenz, "butterfly");
    const run = lorenz.simulate(c);
    expect(run.dim).toBe(6);
    expect(run.config).toBe(c);
    expect(run.config.initial).toEqual([[1, 1, 20]]);
  });

  it("streams the same bytes as simulate", () => {
    const c = configFor(lorenz, "butterfly");
    const runner = lorenz.createRunner!(c);
    while (runner.ready < c.frames + 1) runner.advance(333);
    expect(timelineDigest(runner.run)).toBe(timelineDigest(lorenz.simulate(c)));
    expect(runner.run.scene).toEqual(lorenz.simulate(c).scene);
  });

  it("draws purely and honours its layers, camera and text", () => {
    const run = lorenz.simulate(configFor(lorenz, "butterfly"));
    const before = timelineDigest(run);
    const draw = (view: View, k = 2500) => {
      const ctx = new RecordingCtx();
      lorenz.draw(ctx, run, k, view, STANDARD_THEME);
      return ctx;
    };
    const a = draw(STANDARD_VIEW);
    expect(draw(STANDARD_VIEW).digest()).toBe(a.digest());
    expect(timelineDigest(run)).toBe(before);
    for (const layer of ["twin", "equilibria"]) {
      expect(draw({ ...STANDARD_VIEW, layers: { [layer]: false } }).calls.length, layer).toBeLessThan(a.calls.length);
    }
    expect(draw({ ...STANDARD_VIEW, layers: { rotate: false } }).digest()).not.toBe(a.digest());
    expect(draw({ ...STANDARD_VIEW, camera: { yaw: 1, pitch: 0.5, zoom: 1 } }).digest()).not.toBe(a.digest());

    const texts = (ctx: RecordingCtx) => ctx.calls.filter((c) => c[0] === "fillText").map((c) => c[1]);
    expect(texts(draw(STANDARD_VIEW, 0))).toEqual(expect.arrayContaining(["t = 0.00 s", "|δ| = 1.0×10⁻⁹", "ρ = 28.00", "Hopf: ρ = 24.74", "C+", "C−", "O"]));
    expect(texts(draw({ ...STANDARD_VIEW, number: { decimal: ",", digits: 2 }, text: { startA: "inicio A", startB: "inicio B" } }, 0))).toEqual(
      expect.arrayContaining(["ρ = 28,00", "|δ| = 1,0×10⁻⁹", "inicio A", "inicio B"]),
    );
    const rest = lorenz.simulate(configFor(lorenz, "rest"));
    const restCtx = new RecordingCtx();
    lorenz.draw(restCtx, rest, rest.config.frames, STANDARD_VIEW, STANDARD_THEME);
    expect(texts(restCtx)).not.toContain("C+");
  });

  it("swings the camera out and back: the first and last frames share the default view", () => {
    const run = lorenz.simulate(configFor(lorenz, "butterfly"));
    const first = lorenzCamera(run, 0, STANDARD_VIEW);
    const last = lorenzCamera(run, run.config.frames, STANDARD_VIEW);
    expect(first.yaw).toBe(0);
    expect(Math.abs(last.yaw)).toBeLessThan(1e-12);
    expect(Math.abs(lorenzCamera(run, run.config.frames / 4, STANDARD_VIEW).yaw)).toBeGreaterThan(0.5);
    expect(lorenzCamera(run, 1000, { ...STANDARD_VIEW, layers: { rotate: false } }).yaw).toBe(0);
  });

  it("lays out four panels inside the view without overlap, in portrait and landscape", () => {
    for (const [w, h] of [[360, 480], [360, 640], [1080, 1920], [800, 450], [1920, 1080]] as const) {
      const lay = lorenzLayout(w, h);
      expect(lay.landscape).toBe(w > 1.25 * h);
      const rects = [lay.space, lay.legend, lay.series, lay.separation];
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

  it("labels at least two values on each time plot's vertical axis, down to a phone-sized canvas", () => {
    for (const name of ["butterfly", "spiral", "rest"]) {
      const run = lorenz.simulate(configFor(lorenz, name));
      for (const [w, h] of [[360, 480], [390, 520], [1280, 760]] as const) {
        const lay = lorenzLayout(w, h);
        const ctx = new RecordingCtx();
        lorenz.draw(ctx, run, run.config.frames, { ...STANDARD_VIEW, width: w, height: h }, STANDARD_THEME);
        for (const [panel, r] of [["series", lay.series], ["separation", lay.separation]] as const) {
          // y tick labels are right-aligned 5 units left of the plot, which starts 30 units into the panel.
          const ticks = ctx.calls.filter((c) => c[0] === "fillText" && c[2] === r.x + 25 && (c[3] as number) >= r.y && (c[3] as number) <= r.y + r.height);
          expect(ticks.length, `${name} ${w}×${h} ${panel}`).toBeGreaterThanOrEqual(2);
        }
      }
    }
  });

  it("describes each preset: regime, and whether the starts drifted apart", () => {
    const d = (name: string) => lorenz.describe!(lorenz.simulate(configFor(lorenz, name)), { decimal: ".", digits: 2 });
    expect(d("butterfly")).toMatchObject({ regime: "wander", grew: "yes", separation: "10⁻⁹", duration: "40", rho: "28.00", x0: "1.0", z0: "20.0" });
    expect(d("spiral")).toMatchObject({ regime: "settle", grew: "no" });
    expect(d("rest")).toMatchObject({ regime: "origin", grew: "no" });
    expect(d("butterfly")["final"]).toMatch(/^\d+\.\d\d$/);
  });

  it("offers valid initial-state controls", () => {
    const keys = new Set<string>();
    for (const c of lorenz.initialControls!) {
      expect(keys.has(c.key)).toBe(false);
      keys.add(c.key);
      expect(c.index).toBeLessThan(lorenz.limits.dim);
      expect(c.traj).toBeLessThan(lorenz.limits.maxTrajectories);
      expect(c.min).toBeLessThan(c.max);
    }
  });

  it("rejects out-of-range parameters and oversized or inaccurate runs", () => {
    expect(() => config({ params: { ...CLASSIC, rho: 101 } })).toThrow(RunConfigError);
    expect(() => config({ params: { ...CLASSIC, sigma: 0 } })).toThrow(RunConfigError);
    expect(() => config({ params: { ...CLASSIC, separation: -9.5 } })).toThrow(RunConfigError);
    expect(() => config({ params: { ...CLASSIC, separation: -13 } })).toThrow(RunConfigError);
    expect(() => config({ dt: 0.005 })).toThrow(RunConfigError);
    expect(() => config({ frames: 6001 })).toThrow(RunConfigError);
    expect(() => config({ initial: [[1, 1, 20], [2, 2, 20]] })).toThrow(RunConfigError);
    // Start B is derived, never set: a 6-value initial state is refused.
    expect(() => config({ initial: [[1, 1, 20, 1, 1, 20]] })).toThrow(RunConfigError);
  });
});
