import {
  classifyEquilibrium,
  dmath,
  eigen2,
  eigenvector2,
  frameTime,
  type Classification,
  type Complex,
  type Derivative,
  type RunConfig,
  type VectorField,
  type Window2D,
} from "@phasorama/sim-core";
import { z } from "zod";

const entry = z.number().min(-5).max(5).meta({ step: 0.1 });

/** u' = A u with A = [[a, b], [c, d]] and u = (x, y). */
export const schema = z.strictObject({ a: entry, b: entry, c: entry, d: entry });
export type LinearParams = z.infer<typeof schema>;

/**
 * What the origin is, read from the trace τ and the determinant Δ. `node` includes a repeated eigenvalue (the
 * border with spirals); `singular` is Δ = 0, where a whole line (or the whole plane) is at rest.
 */
export type LinearKind = "saddle" | "stable-node" | "unstable-node" | "stable-spiral" | "unstable-spiral" | "center" | "singular";

export interface EigenDirection {
  lambda: number;
  /** Unit vector, first nonzero component positive. */
  v: [number, number];
}

export interface LinearScene {
  /** Square plotting window centered on the origin. */
  window: Window2D;
  trace: number;
  det: number;
  /** τ² − 4Δ: negative means complex eigenvalues. */
  discriminant: number;
  eigenvalues: [Complex, Complex];
  classification: Classification;
  kind: LinearKind;
  /** The two eigenvalues are equal (τ² = 4Δ). */
  repeated: boolean;
  /** A = λI: every direction is an eigenvector, so `directions` is empty. */
  everyDirection: boolean;
  /** Real eigen-directions: two for distinct real eigenvalues, one for a repeated eigenvalue, none for complex ones. */
  directions: EigenDirection[];
  /** Window of the trace–determinant panel: τ symmetric about 0, Δ from below 0 to above the current point. */
  planeWindow: Window2D;
}

export function vectorField(p: LinearParams): VectorField {
  const { a, b, c, d } = p;
  return (u, out) => {
    out[0] = a * u[0]! + b * u[1]!;
    out[1] = c * u[0]! + d * u[1]!;
  };
}

export function derivative(p: LinearParams): Derivative {
  const f = vectorField(p);
  return (_t, u, out) => f(u, out);
}

/** A quantity counts as zero when it is this small relative to the entries' scale (they are multiples of 0.1). */
const TOL = 1e-9;

export function kindOf(trace: number, det: number): { kind: LinearKind; repeated: boolean } {
  const scale = Math.max(1, trace * trace, Math.abs(det));
  const eps = TOL * scale;
  const disc = trace * trace - 4 * det;
  if (det < -eps) return { kind: "saddle", repeated: false };
  if (det <= eps) return { kind: "singular", repeated: Math.abs(trace) <= eps };
  if (Math.abs(trace) <= eps) return { kind: "center", repeated: false };
  const stable = trace < 0;
  if (disc < -eps) return { kind: stable ? "stable-spiral" : "unstable-spiral", repeated: false };
  return { kind: stable ? "stable-node" : "unstable-node", repeated: disc <= eps };
}

/**
 * The exact solution e^{At} u₀. For a 2×2 matrix, Cayley–Hamilton gives e^{At} = e^{ht} [C I + S (A − hI)] with
 * h = τ/2, q = h² − Δ and (C, S) = (cosh st, sinh st / s) for q = s² > 0, (cos st, sin st / s) for q = −s² < 0,
 * and (1, t) for q = 0. The simulation never uses it: it is the theory the simulation is checked against.
 */
export function flow(p: LinearParams, t: number, u0: ArrayLike<number>, out: Float64Array | number[] = new Float64Array(2)): Float64Array | number[] {
  const { a, b, c, d } = p;
  const h = (a + d) / 2;
  const q = h * h - (a * d - b * c);
  let C: number;
  let S: number;
  if (q > 0) {
    const s = Math.sqrt(q);
    C = dmath.cosh(s * t);
    S = dmath.sinh(s * t) / s;
  } else if (q < 0) {
    const s = Math.sqrt(-q);
    C = dmath.cos(s * t);
    S = dmath.sin(s * t) / s;
  } else {
    C = 1;
    S = t;
  }
  const e = dmath.exp(h * t);
  const x = u0[0]!;
  const y = u0[1]!;
  out[0] = e * (C * x + S * ((a - h) * x + b * y));
  out[1] = e * (C * y + S * (c * x + (d - h) * y));
  return out;
}

function directionsOf(p: LinearParams, eigenvalues: [Complex, Complex], repeated: boolean): { directions: EigenDirection[]; everyDirection: boolean } {
  const { a, b, c, d } = p;
  const eps = TOL * Math.max(1, Math.abs(a), Math.abs(b), Math.abs(c), Math.abs(d));
  if (Math.abs(eigenvalues[0].im) > eps) return { directions: [], everyDirection: false };
  if (repeated) {
    const lambda = (a + d) / 2;
    if (Math.abs(b) <= eps && Math.abs(c) <= eps && Math.abs(a - d) <= eps) return { directions: [], everyDirection: true };
    return { directions: [{ lambda, v: eigenvector2(a, b, c, d, lambda) }], everyDirection: false };
  }
  // eigen2 sorts by real part, largest first.
  return { directions: eigenvalues.map((z) => ({ lambda: z.re, v: eigenvector2(a, b, c, d, z.re) })), everyDirection: false };
}

const halfUp = (v: number) => Math.ceil(v * 2) / 2;

/**
 * The window covers every start and, when nothing grows (no eigenvalue with positive real part), the whole of
 * every trajectory, sampled from the exact solution; growing trajectories are let go off the edge. It depends
 * only on the config, never on the computed timeline, so `simulate` and a streaming runner share it.
 */
function windowFor(config: RunConfig<LinearParams>, bounded: boolean): Window2D {
  let m = 0;
  const u = new Float64Array(2);
  for (const start of config.initial) {
    m = Math.max(m, Math.abs(start[0]!), Math.abs(start[1]!));
    if (!bounded) continue;
    for (let k = 0; k <= config.frames; k += 4) {
      flow(config.params, frameTime(config, k) - (config.t0 ?? 0), start, u);
      m = Math.max(m, Math.abs(u[0]!), Math.abs(u[1]!));
    }
  }
  const R = Math.min(20, halfUp(Math.max(2.5, 1.1 * m)));
  return { x0: -R, x1: R, y0: -R, y1: R };
}

function planeWindowFor(trace: number, det: number): Window2D {
  const T = Math.max(4, Math.ceil(1.3 * Math.abs(trace)));
  const top = Math.max(Math.ceil((T * T) / 4), Math.ceil(1.3 * det));
  const bottom = -Math.max(Math.ceil(0.4 * top), Math.ceil(-1.3 * det));
  return { x0: -T, x1: T, y0: bottom, y1: top };
}

export function sceneFor(config: RunConfig<LinearParams>): LinearScene {
  const { a, b, c, d } = config.params;
  const trace = a + d;
  const det = a * d - b * c;
  const eigenvalues = eigen2(a, b, c, d);
  const { kind, repeated } = kindOf(trace, det);
  const { directions, everyDirection } = directionsOf(config.params, eigenvalues, repeated);
  const bounded = Math.max(eigenvalues[0].re, eigenvalues[1].re) <= TOL * Math.max(1, Math.abs(trace), Math.sqrt(Math.abs(det)));
  return {
    window: windowFor(config, bounded),
    trace,
    det,
    discriminant: trace * trace - 4 * det,
    eigenvalues,
    classification: classifyEquilibrium(eigenvalues),
    kind,
    repeated,
    everyDirection,
    directions,
    planeWindow: planeWindowFor(trace, det),
  };
}

type Timeline = Float64Array;

/**
 * The period read off the simulation: the times where x(t) changes sign, found by linear interpolation between
 * frames, are half a period apart for a spiral or a center (x = e^{αt}·(a sinusoid), and e^{αt} > 0). NaN with
 * fewer than three crossings.
 */
export function measuredPeriod(tl: Timeline, config: RunConfig<LinearParams>): number {
  const crossings: number[] = [];
  for (let k = 1; k <= config.frames; k++) {
    const x0 = tl[2 * (k - 1)]!;
    const x1 = tl[2 * k]!;
    if (!Number.isFinite(x0) || !Number.isFinite(x1)) break;
    if ((x0 < 0 && x1 >= 0) || (x0 > 0 && x1 <= 0)) {
      const t0 = frameTime(config, k - 1);
      const t1 = frameTime(config, k);
      crossings.push(t0 + ((t1 - t0) * x0) / (x0 - x1));
    }
  }
  if (crossings.length < 3) return NaN;
  return (2 * (crossings[crossings.length - 1]! - crossings[0]!)) / (crossings.length - 1);
}

/**
 * The growth rate read off the simulation: the least-squares slope of ln|u(t)| over the second half of the run.
 * For large t the term of the eigenvalue with the largest real part dominates, so it tends to max Re λ (a spiral's
 * |u| wobbles about e^{αt}; the fit averages the wobble). NaN when u is 0 or not finite.
 */
export function measuredRate(tl: Timeline, config: RunConfig<LinearParams>): number {
  const from = Math.floor(config.frames / 2);
  let n = 0;
  let st = 0;
  let sl = 0;
  let stt = 0;
  let stl = 0;
  for (let k = from; k <= config.frames; k++) {
    const r = dmath.hypot(tl[2 * k]!, tl[2 * k + 1]!);
    if (!(r > 0) || !Number.isFinite(r)) return NaN;
    const t = frameTime(config, k);
    const l = dmath.ln(r);
    n++;
    st += t;
    sl += l;
    stt += t * t;
    stl += t * l;
  }
  const den = n * stt - st * st;
  return n >= 3 && den > 0 ? (n * stl - st * sl) / den : NaN;
}

/** The largest relative difference between the simulated trajectory and the exact solution e^{At}u₀. */
export function exactError(tl: Timeline, config: RunConfig<LinearParams>): number {
  const u0 = [tl[0]!, tl[1]!];
  const u = new Float64Array(2);
  let worst = 0;
  for (let k = 0; k <= config.frames; k++) {
    flow(config.params, frameTime(config, k) - (config.t0 ?? 0), u0, u);
    const scale = Math.max(1e-12, dmath.hypot(u[0]!, u[1]!));
    const e = dmath.hypot(tl[2 * k]! - u[0]!, tl[2 * k + 1]! - u[1]!) / scale;
    if (!Number.isFinite(e)) return NaN;
    worst = Math.max(worst, e);
  }
  return worst;
}
