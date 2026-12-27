import { createRk4, dmath, type Derivative, type Run, type RunConfig } from "@phasorama/sim-core";
import { z } from "zod";

/**
 * A car of mass m on a track whose height above the ground is h(x) at the horizontal position x, held on its rails so
 * that it never leaves them, with no friction, g = 9.81 m/s² and, at the track's start, an optional spring of stiffness
 * k whose free end is at x = 0: for x < 0 the track is level and the car presses on the spring, compressing it by −x.
 * Measuring the velocity v along the track (positive to the right) and writing α for the track's angle above the
 * horizontal, tan α = h′(x), the car's law along the track is
 *
 *   m dv/dt = −m g sin α + F_e,   dx/dt = v cos α,   F_e = −k x [x < 0],
 *
 * since the normal force, across the track, does no work. Its energy
 *
 *   E = ½ m v² + m g (h(x) − h_ref) + ½ k x² [x < 0]
 *
 * stays what it was at the start: the kinetic energy K, the gravitational potential energy U_g measured from the height
 * h_ref where it is zero, and the elastic potential energy U_e. Moving h_ref changes U_g and E by the same amount and
 * the motion not at all.
 *
 * Each track is a few nodes (x, height) joined by smooth steps of degree seven, h = y₀ + (y₁ − y₀) S(u) with
 * S(u) = 35u⁴ − 84u⁵ + 70u⁶ − 20u⁷: the track is level at every node and its slope, curvature and the curvature's rate
 * are continuous, so the law above is smooth enough along it for fixed-step RK4 (steps of 0.5 ms) to keep its fourth
 * order through the nodes. Where the track is level and the car
 * is off its start (x < 0), the motion is exact: simple harmonic on the spring, or uniform without one. The run ends
 * where the car reaches an end of the track, the wall behind the spring at x = −2 m or the track's end at x = 12 m.
 *
 * The state at a frame is [t, x, v, h, K, U_g, U_e, E] in s, m, m/s, m and J. Its references
 * (science/fixtures/energy-track-structure.json) are SymPy's derivations and SciPy's DOP853 integrating the same law.
 */
export const TRACKS = ["level", "slide", "drop", "valley", "hill", "step", "coaster"] as const;
export type Track = (typeof TRACKS)[number];

/** Each track's nodes: x in m and the height as a fraction of H. The track is level at every node. */
export const SHAPES: Record<Track, readonly (readonly [number, number])[]> = {
  level: [
    [0, 0],
    [12, 0],
  ],
  slide: [
    [0, 1],
    [6, 0],
    [12, 0],
  ],
  drop: [
    [0, 1],
    [3, 0],
    [12, 0],
  ],
  valley: [
    [0, 1],
    [6, 0],
    [12, 1],
  ],
  hill: [
    [0, 0],
    [6, 1],
    [12, 0],
  ],
  step: [
    [0, 0],
    [4, 0],
    [8, 1],
    [12, 1],
  ],
  coaster: [
    [0, 1],
    [3, 0],
    [6, 0.6],
    [9, 0.2],
    [12, 1],
  ],
};

export const schema = z.strictObject({
  /** The track's shape. */
  track: z.enum(TRACKS),
  /** The track's greatest height, m. */
  H: z.number().min(0.5).max(10).meta({ step: 0.1, unit: "m" }),
  /** The car's mass, kg. */
  m: z.number().min(0.5).max(10).meta({ step: 0.1, unit: "kg" }),
  /** The spring's stiffness, N/m; zero for no spring. */
  k: z.number().min(0).max(2000).meta({ step: 10, unit: "N/m" }),
  /** Where the car starts, m: below zero it starts pressed on the spring, compressing it by −x₀. */
  x0: z.number().min(-1).max(12).meta({ step: 0.05, unit: "m" }),
  /** The car's start velocity along the track, m/s, positive to the right. */
  v0: z.number().min(-15).max(15).meta({ step: 0.1, unit: "m/s" }),
  /** The height where the gravitational potential energy is zero, m. */
  href: z.number().min(-5).max(10).meta({ step: 0.5, unit: "m" }),
  /** The run's length, s. */
  duration: z.number().min(1).max(20).meta({ step: 0.5, unit: "s" }),
});
export type EnergyParams = z.infer<typeof schema>;

export const G = 9.81;
/** The wall behind the spring and the track's end, m. */
export const X_MIN = -2;
export const X_MAX = 12;
/** The laboratory's step, s, and its frames, 0.02 s apart, up to 20 s. */
export const DT = 0.0005;
export const SUBSTEPS = 40;
export const MAX_TIME = 20;
/** The state's length: t, x, v, h, K, U_g, U_e, E. */
export const DIM = 8;

const HALF_PI = dmath.PI / 2;

/** The smooth step of degree seven and its rate: S(0) = 0, S(1) = 1, with S′, S″ and S‴ zero at both ends. */
export const smooth = (u: number): number => u * u * u * u * (35 + u * (-84 + u * (70 - 20 * u)));
export const smoothRate = (u: number): number => {
  const w = u * (1 - u);
  return 140 * w * w * w;
};

/** A track's nodes, with heights in m. */
export interface Profile {
  xs: readonly number[];
  ys: readonly number[];
}

export function profile(p: Pick<EnergyParams, "track" | "H">): Profile {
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

/** dx/dt = v cos α and dv/dt = −g sin α on the track; dx/dt = v and dv/dt = −(k/m) x off its start, where it is level. */
export function derivative(p: Pick<EnergyParams, "k" | "m">, pr: Profile): Derivative {
  const w2 = p.k / p.m;
  return (_t, u, out) => {
    const x = u[0]!;
    const v = u[1]!;
    if (x < 0) {
      out[0] = v;
      out[1] = -w2 * x;
      return;
    }
    const s = slopeAt(pr, x);
    const c = 1 / Math.sqrt(1 + s * s);
    out[0] = v * c;
    out[1] = -G * s * c;
  };
}

/** The energies of the car at x with velocity v along the track, J. */
export interface Energies {
  K: number;
  gravity: number;
  spring: number;
  E: number;
}

export function energies(p: Pick<EnergyParams, "m" | "k" | "href">, pr: Profile, x: number, v: number): Energies {
  const K = 0.5 * p.m * v * v;
  const gravity = p.m * G * (heightAt(pr, x) - p.href);
  const spring = x < 0 ? 0.5 * p.k * x * x : 0;
  return { K, gravity, spring, E: K + gravity + spring };
}

/** The potential energy U(x) = m g (h(x) − h_ref) + ½ k x² [x < 0], J. */
export function potential(p: Pick<EnergyParams, "m" | "k" | "href">, pr: Profile, x: number): number {
  return p.m * G * (heightAt(pr, x) - p.href) + (x < 0 ? 0.5 * p.k * x * x : 0);
}

/** What happens along the way: a turn (v = 0), passing an inner node, touching the spring or leaving it. */
export type EventKind = "turn" | "pass" | "touch" | "leave";

export interface TrackEvent {
  kind: EventKind;
  time: number;
  x: number;
  /** The velocity along the track, m/s: zero at a turn. */
  v: number;
}

/** Where the car reaches an end of the track and the run ends: the wall at X_MIN or the end at X_MAX. */
export interface Exit {
  time: number;
  x: number;
  v: number;
  side: "left" | "right";
}

export interface Journey {
  events: TrackEvent[];
  exit: Exit | null;
}

/** A stretch off the track's start, where the track is level: from time t at x ≤ 0 with velocity v. */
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
  // At x = 0 heading left, the phase starts at −π.
  if (psi > 0) psi -= dmath.TAU;
  const turn = psi < -HALF_PI ? q.t + (-HALF_PI - psi) / omega : null;
  if (R > -X_MIN) {
    const wall = -dmath.PI - dmath.asin(X_MIN / R);
    if (psi < wall) return { time: q.t + (wall - psi) / omega, kind: "wall", v: R * omega * dmath.cos(wall), turn: null };
  }
  return { time: q.t + -psi / omega, kind: "track", v: R * omega, turn };
}

/**
 * Follows the car with RK4 steps of h from the start until it reaches an end of the track (or `maxTime`), calling
 * `onStep(n, x, v)` at every step n, n = 0 for the start. Within a step that leaves the track's start, passes its end,
 * turns back or passes a node, the exact moment is found by Newton's method on a partial RK4 step from the step's start,
 * bracketed so that it cannot leave the step. Off the track's start the motion is exact.
 */
export function follow(p: EnergyParams, h: number, maxTime = MAX_TIME, onStep?: (n: number, x: number, v: number) => void): Journey {
  const pr = profile(p);
  const f = derivative(p, pr);
  const rk = createRk4(2);
  const part = createRk4(2);
  const u = new Float64Array([p.x0, p.v0]);
  const a = new Float64Array(2);
  const s = new Float64Array(2);
  const ds = new Float64Array(2);
  const events: TrackEvent[] = [];
  const omega = p.k > 0 ? Math.sqrt(p.k / p.m) : 0;
  const inner = pr.xs.slice(1, -1);
  onStep?.(0, u[0]!, u[1]!);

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

  let t = 0;
  let flat: Flat | null = u[0]! < 0 || (u[0] === 0 && u[1]! < 0) ? { t: 0, x: u[0]!, v: u[1]! } : null;
  let end = flat ? flatEnd(omega, flat) : null;
  let turned = false;
  const steps = Math.ceil(maxTime / h - 1e-9);
  for (let n = 1; n <= steps; n++) {
    const tn = n * h;
    for (;;) {
      if (flat && end) {
        if (end.turn !== null && !turned && end.turn <= tn && end.turn <= end.time) {
          events.push({ kind: "turn", time: end.turn, x: flatAt(omega, flat, end.turn)[0], v: 0 });
          turned = true;
        }
        if (end.time > tn) {
          const [x, v] = flatAt(omega, flat, tn);
          u[0] = x;
          u[1] = v;
          t = tn;
          break;
        }
        if (end.kind === "wall") return { events, exit: { time: end.time, x: X_MIN, v: end.v, side: "left" } };
        // Back on the track at x = 0, heading right.
        if (omega > 0) events.push({ kind: "leave", time: end.time, x: 0, v: end.v });
        u[0] = 0;
        u[1] = end.v;
        t = end.time;
        flat = null;
        end = null;
        if (t >= tn) break;
        continue;
      }
      step = tn - t;
      a.set(u);
      rk.step(f, t, u, step);
      const left = u[0]! < 0 ? root(0, 0) : Infinity;
      const right = u[0]! > X_MAX ? root(0, X_MAX) : Infinity;
      const stop = Math.min(left, right);
      const found: TrackEvent[] = [];
      if ((a[1]! > 0 && u[1]! <= 0) || (a[1]! < 0 && u[1]! >= 0)) {
        const tau = root(1, 0);
        if (tau <= stop) {
          partial(tau);
          found.push({ kind: "turn", time: t + tau, x: s[0]!, v: 0 });
        }
      }
      for (const X of inner) {
        if ((a[0]! - X) * (u[0]! - X) < 0 || (u[0] === X && a[0] !== X)) {
          const tau = root(0, X);
          if (tau <= stop) {
            partial(tau);
            found.push({ kind: "pass", time: t + tau, x: X, v: s[1]! });
          }
        }
      }
      found.sort((e1, e2) => e1.time - e2.time);
      events.push(...found);
      if (left <= right && left !== Infinity) {
        partial(left);
        t += left;
        flat = { t, x: 0, v: s[1]! };
        end = flatEnd(omega, flat);
        turned = false;
        if (omega > 0) events.push({ kind: "touch", time: t, x: 0, v: s[1]! });
        continue;
      }
      if (right !== Infinity) {
        partial(right);
        return { events, exit: { time: t + right, x: X_MAX, v: s[1]!, side: "right" } };
      }
      t = tn;
      break;
    }
    onStep?.(n, u[0]!, u[1]!);
  }
  return { events, exit: null };
}

/** Where the energy lets the car go: the interval around the start where U(x) ≤ E, and whether it reaches the wall or the track's end. */
export interface Region {
  left: number;
  right: number;
  wall: boolean;
  escapes: boolean;
}

/**
 * The interval around x₀ where U(x) ≤ E: scanning out from the start in steps of 1 cm for the first point where
 * U > E, then bisecting. A car let go at rest stands at one end of its interval.
 */
export function region(p: EnergyParams, pr: Profile = profile(p), E = energies(p, pr, p.x0, p.v0).E): Region {
  const over = (x: number) => potential(p, pr, x) - E > 0;
  const bisect = (inside: number, outside: number) => {
    let a = inside;
    let b = outside;
    for (let i = 0; i < 80 && dmath.abs(b - a) > 1e-13; i++) {
      const c = 0.5 * (a + b);
      if (over(c)) b = c;
      else a = c;
    }
    return a;
  };
  const d = 0.01;
  let left = X_MIN;
  let wall = true;
  for (let i = 1; p.x0 - i * d > X_MIN - 1e-12; i++) {
    const x = p.x0 - i * d;
    if (over(x)) {
      left = bisect(x + d, x);
      wall = false;
      break;
    }
  }
  if (wall && over(X_MIN)) {
    left = bisect(Math.min(p.x0, X_MIN + d), X_MIN);
    wall = false;
  }
  let right = X_MAX;
  let escapes = true;
  for (let i = 1; p.x0 + i * d < X_MAX + 1e-12; i++) {
    const x = p.x0 + i * d;
    if (over(x)) {
      right = bisect(x - d, x);
      escapes = false;
      break;
    }
  }
  if (escapes && over(X_MAX)) {
    right = bisect(Math.max(p.x0, X_MAX - d), X_MAX);
    escapes = false;
  }
  return { left: Math.min(left, p.x0), right: Math.max(right, p.x0), wall, escapes };
}

/** The track's equilibria: its inner nodes that are a valley (stable) or a top (unstable); and the spring's free end when it is a valley. */
export function equilibria(p: Pick<EnergyParams, "k">, pr: Profile): { x: number; h: number; kind: "stable" | "unstable" }[] {
  const out: { x: number; h: number; kind: "stable" | "unstable" }[] = [];
  if (p.k > 0 && pr.ys[1]! > pr.ys[0]!) out.push({ x: 0, h: pr.ys[0]!, kind: "stable" });
  for (let i = 1; i < pr.xs.length - 1; i++) {
    const y = pr.ys[i]!;
    if (y < pr.ys[i - 1]! && y < pr.ys[i + 1]!) out.push({ x: pr.xs[i]!, h: y, kind: "stable" });
    else if (y > pr.ys[i - 1]! && y > pr.ys[i + 1]!) out.push({ x: pr.xs[i]!, h: y, kind: "unstable" });
  }
  return out;
}

export interface EnergyScene {
  /** The track's nodes, heights in m. */
  profile: Profile;
  /** The energies at the start, J. */
  start: Energies;
  /** The start's height, m. */
  h0: number;
  /** Where the energy lets the car go. */
  region: Region;
  equilibria: { x: number; h: number; kind: "stable" | "unstable" }[];
  events: TrackEvent[];
  exit: Exit | null;
  /** The greatest compression of the spring in the run, m, or 0. */
  compression: number;
  /** The run's last moment, s. */
  end: number;
}

export function sceneFor(p: EnergyParams, journey: Journey, end: number): EnergyScene {
  const pr = profile(p);
  const start = energies(p, pr, p.x0, p.v0);
  let compression = p.k > 0 && p.x0 < 0 ? -p.x0 : 0;
  if (p.k > 0) for (const e of journey.events) if (e.kind === "turn" && e.x < 0) compression = Math.max(compression, -e.x);
  return {
    profile: pr,
    start,
    h0: heightAt(pr, p.x0),
    region: region(p, pr, start.E),
    equilibria: equilibria(p, pr),
    events: journey.events,
    exit: journey.exit,
    compression,
    end: journey.exit ? journey.exit.time : end,
  };
}

/** The frame for the car at x with velocity v at time t: [t, x, v, h, K, U_g, U_e, E]. */
export function frameOf(p: EnergyParams, pr: Profile, t: number, x: number, v: number): number[] {
  const e = energies(p, pr, x, v);
  return [t, x, v, heightAt(pr, x), e.K, e.gravity, e.spring, e.E];
}

/**
 * The run: frames every dt × substeps while the car is on the track, and one more at the moment it reaches an end of
 * the track, where the run ends; at most until the run's length t_max.
 */
export function simulate(config: RunConfig<EnergyParams>): Run<EnergyParams, EnergyScene> {
  const p = config.params;
  const pr = profile(p);
  const h = config.dt;
  const every = config.substeps;
  const maxTime = Math.min(p.duration, MAX_TIME, config.frames * h * every);
  const states: number[] = [];
  const journey = follow(p, h, maxTime, (n, x, v) => {
    if (n % every === 0) states.push(...frameOf(p, pr, n * h, x, v));
  });
  if (journey.exit && journey.exit.time > 0) states.push(...frameOf(p, pr, journey.exit.time, journey.exit.x, journey.exit.v));
  const scene = sceneFor(p, journey, Math.floor(maxTime / (h * every) + 1e-9) * h * every);
  return { config, frameCount: states.length / DIM, dim: DIM, timeline: [Float64Array.from(states)], scene };
}
