import { dmath } from "@phasorama/sim-core";
import { z } from "zod";

/**
 * The logistic map x ↦ r x (1 − x) (May, 1976): a population counted once per generation, as a fraction of the
 * most the habitat can hold. It uses only +, − and ×, so every engine computes the same orbit to the last bit;
 * the Lyapunov exponent's logarithms come from dmath.
 */
export const schema = z.strictObject({
  r: z.number().min(0).max(4).meta({ step: 0.001 }),
  /** Start B is 10^separation from start A. */
  separation: z.number().int().min(-12).max(-1).meta({ step: 1 }),
});
export type LogisticParams = z.infer<typeof schema>;

/** Iterations to forget the start before the long run is measured (the period, the exponent). */
export const TRANSIENT = 4000;
/** Iterations the Lyapunov exponent is averaged over: a multiple of every period up to 64 and of 3. */
export const LYAPUNOV_N = 24000;
/** The longest period looked for. */
export const MAX_PERIOD = 64;
/** Two points of the settled orbit closer than this count as the same point. */
export const PERIOD_TOL = 1e-9;
/** B counts as separated from A once they differ by this much. */
export const APART = 0.1;

/** The bifurcation diagram: r from 2.5 to 4 in columns, x from 0 to 1 in rows. */
export const BIFURCATION = { r0: 2.5, r1: 4, columns: 300, rows: 200, transient: 1000, samples: 300 } as const;

export const step = (r: number, x: number): number => r * x * (1 - x);
/** f′(x) = r (1 − 2x). */
export const slope = (r: number, x: number): number => r * (1 - 2 * x);

/** Start B: 10^separation above A, or below it when that would leave [0, 1]. */
export function twinStart(x0: number, separation: number): number {
  const delta = dmath.pow(10, separation);
  return x0 + delta <= 1 ? x0 + delta : x0 - delta;
}

export function orbit(r: number, x0: number, count: number): Float64Array {
  const xs = new Float64Array(count + 1);
  xs[0] = x0;
  for (let n = 1; n <= count; n++) xs[n] = step(r, xs[n - 1]!);
  return xs;
}

export interface FixedPoint {
  x: number;
  /** f′(x*): the factor by which a small error is multiplied each generation. */
  multiplier: number;
}

/** 0, with multiplier r, and for r > 1 also 1 − 1/r, with multiplier 2 − r. */
export function fixedPoints(r: number): FixedPoint[] {
  const points: FixedPoint[] = [{ x: 0, multiplier: r }];
  if (r > 1) points.push({ x: 1 - 1 / r, multiplier: 2 - r });
  return points;
}

export interface Cycle2 {
  p: number;
  q: number;
  /** f′(p) f′(q) = 4 + 2r − r². */
  multiplier: number;
}

/** The period-2 orbit, the roots of r²x² − r(r + 1)x + (r + 1) = 0, which exist for r > 3. */
export function cycle2(r: number): Cycle2 | null {
  if (!(r > 3)) return null;
  const root = Math.sqrt((r + 1) * (r - 3));
  return { p: (r + 1 - root) / (2 * r), q: (r + 1 + root) / (2 * r), multiplier: 4 + 2 * r - r * r };
}

/** Where the orbit is after the transient. */
export function settle(r: number, x0: number, n = TRANSIENT): number {
  let x = x0;
  for (let i = 0; i < n; i++) x = step(r, x);
  return x;
}

/** The smallest p ≤ MAX_PERIOD with f^p(x) = x to within PERIOD_TOL, checked twice around; 0 if none. */
export function periodOf(r: number, x: number): number {
  let y = x;
  for (let p = 1; p <= MAX_PERIOD; p++) {
    y = step(r, y);
    if (Math.abs(y - x) < PERIOD_TOL) {
      let z = y;
      for (let i = 0; i < p; i++) z = step(r, z);
      if (Math.abs(z - x) < PERIOD_TOL) return p;
    }
  }
  return 0;
}

/**
 * The Lyapunov exponent λ = (1/N) Σ ln |f′(xₙ)| over LYAPUNOV_N iterations after the transient: below 0 the
 * orbit settles on a cycle, above 0 nearby starts separate exponentially. −∞ when the orbit passes exactly
 * through x = 1/2, where f′ = 0 (a superstable cycle) or when r = 0.
 */
export function lyapunov(r: number, x0: number): number {
  let x = settle(r, x0);
  let total = 0;
  for (let i = 0; i < LYAPUNOV_N; i++) {
    const d = Math.abs(slope(r, x));
    // On x = 1/2 to within rounding, f′ is 0 but for the last bit: a superstable cycle, whose exponent is −∞,
    // not the ln(10⁻¹⁶) that rounding would average in. A wandering orbit comes this close once in 10⁹ steps.
    if (d < 1e-9) return Number.NEGATIVE_INFINITY;
    total += dmath.ln(d);
    x = step(r, x);
  }
  return total / LYAPUNOV_N;
}

/** f^p(x), and its derivatives along the orbit: d/dx, d/dr, d²/dx², d²/dx dr. */
function carried(r: number, x0: number, p: number): [number, number, number, number, number] {
  let x = x0;
  let a = 1;
  let b = 0;
  let c = 0;
  let d = 0;
  for (let i = 0; i < p; i++) {
    const fx = r * (1 - 2 * x);
    const fr = x * (1 - x);
    const fxx = -2 * r;
    const fxr = 1 - 2 * x;
    const a1 = fx * a;
    const b1 = fx * b + fr;
    const c1 = fxx * a * a + fx * c;
    const d1 = (fxx * b + fxr) * a + fx * d;
    a = a1;
    b = b1;
    c = c1;
    d = d1;
    x = step(r, x);
  }
  return [x, a, b, c, d];
}

/** Newton's method on f^p(x) = x and (f^p)′(x) = target, in x and r. */
function solveCycle(p: number, x0: number, r0: number, target: number): number {
  let x = x0;
  let r = r0;
  for (let i = 0; i < 60; i++) {
    const [xp, a, b, c, d] = carried(r, x, p);
    const g = xp - x;
    const h = a - target;
    // [a − 1, b; c, d] [dx; dr] = −[g; h]
    const det = (a - 1) * d - b * c;
    const dx = (-g * d + h * b) / det;
    const dr = (-h * (a - 1) + g * c) / det;
    x += dx;
    r += dr;
    if (Math.abs(dx) + Math.abs(dr) < 1e-15) break;
  }
  return r;
}

/**
 * The period doublings r₁ < r₂ < … : where the orbit of period 2^(k−1) has multiplier −1 and gives way to one
 * of period 2^k. Each is found by Newton's method from a point of the stable orbit just below it, guessed from
 * the two before with Feigenbaum's ratio. Checked against 50-digit mpmath (science/fixtures/logistic-map.json).
 */
export function doublings(count: number): number[] {
  const rs: number[] = [];
  for (let k = 1; k <= count; k++) {
    const guess = k === 1 ? 3 : k === 2 ? 3.45 : rs[k - 2]! + (rs[k - 2]! - rs[k - 3]!) / 4.669;
    const below = k === 1 ? 2.95 : k === 2 ? 3.2 : (rs[k - 2]! + guess) / 2;
    rs.push(solveCycle(2 ** (k - 1), settle(below, 0.5, 20000), guess, -1));
  }
  return rs;
}

/** r₁ … r₇, computed once. */
export const DOUBLINGS: readonly number[] = doublings(7);

/** Aitken's extrapolation of the last three doublings: the accumulation point r∞ ≈ 3.56995. */
export function accumulation(rs: readonly number[]): number {
  const [a, b, c] = rs.slice(-3) as [number, number, number];
  return c - ((c - b) * (c - b)) / (c - b - (b - a));
}

/** The period-3 window opens where f³ touches the diagonal: r = 1 + √8. */
export const ONSET_3 = 1 + Math.sqrt(8);

/** Which rows each column of the bifurcation diagram visits after the transient, starting from x = 1/2. */
export function bifurcationMap(): Uint8Array {
  const { r0, r1, columns, rows, transient, samples } = BIFURCATION;
  const map = new Uint8Array(columns * rows);
  for (let c = 0; c < columns; c++) {
    const r = r0 + ((c + 0.5) * (r1 - r0)) / columns;
    let x = settle(r, 0.5, transient);
    for (let i = 0; i < samples; i++) {
      x = step(r, x);
      const row = Math.min(rows - 1, Math.max(0, Math.floor(x * rows)));
      map[c * rows + row] = 1;
    }
  }
  return map;
}

export interface LogisticScene {
  r: number;
  x0: number;
  /** Start B, 10^separation from A. */
  x0b: number;
  fixed: FixedPoint[];
  cycle2: Cycle2 | null;
  /** The period the orbit settles on, or 0 if none up to MAX_PERIOD is found. */
  period: number;
  lyapunov: number;
  /** Points of the settled orbit: the cycle when there is one, else 200 consecutive points. */
  attractor: number[];
  /** The first n of the run at which A and B differ by APART or more; −1 if they never do. */
  apart: number;
  bifurcation: Uint8Array;
}

export function sceneFor(params: LogisticParams, x0: number, frames: number): LogisticScene {
  const { r, separation } = params;
  const x0b = twinStart(x0, separation);
  let x = settle(r, x0);
  const period = periodOf(r, x);
  const attractor: number[] = [];
  for (let i = 0; i < (period > 0 ? period : 200); i++) {
    attractor.push(x);
    x = step(r, x);
  }
  let a = x0;
  let b = x0b;
  let apart = -1;
  for (let n = 0; n <= frames; n++) {
    if (Math.abs(a - b) >= APART) {
      apart = n;
      break;
    }
    a = step(r, a);
    b = step(r, b);
  }
  return {
    r,
    x0,
    x0b,
    fixed: fixedPoints(r),
    cycle2: cycle2(r),
    period,
    lyapunov: lyapunov(r, x0),
    attractor,
    apart,
    bifurcation: bifurcationMap(),
  };
}
