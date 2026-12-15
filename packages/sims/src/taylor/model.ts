import { dmath } from "@phasorama/sim-core";
import { z } from "zod";

/**
 * Taylor polynomials T_n(x) = Σ_{k≤n} c_k (x − a)^k with c_k = f^(k)(a)/k!, for seven functions. Everything
 * here is arithmetic and dmath, so the same parameters give the same bits on every engine.
 */
export const FUNCTIONS = ["sin", "cos", "exp", "ln1p", "geometric", "atan", "sqrt1p"] as const;
export type TaylorFunction = (typeof FUNCTIONS)[number];
export const MAX_ORDER = 20;

export const schema = z.strictObject({
  fn: z.enum(FUNCTIONS),
  // Every function is defined, and analytic, at every center in this range (ln and √ need a > −1, 1/(1 − x) a < 1).
  center: z.number().min(-0.9).max(0.9).meta({ step: 0.1 }),
  order: z.number().int().min(0).max(MAX_ORDER).meta({ step: 1 }),
});
export type TaylorParams = z.infer<typeof schema>;

export interface Window {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** The plotting window of each function, wide enough to show where its series stops converging. */
export const WINDOWS: Record<TaylorFunction, Window> = {
  sin: { x0: -6.5, x1: 6.5, y0: -2.2, y1: 2.2 },
  cos: { x0: -6.5, x1: 6.5, y0: -2.2, y1: 2.2 },
  exp: { x0: -4, x1: 2.5, y0: -1.5, y1: 10 },
  ln1p: { x0: -1.5, x1: 3, y0: -3, y1: 2 },
  geometric: { x0: -2, x1: 3, y0: -4, y1: 6 },
  atan: { x0: -4, x1: 4, y0: -2.2, y1: 2.2 },
  sqrt1p: { x0: -1.5, x1: 3, y0: -1, y1: 2.5 },
};

/** A point where f stops being analytic: a pole (1/(1 − x)) or a branch point (ln, √, arctan at ±i). */
export interface Singularity {
  re: number;
  im: number;
}

export function singularities(fn: TaylorFunction): Singularity[] {
  switch (fn) {
    case "ln1p":
    case "sqrt1p":
      return [{ re: -1, im: 0 }];
    case "geometric":
      return [{ re: 1, im: 0 }];
    case "atan":
      return [
        { re: 0, im: 1 },
        { re: 0, im: -1 },
      ];
    default:
      return [];
  }
}

/** Radius of convergence: the distance from the center to the nearest singularity; Infinity if there is none. */
export function radius(fn: TaylorFunction, a: number): number {
  let r = Infinity;
  for (const s of singularities(fn)) r = Math.min(r, Math.sqrt((s.re - a) * (s.re - a) + s.im * s.im));
  return r;
}

/** f(x), or NaN outside its domain. */
export function evaluate(fn: TaylorFunction, x: number): number {
  switch (fn) {
    case "sin":
      return dmath.sin(x);
    case "cos":
      return dmath.cos(x);
    case "exp":
      return dmath.exp(x);
    case "ln1p":
      return x > -1 ? dmath.log1p(x) : NaN;
    case "geometric":
      return x !== 1 ? 1 / (1 - x) : NaN;
    case "atan":
      return dmath.atan(x);
    case "sqrt1p":
      return x >= -1 ? Math.sqrt(1 + x) : NaN;
  }
}

/** c_0 … c_order at center a, from closed forms (checked against SymPy in science/fixtures/taylor.json). */
export function coefficients(fn: TaylorFunction, a: number, order: number): Float64Array {
  const c = new Float64Array(order + 1);
  switch (fn) {
    case "sin":
    case "cos": {
      const s = dmath.sin(a);
      const co = dmath.cos(a);
      const cycle = fn === "sin" ? [s, co, -s, -co] : [co, -s, -co, s];
      let invFactorial = 1;
      for (let k = 0; k <= order; k++) {
        if (k > 0) invFactorial /= k;
        c[k] = cycle[k % 4]! * invFactorial;
      }
      return c;
    }
    case "exp": {
      let term = dmath.exp(a);
      for (let k = 0; k <= order; k++) {
        if (k > 0) term /= k;
        c[k] = term;
      }
      return c;
    }
    case "ln1p": {
      // c_k = (−1)^(k+1) / (k (1 + a)^k).
      const b = 1 + a;
      c[0] = dmath.log1p(a);
      let power = 1;
      for (let k = 1; k <= order; k++) {
        power *= b;
        c[k] = (k % 2 === 1 ? 1 : -1) / (k * power);
      }
      return c;
    }
    case "geometric": {
      // c_k = 1 / (1 − a)^(k+1).
      const b = 1 - a;
      let power = b;
      for (let k = 0; k <= order; k++) {
        c[k] = 1 / power;
        power *= b;
      }
      return c;
    }
    case "atan": {
      // arctan' = 1/(1 + x²), whose coefficients about a are g_m = (−1)^(m+1) Im((a + i)^−(m+1)) (partial
      // fractions over ±i), and c_k = g_(k−1)/k. Powers of w = 1/(a + i) = (a − i)/(1 + a²) by complex products.
      c[0] = dmath.atan(a);
      const d = 1 + a * a;
      const wr = a / d;
      const wi = -1 / d;
      let zr = 1;
      let zi = 0;
      for (let k = 1; k <= order; k++) {
        const nr = zr * wr - zi * wi;
        zi = zr * wi + zi * wr;
        zr = nr;
        c[k] = ((k % 2 === 0 ? 1 : -1) * zi) / k;
      }
      return c;
    }
    case "sqrt1p": {
      // c_k = binom(1/2, k) (1 + a)^(1/2 − k).
      const b = 1 + a;
      const root = Math.sqrt(b);
      let binom = 1;
      let power = 1;
      for (let k = 0; k <= order; k++) {
        if (k > 0) {
          binom *= (0.5 - (k - 1)) / k;
          power *= b;
        }
        c[k] = (binom * root) / power;
      }
      return c;
    }
  }
}

/**
 * The Lagrange bound on |f(x) − T_n(x)| for n = 0 … order: max |f^(n+1)| between a and x, times
 * |x − a|^(n+1)/(n+1)!. Infinity where the interval leaves f's domain or crosses its pole.
 * Writes `order + 1` values into `out` at `out[n * stride + offset]`.
 */
export function lagrangeBounds(fn: TaylorFunction, a: number, x: number, order: number, out: Float64Array, stride: number, offset: number): void {
  const h = Math.abs(x - a);
  const lo = Math.min(a, x);
  const hi = Math.max(a, x);
  const put = (n: number, v: number) => {
    out[n * stride + offset] = v;
  };
  switch (fn) {
    case "sin":
    case "cos":
    case "exp": {
      // |f^(m)| ≤ 1 for sin and cos, ≤ e^hi for exp; then h^(n+1)/(n+1)!.
      const m = fn === "exp" ? dmath.exp(hi) : 1;
      let t = m;
      for (let n = 0; n <= order; n++) {
        t = (t * h) / (n + 1);
        put(n, t);
      }
      return;
    }
    case "ln1p": {
      // |f^(m)(ξ)| = (m − 1)!/(1 + ξ)^m, largest at ξ = lo: bound (h/(1 + lo))^(n+1)/(n+1).
      if (lo <= -1) {
        for (let n = 0; n <= order; n++) put(n, Infinity);
        return;
      }
      const q = h / (1 + lo);
      let p = 1;
      for (let n = 0; n <= order; n++) {
        p *= q;
        put(n, p / (n + 1));
      }
      return;
    }
    case "geometric": {
      // |f^(m)(ξ)| = m!/(1 − ξ)^(m+1), largest at ξ = hi: bound h^(n+1)/(1 − hi)^(n+2).
      if (hi >= 1) {
        for (let n = 0; n <= order; n++) put(n, Infinity);
        return;
      }
      const b = 1 - hi;
      const q = h / b;
      let p = 1 / b;
      for (let n = 0; n <= order; n++) {
        p *= q;
        put(n, p);
      }
      return;
    }
    case "atan": {
      // |arctan^(m)(ξ)| = (m − 1)! cos^m θ |sin(m(θ + π/2))| ≤ (m − 1)! (1 + ξ²)^(−m/2) with θ = arctan ξ,
      // largest at the ξ nearest 0: bound (h/√(1 + ξ*²))^(n+1)/(n+1).
      const nearest = lo <= 0 && hi >= 0 ? 0 : lo > 0 ? lo : hi;
      const q = h / Math.sqrt(1 + nearest * nearest);
      let p = 1;
      for (let n = 0; n <= order; n++) {
        p *= q;
        put(n, p / (n + 1));
      }
      return;
    }
    case "sqrt1p": {
      // |f^(m)(ξ)| = m! |binom(1/2, m)| (1 + ξ)^(1/2 − m), largest at ξ = lo:
      // bound |binom(1/2, n+1)| √(1 + lo) (h/(1 + lo))^(n+1).
      if (lo <= -1) {
        for (let n = 0; n <= order; n++) put(n, Infinity);
        return;
      }
      const b = 1 + lo;
      const q = h / b;
      let p = Math.sqrt(b);
      let binom = 1;
      for (let n = 0; n <= order; n++) {
        binom *= (0.5 - n) / (n + 1);
        p *= q;
        put(n, Math.abs(binom) * p);
      }
      return;
    }
  }
}

/** Points per curve. */
export const SAMPLES = 481;
/** Each order is held for the first half of its share of the run, then the next term grows in. */
const HOLD = 0.5;

const smoothstep = (t: number) => t * t * (3 - 2 * t);

/**
 * The order shown at frame k, a real number: the run spends an equal share on each of the orders 0 … order,
 * holding each whole order before the next term grows in, and ends holding the full order. So frame 0 shows
 * T_0 and the last frame T_order.
 */
export function orderAt(k: number, frames: number, order: number): number {
  if (frames <= 0 || order === 0) return order;
  const u = ((order + 1) * k) / frames;
  const j = Math.min(order, Math.floor(u));
  if (j === order) return order;
  const phase = (u - j - HOLD) / (1 - HOLD);
  return j + (phase <= 0 ? 0 : smoothstep(Math.min(1, phase)));
}

export interface TaylorScene {
  fn: TaylorFunction;
  center: number;
  order: number;
  radius: number;
  singularities: Singularity[];
  window: Window;
  coefficients: Float64Array;
  /** SAMPLES points from window.x0 to window.x1. */
  xs: Float64Array;
  /** f at xs; NaN outside the domain. */
  fx: Float64Array;
  /** T_n at xs for n = 0 … order, row n starting at n * SAMPLES. */
  partial: Float64Array;
  /** The Lagrange bound for T_n at xs, rows as in `partial`. */
  bound: Float64Array;
}

export function sceneFor(params: TaylorParams): TaylorScene {
  const { fn, center: a, order } = params;
  const window = WINDOWS[fn];
  const c = coefficients(fn, a, order);
  const xs = new Float64Array(SAMPLES);
  const fx = new Float64Array(SAMPLES);
  const partial = new Float64Array((order + 1) * SAMPLES);
  const bound = new Float64Array((order + 1) * SAMPLES);
  for (let i = 0; i < SAMPLES; i++) {
    const x = window.x0 + ((window.x1 - window.x0) * i) / (SAMPLES - 1);
    xs[i] = x;
    fx[i] = evaluate(fn, x);
    const h = x - a;
    let power = 1;
    let sum = 0;
    for (let n = 0; n <= order; n++) {
      sum += c[n]! * power;
      partial[n * SAMPLES + i] = sum;
      power *= h;
    }
    lagrangeBounds(fn, a, x, order, bound, SAMPLES, i);
  }
  return { fn, center: a, order, radius: radius(fn, a), singularities: singularities(fn), window, coefficients: c, xs, fx, partial, bound };
}

/** T_n(x) by the same summation the scene uses, for any x. */
export function taylorValue(c: Float64Array, a: number, x: number, n: number): number {
  const h = x - a;
  let power = 1;
  let sum = 0;
  for (let k = 0; k <= n; k++) {
    sum += c[k]! * power;
    power *= h;
  }
  return sum;
}

/** Terms of the tail summed by `truncationError`: enough for 10⁻¹⁸ of its first term when |x − a| ≤ R/2. */
const TAIL = 60;

/**
 * |f(x) − T_n(x)|. Up to |x − a| = R/2 (and a little past it, so the probe point at R/2 never depends on
 * rounding; any x for sin, cos and exp) it is the sum of the omitted terms c_(n+1) h^(n+1) + … , not f − T_n:
 * the difference of two nearly equal doubles keeps only its rounding once the error falls near 10⁻¹⁶ of f,
 * while the tail keeps its relative accuracy at any size, and after TAIL terms it is below 10⁻¹⁷ of its first
 * term. Farther out the tail converges too slowly, and past R not at all; there the error is far above rounding
 * (about 10⁻⁸ or more up to order 20), and f − T_n is exact enough. Where f is not defined the result is NaN.
 */
export function truncationError(fn: TaylorFunction, a: number, x: number, n: number): number {
  const h = x - a;
  if (Math.abs(h) > 0.51 * radius(fn, a)) return Math.abs(evaluate(fn, x) - taylorValue(coefficients(fn, a, n), a, x, n));
  const c = coefficients(fn, a, n + TAIL);
  // Smallest terms first, by Horner's rule on the tail: h^(n+1) (c_(n+1) + h (c_(n+2) + …)).
  let sum = 0;
  for (let k = n + TAIL; k > n; k--) sum = sum * h + c[k]!;
  let power = 1;
  for (let k = 0; k <= n; k++) power *= h;
  return Math.abs(sum * power);
}
