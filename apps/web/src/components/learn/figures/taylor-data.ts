import { lagrangeBounds, taylorCoefficients, taylorEvaluate, taylorRadius, taylorSingularities, taylorTruncationError, taylorValue, type TaylorFunction } from "@phasorama/sims";

/**
 * The numbers behind the Taylor unit's figures (ADR-033), computed with the unit's own model: its coefficients,
 * its polynomials, its truncation errors and its Lagrange bounds, the same functions the simulation and the
 * lessons' numbers use. A test checks each against the equations the lessons print.
 */

/** Tₙ(x) of `fn` about `a`. */
export const polynomial = (fn: TaylorFunction, a: number, n: number) => {
  const c = taylorCoefficients(fn, a, n);
  return (x: number) => taylorValue(c, a, x, n);
};

/** The Lagrange bound on |f(x) − Tₙ(x)| for n = 0 … order. */
export function bounds(fn: TaylorFunction, a: number, x: number, order: number): Float64Array {
  const out = new Float64Array(order + 1);
  lagrangeBounds(fn, a, x, order, out, 1, 0);
  return out;
}

/** Lesson 1: sin x and its tangent line y = x seen through windows ±w, each a quarter of the one before. */
export function tangentZoom(widths: readonly number[] = [2, 0.5, 0.125]) {
  return widths.map((w) => {
    const gap = taylorTruncationError("sin", 0, w, 1);
    return { w, gap, relative: gap / (2 * w) };
  });
}

/** Lesson 1: eˣ about 0 and its polynomials of order 0, 1 and 2, which match one more derivative each. */
export const MATCH = { fn: "exp" as const, a: 0, x: [-2.2, 1.7] as const, orders: [0, 1, 2] as const };

/**
 * Lesson 1: the j-th derivative of (x − a)^k is k!/(k − j)! (x − a)^(k − j) for j ≤ k and 0 after; at x = a only
 * j = k leaves a number, k!.
 */
export function powerDerivative(k: number, j: number): { coefficient: number; power: number } {
  if (j > k) return { coefficient: 0, power: 0 };
  let coefficient = 1;
  for (let i = 0; i < j; i++) coefficient *= k - i;
  return { coefficient, power: k - j };
}

/** Lesson 1: |sin x − Tₙ(x)| at x = 1/2 for the odd orders, and the correct digits each term adds. */
export function digitsPerTerm(x = 0.5, orders: readonly number[] = [1, 3, 5, 7, 9]) {
  const errors = orders.map((n) => taylorTruncationError("sin", 0, x, n));
  const digits = errors.map((e) => -Math.log10(e));
  return { orders, errors, digits, gains: digits.slice(1).map((d, i) => d - digits[i]!) };
}

/**
 * Lesson 2: Lagrange's ξ for eˣ about 0 at x, order n. R_n(x) = ∫ f^(n+1)(t) w(t) dt with the weight
 * w(t) = (x − t)^n/n!, whose integral is x^(n+1)/(n+1)!; so f^(n+1)(ξ) = R_n/∫w is the weighted mean of
 * f^(n+1) = eᵗ, and ξ its logarithm.
 */
export function remainderXi(x = 1, n = 2) {
  const remainder = taylorTruncationError("exp", 0, x, n);
  let weightArea = 1;
  for (let k = 1; k <= n + 1; k++) weightArea *= x / k;
  const mean = remainder / weightArea;
  let factorial = 1;
  for (let k = 2; k <= n; k++) factorial *= k;
  return { x, n, remainder, weightArea, mean, xi: Math.log(mean), weight: (t: number) => (x - t) ** n / factorial };
}

/** Lesson 2: the signed error of eˣ's T₂ about 0, and Lagrange's bound around it, M = max eᵗ between 0 and x. */
export function lagrangeBand(order = 2, from = -1.5, to = 1.5, count = 120) {
  const t = polynomial("exp", 0, order);
  return Array.from({ length: count + 1 }, (_, i) => {
    const x = from + ((to - from) * i) / count;
    return { x, error: Math.exp(x) - t(x), bound: bounds("exp", 0, x, order)[order]! };
  });
}

/** Lesson 2: x − x³/6 against sin x: its true error, and Lagrange's bound read as T₃ and as T₄. */
export function boundVsError(from = 0.04, to = 1.5, count = 120) {
  return Array.from({ length: count + 1 }, (_, i) => {
    const x = from + ((to - from) * i) / count;
    const b = bounds("sin", 0, x, 4);
    return { x, error: taylorTruncationError("sin", 0, x, 3), asT3: b[3]!, asT4: b[4]! };
  });
}

/** Lesson 2: ln 1.5 by T_n(1/2): Lagrange's bound and the true error for each order, and the first order below `target`. */
export function lnSteps(target: number, order = 19) {
  const b = bounds("ln1p", 0, 0.5, order);
  const rows = Array.from({ length: order + 1 }, (_, n) => ({ n, bound: b[n]!, error: taylorTruncationError("ln1p", 0, 0.5, n) }));
  return { rows, needed: rows.findIndex((r) => r.bound <= target) };
}

/** Lesson 3: the size of the k-th term of ln(1 + x)'s series about 0, |c_k xᵏ| = |x|ᵏ/k, for k = 1 … count. */
export function termSizes(x: number, count = 40) {
  const c = taylorCoefficients("ln1p", 0, count);
  return Array.from({ length: count }, (_, i) => ({ k: i + 1, size: Math.abs(c[i + 1]! * x ** (i + 1)) }));
}

/** Lesson 3: the partial sums Sₙ of ln(1 + x)'s series about 0 at x, for N = 1 … count. */
export function partialSums(x: number, count = 40) {
  const c = taylorCoefficients("ln1p", 0, count);
  return Array.from({ length: count }, (_, i) => ({ n: i + 1, sum: taylorValue(c, 0, x, i + 1) }));
}

/** Lesson 3: the singularities of arctan, and the radius of its series about 0. */
export const atanPoles = () => ({ poles: taylorSingularities("atan"), radius: taylorRadius("atan", 0) });

/** Lesson 3: from one center, the distance to each function's nearest singularity is its radius. */
export function nearestSingularities(a = 0.5) {
  const fns = ["ln1p", "geometric", "atan"] as const;
  return fns.map((fn) => ({ fn, radius: taylorRadius(fn, a), singularities: taylorSingularities(fn) }));
}

/** Lesson 3: ln(1 + x) about 0 at x = −0.6: Lagrange's bound grows with the order while the true error shrinks. */
export function pessimistic(x = -0.6, order = 20) {
  const b = bounds("ln1p", 0, x, order);
  return Array.from({ length: order + 1 }, (_, n) => ({ n, bound: b[n]!, error: taylorTruncationError("ln1p", 0, x, n) }));
}

/** Lesson 3: e^(−1/x²), smooth, with every derivative 0 at 0. */
export const flat = (x: number) => (x === 0 ? 0 : Math.exp(-1 / (x * x)));

/** The cover and lesson 1: sin x about 0. */
export const sine = (x: number) => taylorEvaluate("sin", x);
