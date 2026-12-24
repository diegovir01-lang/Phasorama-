import { dmath, type Window2D } from "@phasorama/sim-core";
import { z } from "zod";

/**
 * Riemann sums and numerical integration. [a, b] is cut into n strips of width h = (b − a)/n, and each rule
 * replaces f on a strip by something it can integrate exactly: a constant (left, right, midpoint), the chord
 * (trapezoid) or the parabola through both ends and the middle (Simpson). Everything here is arithmetic and
 * dmath, so the same parameters give the same bits on every engine.
 */
export const FUNCTIONS = ["square", "sine", "cubic", "gauss", "force", "sqrt"] as const;
export type RiemannFunction = (typeof FUNCTIONS)[number];
export const RULES = ["left", "right", "midpoint", "trapezoid", "simpson"] as const;
export type Rule = (typeof RULES)[number];
export const MAX_N = 64;

export const schema = z.strictObject({
  fn: z.enum(FUNCTIONS),
  rule: z.enum(RULES),
  n: z.number().int().min(1).max(MAX_N).meta({ step: 1 }),
});
export type RiemannParams = z.infer<typeof schema>;

export interface FunctionDef {
  a: number;
  b: number;
  /** ∫ₐᵇ f(x) dx, from SymPy (science/fixtures/riemann.json checks every digit). */
  exact: number;
}

/**
 * Each function on its own interval. x² on [0, 2]: the classic, with sums in closed form. sin x on [0, π]:
 * f(a) = f(b), so the left and right sums lose their leading error. x³ − 3x on [0, 2]: area below the axis
 * counts as negative. e^(−x²) on [0, 2]: no antiderivative in elementary functions. 4/x² on [1, 4]: a force
 * whose work is the area. √x on [0, 1]: f′ is infinite at 0, and the rules converge more slowly than promised.
 */
export const DEFS: Record<RiemannFunction, FunctionDef> = {
  square: { a: 0, b: 2, exact: 8 / 3 },
  sine: { a: 0, b: Math.PI, exact: 2 },
  cubic: { a: 0, b: 2, exact: -2 },
  // (√π / 2) erf 2, rounded to the nearest double.
  gauss: { a: 0, b: 2, exact: 0.8820813907624216 },
  force: { a: 1, b: 4, exact: 3 },
  sqrt: { a: 0, b: 1, exact: 2 / 3 },
};

export function evaluate(fn: RiemannFunction, x: number): number {
  switch (fn) {
    case "square":
      return x * x;
    case "sine":
      return dmath.sin(x);
    case "cubic":
      return x * x * x - 3 * x;
    case "gauss":
      return dmath.exp(-x * x);
    case "force":
      return 4 / (x * x);
    case "sqrt":
      return Math.sqrt(x);
  }
}

/** f′(x), for the leading term of the midpoint and trapezoid errors; Infinity where it is infinite (√x at 0). */
export function derivative(fn: RiemannFunction, x: number): number {
  switch (fn) {
    case "square":
      return 2 * x;
    case "sine":
      return dmath.cos(x);
    case "cubic":
      return 3 * x * x - 3;
    case "gauss":
      return -2 * x * dmath.exp(-x * x);
    case "force":
      return -8 / (x * x * x);
    case "sqrt":
      return x > 0 ? 0.5 / Math.sqrt(x) : Infinity;
  }
}

/** f‴(x), for the leading term of Simpson's error; Infinity where it is infinite. */
export function thirdDerivative(fn: RiemannFunction, x: number): number {
  switch (fn) {
    case "square":
      return 0;
    case "sine":
      return -dmath.cos(x);
    case "cubic":
      return 6;
    case "gauss":
      return (12 * x - 8 * x * x * x) * dmath.exp(-x * x);
    case "force":
      return -96 / (x * x * x * x * x);
    case "sqrt":
      return x > 0 ? 0.375 / (x * x * Math.sqrt(x)) : Infinity;
  }
}

/** The i-th of the n + 1 nodes, computed so that node 0 is a and node n is b exactly. */
export function node(fn: RiemannFunction, n: number, i: number): number {
  const { a, b } = DEFS[fn];
  return a + (i * (b - a)) / n;
}

/** The middle of strip i. */
export function middle(fn: RiemannFunction, n: number, i: number): number {
  const { a, b } = DEFS[fn];
  return a + ((2 * i + 1) * (b - a)) / (2 * n);
}

/**
 * The height a rule gives strip i: its area divided by h. For Simpson, the mean of the parabola through the
 * strip's ends and middle, (f_left + 4 f_middle + f_right)/6.
 */
export function stripHeight(fn: RiemannFunction, rule: Rule, n: number, i: number): number {
  switch (rule) {
    case "left":
      return evaluate(fn, node(fn, n, i));
    case "right":
      return evaluate(fn, node(fn, n, i + 1));
    case "midpoint":
      return evaluate(fn, middle(fn, n, i));
    case "trapezoid":
      return (evaluate(fn, node(fn, n, i)) + evaluate(fn, node(fn, n, i + 1))) / 2;
    case "simpson":
      return (evaluate(fn, node(fn, n, i)) + 4 * evaluate(fn, middle(fn, n, i)) + evaluate(fn, node(fn, n, i + 1))) / 6;
  }
}

/** The rule's sum with n strips: h times the heights, added from left to right. */
export function ruleSum(fn: RiemannFunction, rule: Rule, n: number): number {
  const { a, b } = DEFS[fn];
  let heights = 0;
  for (let i = 0; i < n; i++) heights += stripHeight(fn, rule, n, i);
  return ((b - a) / n) * heights;
}

/** How many times the rule evaluates f with n strips (shared ends counted once). */
export function evaluations(rule: Rule, n: number): number {
  return rule === "trapezoid" ? n + 1 : rule === "simpson" ? 2 * n + 1 : n;
}

/** The order p of each rule for a smooth f: doubling n divides the error by about 2^p. */
export const ORDER: Record<Rule, number> = { left: 1, right: 1, midpoint: 2, trapezoid: 2, simpson: 4 };

/**
 * The leading term of the error I − S_n for a smooth f, with h = (b − a)/n:
 * left (h/2)(f(b) − f(a)), right −(h/2)(f(b) − f(a)), midpoint (h²/24)(f′(b) − f′(a)),
 * trapezoid −(h²/12)(f′(b) − f′(a)), Simpson −(h⁴/2880)(f‴(b) − f‴(a)). NaN where a derivative is infinite.
 */
export function leadingError(fn: RiemannFunction, rule: Rule, n: number): number {
  const { a, b } = DEFS[fn];
  const h = (b - a) / n;
  let e: number;
  switch (rule) {
    case "left":
      e = (h / 2) * (evaluate(fn, b) - evaluate(fn, a));
      break;
    case "right":
      e = -(h / 2) * (evaluate(fn, b) - evaluate(fn, a));
      break;
    case "midpoint":
      e = ((h * h) / 24) * (derivative(fn, b) - derivative(fn, a));
      break;
    case "trapezoid":
      e = -((h * h) / 12) * (derivative(fn, b) - derivative(fn, a));
      break;
    case "simpson":
      e = -((h * h * h * h) / 2880) * (thirdDerivative(fn, b) - thirdDerivative(fn, a));
      break;
  }
  return Number.isFinite(e) ? e : Number.NaN;
}

/** The n of the error table: 1, 2, 4, …, 256. */
export const TABLE_N = [1, 2, 4, 8, 16, 32, 64, 128, 256] as const;

/** An error this small, relative to the integral, is rounding: the rule is exact for this f. */
export const ROUNDING = 1e-13;
export const isRounding = (error: number, exact: number) => Math.abs(error) <= ROUNDING * Math.max(1, Math.abs(exact));

/**
 * The strip counts the run shows, doubling from 1 up to the chosen n: 1, 2, 4, 8, 16 for n = 16; 1, 2, 4, 8, 10
 * for n = 10.
 */
export function stagesFor(n: number): number[] {
  const out: number[] = [];
  for (let m = 1; m < n; m *= 2) out.push(m);
  out.push(n);
  return out;
}

/** Every run lasts 8 s at 50 frames a second, whatever n is, so a changed n keeps the run's length. */
export const FRAMES = 400;

/**
 * The stage shown at frame k of `frames`: the run is cut into stageCount + 1 equal shares, one per stage and one
 * more on the last, so the chosen n always ends the run (50 frames a stage for n = 64, 200 for n = 1).
 */
export const stageAt = (k: number, stageCount: number, frames: number) =>
  Math.max(0, Math.min(stageCount - 1, Math.floor((k * (stageCount + 1)) / (frames + 1))));

/** Points on which the drawing samples f. */
export const SAMPLES = 241;

export interface RiemannScene {
  fn: RiemannFunction;
  rule: Rule;
  n: number;
  a: number;
  b: number;
  exact: number;
  window: Window2D;
  /** SAMPLES points from a to b, and f on them. */
  xs: Float64Array;
  fx: Float64Array;
  /** Whether f is negative somewhere on [a, b], so the drawing explains strips that subtract. */
  negative: boolean;
  stages: number[];
  /** The rule's sum for each stage. */
  sums: number[];
  /** For each rule, I − S_n for n in TABLE_N. */
  errors: Record<Rule, Float64Array>;
}

export function sceneFor(p: RiemannParams): RiemannScene {
  const { a, b, exact } = DEFS[p.fn];
  const xs = new Float64Array(SAMPLES);
  const fx = new Float64Array(SAMPLES);
  let lo = 0;
  let hi = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const x = a + (i * (b - a)) / (SAMPLES - 1);
    xs[i] = x;
    fx[i] = evaluate(p.fn, x);
    lo = Math.min(lo, fx[i]!);
    hi = Math.max(hi, fx[i]!);
  }
  const span = hi - lo;
  const errors = {} as Record<Rule, Float64Array>;
  for (const rule of RULES) errors[rule] = Float64Array.from(TABLE_N, (m) => exact - ruleSum(p.fn, rule, m));
  const stages = stagesFor(p.n);
  return {
    fn: p.fn,
    rule: p.rule,
    n: p.n,
    a,
    b,
    exact,
    window: { x0: a - 0.08 * (b - a), x1: b + 0.08 * (b - a), y0: lo - 0.1 * span, y1: hi + 0.14 * span },
    xs,
    fx,
    negative: lo < 0,
    stages,
    sums: stages.map((m) => ruleSum(p.fn, p.rule, m)),
    errors,
  };
}

/**
 * The order measured from two runs: p = log₂(E_n / E_2n). NaN when either error is rounding or they have
 * opposite signs (no single power describes them).
 */
export function measuredOrder(fn: RiemannFunction, rule: Rule, n: number): number {
  const { exact } = DEFS[fn];
  const e1 = exact - ruleSum(fn, rule, n);
  const e2 = exact - ruleSum(fn, rule, 2 * n);
  if (isRounding(e1, exact) || isRounding(e2, exact) || e1 * e2 <= 0) return Number.NaN;
  return dmath.ln(e1 / e2) / Math.LN2;
}
