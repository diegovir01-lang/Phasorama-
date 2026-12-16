import {
  classifyEquilibrium,
  eigen2,
  integrateTrajectory,
  type Classification,
  type Complex,
  type Derivative,
  type RunConfig,
  type VectorField,
  type Window2D,
} from "@phasorama/sim-core";
import { z } from "zod";

/** x' = y, y' = μ (1 − x²) y − x. μ = 0 is the harmonic oscillator; μ > 0 has one attracting limit cycle. */
export const schema = z.strictObject({
  mu: z.number().min(0).max(5).meta({ step: 0.05 }),
});
export type VdpParams = z.infer<typeof schema>;

export interface VdpScene {
  /** Default plotting window: covers the limit cycle and every start, symmetric about the origin. */
  window: Window2D;
  equilibrium: { x: number; y: number; eigenvalues: [Complex, Complex]; classification: Classification };
}

export function vectorField(mu: number): VectorField {
  return (y, out) => {
    out[0] = y[1]!;
    out[1] = mu * (1 - y[0]! * y[0]!) * y[1]! - y[0]!;
  };
}

export function derivative(mu: number): Derivative {
  const f = vectorField(mu);
  return (_t, y, out) => f(y, out);
}

const roundUp = (v: number) => Math.ceil(v * 2) / 2;

/**
 * The scene depends only on the config, never on the computed timeline, so `simulate` and a streaming runner
 * share it from the first frame. The window comes from a coarse probe of the limit cycle (from (2, 0), the
 * cycle's x-amplitude for every μ) plus the first turn from each start, padded by 15 % and rounded to halves.
 */
export function sceneFor(config: RunConfig<VdpParams>): VdpScene {
  const { mu } = config.params;
  const probe = integrateTrajectory({ f: derivative(mu), dim: 2, y0: [2, 0], t0: 0, dt: 0.005, substeps: 2, frames: 3000 });
  let mx = 0;
  let my = 0;
  for (let k = 1500; k <= 3000; k++) {
    mx = Math.max(mx, Math.abs(probe[2 * k]!));
    my = Math.max(my, Math.abs(probe[2 * k + 1]!));
  }
  // Each start's first turn too (about 2π): a start outside the cycle swings wider than where it starts.
  for (const [x, y] of config.initial) {
    const turn = integrateTrajectory({ f: derivative(mu), dim: 2, y0: [x!, y!], t0: 0, dt: 0.005, substeps: 2, frames: 630 });
    for (let k = 0; k <= 630; k++) {
      mx = Math.max(mx, Math.abs(turn[2 * k]!));
      my = Math.max(my, Math.abs(turn[2 * k + 1]!));
    }
  }
  const X = roundUp(Math.max(2.5, 1.15 * mx));
  const Y = roundUp(Math.max(2.5, 1.15 * my));
  // Jacobian at the origin, the only equilibrium: [[0, 1], [−1, μ]].
  const eigenvalues = eigen2(0, 1, -1, mu);
  return {
    window: { x0: -X, x1: X, y0: -Y, y1: Y },
    equilibrium: { x: 0, y: 0, eigenvalues, classification: classifyEquilibrium(eigenvalues) },
  };
}

/** What a run says about the oscillation of one trajectory, read off its frames. */
export interface CycleMeasure {
  /** Times of the maxima of x, in order: where y = dx/dt falls through 0. */
  times: number[];
  /** x at each of those maxima. */
  peaks: number[];
  /** The time between the last two maxima; NaN with fewer than two. */
  period: number;
  /** x at the last maximum; NaN with none. */
  amplitude: number;
  /** The last peak minus the one before it: positive while the oscillation grows, negative while it shrinks. */
  change: number;
}

/**
 * The maxima of x(t) of trajectory `traj`. Between two frames the state is interpolated by cubic Hermite
 * polynomials whose end slopes come from the equations themselves (x' = y, y' = μ(1 − x²)y − x), so the time
 * where y falls through 0, and x there, carry an error of order h⁴ in the frame spacing h instead of h².
 */
export function measureCycle(tl: Float64Array, config: RunConfig<VdpParams>): CycleMeasure {
  const { mu } = config.params;
  const h = config.substeps * config.dt;
  const t0 = config.t0 ?? 0;
  const dy = (x: number, y: number) => mu * (1 - x * x) * y - x;
  // The cubic Hermite basis on s ∈ [0, 1].
  const herm = (a: number, da: number, b: number, db: number, s: number) => {
    const s2 = s * s;
    const s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * a + (s3 - 2 * s2 + s) * h * da + (-2 * s3 + 3 * s2) * b + (s3 - s2) * h * db;
  };
  const times: number[] = [];
  const peaks: number[] = [];
  for (let k = 1; k <= config.frames; k++) {
    const xa = tl[2 * (k - 1)]!;
    const ya = tl[2 * k - 1]!;
    const xb = tl[2 * k]!;
    const yb = tl[2 * k + 1]!;
    if (![xa, ya, xb, yb].every(Number.isFinite)) break;
    if (!(ya > 0 && yb <= 0)) continue;
    const da = dy(xa, ya);
    const db = dy(xb, yb);
    // y(0) > 0 ≥ y(1): bisection keeps a sign change inside the bracket; 52 halvings reach double precision.
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 52; i++) {
      const mid = 0.5 * (lo + hi);
      if (herm(ya, da, yb, db, mid) > 0) lo = mid;
      else hi = mid;
    }
    const s = 0.5 * (lo + hi);
    times.push(t0 + (k - 1 + s) * h);
    peaks.push(herm(xa, ya, xb, yb, s));
  }
  const n = times.length;
  return {
    times,
    peaks,
    period: n >= 2 ? times[n - 1]! - times[n - 2]! : NaN,
    amplitude: n >= 1 ? peaks[n - 1]! : NaN,
    change: n >= 2 ? peaks[n - 1]! - peaks[n - 2]! : NaN,
  };
}

/** The period for small μ, from averaging: 2π(1 + μ²/16). Within 1 % of the true period up to μ = 1.5. */
export const smallMuPeriod = (mu: number): number => 2 * Math.PI * (1 + (mu * mu) / 16);

/** The period's leading term for large μ, from the slow drifts along the cubic nullcline: (3 − 2 ln 2)μ. */
export const largeMuPeriod = (mu: number): number => (3 - 2 * Math.LN2) * mu;
