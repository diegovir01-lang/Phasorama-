import {
  classifyEquilibrium,
  dmath,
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

/** How the prey grow without predators: exponentially, or logistically up to a carrying capacity K. */
export const GROWTHS = ["unlimited", "logistic"] as const;
export type Growth = (typeof GROWTHS)[number];

/**
 * Prey x and predators y:
 *
 *   x' = α x (1 − x/K) − f x − β x y      (with unlimited growth the factor (1 − x/K) is 1)
 *   y' = δ x y − (γ + f) y
 *
 * α is the prey's birth rate, β the rate at which an encounter kills a prey, γ the predators' death rate, δ how
 * fast encounters turn into new predators, f a harvest (fishing) rate that takes the same fraction of both
 * populations per unit time, and K the most prey the environment holds without predators.
 */
export const schema = z.strictObject({
  alpha: z.number().min(0.2).max(2).meta({ step: 0.05 }),
  beta: z.number().min(0.1).max(1).meta({ step: 0.05 }),
  gamma: z.number().min(0.2).max(2).meta({ step: 0.05 }),
  delta: z.number().min(0.05).max(1).meta({ step: 0.05 }),
  fishing: z.number().min(0).max(0.8).meta({ step: 0.05 }),
  growth: z.enum(GROWTHS),
  capacity: z.number().min(2).max(40).meta({ step: 0.5 }),
});
export type LvParams = z.infer<typeof schema>;

/** Which populations an equilibrium keeps. */
export type EquilibriumRole = "extinction" | "prey-only" | "coexistence";

export interface LvEquilibrium {
  role: EquilibriumRole;
  x: number;
  y: number;
  eigenvalues: [Complex, Complex];
  classification: Classification;
}

export interface LvScene {
  /** Default plotting window: the positive quadrant, covering every start's orbit and every equilibrium. */
  window: Window2D;
  /** Every equilibrium with x, y ≥ 0, in the order extinction, prey only, coexistence. */
  equilibria: LvEquilibrium[];
  /** The equilibrium where both populations live, or null when the predators cannot persist. */
  coexistence: LvEquilibrium | null;
}

/** The effective rates once fishing is counted: the prey grow at α − f, the predators die at γ + f. */
export const netRates = (p: LvParams): { a: number; c: number } => ({ a: p.alpha - p.fishing, c: p.gamma + p.fishing });

const logistic = (p: LvParams) => p.growth === "logistic";

export function vectorField(p: LvParams): VectorField {
  const { alpha, beta, delta, fishing, capacity } = p;
  const c = p.gamma + fishing;
  const crowd = logistic(p) ? alpha / capacity : 0;
  return (u, out) => {
    const x = u[0]!;
    const y = u[1]!;
    out[0] = x * (alpha - fishing - crowd * x - beta * y);
    out[1] = y * (delta * x - c);
  };
}

export function derivative(p: LvParams): Derivative {
  const f = vectorField(p);
  return (_t, y, out) => f(y, out);
}

/** The Jacobian [[a, b], [c, d]] at (x, y). */
export function jacobian(p: LvParams, x: number, y: number): [number, number, number, number] {
  const crowd = logistic(p) ? p.alpha / p.capacity : 0;
  const { a, c } = netRates(p);
  return [a - 2 * crowd * x - p.beta * y, -p.beta * x, p.delta * y, p.delta * x - c];
}

const equilibrium = (p: LvParams, role: EquilibriumRole, x: number, y: number): LvEquilibrium => {
  const [a, b, c, d] = jacobian(p, x, y);
  const eigenvalues = eigen2(a, b, c, d);
  return { role, x, y, eigenvalues, classification: classifyEquilibrium(eigenvalues) };
};

/**
 * The equilibria in the closed positive quadrant, from their formulas: (0, 0); with logistic growth (K(1 − f/α), 0)
 * when the prey can grow at all; and (x*, y*) with x* = (γ + f)/δ and y* = (α(K − x*)/K − f)/β when y* > 0
 * (with unlimited growth y* = (α − f)/β).
 */
export function equilibria(p: LvParams): LvEquilibrium[] {
  const { a, c } = netRates(p);
  const out = [equilibrium(p, "extinction", 0, 0)];
  if (logistic(p) && a > 0) out.push(equilibrium(p, "prey-only", p.capacity * (a / p.alpha), 0));
  const xs = c / p.delta;
  const ys = ((logistic(p) ? p.alpha * (1 - xs / p.capacity) : p.alpha) - p.fishing) / p.beta;
  if (ys > 0) out.push(equilibrium(p, "coexistence", xs, ys));
  return out;
}

/**
 * V(x, y) = δ(x − x* ln x) + β(y − y* ln y) about the coexistence equilibrium (x*, y*). With unlimited growth it is
 * constant along every trajectory, which is why the orbits close; with logistic growth it falls at the rate
 * (αδ/K)(x − x*)², which is why they spiral in. Null when there is no coexistence equilibrium.
 */
export function lyapunov(p: LvParams): ((x: number, y: number) => number) | null {
  const co = equilibria(p).find((e) => e.role === "coexistence");
  if (!co) return null;
  const { x: xs, y: ys } = co;
  return (x, y) => p.delta * (x - xs * dmath.ln(x)) + p.beta * (y - ys * dmath.ln(y));
}

/** The period of small oscillations about the coexistence equilibrium with unlimited growth: 2π/√((α − f)(γ + f)). */
export const smallPeriod = (p: LvParams): number => {
  const { a, c } = netRates(p);
  return dmath.TAU / dmath.sqrt(a * c);
};

const niceUp = (v: number) => {
  const step = v <= 3 ? 0.5 : v <= 12 ? 1 : v <= 30 ? 2 : 5;
  return Math.ceil(v / step) * step;
};

/**
 * The scene depends only on the config, never on the computed timeline, so `simulate` and a streaming runner
 * share it from the first frame. The window is the positive quadrant up to the largest x and y that a coarse run
 * from each start reaches over the run's length (at most 60 time units), and every equilibrium, padded by 12 %.
 */
export function sceneFor(config: RunConfig<LvParams>): LvScene {
  const p = config.params;
  const eqs = equilibria(p);
  let mx = Math.max(...eqs.map((e) => e.x));
  let my = Math.max(...eqs.map((e) => e.y));
  const span = Math.min(60, config.frames * config.substeps * config.dt);
  const n = Math.max(1, Math.ceil(span / 0.02));
  for (const [x0, y0] of config.initial) {
    const probe = integrateTrajectory({ f: derivative(p), dim: 2, y0: [x0!, y0!], t0: 0, dt: 0.02, substeps: 1, frames: n });
    for (let k = 0; k <= n; k++) {
      const x = probe[2 * k]!;
      const y = probe[2 * k + 1]!;
      if (!Number.isFinite(x) || !Number.isFinite(y)) break;
      mx = Math.max(mx, x);
      my = Math.max(my, y);
    }
  }
  return {
    window: { x0: 0, x1: niceUp(Math.max(1, 1.12 * mx)), y0: 0, y1: niceUp(Math.max(1, 1.12 * my)) },
    equilibria: eqs,
    coexistence: eqs.find((e) => e.role === "coexistence") ?? null,
  };
}

/** What a run says about the oscillation of one trajectory, read off its frames. */
export interface LvCycle {
  /** Times of the maxima of the prey x, in order: where x' falls through 0. */
  preyTimes: number[];
  /** x at each of those maxima. */
  preyPeaks: number[];
  /** Times of the maxima of the predators y. */
  predatorTimes: number[];
  /** The time between the last two prey maxima; NaN with fewer than two. */
  period: number;
  /** From the second-to-last prey maximum to the next predator maximum: how far the predators lag. NaN if none. */
  lag: number;
  /** The averages of x and y over that last period (between the last two prey maxima); NaN with fewer than two. */
  meanX: number;
  meanY: number;
  /** x at the last prey maximum minus x at the one before: zero on a closed orbit, negative while spiraling in. */
  change: number;
}

/**
 * The maxima of x(t) and y(t) of trajectory `traj`, and the averages over the last full period. Between two frames
 * the state is interpolated by cubic Hermite polynomials whose end slopes come from the equations themselves, so
 * the times of the maxima and the averages carry an error of order h⁴ in the frame spacing h instead of h².
 */
export function measureCycle(tl: Float64Array, config: RunConfig<LvParams>): LvCycle {
  const f = vectorField(config.params);
  const h = config.substeps * config.dt;
  const t0 = config.t0 ?? 0;
  const herm = (a: number, da: number, b: number, db: number, s: number) => {
    const s2 = s * s;
    const s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * a + (s3 - 2 * s2 + s) * h * da + (-2 * s3 + 3 * s2) * b + (s3 - s2) * h * db;
  };
  // ∫₀ˢ of the same polynomial, in units of the frame spacing (multiply by h for time).
  const hermInt = (a: number, da: number, b: number, db: number, s: number) => {
    const s2 = s * s;
    const s3 = s2 * s;
    const s4 = s3 * s;
    return (s4 / 2 - s3 + s) * a + (s4 / 4 - (2 * s3) / 3 + s2 / 2) * h * da + (-s4 / 2 + s3) * b + (s4 / 4 - s3 / 3) * h * db;
  };
  const fa = new Float64Array(2);
  const fb = new Float64Array(2);
  const u = new Float64Array(2);
  const slopeAt = (x: number, y: number, out: Float64Array) => {
    u[0] = x;
    u[1] = y;
    f(u, out);
  };
  const ds = new Float64Array(2);
  const frames = config.frames;
  // Per frame interval k − 1 → k: end values and end slopes.
  const at = (k: number) => [tl[2 * k]!, tl[2 * k + 1]!] as const;
  const crossings = (comp: 0 | 1): { t: number; v: number; k: number; s: number }[] => {
    const found: { t: number; v: number; k: number; s: number }[] = [];
    for (let k = 1; k <= frames; k++) {
      const [xa, ya] = at(k - 1);
      const [xb, yb] = at(k);
      if (![xa, ya, xb, yb].every(Number.isFinite)) break;
      slopeAt(xa, ya, fa);
      slopeAt(xb, yb, fb);
      if (!(fa[comp]! > 0 && fb[comp]! <= 0)) continue;
      const xs = (s: number) => herm(xa, fa[0]!, xb, fb[0]!, s);
      const ys = (s: number) => herm(ya, fa[1]!, yb, fb[1]!, s);
      const slope = (s: number) => {
        slopeAt(xs(s), ys(s), ds);
        return ds[comp]!;
      };
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 52; i++) {
        const mid = 0.5 * (lo + hi);
        if (slope(mid) > 0) lo = mid;
        else hi = mid;
      }
      const s = 0.5 * (lo + hi);
      found.push({ t: t0 + (k - 1 + s) * h, v: comp === 0 ? xs(s) : ys(s), k, s });
    }
    return found;
  };
  const prey = crossings(0);
  const pred = crossings(1);
  const n = prey.length;
  let meanX = NaN;
  let meanY = NaN;
  let lag = NaN;
  if (n >= 2) {
    const A = prey[n - 2]!;
    const B = prey[n - 1]!;
    // ∫ over [A, B]: the rest of A's interval, the whole intervals between, and the start of B's interval.
    let ix = 0;
    let iy = 0;
    for (let k = A.k; k <= B.k; k++) {
      const [xa, ya] = at(k - 1);
      const [xb, yb] = at(k);
      slopeAt(xa, ya, fa);
      slopeAt(xb, yb, fb);
      const from = k === A.k ? A.s : 0;
      const to = k === B.k ? B.s : 1;
      ix += hermInt(xa, fa[0]!, xb, fb[0]!, to) - hermInt(xa, fa[0]!, xb, fb[0]!, from);
      iy += hermInt(ya, fa[1]!, yb, fb[1]!, to) - hermInt(ya, fa[1]!, yb, fb[1]!, from);
    }
    const T = B.t - A.t;
    meanX = (ix * h) / T;
    meanY = (iy * h) / T;
    const next = pred.find((q) => q.t > A.t);
    if (next) lag = next.t - A.t;
  }
  return {
    preyTimes: prey.map((c) => c.t),
    preyPeaks: prey.map((c) => c.v),
    predatorTimes: pred.map((c) => c.t),
    period: n >= 2 ? prey[n - 1]!.t - prey[n - 2]!.t : NaN,
    lag,
    meanX,
    meanY,
    change: n >= 2 ? prey[n - 1]!.v - prey[n - 2]!.v : NaN,
  };
}
