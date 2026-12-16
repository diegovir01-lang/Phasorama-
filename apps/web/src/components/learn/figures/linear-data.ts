import { flow, type LinearParams } from "@phasorama/sims/linear-plane";

/**
 * The numbers behind the linear-systems figures (ADR-033): every curve is the exact solution e^{At}u₀ that the
 * simulation itself is checked against, so a figure and the lesson's formulas cannot disagree.
 */

export type Vec = readonly [number, number];

/** The matrices the lessons name, by rows. */
export const SPRING: LinearParams = { a: 0, b: 1, c: -4, d: -1 };
export const SADDLE: LinearParams = { a: 1, b: 1, c: 4, d: 1 };
export const NODE: LinearParams = { a: -2, b: 1, c: 2, d: -3 };

/** The drug of lesson 4: rates per hour, blood B and tissue T. */
export const PK = { k12: 0.5, k21: 0.25, k10: 0.3 };
export const PK_MATRIX: LinearParams = {
  a: -(PK.k10 + PK.k12),
  b: PK.k21,
  c: PK.k12,
  d: -PK.k21,
};

export const trace = (p: LinearParams) => p.a + p.d;
export const det = (p: LinearParams) => p.a * p.d - p.b * p.c;

/** u(t) = e^{At}u₀ at one time. */
export function at(p: LinearParams, u0: Vec, t: number): Vec {
  const out = flow(p, t, u0, [0, 0]);
  return [out[0]!, out[1]!];
}

/** u(t) sampled at n + 1 times from t0 to t1 (t0 may be negative: the trajectory before its start). */
export function orbit(
  p: LinearParams,
  u0: Vec,
  t0: number,
  t1: number,
  n = 400,
): { t: number; u: Vec }[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = t0 + ((t1 - t0) * i) / n;
    return { t, u: at(p, u0, t) };
  });
}

/** The parts of a polyline inside a box, each a separate run of points (a trajectory leaving the box and coming back makes two). */
export const clip = (points: readonly Vec[], x: Vec, y: Vec): Vec[][] =>
  clipBy(
    points,
    (q) => q[0] >= x[0] && q[0] <= x[1] && q[1] >= y[0] && q[1] <= y[1],
  );

/**
 * Lesson 1, "time-to-plane": the spring from (2, 0) and four instants on it, the start, the first pass through
 * the rest position (x = 0), the far end of the first swing (y = 0) and the next pass through the rest position.
 */
export function springInstants(): { t: number; u: Vec }[] {
  const zero = (k: 0 | 1, from: number) => {
    // The first sign change of component k after `from`, refined by bisection on the exact solution.
    let hi = from;
    const s0 = Math.sign(at(SPRING, [2, 0], from + 1e-6)[k]);
    while (Math.sign(at(SPRING, [2, 0], hi)[k]) === s0 || hi === from)
      hi += 0.01;
    let lo = hi - 0.01;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (Math.sign(at(SPRING, [2, 0], mid)[k]) === s0) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  const t1 = zero(0, 0);
  const t2 = zero(1, 0.01);
  const t3 = zero(0, t2);
  return [0, t1, t2, t3].map((t) => ({ t, u: at(SPRING, [2, 0], t) }));
}

/**
 * Lesson 2, "fast-slow": the node's followed start (2.4, 0) as c₁e^{−t}v₁ + c₂e^{−4t}v₂, with v₁ = (1, 1) and
 * v₂ = (1, −2). Both eigenvectors have a first component of 1, so x(t) = c₁e^{−t} + c₂e^{−4t}.
 */
export function nodeSplit(start: Vec = [2.4, 0]) {
  const c2 = (start[0] - start[1]) / 3;
  const c1 = start[0] - c2;
  return {
    c1,
    c2,
    slow: (t: number) => c1 * Math.exp(-t),
    fast: (t: number) => c2 * Math.exp(-4 * t),
  };
}

/**
 * Lesson 4, "two-phase": the drug in the blood after an injection of 1 into it, B(t) = c_f e^{λ_f t} + c_s e^{λ_s t},
 * the two eigenvalues of PK_MATRIX and the share of each phase.
 */
export function pkPhases() {
  const tau = trace(PK_MATRIX);
  const delta = det(PK_MATRIX);
  const r = Math.sqrt(tau * tau - 4 * delta);
  const fast = (tau - r) / 2;
  const slow = (tau + r) / 2;
  // B(0) = 1 and Ḃ(0) = a·1 + b·0 = a fix the two amounts.
  const cSlow = (PK_MATRIX.a - fast) / (slow - fast);
  const cFast = 1 - cSlow;
  return {
    fast,
    slow,
    cFast,
    cSlow,
    blood: (t: number) => at(PK_MATRIX, [1, 0], t)[0],
  };
}

/** The real eigenvalues of A with unit eigenvectors, largest first; none for a complex pair, one when repeated. */
export function eigenpairs(p: LinearParams): { lambda: number; v: Vec }[] {
  const tau = trace(p);
  const disc = tau * tau - 4 * det(p);
  if (disc < -1e-12) return [];
  const r = Math.sqrt(Math.max(0, disc));
  const lambdas = r < 1e-12 ? [tau / 2] : [(tau + r) / 2, (tau - r) / 2];
  return lambdas.map((l) => {
    const v: Vec =
      Math.abs(p.b) > 1e-12
        ? [p.b, l - p.a]
        : Math.abs(p.c) > 1e-12
          ? [l - p.d, p.c]
          : Math.abs(p.a - l) < 1e-12
            ? [1, 0]
            : [0, 1];
    const n = Math.hypot(v[0], v[1]);
    return { lambda: l, v: [v[0] / n, v[1] / n] as const };
  });
}

/** The parts of a polyline that satisfy `inside`, each a separate run. */
export function clipBy(
  points: readonly Vec[],
  inside: (q: Vec) => boolean,
): Vec[][] {
  const runs: Vec[][] = [];
  let run: Vec[] = [];
  for (const q of points) {
    if (inside(q)) run.push(q);
    else if (run.length) {
      runs.push(run);
      run = [];
    }
  }
  if (run.length) runs.push(run);
  return runs.filter((r) => r.length > 1);
}
