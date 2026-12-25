import {
  classifyEquilibrium,
  createRk4,
  dmath,
  eigen2,
  frameTime,
  eigenvector2,
  type Classification,
  type Complex,
  type Derivative,
  type RunConfig,
  type VectorField,
  type Window2D,
} from "@phasorama/sim-core";
import { z } from "zod";

/**
 * A ball in a landscape with two valleys, with friction, and a steady push that tilts the landscape:
 *
 *   x' = y
 *   y' = x − x³ − γ y + F
 *
 * x is the position, y the velocity. The force x − x³ + F is −V′(x) for the potential V(x) = x⁴/4 − x²/2 − F x,
 * with two valleys at x = ±1 and a hump at x = 0 when F = 0; γ is the friction (negative γ pumps energy in) and F
 * the push. The model is dimensionless: time is counted in time units of the model.
 */
export const schema = z.strictObject({
  gamma: z.number().min(-0.2).max(3).meta({ step: 0.01 }),
  force: z.number().min(-0.5).max(0.5).meta({ step: 0.01 }),
});
export type WellParams = z.infer<typeof schema>;

/** The push at which a valley and the hump merge and vanish: |F| = 2/(3√3) (a saddle-node bifurcation). */
export const CRITICAL_FORCE = 2 / (3 * Math.sqrt(3));

/** The phase plane every view shows: x from −2 to 2, y from −1.6 to 1.6, the same scale on both axes. */
export const WINDOW: Window2D = { x0: -2, x1: 2, y0: -1.6, y1: 1.6 };

/** How long a separatrix is followed, and its step: it leaves the window long before in every case the schema allows. */
const MANIFOLD = { dt: 0.01, steps: 6000, offset: 1e-6, reach: 3 } as const;

/** V(x) = x⁴/4 − x²/2 − F x. */
export const potential = (force: number, x: number): number => (x * x * x * x) / 4 - (x * x) / 2 - force * x;

/** E = y²/2 + V(x): it falls at the rate γ y² along every trajectory, and stays constant when γ = 0. */
export const energy = (p: WellParams, x: number, y: number): number => (y * y) / 2 + potential(p.force, x);

export function vectorField(p: WellParams): VectorField {
  const { gamma, force } = p;
  return (u, out) => {
    const x = u[0]!;
    const y = u[1]!;
    out[0] = y;
    out[1] = x - x * x * x - gamma * y + force;
  };
}

export function derivative(p: WellParams): Derivative {
  const f = vectorField(p);
  return (_t, y, out) => f(y, out);
}

/** The Jacobian [[a, b], [c, d]] at (x, y): [[0, 1], [1 − 3x², −γ]]. It does not depend on y or on F. */
export const jacobian = (p: WellParams, x: number): [number, number, number, number] => [0, 1, 1 - 3 * x * x, -p.gamma];

/**
 * The roots of x³ − x − F = 0, smallest first: three when |F| < 2/(3√3), from the trigonometric formula, and one
 * beyond, from Cardano's. Each is polished by two Newton steps, so it is a root to the last bit or two.
 */
export function roots(force: number): number[] {
  const k = 2 / Math.sqrt(3);
  let xs: number[];
  if (Math.abs(force) < CRITICAL_FORCE) {
    const phi = dmath.acos(((3 * Math.sqrt(3)) / 2) * force) / 3;
    xs = [0, 1, 2].map((j) => k * dmath.cos(phi - (dmath.TAU * j) / 3));
  } else {
    const s = Math.sqrt((force * force) / 4 - 1 / 27);
    xs = [dmath.cbrt(force / 2 + s) + dmath.cbrt(force / 2 - s)];
  }
  return xs
    .map((x0) => {
      let x = x0;
      for (let i = 0; i < 2; i++) {
        const d = 3 * x * x - 1;
        if (d !== 0) x -= (x * x * x - x - force) / d;
      }
      return x;
    })
    .sort((a, b) => a - b);
}

/** Which part of the landscape an equilibrium is: a valley on the left or right, or the hump between them. */
export type EquilibriumRole = "left" | "hump" | "right";

export interface EigenDirection {
  lambda: number;
  /** A unit vector along the direction. */
  v: [number, number];
}

export interface WellEquilibrium {
  role: EquilibriumRole;
  x: number;
  /** The Jacobian's a = 1 − 3x² (its lower left entry); trace −γ, determinant −a = 3x² − 1. */
  a: number;
  trace: number;
  det: number;
  eigenvalues: [Complex, Complex];
  classification: Classification;
  /** The real eigen-directions, fastest growth first; none for a spiral or a center. */
  directions: EigenDirection[];
  /** V(x*): the energy of the ball resting there. */
  energy: number;
  /** For a valley: the friction 2√(3x*² − 1) above which it is approached without overshooting (a node). */
  nodeAbove: number | null;
}

export interface WellScene {
  window: Window2D;
  /** Every equilibrium, left to right: three while |F| < 2/(3√3), one beyond. */
  equilibria: WellEquilibrium[];
  /** The hump, a saddle, while there is one. */
  saddle: WellEquilibrium | null;
  /**
   * The saddle's two stable separatrices (the trajectories that end at it: the border between the valleys' basins)
   * and its two unstable ones (the trajectories that leave it), as flat [x, y, x, y, …] polylines, each starting at
   * the saddle and cut where it leaves an enlarged window. Empty without a saddle.
   */
  stable: Float64Array[];
  unstable: Float64Array[];
}

function equilibrium(p: WellParams, x: number, role: EquilibriumRole): WellEquilibrium {
  const [a, b, c, d] = jacobian(p, x);
  const eigenvalues = eigen2(a, b, c, d);
  const classification = classifyEquilibrium(eigenvalues);
  const real = eigenvalues.every((z) => z.im === 0);
  const directions: EigenDirection[] = real
    ? eigenvalues.filter((z, i) => i === 0 || z.re !== eigenvalues[0]!.re).map((z) => ({ lambda: z.re, v: eigenvector2(a, b, c, d, z.re) }))
    : [];
  const det = a * d - b * c;
  return {
    role,
    x,
    a: c,
    trace: a + d,
    det,
    eigenvalues,
    classification,
    directions,
    energy: potential(p.force, x),
    nodeAbove: det > 0 ? 2 * Math.sqrt(det) : null,
  };
}

/** The equilibria, left to right, with their Jacobians, eigenvalues and kinds. */
export function equilibria(p: WellParams): WellEquilibrium[] {
  const xs = roots(p.force);
  if (xs.length === 3) return [equilibrium(p, xs[0]!, "left"), equilibrium(p, xs[1]!, "hump"), equilibrium(p, xs[2]!, "right")];
  return [equilibrium(p, xs[0]!, xs[0]! > 0 ? "right" : "left")];
}

/**
 * A branch of a separatrix: from the saddle nudged by 10⁻⁶ along the unit eigen-direction `v` (on the side `side`),
 * followed forward in time for the unstable direction and backward for the stable one, until it leaves the window
 * enlarged by half on each side, or after 60 time units. Points are kept every 0.05 time units.
 */
function branch(p: WellParams, x0: number, v: [number, number], side: 1 | -1, backward: boolean): Float64Array {
  const f = derivative(p);
  const rk = createRk4(2);
  const y = Float64Array.from([x0 + side * MANIFOLD.offset * v[0], side * MANIFOLD.offset * v[1]]);
  const dt = backward ? -MANIFOLD.dt : MANIFOLD.dt;
  const pts: number[] = [x0, 0, y[0]!, y[1]!];
  const w = WINDOW;
  const mx = ((w.x1 - w.x0) / 2) * 1.5;
  const my = ((w.y1 - w.y0) / 2) * 1.5;
  for (let n = 1; n <= MANIFOLD.steps; n++) {
    rk.step(f, n * dt, y, dt);
    if (n % 5 === 0 || n === MANIFOLD.steps) pts.push(y[0]!, y[1]!);
    if (!(Math.abs(y[0]!) <= mx && Math.abs(y[1]!) <= my)) {
      if (n % 5 !== 0) pts.push(y[0]!, y[1]!);
      break;
    }
  }
  return Float64Array.from(pts);
}

/** The scene depends only on the parameters: the window is fixed, so starts never move the picture. */
export function sceneFor(config: RunConfig<WellParams>): WellScene {
  const p = config.params;
  const eqs = equilibria(p);
  const saddle = eqs.find((e) => e.role === "hump") ?? null;
  const stable: Float64Array[] = [];
  const unstable: Float64Array[] = [];
  if (saddle && saddle.directions.length === 2) {
    const [grow, shrink] = saddle.directions as [EigenDirection, EigenDirection];
    for (const side of [1, -1] as const) {
      stable.push(branch(p, saddle.x, shrink.v, side, true));
      unstable.push(branch(p, saddle.x, grow.v, side, false));
    }
  }
  return { window: WINDOW, equilibria: eqs, saddle, stable, unstable };
}

/** Where a state is headed, judged at the end of a run: the valley it sits in once its energy is below the hump's. */
export type Fate = "left" | "right" | "undecided";

/**
 * Below the hump's energy a ball cannot cross it, and with friction its energy only falls: once E < V(hump) it is
 * trapped in the valley on its side for good. Without a hump there is one valley, and every state ends in it when
 * γ > 0.
 */
export function fate(p: WellParams, x: number, y: number): Fate {
  const eqs = equilibria(p);
  const hump = eqs.find((e) => e.role === "hump");
  if (!hump) {
    const only = eqs[0]!.role;
    return p.gamma > 0 && only !== "hump" ? only : "undecided";
  }
  if (p.gamma < 0) return "undecided";
  return energy(p, x, y) < hump.energy ? (x < hump.x ? "left" : "right") : "undecided";
}

export interface WellPeriod {
  /** Times at which x peaks: y falls through zero. */
  maxima: number[];
  /** The gap between the last two maxima: one turn around a valley (or around both). NaN with fewer than two. */
  period: number;
}

/**
 * The turns of a trajectory, timed at its peaks of x, where y falls through zero. Between two frames y is
 * interpolated by the cubic that matches y and y′ (from the vector field) at both, so the times are accurate to the
 * order of the integrator, and its root is found by bisection.
 */
export function measurePeriod(p: WellParams, tl: Float64Array, config: RunConfig<WellParams>): WellPeriod {
  const f = vectorField(p);
  const u = new Float64Array(2);
  const out = new Float64Array(2);
  const h = config.dt * config.substeps;
  const slope = (k: number) => {
    u[0] = tl[2 * k]!;
    u[1] = tl[2 * k + 1]!;
    f(u, out);
    return out[1]! * h;
  };
  const maxima: number[] = [];
  for (let k = 1; k <= config.frames; k++) {
    const y0 = tl[2 * k - 1]!;
    const y1 = tl[2 * k + 1]!;
    if (!(y0 > 0 && y1 <= 0)) continue;
    const m0 = slope(k - 1);
    const m1 = slope(k);
    const H = (s: number) => {
      const s2 = s * s;
      const s3 = s2 * s;
      return (2 * s3 - 3 * s2 + 1) * y0 + (s3 - 2 * s2 + s) * m0 + (-2 * s3 + 3 * s2) * y1 + (s3 - s2) * m1;
    };
    let a = 0;
    let b = 1;
    for (let i = 0; i < 60; i++) {
      const m = 0.5 * (a + b);
      if (H(m) > 0) a = m;
      else b = m;
    }
    maxima.push(frameTime(config, k - 1) + 0.5 * (a + b) * h);
  }
  const n = maxima.length;
  return { maxima, period: n >= 2 ? maxima[n - 1]! - maxima[n - 2]! : Number.NaN };
}

/** The first frame at which a trajectory's valley is decided (see `fate`), or −1 if it never is during the run. */
export function trappedFrame(p: WellParams, tl: Float64Array, frames: number): number {
  for (let k = 0; k <= frames; k++) if (fate(p, tl[2 * k]!, tl[2 * k + 1]!) !== "undecided") return k;
  return -1;
}
