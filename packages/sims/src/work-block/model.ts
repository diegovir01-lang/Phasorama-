import { dmath, type Run, type RunConfig } from "@phasorama/sim-core";
import { z } from "zod";

/**
 * A block of mass m on a surface tilted by θ (θ = 0 is a level floor), pulled by a rope with a force F at an angle φ
 * above the surface (below it when φ < 0) over a stretch of floor L long that starts where the block starts, with
 * static and kinetic friction coefficients μ_s and μ_k, an optional spring of stiffness k at the foot of the floor and
 * g = 9.81 m/s². Measuring x along the surface, up the slope (to the right on a level floor), with the spring's free end
 * at x = 0 so that the block presses on it while x < 0, Newton's second law along the surface reads
 *
 *   m a = F cos φ [x₀ ≤ x < x₀ + L] − m g sin θ − k x [x < 0] + f,   N = m g cos θ − F sin φ [x₀ ≤ x < x₀ + L],
 *
 * where the friction f is kinetic, f = −μ_k N sign(v), while the block slides, and static while it is at rest: it then
 * takes whatever value keeps the block still, as long as that is no more than μ_s N. The normal force never goes below
 * zero: a rope that would lift the block off the surface leaves it there with N = 0. Every force but the spring's is
 * constant between the moments the block crosses an edge of the rope's stretch or the spring's end and comes to rest or
 * starts, and the spring's is linear in x, so the motion is stretches of constant acceleration and of simple harmonic
 * motion, each evaluated exactly at every frame (ADR-052).
 *
 * The work each force has done since the start follows: the rope's, F cos φ times the length of its stretch the block
 * has crossed; gravity's, −m g sin θ (x − x₀); the spring's, ½ k (min(x₀, 0)² − min(x, 0)²); the normal force's, zero;
 * and the friction's, −μ_k N times the distance slid, added stretch by stretch. Their sum is ½ m v² − ½ m v₀², the
 * work–energy theorem, at every frame.
 *
 * The state at a frame is [t, x, v, a, P, N, f, F_e, W_F, W_g, W_f, W_e, K]: time, position, velocity, acceleration,
 * the rope's pull along the surface, the normal force, the friction, the spring's force, the works of the rope,
 * gravity, friction and the spring, and the kinetic energy, in s, m, m/s, m/s², N and J. Its references
 * (science/fixtures/work-block-structure.json) are SymPy's derivations and SciPy's DOP853 integrating the same law with
 * the works as extra unknowns, with events for the edges and the stops.
 */
export const schema = z.strictObject({
  /** The block's mass, kg. */
  m: z.number().min(0.5).max(10).meta({ step: 0.1, unit: "kg" }),
  /** The rope's pull, N. */
  F: z.number().min(0).max(50).meta({ step: 0.5, unit: "N" }),
  /** The rope's angle above the surface, degrees; below it when negative (a push down and along). */
  phi: z.number().min(-60).max(60).meta({ step: 1, unit: "°" }),
  /** How long the stretch of floor the rope pulls over is, m, from where the block starts. */
  reach: z.number().min(0).max(50).meta({ step: 0.5, unit: "m" }),
  /** The surface's tilt, degrees. */
  theta: z.number().min(0).max(45).meta({ step: 1, unit: "°" }),
  /** The coefficient of static friction. */
  muS: z.number().min(0).max(1).meta({ step: 0.01 }),
  /** The coefficient of kinetic friction. */
  muK: z.number().min(0).max(1).meta({ step: 0.01 }),
  /** The spring's stiffness, N/m; zero for no spring. */
  k: z.number().min(0).max(500).meta({ step: 10, unit: "N/m" }),
  /** Where the block starts, m: below zero it starts pressed on the spring, compressing it by −x₀. */
  x0: z.number().min(-0.5).max(5).meta({ step: 0.05, unit: "m" }),
  /** The block's start velocity along the surface, m/s. */
  v0: z.number().min(-10).max(10).meta({ step: 0.5, unit: "m/s" }),
  /** The run's length, s. */
  duration: z.number().min(1).max(20).meta({ step: 0.5, unit: "s" }),
});
export type WorkParams = z.infer<typeof schema>;

export const G = 9.81;
/** Frames 0.02 s apart, up to 20 s. */
export const FRAME = 0.02;
export const MAX_TIME = 20;
/** The state's length: t, x, v, a, the pull, the normal force, the friction, the spring, four works and K. */
export const DIM = 13;

/** How the block moves in a stretch: at rest, or sliding up or down the slope. */
export type Motion = -1 | 0 | 1;

/** A stretch from time t, at x with velocity v, in which the forces follow one law; it lasts until the next piece. */
export interface Piece {
  t: number;
  x: number;
  v: number;
  /** The acceleration at the stretch's start; it holds through the stretch off the spring. */
  a: number;
  motion: Motion;
  /** Whether the block presses on the spring in this stretch. */
  spring: boolean;
  /** Whether the rope pulls in this stretch. */
  pulled: boolean;
  /** The rope's pull along the surface, F cos φ, or zero, N. */
  pull: number;
  /** The normal force, N. */
  normal: number;
  /** The friction, N: static while at rest, kinetic while sliding. */
  friction: number;
  /** The forces along the surface but the spring's: pull − m g sin θ + f, N. */
  constant: number;
  /** The work friction has done before this stretch, J. */
  wf: number;
}

export interface Forces {
  /** The weight m g, its part down the slope m g sin θ and its part into the surface m g cos θ, N. */
  weight: number;
  along: number;
  across: number;
  /** The rope's pull along the surface, F cos φ, and the part lifting the block, F sin φ, N. */
  pullAlong: number;
  lift: number;
}

const rad = (deg: number) => (deg * dmath.PI) / 180;

export function forces(p: WorkParams): Forces {
  const th = rad(p.theta);
  const ph = rad(p.phi);
  const weight = p.m * G;
  return { weight, along: weight * dmath.sin(th), across: weight * dmath.cos(th), pullAlong: p.F * dmath.cos(ph), lift: p.F * dmath.sin(ph) };
}

/** Whether the run has a rope pulling at all. */
export const hasPull = (p: WorkParams) => p.F > 0 && p.reach > 0;

/** The normal force with or without the rope's lift, never below zero, N. */
export function normalFor(p: WorkParams, pulled: boolean): number {
  const f = forces(p);
  return Math.max(0, f.across - (pulled ? f.lift : 0));
}

/** The spring's force on the block at x, N: −k x while it presses on the spring (x < 0), else zero. */
export const springForce = (p: WorkParams, x: number) => (p.k > 0 && x < 0 ? 0 - p.k * x : 0);

/**
 * Whether the rope pulls and the spring pushes at x for a block heading s: at an edge, what lies ahead. The rope pulls
 * over x₀ ≤ x < x₀ + L, the spring for x < 0.
 */
export function region(p: WorkParams, x: number, s: Motion): { pulled: boolean; spring: boolean } {
  const lo = p.x0;
  const hi = p.x0 + p.reach;
  const pulled = hasPull(p) && (s === 0 ? x >= lo && x < hi : (x > lo || (x === lo && s > 0)) && (x < hi || (x === hi && s < 0)));
  const spring = p.k > 0 && (x < 0 || (x === 0 && s < 0));
  return { pulled, spring };
}

/**
 * The stretch that starts at time t, at x with velocity v, friction having done wf joules before it. Sliding, kinetic
 * friction opposes the velocity. At rest, the block stays put while the other forces along the surface, D, are no
 * more than static friction can hold, |D| ≤ μ_s N (and than kinetic friction could, so that a block that starts would
 * not stop again at once); otherwise it starts toward D, with kinetic friction against it.
 */
export function stretch(p: WorkParams, t: number, x: number, v: number, wf: number): Piece {
  const f = forces(p);
  const rest = (): Piece => {
    const here = region(p, x, 0);
    const pull = here.pulled ? f.pullAlong : 0;
    const D = pull - f.along + springForce(p, x);
    // `0 - …` rather than `-…`, so that no friction is +0, never −0.
    return { t, x, v: 0, a: 0, motion: 0, spring: here.spring, pulled: here.pulled, pull, normal: normalFor(p, here.pulled), friction: 0 - D, constant: pull - f.along - D, wf };
  };
  let s: Motion;
  if (v !== 0) s = v > 0 ? 1 : -1;
  else {
    const here = region(p, x, 0);
    const N = normalFor(p, here.pulled);
    const D = (here.pulled ? f.pullAlong : 0) - f.along + springForce(p, x);
    if (!(dmath.abs(D) > p.muS * N && dmath.abs(D) > p.muK * N)) return rest();
    s = D > 0 ? 1 : -1;
  }
  const r = region(p, x, s);
  const normal = normalFor(p, r.pulled);
  const friction = 0 - s * p.muK * normal;
  const pull = r.pulled ? f.pullAlong : 0;
  const constant = pull - f.along + friction;
  const a = (constant + (r.spring ? 0 - p.k * x : 0)) / p.m;
  // A block that would start against its own acceleration, at an edge where the forces jump, stays put.
  if (v === 0 && s * a <= 0) return rest();
  return { t, x, v, a, motion: s, spring: r.spring, pulled: r.pulled, pull, normal, friction, constant, wf };
}

/** Position, velocity and acceleration a time τ into a stretch, from its formulas. */
export function evaluate(p: WorkParams, q: Piece, tau: number): [number, number, number] {
  if (q.motion === 0) return [q.x, 0, 0];
  if (!q.spring) return [q.x + q.v * tau + 0.5 * q.a * tau * tau, q.v + q.a * tau, q.a];
  const w = dmath.sqrt(p.k / p.m);
  const c = q.constant / p.k;
  const dx = q.x - c;
  const cs = dmath.cos(w * tau);
  const sn = dmath.sin(w * tau);
  const X = c + dx * cs + (q.v / w) * sn;
  return [X, (0 - w) * dx * sn + q.v * cs, (q.constant - p.k * X) / p.m];
}

/** The edges where the forces change: the spring's end, and the two ends of the rope's stretch. */
function edges(p: WorkParams): number[] {
  const out: number[] = [];
  if (p.k > 0) out.push(0);
  if (hasPull(p)) out.push(p.x0, p.x0 + p.reach);
  return out;
}

/** How long a stretch lasts until its velocity reaches zero, Infinity if it never does. */
export function untilRest(p: WorkParams, q: Piece): number {
  if (q.motion === 0) return Infinity;
  if (!q.spring) return q.v !== 0 && q.v * q.a < 0 ? (0 - q.v) / q.a : Infinity;
  // On the spring, x − c = R cos(ωτ − δ) and v = −Rω sin(ωτ − δ): the velocity is next zero where ωτ − δ is a multiple of π.
  const w = dmath.sqrt(p.k / p.m);
  const c = q.constant / p.k;
  const psi0 = 0 - dmath.atan2(q.v / w, q.x - c);
  const n = dmath.floor(psi0 / dmath.PI) + 1;
  return (n * dmath.PI - psi0) / w;
}

/** How long a stretch takes to reach x = B ahead of it, before its velocity reaches zero; Infinity if it does not. */
export function until(p: WorkParams, q: Piece, B: number, rest: number): number {
  const s = q.motion;
  const d = B - q.x;
  if (s === 0 || s * d <= 0) return Infinity;
  if (!q.spring) {
    if (q.a === 0) return q.v !== 0 ? d / q.v : Infinity;
    const disc = q.v * q.v + 2 * q.a * d;
    if (disc < 0) return Infinity;
    // The first root, in a form that does not cancel: v and the root share the motion's sign.
    const tau = (2 * d) / (q.v + s * dmath.sqrt(disc));
    return tau <= rest ? tau : Infinity;
  }
  const w = dmath.sqrt(p.k / p.m);
  const c = q.constant / p.k;
  const dx = q.x - c;
  const R = dmath.sqrt(dx * dx + (q.v / w) * (q.v / w));
  const psi0 = 0 - dmath.atan2(q.v / w, dx);
  const n = dmath.floor(psi0 / dmath.PI) + 1;
  // Where this half swing ends, x − c = R cos(nπ): B lies ahead of that turning point, or the swing never reaches it.
  const turn = c + (n % 2 === 0 ? R : 0 - R);
  if (s * (turn - B) < 0) return Infinity;
  const qq = Math.max(-1, Math.min(1, (B - c) / R));
  // In the half swing ((n − 1)π, nπ], cos rises when n is even and falls when it is odd.
  const psi = n % 2 === 0 ? n * dmath.PI - dmath.acos(qq) : (n - 1) * dmath.PI + dmath.acos(qq);
  const tau = (psi - psi0) / w;
  return Math.max(0, Math.min(tau, rest));
}

/** The block's motion up to `end` as stretches: a new one at every edge it crosses and wherever it comes to rest or starts. */
export function pieces(p: WorkParams, end: number): Piece[] {
  const out: Piece[] = [];
  const bs = edges(p);
  let t = 0;
  let x = p.x0;
  let v = p.v0;
  let wf = 0;
  for (let guard = 0; guard < 4000; guard++) {
    const q = stretch(p, t, x, v, wf);
    out.push(q);
    if (q.motion === 0) break;
    const rest = untilRest(p, q);
    let tau = rest;
    let at: number | null = null;
    for (const B of bs) {
      const tb = until(p, q, B, rest);
      if (tb < tau) {
        tau = tb;
        at = B;
      }
    }
    if (t + tau >= end) break;
    const [X, V] = evaluate(p, q, tau);
    x = at ?? X;
    v = at === null ? 0 : V;
    wf = q.wf + q.friction * (x - q.x);
    t += tau;
  }
  return out;
}

/** The stretch time t falls in. */
export function pieceAt(ps: readonly Piece[], t: number): Piece {
  let p = ps[0]!;
  for (const q of ps) if (q.t <= t) p = q;
  return p;
}

/** Position, velocity and acceleration at time t ≥ 0. */
export function exact(p: WorkParams, ps: readonly Piece[], t: number): [number, number, number] {
  const q = pieceAt(ps, t);
  return evaluate(p, q, t - q.t);
}

export interface Works {
  /** The rope's work, F cos φ times the length of its stretch crossed, J. */
  rope: number;
  /** Gravity's, −m g sin θ (x − x₀), J. */
  gravity: number;
  /** Friction's, −μ_k N times the distance slid, J. */
  friction: number;
  /** The spring's, ½ k (min(x₀, 0)² − min(x, 0)²), J. */
  spring: number;
  /** Their sum, the net work, J. */
  net: number;
  /** The kinetic energy ½ m v² and its change since the start, J. */
  K: number;
  dK: number;
}

/** The work each force has done from the start to a moment in stretch q, where the block is at x with velocity v. */
export function works(p: WorkParams, q: Piece, x: number, v: number): Works {
  const f = forces(p);
  const lo = p.x0;
  const hi = p.x0 + p.reach;
  const rope = hasPull(p) ? f.pullAlong * (Math.max(lo, Math.min(hi, x)) - lo) : 0;
  const gravity = 0 - f.along * (x - p.x0);
  const friction = q.wf + q.friction * (x - q.x);
  const c0 = Math.min(p.x0, 0);
  const c1 = Math.min(x, 0);
  const spring = p.k > 0 ? 0.5 * p.k * (c0 * c0 - c1 * c1) : 0;
  const K = 0.5 * p.m * v * v;
  return { rope, gravity, friction, spring, net: rope + gravity + friction + spring, K, dK: K - 0.5 * p.m * p.v0 * p.v0 };
}

export interface WorkScene {
  pieces: Piece[];
  end: number;
  weight: number;
  along: number;
  across: number;
  pullAlong: number;
  lift: number;
  /** The most static friction can hold at the start, μ_s N, N. */
  holdMax: number;
  /** The kinetic energy at the start, J. */
  K0: number;
  /** When and where the block comes to rest and stays (after sliding). */
  stops: { time: number; x: number }[];
  /** When and where its velocity passes through zero and it slides back. */
  turns: { time: number; x: number }[];
  /** When it leaves the rope's stretch at its far end, x₀ + L, and how fast. */
  releases: { time: number; v: number }[];
  /** When it passes back through its start, x₀, heading down the slope, and how fast. */
  returns: { time: number; v: number }[];
  /** When it reaches the spring (enter) or leaves it, and how fast. */
  contacts: { time: number; v: number; enter: boolean }[];
  /** The most the spring is compressed in the run, m. */
  compression: number;
}

export function sceneFor(p: WorkParams, limit = MAX_TIME): WorkScene {
  const end = Math.min(p.duration, limit);
  const ps = pieces(p, end);
  const f = forces(p);
  const stops: WorkScene["stops"] = [];
  const turns: WorkScene["turns"] = [];
  const releases: WorkScene["releases"] = [];
  const contacts: WorkScene["contacts"] = [];
  const returns: WorkScene["returns"] = [];
  ps.forEach((q, i) => {
    if (q.motion !== -1 || q.x <= p.x0) return;
    const tb = until(p, q, p.x0, untilRest(p, q));
    const stop = i + 1 < ps.length ? ps[i + 1]!.t : end;
    if (q.t + tb <= stop) returns.push({ time: q.t + tb, v: evaluate(p, q, tb)[1] });
  });
  let low = Math.min(p.x0, exact(p, ps, end)[0]);
  for (let i = 1; i < ps.length; i++) {
    const q = ps[i]!;
    const prev = ps[i - 1]!;
    low = Math.min(low, q.x);
    if (prev.pulled && !q.pulled && q.x === p.x0 + p.reach && q.motion === 1) releases.push({ time: q.t, v: q.v });
    if (prev.spring !== q.spring && q.motion !== 0) contacts.push({ time: q.t, v: q.v, enter: q.spring });
    if (q.v !== 0 || prev.motion === 0) continue;
    if (q.motion === 0) stops.push({ time: q.t, x: q.x });
    else if (q.motion === -prev.motion) turns.push({ time: q.t, x: q.x });
  }
  const first = region(p, p.x0, 0);
  return {
    pieces: ps,
    end,
    ...f,
    holdMax: p.muS * normalFor(p, first.pulled),
    K0: 0.5 * p.m * p.v0 * p.v0,
    stops,
    turns,
    releases,
    returns,
    contacts,
    compression: p.k > 0 ? Math.max(0, 0 - low) : 0,
  };
}

/** Frames every 0.02 s from t = 0 to the end of the run, each with its time. */
export function simulate(config: RunConfig<WorkParams>): Run<WorkParams, WorkScene> {
  const p = config.params;
  const h = config.dt * config.substeps;
  const scene = sceneFor(p, config.frames * h);
  const states: number[] = [];
  const push = (t: number) => {
    const q = pieceAt(scene.pieces, t);
    const [x, v, a] = evaluate(p, q, t - q.t);
    const w = works(p, q, x, v);
    states.push(t, x, v, a, q.pull, q.normal, q.friction, q.spring ? springForce(p, x) : 0, w.rope, w.gravity, w.friction, w.spring, w.K);
  };
  const K = Math.floor(scene.end / h + 1e-9);
  for (let k = 0; k <= K; k++) push(Math.min(k * h, scene.end));
  if (scene.end - K * h > 1e-9) push(scene.end);
  return { config, frameCount: states.length / DIM, dim: DIM, timeline: [Float64Array.from(states)], scene };
}
