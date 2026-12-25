import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseRunConfig, RecordingCtx, RunConfigError, type RunConfig } from "@phasorama/sim-core";
import { describe, expect, it } from "vitest";
import { logisticMap, type LogisticParams } from "../src/index";
import { layout } from "../src/logistic-map/draw";
import {
  accumulation,
  bifurcationMap,
  BIFURCATION,
  cycle2,
  DOUBLINGS,
  fixedPoints,
  lyapunov,
  ONSET_3,
  orbit,
  periodOf,
  settle,
  twinStart,
} from "../src/logistic-map/model";
import { configFor, STANDARD_THEME, STANDARD_VIEW } from "./harness";

interface Fixture {
  doublings: number[];
  ratios: number[];
  accumulation: number;
  onset3: number;
  periodic: { r: number; period: number; lyapunov: number }[];
  chaotic: { r: number; lyapunov: number }[];
  orbits: { r: number; x0: number; xs: number[] }[];
  cycles2: { r: number; p: number; q: number; multiplier: number }[];
  separations: { r: number; x0: number; exponent: number; first: number }[];
}
const fixture = JSON.parse(readFileSync(fileURLToPath(new URL("../../../science/fixtures/logistic-map.json", import.meta.url)), "utf8")) as Fixture;

const config = (over: Partial<RunConfig<LogisticParams>> = {}): RunConfig<LogisticParams> =>
  parseRunConfig(logisticMap, {
    simId: "logistic-map",
    simVersion: logisticMap.version,
    params: logisticMap.defaults,
    initial: [[0.2]],
    seed: 0,
    dt: 0.1,
    substeps: 1,
    frames: 100,
    ...over,
  });

describe("logistic map: the model", () => {
  it("iterates as 50-digit mpmath does, until chaos amplifies rounding", () => {
    for (const o of fixture.orbits) {
      const xs = orbit(o.r, o.x0, o.xs.length - 1);
      o.xs.forEach((x, n) => expect(Math.abs(xs[n]! - x), `r = ${o.r}, n = ${n}`).toBeLessThan(1e-9));
    }
  });

  it("puts the fixed points at 0 and 1 − 1/r, with multipliers r and 2 − r", () => {
    expect(fixedPoints(0.8)).toEqual([{ x: 0, multiplier: 0.8 }]);
    const [o, c] = fixedPoints(2.8);
    expect(o).toEqual({ x: 0, multiplier: 2.8 });
    expect(c!.x).toBeCloseTo(1 - 1 / 2.8, 15);
    expect(c!.multiplier).toBeCloseTo(-0.8, 15);
    expect(2.8 * c!.x * (1 - c!.x)).toBeCloseTo(c!.x, 15);
  });

  it("finds the period-2 orbit SymPy derives, with multiplier 4 + 2r − r²", () => {
    expect(cycle2(3)).toBeNull();
    for (const c of fixture.cycles2) {
      const got = cycle2(c.r)!;
      expect(got.p).toBeCloseTo(c.p, 14);
      expect(got.q).toBeCloseTo(c.q, 14);
      expect(got.multiplier).toBeCloseTo(c.multiplier, 13);
    }
  });

  it("computes the period doublings within 1e-10 of mpmath, and their gaps shrink by Feigenbaum's ratio", () => {
    expect(DOUBLINGS).toHaveLength(7);
    DOUBLINGS.forEach((r, k) => expect(Math.abs(r - fixture.doublings[k]!), `r${k + 1}`).toBeLessThan(1e-10));
    expect(DOUBLINGS[1]).toBeCloseTo(1 + Math.sqrt(6), 12);
    const ratio = (DOUBLINGS[5]! - DOUBLINGS[4]!) / (DOUBLINGS[6]! - DOUBLINGS[5]!);
    expect(ratio).toBeCloseTo(fixture.ratios[4]!, 5);
    expect(Math.abs(accumulation(DOUBLINGS) - fixture.accumulation)).toBeLessThan(1e-7);
    expect(ONSET_3).toBe(fixture.onset3);
  });

  it("detects the period the orbit settles on, and finds none in the chaotic band", () => {
    for (const p of fixture.periodic) expect(periodOf(p.r, settle(p.r, 0.2)), `r = ${p.r}`).toBe(p.period);
    for (const c of fixture.chaotic) expect(periodOf(c.r, settle(c.r, 0.2)), `r = ${c.r}`).toBe(0);
    expect(periodOf(4, settle(4, 0.2))).toBe(0);
  });

  it("measures the Lyapunov exponent: exact on cycles, within 0.01 of the long reference in chaos, ln 2 at r = 4", () => {
    for (const p of fixture.periodic) expect(Math.abs(lyapunov(p.r, 0.2) - p.lyapunov), `r = ${p.r}`).toBeLessThan(1e-9);
    for (const c of fixture.chaotic) expect(Math.abs(lyapunov(c.r, 0.2) - c.lyapunov), `r = ${c.r}`).toBeLessThan(0.01);
    expect(Math.abs(lyapunov(4, 0.2) - Math.log(2))).toBeLessThan(0.01);
    expect(lyapunov(0, 0.2)).toBe(Number.NEGATIVE_INFINITY);
    // r = 2: the orbit lands on x = 1/2 but for rounding, a superstable fixed point.
    expect(lyapunov(2, 0.2)).toBe(Number.NEGATIVE_INFINITY);
  });

  it("separates the starts when mpmath does", () => {
    for (const s of fixture.separations) {
      const frames = 120;
      const run = logisticMap.simulate(config({ params: { r: s.r, separation: s.exponent }, initial: [[s.x0]], frames }));
      expect(run.scene.apart, `r = ${s.r}, 10^${s.exponent}`).toBe(s.first);
    }
  });

  it("starts B 10^separation from A, below it when above would leave [0, 1]", () => {
    expect(twinStart(0.2, -9)).toBe(0.2 + 1e-9);
    expect(twinStart(0.95, -1)).toBeCloseTo(0.85, 15);
    expect(twinStart(1, -3)).toBeCloseTo(0.999, 15);
  });

  it("draws the bifurcation diagram: one row per column on the fixed point, two after r₁, a band in chaos", () => {
    const map = bifurcationMap();
    const { r0, r1, columns, rows } = BIFURCATION;
    const visited = (r: number) => {
      const c = Math.floor(((r - r0) / (r1 - r0)) * columns);
      let count = 0;
      for (let j = 0; j < rows; j++) count += map[c * rows + j]!;
      return count;
    };
    expect(visited(2.8)).toBe(1);
    expect(visited(3.2)).toBe(2);
    expect(visited(3.5)).toBe(4);
    expect(visited(3.9)).toBeGreaterThan(50);
    expect(bifurcationMap()).toEqual(map);
  });
});

describe("logistic map: contract", () => {
  it("iterates both starts from one initial state, and keeps the config as given", () => {
    const c = configFor(logisticMap, "chaos");
    const run = logisticMap.simulate(c);
    expect(run.config).toBe(c);
    expect(run.frameCount).toBe(101);
    const tl = run.timeline[0]!;
    expect(tl[0]).toBe(0.2);
    expect(tl[1]).toBe(0.2 + 1e-9);
    expect(tl[2]).toBe(3.7 * 0.2 * (1 - 0.2));
    expect(run.scene.period).toBe(0);
    expect(run.scene.lyapunov).toBeGreaterThan(0.3);
  });

  it("settles each preset where the lessons say", () => {
    const scene = (name: string) => logisticMap.simulate(configFor(logisticMap, name)).scene;
    expect(scene("settle").period).toBe(1);
    expect(scene("two").period).toBe(2);
    expect(scene("four").period).toBe(4);
    expect(scene("three").period).toBe(3);
    expect(scene("full").apart).toBe(27);
    expect(scene("chaos").apart).toBe(52);
    expect(scene("extinction").attractor[0]).toBeLessThan(1e-12);
    expect(scene("growth").attractor[0]).toBeCloseTo(1 - 1 / 1.8, 12);
  });

  it("draws purely and honours its layers and text", () => {
    const run = logisticMap.simulate(configFor(logisticMap, "chaos"));
    const draw = (view = STANDARD_VIEW, k = 60) => {
      const ctx = new RecordingCtx();
      logisticMap.draw(ctx, run, k, view, STANDARD_THEME);
      return ctx;
    };
    const a = draw();
    expect(draw().digest()).toBe(a.digest());
    for (const layer of ["twin", "fixed"]) {
      expect(draw({ ...STANDARD_VIEW, layers: { [layer]: false } }).calls.length, layer).toBeLessThan(a.calls.length);
    }
    const texts = (ctx: RecordingCtx) => ctx.calls.filter((c) => c[0] === "fillText").map((c) => c[1]);
    expect(texts(draw(STANDARD_VIEW, 0))).toEqual(expect.arrayContaining(["n = 0", "xₙ = 0.20000", "r = 3.700", "|δ| = 1.0×10⁻⁹", "start A", "start B (A + δ)"]));
    expect(texts(draw({ ...STANDARD_VIEW, number: { decimal: ",", digits: 2 }, text: { startA: "inicio A", startB: "inicio B" } }, 0))).toEqual(
      expect.arrayContaining(["r = 3,700", "inicio A", "inicio B"]),
    );
    const low = logisticMap.simulate(configFor(logisticMap, "growth"));
    const ctx = new RecordingCtx();
    logisticMap.draw(ctx, low, 10, STANDARD_VIEW, STANDARD_THEME);
    expect(texts(ctx)).toContain("◂ r = 1.800");
  });

  it("lays out four panels inside the view without overlap, in portrait and landscape", () => {
    for (const [w, h] of [[360, 480], [360, 640], [1080, 1920], [800, 450], [1920, 1080]] as const) {
      const lay = layout(w, h);
      expect(lay.landscape).toBe(w > 1.25 * h);
      const rects = [lay.cobweb, lay.legend, lay.series, lay.bifurcation];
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

  it("describes each preset: regime, period, exponent", () => {
    const d = (name: string) => logisticMap.describe!(logisticMap.simulate(configFor(logisticMap, name)), { decimal: ".", digits: 2 });
    expect(d("settle")).toMatchObject({ regime: "fixed", period: "1", r: "2.800", fixed: "0.6429", lyapunov: "−0.223" });
    expect(d("two")).toMatchObject({ regime: "cycle", period: "2" });
    expect(d("chaos")).toMatchObject({ regime: "chaos", period: "0", apart: "52", separation: "10⁻⁹" });
    expect(d("extinction")).toMatchObject({ regime: "extinct" });
  });

  it("offers a valid initial-state control", () => {
    const [c] = logisticMap.initialControls!;
    expect(c).toMatchObject({ key: "x0", traj: 0, index: 0, min: 0, max: 1 });
  });

  it("rejects out-of-range parameters and oversized runs", () => {
    expect(() => config({ params: { r: 4.01, separation: -9 } })).toThrow(RunConfigError);
    expect(() => config({ params: { r: -0.1, separation: -9 } })).toThrow(RunConfigError);
    expect(() => config({ params: { r: 3, separation: -13 } })).toThrow(RunConfigError);
    expect(() => config({ params: { r: 3, separation: -2.5 } })).toThrow(RunConfigError);
    expect(() => config({ frames: 401 })).toThrow(RunConfigError);
    expect(() => config({ initial: [[0.2], [0.3]] })).toThrow(RunConfigError);
    expect(() => config({ initial: [[0.2, 0.3]] })).toThrow(RunConfigError);
  });
});
