import type { Run, RunConfig } from "@phasorama/sim-core";
import { z } from "zod";

/**
 * Motion along a straight line with constant acceleration. Two movers, A and B, each from a start position x₀ with a
 * start velocity v₀ and an acceleration a, so that, while the acceleration holds,
 *
 *   v(t) = v₀ + a t,   x(t) = x₀ + v₀ t + ½ a t².
 *
 * A may coast at v₀ for a reaction time t_r before its acceleration starts (a driver who sees an obstacle and then
 * brakes). With `stops` on, a mover whose acceleration brings it to rest stays at rest, as a braking car does; with it
 * off, it turns back, as a ball rolled up a ramp or thrown up does. x = 0 is the ground for a fall and the start line
 * for a car: a run ends when a mover comes back to it moving backward, or at the duration t_max.
 *
 * The laboratory evaluates these formulas at every frame, so its states are the exact motion; its references
 * (science/fixtures/accelerated-motion-structure.json) are SymPy's derivations and SciPy's DOP853 integrating ẍ = a with
 * events for the stops, the turns, the ground and the meetings. The state at a frame is
 * [t, x_A, v_A, a_A, x_B, v_B, a_B] in s, m, m/s and m/s²; B's entries are zero when it is not shown.
 */
export const schema = z.strictObject({
  /** A's start position, m. */
  x0: z.number().min(0).max(200).meta({ step: 0.5, unit: "m" }),
  /** A's start velocity, m/s: negative toward x = 0. */
  v0: z.number().min(-30).max(30).meta({ step: 0.5, unit: "m/s" }),
  /** A's acceleration, m/s²: −9.81 for a fall measured upward. */
  a: z.number().min(-10).max(10).meta({ step: 0.01, unit: "m/s²" }),
  /** How long A coasts at v₀ before its acceleration starts, s. */
  reaction: z.number().min(0).max(3).meta({ step: 0.1, unit: "s" }),
  /** Whether a mover that comes to rest stays at rest (a car braking) or turns back (a ball on a ramp). */
  stops: z.boolean(),
  /** Whether B is on the line too. */
  second: z.boolean(),
  /** B's start position, m. */
  xB: z.number().min(0).max(200).meta({ step: 0.5, unit: "m" }),
  /** B's start velocity, m/s. */
  vB: z.number().min(-30).max(30).meta({ step: 0.5, unit: "m/s" }),
  /** B's acceleration, m/s². */
  aB: z.number().min(-10).max(10).meta({ step: 0.01, unit: "m/s²" }),
  /** The longest the run lasts, s. */
  duration: z.number().min(1).max(30).meta({ step: 0.5, unit: "s" }),
});
export type MotionParams = z.infer<typeof schema>;

/** Frames 0.02 s apart, up to 30 s. */
export const FRAME = 0.02;
export const MAX_TIME = 30;
/** The state's length: t, then x, v and a for A and for B. */
export const DIM = 7;

/** One mover: where it starts, how fast, its acceleration, how long it waits before accelerating, and whether it stops at rest. */
export interface Mover {
  x0: number;
  v0: number;
  a: number;
  delay: number;
  stops: boolean;
}

/** A stretch of constant acceleration: from time t, at position x with velocity v. It lasts until the next piece. */
export interface Piece {
  t: number;
  x: number;
  v: number;
  a: number;
}

export const moverA = (p: MotionParams): Mover => ({ x0: p.x0, v0: p.v0, a: p.a, delay: p.reaction, stops: p.stops });
export const moverB = (p: MotionParams): Mover => ({ x0: p.xB, v0: p.vB, a: p.aB, delay: 0, stops: p.stops });

/** Whether the acceleration slows the motion: it points against the velocity. */
const opposes = (v: number, a: number) => (v > 0 && a < 0) || (v < 0 && a > 0);

/**
 * The mover's motion as stretches of constant acceleration: coasting during its delay, then accelerating and, if it
 * stops at rest, at rest from the moment its velocity reaches zero.
 */
export function pieces(m: Mover): Piece[] {
  const out: Piece[] = [];
  let x = m.x0;
  if (m.delay > 0) {
    out.push({ t: 0, x, v: m.v0, a: 0 });
    x = m.x0 + m.v0 * m.delay;
  }
  out.push({ t: m.delay, x, v: m.v0, a: m.a });
  if (m.stops && opposes(m.v0, m.a)) {
    const tau = -m.v0 / m.a;
    out.push({ t: m.delay + tau, x: x - (m.v0 * m.v0) / (2 * m.a), v: 0, a: 0 });
  }
  return out;
}

/** Position, velocity and acceleration at time t ≥ 0, from the formulas of the piece t falls in. */
export function exact(ps: readonly Piece[], t: number): [number, number, number] {
  let p = ps[0]!;
  for (const q of ps) if (q.t <= t) p = q;
  const tau = t - p.t;
  return [p.x + p.v * tau + 0.5 * p.a * tau * tau, p.v + p.a * tau, p.a];
}

/** The roots τ > 0 of x + v τ + ½ a τ², smallest first, from the formula that keeps both accurate. */
export function roots(x: number, v: number, a: number): number[] {
  if (a === 0) return v !== 0 && -x / v > 0 ? [-x / v] : [];
  const disc = v * v - 2 * a * x;
  if (disc < 0) return [];
  const sq = Math.sqrt(disc);
  const q = -0.5 * (v + (v >= 0 ? sq : -sq));
  const r = q === 0 ? [0] : [q / (0.5 * a), x / q];
  return r.filter((tau) => tau > 0).sort((p, s) => p - s);
}

/** When the mover comes back to x = 0 moving backward, or null. A mover already there and heading back ends at once. */
export function groundTime(ps: readonly Piece[]): number | null {
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i]!;
    const end = i + 1 < ps.length ? ps[i + 1]!.t - p.t : Infinity;
    if (p.x < 0 || (p.x === 0 && (p.v < 0 || (p.v === 0 && p.a < 0)))) return p.t;
    for (const tau of roots(p.x, p.v, p.a)) if (tau <= end && p.v + p.a * tau <= 0) return p.t + tau;
  }
  return null;
}

/** Where and when a mover that stops comes to rest, or null. */
export function stopOf(m: Mover): { time: number; x: number } | null {
  if (!m.stops || !opposes(m.v0, m.a)) return null;
  const ps = pieces(m);
  const last = ps[ps.length - 1]!;
  return { time: last.t, x: last.x };
}

/** Where and when a mover that does not stop turns back (its velocity passes through zero), or null. */
export function turnOf(m: Mover): { time: number; x: number } | null {
  if (m.stops || !opposes(m.v0, m.a)) return null;
  const tau = -m.v0 / m.a;
  return { time: m.delay + tau, x: m.x0 + m.v0 * m.delay - (m.v0 * m.v0) / (2 * m.a) };
}

export interface MotionScene {
  a: Piece[];
  b: Piece[] | null;
  /** When the run ends, s, and why: its duration, a mover back at x = 0, or the frames running out. */
  end: number;
  endReason: "time" | "ground" | "frames";
  stopA: { time: number; x: number } | null;
  turnA: { time: number; x: number } | null;
  stopB: { time: number; x: number } | null;
  turnB: { time: number; x: number } | null;
  /** When A and B are at the same place (t > 0, up to four), and where. */
  meetings: { time: number; x: number }[];
  /** When A and B have the same velocity (t > 0, up to four), and how far apart they are then, x_B − x_A. */
  equalSpeeds: { time: number; gap: number }[];
}

/** The times where either mover changes acceleration, inside (0, end). */
function breaks(a: readonly Piece[], b: readonly Piece[], end: number): number[] {
  const ts = [0, ...a.map((p) => p.t), ...b.map((p) => p.t), end].filter((t) => t >= 0 && t <= end);
  return [...new Set(ts)].sort((p, s) => p - s);
}

/** A and B's meetings and moments of equal velocity up to `end`, stretch by stretch, from the difference of their formulas. */
export function encounters(a: readonly Piece[], b: readonly Piece[], end: number): Pick<MotionScene, "meetings" | "equalSpeeds"> {
  const meetings: { time: number; x: number }[] = [];
  const equalSpeeds: { time: number; gap: number }[] = [];
  const ts = breaks(a, b, end);
  for (let i = 0; i + 1 < ts.length; i++) {
    const s = ts[i]!;
    const len = ts[i + 1]! - s;
    const [xa, va, aa] = exact(a, s);
    const [xb, vb, ab] = exact(b, s);
    const dx = xa - xb;
    const dv = va - vb;
    const da = aa - ab;
    // The same motion over the whole stretch: always together, no single meeting.
    if (dx === 0 && dv === 0 && da === 0) continue;
    if (dx === 0 && s > 0 && !meetings.some((m) => Math.abs(m.time - s) < 1e-9)) meetings.push({ time: s, x: xa });
    for (const tau of roots(dx, dv, da)) {
      if (tau > len) break;
      const t = s + tau;
      if (!meetings.some((m) => Math.abs(m.time - t) < 1e-9)) meetings.push({ time: t, x: exact(a, t)[0] });
    }
    if (da !== 0) {
      const tau = -dv / da;
      if (tau > 0 && tau < len) {
        const t = s + tau;
        equalSpeeds.push({ time: t, gap: exact(b, t)[0] - exact(a, t)[0] });
      }
    }
  }
  return { meetings: meetings.slice(0, 4), equalSpeeds: equalSpeeds.slice(0, 4) };
}

/** The scene for parameters p and a run that may last at most `limit` seconds. */
export function sceneFor(p: MotionParams, limit = MAX_TIME): MotionScene {
  const ma = moverA(p);
  const mb = moverB(p);
  const a = pieces(ma);
  const b = p.second ? pieces(mb) : null;
  let end = Math.min(p.duration, limit);
  let endReason: MotionScene["endReason"] = p.duration <= limit ? "time" : "frames";
  for (const ps of b ? [a, b] : [a]) {
    const g = groundTime(ps);
    if (g !== null && g < end) {
      end = g;
      endReason = "ground";
    }
  }
  const met = b ? encounters(a, b, end) : { meetings: [], equalSpeeds: [] };
  return {
    a,
    b,
    end,
    endReason,
    stopA: stopOf(ma),
    turnA: turnOf(ma),
    stopB: b ? stopOf(mb) : null,
    turnB: b ? turnOf(mb) : null,
    ...met,
  };
}

/**
 * Frames every 0.02 s from t = 0 while they come before the run's end, and a last frame at the end itself; each holds
 * its time, so the clock reads the moment a mover lands rather than the next frame's.
 */
export function simulate(config: RunConfig<MotionParams>): Run<MotionParams, MotionScene> {
  const p = config.params;
  const h = config.dt * config.substeps;
  const scene = sceneFor(p, config.frames * h);
  const states: number[] = [];
  // At the ground a mover is at x = 0 exactly, not a rounding error below it.
  const snap = (x: number) => (Math.abs(x) < 1e-9 ? 0 : x);
  const push = (t: number) => {
    const [xa, va, aa] = exact(scene.a, t);
    const [xb, vb, ab] = scene.b ? exact(scene.b, t) : [0, 0, 0];
    states.push(t, snap(xa), va, aa, snap(xb), vb, ab);
  };
  const K = Math.floor(scene.end / h + 1e-9);
  for (let k = 0; k <= K; k++) push(Math.min(k * h, scene.end));
  if (scene.end - K * h > 1e-9) push(scene.end);
  return { config, frameCount: states.length / DIM, dim: DIM, timeline: [Float64Array.from(states)], scene };
}
