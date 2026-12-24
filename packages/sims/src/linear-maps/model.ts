import { dmath, eigen2, eigenvector2, type Complex, type RunConfig, type Window2D } from "@phasorama/sim-core";
import { z } from "zod";

const entry = z.number().min(-3).max(3).meta({ step: 0.1 });

/** The map v ↦ A v with A = [[a, b], [c, d]]: its columns (a, c) and (b, d) are where e₁ and e₂ land. */
export const schema = z.strictObject({ a: entry, b: entry, c: entry, d: entry });
export type MapParams = z.infer<typeof schema>;

/** A 2×2 matrix by rows: [a, b, c, d]. */
export type Matrix = [number, number, number, number];

/**
 * The eigen-structure of A. `distinct`: two real eigenvalues, each with its line. `repeated`: one eigenvalue
 * with a single line (a shear). `scalar`: A = λI, every direction is an eigen-direction. `complex`: no real
 * eigenvalue, so every direction turns.
 */
export type EigenKind = "distinct" | "repeated" | "scalar" | "complex";

export interface EigenDirection {
  lambda: number;
  /** Unit vector, first nonzero component positive. */
  v: [number, number];
}

export interface MapScene {
  /** Square window centered on the origin, wide enough for every frame of the morph. */
  window: Window2D;
  /** The original grid lines drawn and moved: x = k and y = k for k = −grid … grid. */
  grid: number;
  det: number;
  trace: number;
  /** Sorted by real part, then imaginary part, descending. */
  eigenvalues: [Complex, Complex];
  eigenKind: EigenKind;
  /** The real eigen-directions, largest eigenvalue first; empty when complex or scalar. */
  directions: EigenDirection[];
  /** σ₁ ≥ σ₂ ≥ 0: the semi-axes of the ellipse the unit circle becomes; σ₁σ₂ = |det A|. */
  stretches: [number, number];
}

/** The morph's share of frames held at I before it starts, and the share by which it reaches A. */
export const HOLD = 0.1;
export const ARRIVE = 0.65;

/**
 * How far the frame k of `frames` has gone from I to A: exactly 0 for the first tenth of the run, then an eased
 * rise (3u² − 2u³, which starts and ends with zero speed), exactly 1 from 65% of the run to its end.
 */
export function morphAt(k: number, frames: number): number {
  if (frames <= 0) return 1;
  const k0 = Math.round(HOLD * frames);
  const k1 = Math.round(ARRIVE * frames);
  if (k <= k0) return 0;
  if (k >= k1) return 1;
  const u = (k - k0) / (k1 - k0);
  return u * u * (3 - 2 * u);
}

/** M(s) = (1 − s) I + s A: the identity at s = 0 and A at s = 1, exactly. */
export function between(p: MapParams, s: number): Matrix {
  const r = 1 - s;
  // + 0 turns −0 (from s = 0 times a negative entry) into 0, so that M(0) is the identity bit for bit.
  return [r + s * p.a, s * p.b + 0, s * p.c + 0, r + s * p.d];
}

export function apply(m: Matrix, x: number, y: number): [number, number] {
  return [m[0] * x + m[1] * y, m[2] * x + m[3] * y];
}

export const determinant = (p: MapParams) => p.a * p.d - p.b * p.c;

/** det M(s) = (1 − s)² + s(1 − s)(a + d) + s²(ad − bc): the signed area of the moving unit square. */
export function areaAt(p: MapParams, s: number): number {
  const m = between(p, s);
  return m[0] * m[3] - m[1] * m[2];
}

/** The singular values σ₁ ≥ σ₂ of A, in closed form: σ₁² + σ₂² = a² + b² + c² + d² and σ₁σ₂ = |ad − bc|. */
export function stretches(p: MapParams): [number, number] {
  const S = p.a * p.a + p.b * p.b + p.c * p.c + p.d * p.d;
  const D = Math.abs(determinant(p));
  const s1 = Math.sqrt((S + Math.sqrt(Math.max(0, (S - 2 * D) * (S + 2 * D)))) / 2);
  return [s1, s1 > 0 ? D / s1 : 0];
}

const TOL = 1e-12;

export function eigenOf(p: MapParams): { eigenvalues: [Complex, Complex]; kind: EigenKind; directions: EigenDirection[] } {
  const { a, b, c, d } = p;
  const eigenvalues = eigen2(a, b, c, d);
  const [l1, l2] = eigenvalues;
  const scale = Math.max(1, Math.abs(a), Math.abs(b), Math.abs(c), Math.abs(d));
  if (Math.abs(l1.im) > TOL * scale) return { eigenvalues, kind: "complex", directions: [] };
  if (Math.abs(b) <= TOL * scale && Math.abs(c) <= TOL * scale && Math.abs(a - d) <= TOL * scale) {
    return { eigenvalues, kind: "scalar", directions: [] };
  }
  const unit = (lambda: number): EigenDirection => {
    let [x, y] = eigenvector2(a, b, c, d, lambda);
    if (x < 0 || (x === 0 && y < 0)) [x, y] = [-x, -y];
    return { lambda, v: [x + 0, y + 0] };
  };
  if (Math.abs(l1.re - l2.re) <= 1e-9 * scale) return { eigenvalues, kind: "repeated", directions: [unit(l1.re)] };
  return { eigenvalues, kind: "distinct", directions: [unit(l1.re), unit(l2.re)] };
}

/**
 * The window: square, centered on the origin, and wide enough for the unit square, the unit circle and every
 * vector at both ends of the morph (between them each point moves in a straight line, so the ends bound it).
 */
export function windowFor(p: MapParams, vectors: readonly (readonly number[])[]): number {
  const [s1] = stretches(p);
  const reach = [Math.SQRT2, s1, dmath.hypot(p.a + p.b, p.c + p.d), dmath.hypot(p.a - p.b, p.c - p.d)];
  for (const v of vectors) {
    const x = v[0] ?? 0;
    const y = v[1] ?? 0;
    reach.push(dmath.hypot(x, y), dmath.hypot(p.a * x + p.b * y, p.c * x + p.d * y));
  }
  return Math.min(12, Math.max(2.5, Math.ceil(2 * 1.15 * Math.max(...reach)) / 2));
}

export function sceneFor(config: RunConfig<MapParams>): MapScene {
  const p = config.params;
  const R = windowFor(p, config.initial);
  const eig = eigenOf(p);
  return {
    window: { x0: -R, x1: R, y0: -R, y1: R },
    grid: Math.ceil(R),
    det: determinant(p),
    trace: p.a + p.d,
    eigenvalues: eig.eigenvalues,
    eigenKind: eig.kind,
    directions: eig.directions,
    stretches: stretches(p),
  };
}

/** Points on the unit circle the drawing maps, and the readout measures the ellipse's area on. */
export const CIRCLE_POINTS = 360;

/** The area of the polygon the drawing makes of the image of the unit circle under M (shoelace formula). */
export function ellipseArea(m: Matrix, n = CIRCLE_POINTS): number {
  let sum = 0;
  let [px, py] = apply(m, 1, 0);
  for (let j = 1; j <= n; j++) {
    const t = (2 * Math.PI * j) / n;
    const [qx, qy] = apply(m, dmath.cos(t), dmath.sin(t));
    sum += px * qy - qx * py;
    px = qx;
    py = qy;
  }
  return Math.abs(sum) / 2;
}

/** What the run shows for start i: where it began and where the morph left it, its stretch and its turn. */
export function measureVector(tl: Float64Array, frames: number): { start: [number, number]; end: [number, number]; ratio: number; angle: number } {
  const start: [number, number] = [tl[0]!, tl[1]!];
  const end: [number, number] = [tl[2 * frames]!, tl[2 * frames + 1]!];
  const n0 = dmath.hypot(start[0], start[1]);
  const n1 = dmath.hypot(end[0], end[1]);
  // The angle from v to its image, in degrees, between −180 and 180 (positive: counterclockwise).
  const angle = n0 > 0 && n1 > 0 ? (dmath.atan2(start[0] * end[1] - start[1] * end[0], start[0] * end[0] + start[1] * end[1]) * 180) / Math.PI : Number.NaN;
  return { start, end, ratio: n0 > 0 ? n1 / n0 : Number.NaN, angle };
}
