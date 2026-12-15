import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseRunConfig, RecordingCtx, RunConfigError, timelineDigest, type Run, type RunConfig, type View } from "@phasorama/sim-core";
import { describe, expect, it } from "vitest";
import {
  lagrangeBounds,
  nearestSingularity,
  orderAt,
  probePoint,
  TAYLOR_FUNCTIONS,
  taylor,
  taylorCoefficients,
  taylorEvaluate,
  taylorLayout,
  taylorRadius,
  taylorTruncationError,
  taylorValue,
  type TaylorFunction,
  type TaylorParams,
  type TaylorScene,
} from "../src/index";
import { wrapWords } from "../src/taylor";
import { configFor, STANDARD_THEME, STANDARD_VIEW } from "./harness";

interface TaylorCase {
  center: number;
  radius: number | null;
  coefficients: number[];
  x?: number[];
  f?: (number | null)[];
  taylor?: Record<string, number[]>;
  probe?: { x: number; error: Record<string, number> };
}
interface TaylorFixture {
  order: number;
  functions: Record<TaylorFunction, { cases: TaylorCase[] }>;
}

const fx = JSON.parse(readFileSync(fileURLToPath(new URL("../../../science/fixtures/taylor.json", import.meta.url)), "utf8")) as TaylorFixture;

type TRun = Run<TaylorParams, TaylorScene>;

const config = (over: Partial<RunConfig<TaylorParams>> = {}): RunConfig<TaylorParams> =>
  parseRunConfig(taylor, {
    simId: "taylor",
    simVersion: taylor.version,
    params: { fn: "sin", center: 0, order: 15 },
    initial: [[]],
    seed: 0,
    dt: 0.02,
    substeps: 1,
    frames: 800,
    ...over,
  });

const factorial = (k: number) => {
  let p = 1;
  for (let j = 2; j <= k; j++) p *= j;
  return p;
};

/**
 * The size a coefficient is measured against: |c_k| itself, except where cancellation can make it small
 * (sin and cos, whose even or odd terms vanish at a = 0; arctan, an imaginary part of a complex power), where it
 * is the coefficients' natural scale: 1/k! for an entire function bounded by 1, 1/(k R^k) for arctan.
 */
function coefficientScale(fn: TaylorFunction, a: number, k: number, ref: number): number {
  if (fn === "sin" || fn === "cos") return Math.max(Math.abs(ref), 1 / factorial(k));
  if (fn === "atan" && k > 0) return Math.max(Math.abs(ref), 1 / (k * taylorRadius(fn, a) ** k));
  // ln(1 + a) at a = 0 is exactly 0: then ours must be exactly 0 too.
  return Math.max(Math.abs(ref), Number.MIN_VALUE);
}

describe("taylor: coefficients and values against SymPy and mpmath (50 digits)", () => {
  it("covers every function at five centers up to order 20", () => {
    expect(fx.order).toBe(20);
    expect(Object.keys(fx.functions).sort()).toEqual([...TAYLOR_FUNCTIONS].sort());
    for (const fn of TAYLOR_FUNCTIONS) expect(fx.functions[fn].cases.map((c) => c.center)).toEqual([-0.9, -0.5, 0, 0.5, 0.9]);
  });

  it("computes c_0 … c_20 within 1e-14 of the exact coefficients", () => {
    let worst = 0;
    let count = 0;
    for (const fn of TAYLOR_FUNCTIONS) {
      for (const c of fx.functions[fn].cases) {
        const ours = taylorCoefficients(fn, c.center, fx.order);
        c.coefficients.forEach((ref, k) => {
          const err = Math.abs(ours[k]! - ref) / coefficientScale(fn, c.center, k, ref);
          expect(err, `${fn} a = ${c.center} k = ${k}`).toBeLessThan(1e-14);
          worst = Math.max(worst, err);
          count++;
        });
      }
    }
    expect(count).toBe(7 * 5 * 21);
    expect(worst).toBeGreaterThan(0); // the comparison is live, not all exact zeros
  });

  it("gets the radius of convergence of every case, ∞ for sin, cos and exp", () => {
    for (const fn of TAYLOR_FUNCTIONS) {
      for (const c of fx.functions[fn].cases) {
        const r = taylorRadius(fn, c.center);
        if (c.radius === null) expect(r, `${fn} a = ${c.center}`).toBe(Infinity);
        else expect(Math.abs(r - c.radius), `${fn} a = ${c.center}`).toBeLessThanOrEqual(2e-16 * c.radius);
      }
    }
  });

  it("evaluates f within 2 ulps and NaN exactly where f is undefined", () => {
    for (const fn of TAYLOR_FUNCTIONS) {
      for (const c of fx.functions[fn].cases) {
        if (!c.x) continue;
        c.x.forEach((x, i) => {
          const ref = c.f![i]!;
          const v = taylorEvaluate(fn, x);
          if (ref === null) expect(v, `${fn}(${x})`).toBeNaN();
          else expect(Math.abs(v - ref), `${fn}(${x})`).toBeLessThanOrEqual(4.5e-16 * Math.max(Math.abs(ref), Number.MIN_VALUE));
        });
      }
    }
  });

  it("sums T_1, T_5 and T_20 within 1e-14 of mpmath, relative to the size of the terms", () => {
    let count = 0;
    for (const fn of TAYLOR_FUNCTIONS) {
      for (const c of fx.functions[fn].cases) {
        if (!c.x) continue;
        const coeffs = taylorCoefficients(fn, c.center, fx.order);
        for (const [order, values] of Object.entries(c.taylor!)) {
          const n = Number(order);
          c.x.forEach((x, i) => {
            let terms = 0;
            for (let k = 0; k <= n; k++) terms += Math.abs(coeffs[k]! * (x - c.center) ** k);
            const err = Math.abs(taylorValue(coeffs, c.center, x, n) - values[i]!);
            expect(err, `${fn} a = ${c.center} n = ${n} x = ${x}`).toBeLessThanOrEqual(1e-14 * Math.max(1, terms));
            count++;
          });
        }
      }
    }
    expect(count).toBe(7 * 3 * 3 * 21);
  });

  it("sums the omitted terms to |f − T_n| within 1e-14 of mpmath at the described point, down to 10⁻²²", () => {
    let count = 0;
    for (const fn of TAYLOR_FUNCTIONS) {
      for (const c of fx.functions[fn].cases) {
        if (!c.probe) continue;
        const scene = taylor.simulate(config({ params: { fn, center: c.center, order: 1 }, frames: 20 })).scene;
        expect(probePoint(scene), `${fn} a = ${c.center}`).toBe(c.probe.x);
        for (const [order, ref] of Object.entries(c.probe.error)) {
          const err = taylorTruncationError(fn, c.center, c.probe.x, Number(order));
          expect(Math.abs(err - ref), `${fn} a = ${c.center} n = ${order}`).toBeLessThanOrEqual(1e-14 * ref);
          count++;
        }
      }
    }
    expect(count).toBe(7 * 3 * 3);
  });

  it("falls back to f − T_n past R/2, where the tail converges too slowly or, past R, not at all", () => {
    const direct = (fn: (typeof TAYLOR_FUNCTIONS)[number], a: number, x: number, n: number) =>
      Math.abs(taylorEvaluate(fn, x) - taylorValue(taylorCoefficients(fn, a, n), a, x, n));
    // Past R the omitted terms grow without limit: summing a fixed number of them would give nonsense.
    expect(taylorTruncationError("ln1p", 0, 1.5, 0)).toBeCloseTo(Math.log(2.5), 14);
    expect(taylorTruncationError("ln1p", 0, 1.5, 20)).toBe(direct("ln1p", 0, 1.5, 20));
    expect(taylorTruncationError("atan", 0.5, 2.5, 7)).toBe(direct("atan", 0.5, 2.5, 7));
    // Between R/2 and R both ways agree, and the error is far above rounding.
    expect(taylorTruncationError("geometric", 0, 0.8, 20)).toBeCloseTo(0.8 ** 21 / 0.2, 12);
    expect(Number.isNaN(taylorTruncationError("ln1p", 0, -1.2, 3))).toBe(true);
  });
});

describe("taylor: Lagrange bound", () => {
  it("bounds |f − T_n| at every order 0 … 20, at more than 10⁴ points", () => {
    let checked = 0;
    for (const fn of TAYLOR_FUNCTIONS) {
      for (let ia = -9; ia <= 9; ia += 2) {
        const a = ia / 10;
        const coeffs = taylorCoefficients(fn, a, 20);
        const bounds = new Float64Array(21);
        for (let i = 0; i <= 60; i++) {
          const x = -3 + i / 10;
          const f = taylorEvaluate(fn, x);
          if (Number.isNaN(f)) continue;
          lagrangeBounds(fn, a, x, 20, bounds, 1, 0);
          for (let n = 0; n <= 20; n++) {
            const b = bounds[n]!;
            expect(b, `${fn} a = ${a} x = ${x} n = ${n}`).toBeGreaterThanOrEqual(0);
            if (!Number.isFinite(b)) continue;
            let terms = 0;
            for (let k = 0; k <= n; k++) terms += Math.abs(coeffs[k]! * (x - a) ** k);
            // Slack for the rounding of f, of the sum and of the bound itself.
            const slack = 1e-14 * Math.max(1, Math.abs(f), terms);
            const err = Math.abs(f - taylorValue(coeffs, a, x, n));
            expect(err, `${fn} a = ${a} x = ${x} n = ${n}`).toBeLessThanOrEqual(b * (1 + 1e-12) + slack);
            checked++;
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(10_000);
  });

  it("is infinite where the segment from a to x reaches the singularity, finite elsewhere", () => {
    const out = new Float64Array(3);
    const at = (fn: TaylorFunction, a: number, x: number) => {
      lagrangeBounds(fn, a, x, 2, out, 1, 0);
      return Array.from(out);
    };
    expect(at("ln1p", 0, -1)).toEqual([Infinity, Infinity, Infinity]);
    expect(at("sqrt1p", 0.5, -1.2)).toEqual([Infinity, Infinity, Infinity]);
    expect(at("geometric", -0.5, 1)).toEqual([Infinity, Infinity, Infinity]);
    for (const fn of ["sin", "exp", "atan", "ln1p", "geometric", "sqrt1p"] as const) expect(at(fn, 0, 0.5).every(Number.isFinite), fn).toBe(true);
    // At the center itself the bound is 0, and so is the error.
    expect(at("atan", 0.3, 0.3)).toEqual([0, 0, 0]);
  });

  it("is tight for the alternating series of ln(1 + x): within a factor 2 of the error at x = 1/2", () => {
    const coeffs = taylorCoefficients("ln1p", 0, 20);
    const out = new Float64Array(21);
    lagrangeBounds("ln1p", 0, 0.5, 20, out, 1, 0);
    for (const n of [5, 10, 20]) {
      const err = Math.abs(Math.log1p(0.5) - taylorValue(coeffs, 0, 0.5, n));
      expect(out[n]! / err, `n = ${n}`).toBeGreaterThan(1);
      expect(out[n]! / err, `n = ${n}`).toBeLessThan(2);
    }
  });
});

describe("taylor: timeline", () => {
  it("starts at T_0, ends at the full order, never goes back, and holds each whole order for half its share", () => {
    for (const [order, frames] of [[15, 800], [20, 1050], [3, 200], [1, 7], [20, 21]] as const) {
      expect(orderAt(0, frames, order)).toBe(0);
      expect(orderAt(frames, frames, order)).toBe(order);
      let prev = -1;
      let held = 0;
      for (let k = 0; k <= frames; k++) {
        const s = orderAt(k, frames, order);
        expect(s, `order ${order}, frame ${k}`).toBeGreaterThanOrEqual(prev);
        expect(s).toBeGreaterThanOrEqual(0);
        expect(s).toBeLessThanOrEqual(order);
        if (Number.isInteger(s)) held++;
        prev = s;
      }
      // Each order is whole for at least the first half of its frames.
      expect(held, `order ${order}`).toBeGreaterThanOrEqual(Math.floor(frames / 2));
    }
    expect(orderAt(10, 100, 0)).toBe(0);
    expect(orderAt(0, 0, 7)).toBe(7);
  });

  it("puts the order shown at each frame in a 1-wide timeline, and keeps the config as given", () => {
    const c = configFor(taylor, "log");
    const run = taylor.simulate(c);
    expect(run.dim).toBe(1);
    expect(run.frameCount).toBe(c.frames + 1);
    expect(run.config).toBe(c);
    expect(run.config.initial).toEqual([[]]);
    expect(Array.from(run.timeline[0]!)).toEqual(Array.from({ length: c.frames + 1 }, (_, k) => orderAt(k, c.frames, 20)));
    // One second per order at 50 frames a second.
    expect(c.frames).toBe(50 * 21);
  });

  it("samples f, every partial sum and its bound on the scene grid exactly as the public functions do", () => {
    for (const fn of TAYLOR_FUNCTIONS) {
      const run = taylor.simulate(config({ params: { fn, center: 0.3, order: 6 }, frames: 70 }));
      const { scene } = run;
      const samples = scene.xs.length;
      expect(scene.partial.length).toBe(7 * samples);
      expect(scene.bound.length).toBe(7 * samples);
      expect(scene.radius).toBe(taylorRadius(fn, 0.3));
      const out = new Float64Array(7);
      for (const i of [0, 97, 240, samples - 1]) {
        const x = scene.xs[i]!;
        expect(Object.is(scene.fx[i], taylorEvaluate(fn, x))).toBe(true);
        lagrangeBounds(fn, 0.3, x, 6, out, 1, 0);
        for (let n = 0; n <= 6; n++) {
          expect(scene.partial[n * samples + i], `${fn} n = ${n} i = ${i}`).toBe(taylorValue(scene.coefficients, 0.3, x, n));
          expect(scene.bound[n * samples + i]).toBe(out[n]);
        }
      }
      expect(scene.xs[0]).toBe(scene.window.x0);
      expect(scene.xs[samples - 1]).toBe(scene.window.x1);
    }
  });

  it("is deterministic: the same config gives the same timeline and scene", () => {
    const c = configFor(taylor, "arctan");
    const a = taylor.simulate(c);
    const b = taylor.simulate(c);
    expect(timelineDigest(a)).toBe(timelineDigest(b));
    expect(a.scene).toEqual(b.scene);
  });
});

describe("taylor: drawing", () => {
  const drawAt = (run: TRun, k: number, view: View = STANDARD_VIEW) => {
    const ctx = new RecordingCtx();
    taylor.draw(ctx, run, k, view, STANDARD_THEME);
    return ctx;
  };
  const texts = (ctx: RecordingCtx) => ctx.calls.filter((c) => c[0] === "fillText").map((c) => c[1]);

  it("draws purely and honours its layers", () => {
    const run = taylor.simulate(configFor(taylor, "log"));
    const before = timelineDigest(run);
    const scene = structuredClone(run.scene);
    const a = drawAt(run, 600);
    expect(drawAt(run, 600).digest()).toBe(a.digest());
    expect(timelineDigest(run)).toBe(before);
    expect(run.scene).toEqual(scene);
    for (const layer of ["radius", "bound"]) {
      expect(drawAt(run, 600, { ...STANDARD_VIEW, layers: { [layer]: false } }).calls.length, layer).toBeLessThan(a.calls.length);
    }
  });

  it("draws the Lagrange bound only while a whole order is held", () => {
    const run = taylor.simulate(configFor(taylor, "log"));
    const frames = run.config.frames;
    // Frame 600 of 1050: share 12 of 21 starts at frame 600, a hold. Frame 590 is late in share 11: growing in.
    expect(Number.isInteger(orderAt(600, frames, 20))).toBe(true);
    expect(Number.isInteger(orderAt(590, frames, 20))).toBe(false);
    const dashed = (ctx: RecordingCtx) => ctx.calls.filter((c) => c[0] === "setLineDash" && (c[1] as number[]).length > 0).length;
    // The label's sample dash is always there; the curve's dash only during holds.
    expect(dashed(drawAt(run, 600))).toBeGreaterThan(dashed(drawAt(run, 590)));
  });

  it("writes the readout and the note, in English by default and in the view's language when given", () => {
    const log = taylor.simulate(configFor(taylor, "log"));
    // The note may break into lines; joined, they read as one sentence.
    const note = (ctx: RecordingCtx) => ctx.calls.filter((c) => c[0] === "fillText" && c[2] === taylorLayout(STANDARD_VIEW.width, STANDARD_VIEW.height).note.x && !String(c[1]).startsWith("R = ")).map((c) => c[1]).join(" ");
    expect(note(drawAt(log, 0))).toBe("nearest singularity: −1");
    expect(note(drawAt(log, 0, { ...STANDARD_VIEW, text: { nearest: "singularidad más cercana" } }))).toBe("singularidad más cercana: −1");
    expect(note(drawAt(taylor.simulate(configFor(taylor, "sine")), 0))).toBe("no singularity: converges everywhere");
    const en = texts(drawAt(log, log.config.frames));
    expect(en).toEqual(expect.arrayContaining(["n = 20", "a = 0.00", "f(x) = ln(1 + x)", "R = 1.00", "Lagrange bound", "−1"]));
    const es = texts(
      drawAt(log, 0, { ...STANDARD_VIEW, number: { decimal: ",", digits: 2 }, text: { fn_ln1p: "ln(1 + x)", nearest: "singularidad más cercana", bound: "cota de Lagrange" } }),
    );
    expect(es).toEqual(expect.arrayContaining(["n = 0", "a = 0,00", "R = 1,00", "cota de Lagrange"]));

    const atan = taylor.simulate(configFor(taylor, "arctan"));
    expect(note(drawAt(atan, 0))).toBe("nearest singularity: ±i");
    expect(texts(drawAt(atan, 0))).toEqual(expect.arrayContaining(["f(x) = arctan x", "i", "−i"]));
    const sine = taylor.simulate(configFor(taylor, "sine"));
    expect(texts(drawAt(sine, 0))).toEqual(expect.arrayContaining(["f(x) = sin x", "R = ∞"]));
    expect(texts(drawAt(sine, 0, { ...STANDARD_VIEW, text: { fn_sin: "sen x" } }))).toContain("f(x) = sen x");
  });

  it("names the nearest singularity: −1 for ln, 1 for 1/(1 − x), one of ±i for arctan, none for sin", () => {
    const scene = (fn: TaylorFunction, center = 0.5) => taylor.simulate(config({ params: { fn, center, order: 3 }, frames: 40 })).scene;
    expect(nearestSingularity(scene("ln1p"))).toEqual({ re: -1, im: 0 });
    expect(nearestSingularity(scene("geometric"))).toEqual({ re: 1, im: 0 });
    expect(nearestSingularity(scene("atan"))?.re).toBe(0);
    expect(nearestSingularity(scene("sin"))).toBeNull();
    expect(scene("atan", 0.5).radius).toBeCloseTo(Math.sqrt(1.25), 15);
  });

  it("keeps every drawn coordinate finite, even where T_n is huge outside the radius", () => {
    for (const name of Object.keys(taylor.presets)) {
      const run = taylor.simulate(configFor(taylor, name));
      for (const k of [0, Math.floor(run.config.frames / 3), run.config.frames]) {
        for (const call of drawAt(run, k).calls) {
          for (const v of call.slice(1)) if (typeof v === "number") expect(Number.isFinite(v), `${name} frame ${k}: ${String(call[0])}`).toBe(true);
        }
      }
    }
    const worst = taylor.simulate(config({ params: { fn: "geometric", center: 0.9, order: 20 }, frames: 1050 }));
    for (const call of drawAt(worst, 1050).calls) for (const v of call.slice(1)) if (typeof v === "number") expect(Number.isFinite(v)).toBe(true);
  });

  it("wraps the note by character count to the width it has, in English and Spanish, on every layout", () => {
    expect(wrapWords("nearest singularity: ±i", 12)).toEqual(["nearest", "singularity:", "±i"]);
    expect(wrapWords("nearest singularity: −1", 80)).toEqual(["nearest singularity: −1"]);
    expect(wrapWords("supercalifragilistic x", 5)).toEqual(["supercalifragilistic", "x"]);
    const spanish = { nearest: "singularidad más cercana", entire: "sin singularidades: converge en todo x" };
    for (const [w, h] of [[360, 480], [636, 477], [1086, 611], [800, 450], [1920, 1080]] as const) {
      const note = taylorLayout(w, h).note;
      for (const name of Object.keys(taylor.presets)) {
        const run = taylor.simulate(configFor(taylor, name));
        for (const text of [{}, spanish]) {
          const lines = drawAt(run, run.config.frames, { ...STANDARD_VIEW, width: w, height: h, text }).calls.filter((c) => c[0] === "fillText" && c[2] === note.x);
          expect(lines.length, `${w}×${h} ${name}`).toBeGreaterThanOrEqual(1);
          for (const c of lines) {
            // 12 px sans at 0.6 em a character; the radius line is 13 px mono, 0.6 em too.
            const em = String(c[1]).startsWith("R = ") ? 13 : 12;
            expect((c[1] as string).length * 0.6 * em, `${w}×${h} ${name}: "${String(c[1])}"`).toBeLessThanOrEqual(note.width);
            expect(c[3] as number).toBeLessThanOrEqual(note.y + note.height);
          }
        }
      }
    }
  });

  it("lays out five panels inside the view without overlap, in portrait and landscape", () => {
    for (const [w, h] of [[360, 480], [360, 640], [1080, 1920], [800, 450], [1920, 1080]] as const) {
      const lay = taylorLayout(w, h);
      expect(lay.landscape).toBe(w > 1.25 * h);
      const rects = [lay.main, lay.legend, lay.error, lay.plane, lay.note];
      for (const r of rects) {
        expect(r.width).toBeGreaterThanOrEqual(16);
        expect(r.height).toBeGreaterThanOrEqual(16);
        expect(r.x >= 0 && r.y >= 0 && r.x + r.width <= w && r.y + r.height <= h, `${w}×${h}`).toBe(true);
      }
      expect(lay.plane.width).toBe(lay.plane.height);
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
});

describe("taylor: contract", () => {
  it("describes each preset: function, radius, interval and the error halfway to the edge", () => {
    const d = (name: string, decimal: "." | "," = ".") => taylor.describe!(taylor.simulate(configFor(taylor, name)), { decimal, digits: 2 });
    expect(d("sine")).toMatchObject({ fn: "sin", order: "15", center: "0.00", finite: "no", radius: "", from: "", to: "", point: "1.00" });
    expect(d("log")).toMatchObject({ fn: "ln1p", order: "20", finite: "yes", radius: "1.00", from: "−1.00", to: "1.00", point: "0.50" });
    expect(d("arctan")).toMatchObject({ fn: "atan", order: "20", finite: "yes", radius: "1.00", point: "0.50" });
    expect(d("log", ",")).toMatchObject({ radius: "1,00", point: "0,50" });
    // |ln 1.5 − T_20(0.5)| ≈ 0.5²¹/21/1.5 ≈ 3e-8, written in scientific notation.
    const err = Math.abs(Math.log1p(0.5) - taylorValue(taylorCoefficients("ln1p", 0, 20), 0, 0.5, 20));
    expect(err).toBeGreaterThan(1e-8);
    expect(err).toBeLessThan(1e-7);
    expect(d("log")["error"]).toMatch(/^\d\.\d×10⁻⁸$/);
    // sin x at x = 1, order 15: 1/17! − 1/19! + … = 2.8×10⁻¹⁵, near the rounding of sin 1 itself (1.1×10⁻¹⁶),
    // which f − T_15 in doubles would mix in. The tail sum keeps both digits.
    expect(d("sine")["error"]).toBe("2.8×10⁻¹⁵");
  });

  it("puts the probe halfway to the edge of convergence, or 1 from the center when there is no edge", () => {
    const scene = (fn: TaylorFunction, center: number) => taylor.simulate(config({ params: { fn, center, order: 2 }, frames: 30 })).scene;
    expect(probePoint(scene("ln1p", 0.5))).toBe(0.5 + 1.5 / 2);
    expect(probePoint(scene("exp", -0.5))).toBe(0.5);
  });

  it("accepts every preset and rejects bad parameters or an initial state", () => {
    for (const name of Object.keys(taylor.presets)) expect(() => configFor(taylor, name)).not.toThrow();
    for (const params of [
      { fn: "tan", center: 0, order: 3 },
      { fn: "sin", center: 1, order: 3 },
      { fn: "sin", center: -0.95, order: 3 },
      { fn: "sin", center: 0, order: 21 },
      { fn: "sin", center: 0, order: 2.5 },
      { fn: "sin", center: 0, order: -1 },
      { fn: "sin", center: 0, order: 3, extra: 1 },
    ]) {
      expect(() => config({ params: params as unknown as TaylorParams }), JSON.stringify(params)).toThrow(RunConfigError);
    }
    expect(() => config({ initial: [[0.5]] })).toThrow(RunConfigError);
    expect(() => config({ initial: [[], []] })).toThrow(RunConfigError);
    expect(() => config({ frames: 3001 })).toThrow(RunConfigError);
  });
});
