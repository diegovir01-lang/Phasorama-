import { dmath, type Run, type RunConfig } from "@phasorama/sim-core";
import { z } from "zod";

/**
 * A block of mass m on a surface tilted by θ (θ = 0 is a level floor), pushed along the surface by a force F for the
 * first T seconds, with static and kinetic friction coefficients μ_s and μ_k and g = 9.81 m/s². Measuring x along the
 * surface, up the slope (to the right on a level floor), Newton's second law along the surface reads
 *
 *   m a = F − m g sin θ + f,   with the normal force N = m g cos θ,
 *
 * where the friction f is kinetic, f = −μ_k N sign(v), while the block slides, and static while it is at rest: it then
 * takes whatever value keeps the block still, f = −(F − m g sin θ), as long as that is no more than μ_s N. Every force is
 * constant between the moments the push stops and the block comes to rest or starts, so the motion is a few stretches
 * of constant acceleration, evaluated exactly at every frame (ADR-051).
 *
 * The state at a frame is [t, x, v, a, F, f] in s, m, m/s, m/s² and N. Its references
 * (science/fixtures/newton-block-structure.json) are SymPy's derivations and SciPy's DOP853 integrating the same law
 * with events for the stops.
 */
export const schema = z.strictObject({
  /** The block's mass, kg. */
  m: z.number().min(0.5).max(20).meta({ step: 0.1, unit: "kg" }),
  /** The push along the surface, N: positive up the slope (to the right on a level floor). */
  F: z.number().min(-100).max(100).meta({ step: 0.5, unit: "N" }),
  /** How long the push lasts, s; after it the block is left to itself. */
  push: z.number().min(0).max(20).meta({ step: 0.5, unit: "s" }),
  /** The surface's tilt, degrees. */
  theta: z.number().min(0).max(60).meta({ step: 1, unit: "°" }),
  /** The coefficient of static friction. */
  muS: z.number().min(0).max(1).meta({ step: 0.01 }),
  /** The coefficient of kinetic friction. */
  muK: z.number().min(0).max(1).meta({ step: 0.01 }),
  /** The block's start velocity along the surface, m/s. */
  v0: z.number().min(-20).max(20).meta({ step: 0.5, unit: "m/s" }),
  /** The run's length, s. */
  duration: z.number().min(1).max(20).meta({ step: 0.5, unit: "s" }),
});
export type BlockParams = z.infer<typeof schema>;

export const G = 9.81;
/** Frames 0.02 s apart, up to 20 s. */
export const FRAME = 0.02;
export const MAX_TIME = 20;
/** The state's length: t, x, v, a, the push and the friction. */
export const DIM = 6;

/** How the block moves in a stretch: at rest, or sliding up or down the slope. */
export type Motion = -1 | 0 | 1;

/** A stretch of constant forces from time t, at x with velocity v; it lasts until the next piece. */
export interface Piece {
  t: number;
  x: number;
  v: number;
  a: number;
  /** The push in this stretch, N. */
  push: number;
  /** The friction in this stretch, N: static while at rest, kinetic while sliding. */
  friction: number;
  motion: Motion;
}

/** The forces the block's mass and the slope fix: the weight mg, its part down the slope mg sin θ and the normal force mg cos θ, N. */
export function forces(p: BlockParams): { weight: number; along: number; normal: number } {
  const th = (p.theta * dmath.PI) / 180;
  const weight = p.m * G;
  return { weight, along: weight * dmath.sin(th), normal: weight * dmath.cos(th) };
}

/**
 * The stretch that starts at time t, at x with velocity v, under a push. Sliding, kinetic friction opposes the
 * velocity. At rest, the block stays put while the push and the weight's part along the slope, D = push − mg sin θ,
 * are no more than static friction can hold, |D| ≤ μ_s N (and than kinetic friction could, so that a block that starts
 * would not stop again at once); otherwise it starts toward D, with kinetic friction against it.
 */
export function stretch(p: BlockParams, t: number, x: number, v: number, push: number): Piece {
  const { along, normal } = forces(p);
  const kinetic = p.muK * normal;
  if (v !== 0) {
    const friction = v > 0 ? 0 - kinetic : kinetic;
    return { t, x, v, a: (push - along + friction) / p.m, push, friction, motion: v > 0 ? 1 : -1 };
  }
  const D = push - along;
  const free = dmath.abs(D) > p.muS * normal && dmath.abs(D) > kinetic;
  // `0 - …` rather than `-…`, so that no friction is +0, never −0.
  if (!free) return { t, x, v: 0, a: 0, push, friction: 0 - D, motion: 0 };
  const s: Motion = D > 0 ? 1 : -1;
  const friction = 0 - s * kinetic;
  return { t, x, v: 0, a: (D + friction) / p.m, push, friction, motion: s };
}

/** The block's motion up to `end` as stretches of constant forces: a new one where the push stops and where the block comes to rest. */
export function pieces(p: BlockParams, end: number): Piece[] {
  const out: Piece[] = [];
  let t = 0;
  let x = 0;
  let v = p.v0;
  for (let guard = 0; guard < 16; guard++) {
    const piece = stretch(p, t, x, v, t < p.push ? p.F : 0);
    out.push(piece);
    // The next change: the push stopping, or the velocity reaching zero while the forces oppose it.
    let next = end;
    let stops = false;
    if (t < p.push && p.push < next) next = p.push;
    if (piece.motion !== 0 && piece.v !== 0 && piece.v * piece.a < 0) {
      const tStop = t - piece.v / piece.a;
      if (tStop < next) {
        next = tStop;
        stops = true;
      }
    }
    if (next >= end) break;
    const tau = next - t;
    x = piece.x + piece.v * tau + 0.5 * piece.a * tau * tau;
    v = stops ? 0 : piece.v + piece.a * tau;
    t = next;
  }
  return out;
}

/** Position, velocity and acceleration at time t ≥ 0, from the formulas of the stretch t falls in. */
export function exact(ps: readonly Piece[], t: number): [number, number, number] {
  const p = pieceAt(ps, t);
  const tau = t - p.t;
  return [p.x + p.v * tau + 0.5 * p.a * tau * tau, p.v + p.a * tau, p.a];
}

/** The stretch time t falls in. */
export function pieceAt(ps: readonly Piece[], t: number): Piece {
  let p = ps[0]!;
  for (const q of ps) if (q.t <= t) p = q;
  return p;
}

export interface BlockScene {
  pieces: Piece[];
  end: number;
  weight: number;
  /** The weight's part along the slope, mg sin θ, and the normal force, mg cos θ, N. */
  along: number;
  normal: number;
  /** The most static friction can hold, μ_s N, N. */
  holdMax: number;
  /** When and where the block comes to rest and stays (after sliding). */
  stops: { time: number; x: number }[];
  /** When and where its velocity passes through zero and it slides back. */
  turns: { time: number; x: number }[];
}

export function sceneFor(p: BlockParams, limit = MAX_TIME): BlockScene {
  const end = Math.min(p.duration, limit);
  const ps = pieces(p, end);
  const { weight, along, normal } = forces(p);
  const stops: BlockScene["stops"] = [];
  const turns: BlockScene["turns"] = [];
  for (let i = 1; i < ps.length; i++) {
    const q = ps[i]!;
    const prev = ps[i - 1]!;
    if (q.v !== 0 || prev.motion === 0) continue;
    if (q.motion === 0) stops.push({ time: q.t, x: q.x });
    else if (q.motion === -prev.motion) turns.push({ time: q.t, x: q.x });
  }
  return { pieces: ps, end, weight, along, normal, holdMax: p.muS * normal, stops, turns };
}

/** Frames every 0.02 s from t = 0 to the end of the run, each with its time. */
export function simulate(config: RunConfig<BlockParams>): Run<BlockParams, BlockScene> {
  const p = config.params;
  const h = config.dt * config.substeps;
  const scene = sceneFor(p, config.frames * h);
  const states: number[] = [];
  const push = (t: number) => {
    const piece = pieceAt(scene.pieces, t);
    const [x, v, a] = exact(scene.pieces, t);
    states.push(t, x, v, a, piece.push, piece.friction);
  };
  const K = Math.floor(scene.end / h + 1e-9);
  for (let k = 0; k <= K; k++) push(Math.min(k * h, scene.end));
  if (scene.end - K * h > 1e-9) push(scene.end);
  return { config, frameCount: states.length / DIM, dim: DIM, timeline: [Float64Array.from(states)], scene };
}
