import { createRk4, dmath, type Derivative, type Run, type RunConfig } from "@phasorama/sim-core";
import { z } from "zod";
import { SHAPES, smooth, smoothRate, TRACKS } from "../energy-track/model";

/**
 * A car of mass m on a track whose height above the ground is h(x), held on its rails so that it never leaves them,
 * with g = 9.81 m/s², a spring of stiffness k at the track's start whose free end is at x = 0 (for x < 0 the track is
 * level and the car presses on it, compressing it by −x), and kinetic friction of coefficient μ over a rough stretch of
 * the track between x_a and x_b. Measuring the velocity v along the track (positive to the right) and writing α for
 * the track's angle above the horizontal, tan α = h′(x), and κ = h″/(1 + h′²)^{3/2} for its curvature, the track
 * pushes the car across itself with
 *
 *   N = m (g cos α + κ v²),
 *
 * the part of the weight across the track plus what it takes to bend the car's path, and the car's law along the track is
 *
 *   m dv/dt = −m g sin α − μ |N| sgn v + F_e,   dx/dt = v cos α,   F_e = −k x [x < 0],
 *
 * with the friction only over the rough stretch. Friction turns mechanical energy into thermal energy Q at the rate
 * μ |N| |v|, so that
 *
 *   E = ½ m v² + m g h(x) + ½ k x² [x < 0]   falls, and   E + Q   stays what E was at the start.
 *
 * Where the car comes to rest on the rough stretch, it stays if friction can hold it, |tan α| ≤ μ (the same coefficient
 * at rest), and slides back otherwise.
 *
 * The tracks are those of the energy-track laboratory: a few nodes (x, height) joined by smooth steps of degree seven,
 * level and unbent at every node. The run follows the car with RK4 in steps of 0.5 ms, cut where it passes a node or an
 * end of the rough stretch, turns back or comes to rest, so that every step stays on one smooth piece of the law; Q is
 * integrated with the motion, not taken from E. Off the track's start, where it is level and smooth, the motion is
 * exact: simple harmonic on the spring, or uniform without one. The run ends where the car reaches an end of the track,
 * the wall behind the spring at x = −2 m or the track's end at x = 12 m.
 *
 * The state at a frame is [t, x, v, h, K, U_g, U_e, Q, E] in s, m, m/s, m and J. Its references
 * (science/fixtures/friction-track-structure.json) are SymPy's derivations and SciPy's DOP853 integrating the same law.
 */

export { TRACKS };
export type Track = (typeof TRACKS)[number];

export const schema = z.strictObject({
  /** The track's shape. */
  track: z.enum(TRACKS),
  /** The track's greatest height, m. */
  H: z.number().min(0.5).max(10).meta({ step: 0.1, unit: "m" }),
  /** The car's mass, kg. */
  m: z.number().min(0.5).max(10).meta({ step: 0.1, unit: "kg" }),
  /** The spring's stiffness, N/m; zero for no spring. */
  k: z.number().min(0).max(2000).meta({ step: 10, unit: "N/m" }),
  /** The coefficient of friction over the rough stretch; zero for none. */
  mu: z.number().min(0).max(1).meta({ step: 0.01 }),
  /** One end of the rough stretch, m. */
  xa: z.number().min(0).max(12).meta({ step: 0.5, unit: "m" }),
  /** The other end of the rough stretch, m. */
  xb: z.number().min(0).max(12).meta({ step: 0.5, unit: "m" }),
  /** Where the car starts, m: below zero it starts pressed on the spring, compressing it by −x₀. */
  x0: z.number().min(-1).max(12).meta({ step: 0.05, unit: "m" }),
  /** The car's start velocity along the track, m/s, positive to the right. */
  v0: z.number().min(-15).max(15).meta({ step: 0.1, unit: "m/s" }),
  /** The run's length, s. */
  duration: z.number().min(1).max(30).meta({ step: 0.5, unit: "s" }),
});
export type FrictionParams = z.infer<typeof schema>;

export const G = 9.81;
/** The wall behind the spring and the track's end, m. */
export const X_MIN = -2;
export const X_MAX = 12;
/** RK4's step, s, and the steps between frames. */
export const DT = 0.0005;
export const SUBSTEPS = 40;
export const MAX_TIME = 30;
/** The state's length: t, x, v, h, K, U_g, U_e, Q, E. */
export const DIM = 9;

const HALF_PI = dmath.PI / 2;

/** The smooth step's second derivative: S″(u) = 420 u²(1 − u)²(1 − 2u). */
export const smoothBend = (u: number): number => {
  const w = u * (1 - u);
  return 420 * w * w * (1 - 2 * u);
};

/** A track's nodes, with heights in m. */
export interface Profile {
  xs: readonly number[];
  ys: readonly number[];
}

export function profile(p: Pick<FrictionParams, "track" | "H">): Profile {
  const shape = SHAPES[p.track];
  return { xs: shape.map(([x]) => x), ys: shape.map(([, y]) => (y === 0 ? 0 : p.H * y)) };
}

/** The segment holding x, from its first node; x within the track. */
function segment(pr: Profile, x: number): number {
  let i = 0;
  while (i < pr.xs.length - 2 && x > pr.xs[i + 1]!) i++;
  return i;
}

/** The track's height at x, m; level beyond its nodes. */
export function heightAt(pr: Profile, x: number): number {
  const n = pr.xs.length;
  if (x <= pr.xs[0]!) return pr.ys[0]!;
  if (x >= pr.xs[n - 1]!) return pr.ys[n - 1]!;
  const i = segment(pr, x);
  const x0 = pr.xs[i]!;
  const y0 = pr.ys[i]!;
  const y1 = pr.ys[i + 1]!;
  if (y0 === y1) return y0;
  return y0 + (y1 - y0) * smooth((x - x0) / (pr.xs[i + 1]! - x0));
}

/** The track's slope h′(x) = tan α; zero beyond its nodes. */
export function slopeAt(pr: Profile, x: number): number {
  const n = pr.xs.length;
  if (x <= pr.xs[0]! || x >= pr.xs[n - 1]!) return 0;
  const i = segment(pr, x);
  const x0 = pr.xs[i]!;
  const L = pr.xs[i + 1]! - x0;
  const dy = pr.ys[i + 1]! - pr.ys[i]!;
  if (dy === 0) return 0;
  return (dy * smoothRate((x - x0) / L)) / L;
}

/** The track's second derivative h″(x); zero beyond its nodes. */
export function bendAt(pr: Profile, x: number): number {
  const n = pr.xs.length;
  if (x <= pr.xs[0]! || x >= pr.xs[n - 1]!) return 0;
  const i = segment(pr, x);
  const x0 = pr.xs[i]!;
  const L = pr.xs[i + 1]! - x0;
  const dy = pr.ys[i + 1]! - pr.ys[i]!;
  if (dy === 0) return 0;
  return (dy * smoothBend((x - x0) / L)) / (L * L);
}

/** The force across the track per unit mass, N/kg: g cos α + κ v², positive pressing the car onto the track. */
export function normalPerMass(pr: Profile, x: number, v: number): number {
  const s = slopeAt(pr, x);
  const q = 1 + s * s;
  const c = 1 / Math.sqrt(q);
  return G * c + (bendAt(pr, x) / (q * Math.sqrt(q))) * v * v;
}

/** The rough stretch, its ends in order, or null when there is no friction. */
export function roughStretch(p: Pick<FrictionParams, "mu" | "xa" | "xb">): { lo: number; hi: number } | null {
  const lo = Math.min(p.xa, p.xb);
  const hi = Math.max(p.xa, p.xb);
  return p.mu > 0 && hi > lo ? { lo, hi } : null;
}

/** Whether the car at x moving in the direction `dir` (±1) is on the rough stretch. */
export function onRough(p: Pick<FrictionParams, "mu" | "xa" | "xb">, x: number, dir: number): boolean {
  const r = roughStretch(p);
  if (!r) return false;
  return (x > r.lo && x < r.hi) || (x === r.lo && dir > 0) || (x === r.hi && dir < 0);
}

/**
 * On the track, for u = [x, v, Q] with the car moving in the direction `dir` (±1, fixed between turns) and on the
 * rough stretch or not: dx/dt = v cos α, dv/dt = −g sin α − dir μ |n|, dQ/dt = m μ |n| dir v, with n = g cos α + κ v².
 */
export function derivative(p: Pick<FrictionParams, "m" | "mu">, pr: Profile, motion: { dir: number; rough: boolean }): Derivative {
  return (_t, u, out) => {
    const x = u[0]!;
    const v = u[1]!;
    const s = slopeAt(pr, x);
    const q = 1 + s * s;
    const c = 1 / Math.sqrt(q);
    out[0] = v * c;
    if (!motion.rough) {
      out[1] = -G * s * c;
      out[2] = 0;
      return;
    }
    const n = G * c + (bendAt(pr, x) / (q * Math.sqrt(q))) * v * v;
    const f = p.mu * dmath.abs(n);
    out[1] = -G * s * c - motion.dir * f;
    out[2] = p.m * f * motion.dir * v;
  };
}

/** The mechanical energies of the car at x with velocity v along the track, J. */
export interface Energies {
  K: number;
  gravity: number;
  spring: number;
  E: number;
}

export function energies(p: Pick<FrictionParams, "m" | "k">, pr: Profile, x: number, v: number): Energies {
  const K = 0.5 * p.m * v * v;
  const gravity = p.m * G * heightAt(pr, x);
  const spring = x < 0 ? 0.5 * p.k * x * x : 0;
  return { K, gravity, spring, E: K + gravity + spring };
}

/** The potential energy U(x) = m g h(x) + ½ k x² [x < 0], J. */
export function potential(p: Pick<FrictionParams, "m" | "k">, pr: Profile, x: number): number {
  return p.m * G * heightAt(pr, x) + (x < 0 ? 0.5 * p.k * x * x : 0);
}

/**
 * What happens along the way: a turn (v = 0), passing an inner node, touching the spring or leaving it, entering the
 * rough stretch or leaving it, and coming to rest for good where friction holds the car.
 */
export type EventKind = "turn" | "pass" | "touch" | "leave" | "rough" | "smooth" | "stop";

export interface TrackEvent {
  kind: EventKind;
  time: number;
  x: number;
  /** The velocity along the track, m/s: zero at a turn or a stop. */
  v: number;
  /** The thermal energy so far, J. */
  Q: number;
}

/** Where the car reaches an end of the track and the run ends: the wall at X_MIN or the end at X_MAX. */
export interface Exit {
  time: number;
  x: number;
  v: number;
  /** The thermal energy at that moment, J. */
  Q: number;
  side: "left" | "right";
}

export interface Journey {
  events: TrackEvent[];
  exit: Exit | null;
}

/** A stretch off the track's start, where the track is level and smooth: from time t at x ≤ 0 with velocity v. */
interface Flat {
  t: number;
  x: number;
  v: number;
}

/** The state at time t in a stretch off the track's start: simple harmonic with ω = √(k/m), or uniform without a spring. */
function flatAt(omega: number, q: Flat, t: number): [number, number] {
  const tau = t - q.t;
  if (omega === 0) return [q.x + q.v * tau, q.v];
  const c = dmath.cos(omega * tau);
  const sn = dmath.sin(omega * tau);
  return [q.x * c + (q.v / omega) * sn, q.v * c - q.x * omega * sn];
}

/**
 * How a stretch off the track's start ends: back on the track at x = 0 heading right, at the wall, or never (at rest);
 * and, on the spring, the moment of its greatest compression if it comes first. On the spring x = R sin(ωτ + ψ), with
 * ψ in [−π, 0] since x ≤ 0: the car is back at x = 0 when the phase reaches 0, at its greatest compression R when it
 * passes −π/2, and at the wall when R sin(phase) = X_MIN.
 */
function flatEnd(omega: number, q: Flat): { time: number; kind: "track" | "wall" | "never"; v: number; turn: number | null } {
  if (omega === 0) {
    if (q.v > 0) return { time: q.t + -q.x / q.v, kind: "track", v: q.v, turn: null };
    if (q.v < 0) return { time: q.t + (X_MIN - q.x) / q.v, kind: "wall", v: q.v, turn: null };
    return { time: Infinity, kind: "never", v: 0, turn: null };
  }
  const A = q.v / omega;
  const R = Math.sqrt(q.x * q.x + A * A);
  if (R === 0) return { time: Infinity, kind: "never", v: 0, turn: null };
  let psi = dmath.atan2(q.x, A);
  if (psi > 0) psi -= dmath.TAU;
  const turn = psi < -HALF_PI ? q.t + (-HALF_PI - psi) / omega : null;
  if (R > -X_MIN) {
    const wall = -dmath.PI - dmath.asin(X_MIN / R);
    if (psi < wall) return { time: q.t + (wall - psi) / omega, kind: "wall", v: R * omega * dmath.cos(wall), turn: null };
  }
  return { time: q.t + -psi / omega, kind: "track", v: R * omega, turn };
}

/** Where friction holds a car at rest at x: on the rough stretch with |tan α| ≤ μ, or anywhere level. */
function holds(p: FrictionParams, pr: Profile, x: number, dir: number): boolean {
  const s = slopeAt(pr, x);
  if (s === 0) return true;
  return onRough(p, x, dir) && dmath.abs(s) <= p.mu;
}

/**
 * Follows the car with RK4 steps of h from the start until it reaches an end of the track (or `maxTime`), calling
 * `onStep(n, x, v, Q)` at every step n, n = 0 for the start. A step is cut where the car passes a node or an end of the
 * rough stretch, leaves the track's start, passes its end, turns back or, on the rough stretch, where the force across
 * the track changes sign and the friction's |N| has a kink: the moment is found by Newton's method on a
 * partial RK4 step from the step's start, bracketed so that it cannot leave the step, and the rest of the step goes on
 * with the law of the next piece. At a turn on the rough stretch the car stays if friction holds it. Off the track's
 * start the motion is exact.
 */
export function follow(p: FrictionParams, h: number, maxTime = MAX_TIME, onStep?: (n: number, x: number, v: number, Q: number) => void): Journey {
  const pr = profile(p);
  const motion = { dir: 1, rough: false };
  const f = derivative(p, pr, motion);
  const rk = createRk4(3);
  const part = createRk4(3);
  const u = new Float64Array([p.x0, p.v0, 0]);
  const a = new Float64Array(3);
  const s = new Float64Array(3);
  const ds = new Float64Array(3);
  const events: TrackEvent[] = [];
  const omega = p.k > 0 ? Math.sqrt(p.k / p.m) : 0;
  const rough = roughStretch(p);
  const nodes = pr.xs.slice(1, -1);
  const edges = rough ? [rough.lo, rough.hi].filter((X) => X > 0 && X < X_MAX) : [];
  const bounds = [...new Set([...nodes, ...edges])].sort((x1, x2) => x1 - x2);
  onStep?.(0, u[0]!, u[1]!, 0);

  let step = h;
  const partial = (tau: number) => {
    s.set(a);
    if (tau > 0) part.step(f, 0, s, tau);
  };
  // The τ in [0, step] where component i of the partial step reaches `target`, from the step's start a to its end u,
  // on opposite sides of it. Newton's method on τ with the component's own rate, falling back to bisection.
  const root = (i: number, target: number): number => {
    const g0 = a[i]! - target;
    if (g0 === 0) return 0;
    const g1 = u[i]! - target;
    if (g1 === 0) return step;
    const sign = g0 > 0 ? 1 : -1;
    let lo = 0;
    let hi = step;
    let tau = step * (g0 / (g0 - g1));
    for (let it = 0; it < 80; it++) {
      if (!(tau > lo && tau < hi)) tau = 0.5 * (lo + hi);
      partial(tau);
      const value = s[i]! - target;
      if (value === 0) return tau;
      if (value * sign > 0) lo = tau;
      else hi = tau;
      f(0, s, ds);
      const next = tau - value / ds[i]!;
      if (Math.abs(next - tau) <= 1e-15 * step) return next > lo && next <= hi ? next : tau;
      if (hi - lo <= 1e-15 * step) return hi;
      tau = next;
    }
    return hi;
  };
  // The τ in [0, step] where g of the partial step's state changes sign, g at the step's start and end on opposite
  // sides of zero: the Illinois variant of false position, ending just past the change.
  const crossing = (g: (q: Float64Array) => number): number => {
    let lo = 0;
    let hi = step;
    let glo = g(a);
    let ghi = g(u);
    let side = 0;
    for (let it = 0; it < 100 && hi - lo > 1e-15 * step; it++) {
      let tau = (lo * ghi - hi * glo) / (ghi - glo);
      if (!(tau > lo && tau < hi)) tau = 0.5 * (lo + hi);
      partial(tau);
      const value = g(s);
      if (value === 0) return tau;
      if (value * ghi > 0) {
        hi = tau;
        ghi = value;
        if (side === -1) glo /= 2;
        side = -1;
      } else {
        lo = tau;
        glo = value;
        if (side === 1) ghi /= 2;
        side = 1;
      }
    }
    return hi;
  };
  /** The force across the track per unit mass at a state, whose sign change is a kink in the friction's |N|. */
  const across = (q: Float64Array) => normalPerMass(pr, q[0]!, q[1]!);
  /** The direction a car at rest at x starts to move in: down the slope. */
  const downhill = (x: number) => (slopeAt(pr, x) > 0 ? -1 : 1);

  let t = 0;
  let flat: Flat | null = u[0]! < 0 || (u[0] === 0 && u[1]! < 0) ? { t: 0, x: u[0]!, v: u[1]! } : null;
  let end = flat ? flatEnd(omega, flat) : null;
  let turned = false;
  let stuck = false;
  if (!flat) {
    motion.dir = p.v0 > 0 ? 1 : p.v0 < 0 ? -1 : downhill(p.x0);
    motion.rough = onRough(p, p.x0, motion.dir);
    if (p.v0 === 0 && holds(p, pr, p.x0, motion.dir)) {
      stuck = true;
      if (motion.rough || onRough(p, p.x0, -motion.dir)) events.push({ kind: "stop", time: 0, x: p.x0, v: 0, Q: 0 });
    }
  }
  const steps = Math.ceil(maxTime / h - 1e-9);
  for (let n = 1; n <= steps; n++) {
    const tn = n * h;
    for (;;) {
      if (stuck) {
        t = tn;
        break;
      }
      if (flat && end) {
        if (end.turn !== null && !turned && end.turn <= tn && end.turn <= end.time) {
          events.push({ kind: "turn", time: end.turn, x: flatAt(omega, flat, end.turn)[0], v: 0, Q: u[2]! });
          turned = true;
        }
        if (end.time > tn) {
          const [x, v] = flatAt(omega, flat, tn);
          u[0] = x;
          u[1] = v;
          t = tn;
          break;
        }
        if (end.kind === "wall") return { events, exit: { time: end.time, x: X_MIN, v: end.v, Q: u[2]!, side: "left" } };
        // Back on the track at x = 0, heading right.
        if (omega > 0) events.push({ kind: "leave", time: end.time, x: 0, v: end.v, Q: u[2]! });
        u[0] = 0;
        u[1] = end.v;
        t = end.time;
        flat = null;
        end = null;
        motion.dir = 1;
        motion.rough = onRough(p, 0, 1);
        if (motion.rough) events.push({ kind: "rough", time: t, x: 0, v: u[1]!, Q: u[2]! });
        if (t >= tn) break;
        continue;
      }
      step = tn - t;
      if (step <= 0) break;
      a.set(u);
      rk.step(f, t, u, step);
      // The first thing to happen within the step, if anything does.
      let first = Infinity;
      let what: "turn" | "left" | "right" | "bound" | "kink" | null = null;
      let at = 0;
      const consider = (tau: number, kind: "turn" | "left" | "right" | "bound" | "kink", X = 0) => {
        if (tau < first) {
          first = tau;
          what = kind;
          at = X;
        }
      };
      if (motion.dir * a[1]! > 0 && motion.dir * u[1]! <= 0) consider(root(1, 0), "turn");
      if (u[0]! < 0) consider(root(0, 0), "left");
      if (u[0]! > X_MAX) consider(root(0, X_MAX), "right");
      for (const X of bounds) {
        if ((a[0]! - X) * (u[0]! - X) < 0 || (u[0] === X && a[0] !== X)) consider(root(0, X), "bound", X);
      }
      // Where the track would have to pull the car instead of pushing it, |N| has a kink: the step is cut there too.
      if (motion.rough && across(a) * across(u) < 0) {
        const tau = crossing(across);
        if (tau > 1e-9 * h) consider(tau, "kink");
      }
      if (what === null) {
        t = tn;
        break;
      }
      partial(first);
      u.set(s);
      t += first;
      if (what === "turn") {
        u[1] = 0;
        const x = u[0]!;
        events.push({ kind: "turn", time: t, x, v: 0, Q: u[2]! });
        if (holds(p, pr, x, motion.dir)) {
          stuck = true;
          if (motion.rough) events.push({ kind: "stop", time: t, x, v: 0, Q: u[2]! });
          t = tn;
          break;
        }
        motion.dir = downhill(x);
        motion.rough = onRough(p, x, motion.dir);
      } else if (what === "left") {
        u[0] = 0;
        flat = { t, x: 0, v: u[1]! };
        end = flatEnd(omega, flat);
        turned = false;
        if (motion.rough) events.push({ kind: "smooth", time: t, x: 0, v: u[1]!, Q: u[2]! });
        motion.rough = false;
        if (omega > 0) events.push({ kind: "touch", time: t, x: 0, v: u[1]!, Q: u[2]! });
      } else if (what === "right") {
        if (motion.rough) events.push({ kind: "smooth", time: t, x: X_MAX, v: u[1]!, Q: u[2]! });
        return { events, exit: { time: t, x: X_MAX, v: u[1]!, Q: u[2]!, side: "right" } };
      } else if (what === "bound") {
        u[0] = at;
        if (nodes.includes(at)) events.push({ kind: "pass", time: t, x: at, v: u[1]!, Q: u[2]! });
        if (edges.includes(at)) {
          const was = motion.rough;
          motion.rough = onRough(p, at, motion.dir);
          if (motion.rough !== was) events.push({ kind: motion.rough ? "rough" : "smooth", time: t, x: at, v: u[1]!, Q: u[2]! });
        }
      }
      if (t >= tn) break;
    }
    onStep?.(n, u[0]!, u[1]!, u[2]!);
  }
  return { events, exit: null };
}

/** Where a car at x with mechanical energy E can go: the interval around x where U ≤ E, and whether it reaches the wall or the track's end. */
export interface Region {
  left: number;
  right: number;
  wall: boolean;
  escapes: boolean;
}

/**
 * The interval around x where U(x) ≤ E: scanning out in steps of 1 cm for the first point where U > E, then
 * bisecting. With friction the energy falls, so the interval only shrinks: it bounds where the car can still go.
 */
export function region(p: FrictionParams, pr: Profile, x: number, E: number): Region {
  const over = (X: number) => potential(p, pr, X) - E > 0;
  const bisect = (inside: number, outside: number) => {
    let lo = inside;
    let hi = outside;
    for (let i = 0; i < 80 && dmath.abs(hi - lo) > 1e-13; i++) {
      const c = 0.5 * (lo + hi);
      if (over(c)) hi = c;
      else lo = c;
    }
    return lo;
  };
  const d = 0.01;
  let left = X_MIN;
  let wall = true;
  for (let i = 1; x - i * d > X_MIN - 1e-12; i++) {
    const X = x - i * d;
    if (over(X)) {
      left = bisect(X + d, X);
      wall = false;
      break;
    }
  }
  if (wall && over(X_MIN)) {
    left = bisect(Math.min(x, X_MIN + d), X_MIN);
    wall = false;
  }
  let right = X_MAX;
  let escapes = true;
  for (let i = 1; x + i * d < X_MAX + 1e-12; i++) {
    const X = x + i * d;
    if (over(X)) {
      right = bisect(X - d, X);
      escapes = false;
      break;
    }
  }
  if (escapes && over(X_MAX)) {
    right = bisect(Math.max(x, X_MAX - d), X_MAX);
    escapes = false;
  }
  return { left: Math.min(left, x), right: Math.max(right, x), wall, escapes };
}

export interface FrictionScene {
  /** The track's nodes, heights in m. */
  profile: Profile;
  /** The rough stretch, or null. */
  rough: { lo: number; hi: number } | null;
  /** The mechanical energies at the start, J. */
  start: Energies;
  /** The start's height, m. */
  h0: number;
  events: TrackEvent[];
  exit: Exit | null;
  /** Where friction holds the car for good, or null. */
  stop: { time: number; x: number } | null;
  /** The greatest compression of the spring in the run, m, or 0. */
  compression: number;
  /** The run's last moment, s. */
  end: number;
}

export function sceneFor(p: FrictionParams, journey: Journey, end: number): FrictionScene {
  const pr = profile(p);
  const start = energies(p, pr, p.x0, p.v0);
  let compression = p.k > 0 && p.x0 < 0 ? -p.x0 : 0;
  if (p.k > 0) for (const e of journey.events) if (e.kind === "turn" && e.x < 0) compression = Math.max(compression, -e.x);
  const stop = journey.events.find((e) => e.kind === "stop");
  return {
    profile: pr,
    rough: roughStretch(p),
    start,
    h0: heightAt(pr, p.x0),
    events: journey.events,
    exit: journey.exit,
    stop: stop ? { time: stop.time, x: stop.x } : null,
    compression,
    end: journey.exit ? journey.exit.time : end,
  };
}

/** The frame for the car at x with velocity v and thermal energy Q at time t: [t, x, v, h, K, U_g, U_e, Q, E]. */
export function frameOf(p: FrictionParams, pr: Profile, t: number, x: number, v: number, Q: number): number[] {
  const e = energies(p, pr, x, v);
  return [t, x, v, heightAt(pr, x), e.K, e.gravity, e.spring, Q, e.E];
}

/**
 * The run: frames every dt × substeps while the car is on the track, and one more at the moment it reaches an end of
 * the track, where the run ends; at most until the run's length t_max.
 */
export function simulate(config: RunConfig<FrictionParams>): Run<FrictionParams, FrictionScene> {
  const p = config.params;
  const pr = profile(p);
  const h = config.dt;
  const every = config.substeps;
  const maxTime = Math.min(p.duration, MAX_TIME, config.frames * h * every);
  const states: number[] = [];
  const journey = follow(p, h, maxTime, (n, x, v, Q) => {
    if (n % every === 0) states.push(...frameOf(p, pr, n * h, x, v, Q));
  });
  if (journey.exit && journey.exit.time > 0) states.push(...frameOf(p, pr, journey.exit.time, journey.exit.x, journey.exit.v, journey.exit.Q));
  const scene = sceneFor(p, journey, Math.floor(maxTime / (h * every) + 1e-9) * h * every);
  return { config, frameCount: states.length / DIM, dim: DIM, timeline: [Float64Array.from(states)], scene };
}
