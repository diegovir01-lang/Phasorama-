import { acceleratedMotion, exact, moverA, moverB, pieces, sceneFor, type MotionParams, type MotionScene } from "@phasorama/sims/accelerated-motion";

/**
 * The numbers behind the uniformly accelerated motion unit's figures, from the simulation's own model: each mover's
 * exact formulas stretch by stretch (`pieces`, `exact`) and the scene the laboratory computes (`sceneFor`: the end of
 * the run, stops, turns, meetings and moments of equal speed). The parameters are the laboratory's presets.
 */

export type Pt = readonly [number, number];

/** A preset's parameters, with some changed. */
export function preset(name: string, params: Partial<MotionParams> = {}): MotionParams {
  return { ...acceleratedMotion.defaults, ...acceleratedMotion.presets[name]!.params, ...params };
}

export const START = preset("start");
export const MOVING = preset("moving");
export const BRAKE = preset("brake");
export const REACTION = preset("reaction");
export const RAMP = preset("ramp");
export const THROW = preset("throw");
export const CHASE = preset("chase");

/** The seconds of the strobe figure: the car from rest, every second for 5 s. */
export const STROBE_SECONDS = 5;
/** The moments of the tangent figure, s. */
export const TANGENT_TIMES = [2, 5, 8] as const;
/** The speeds of the stopping-distance figure, m/s, with the reaction preset's 1 s and 5 m/s². */
export const STOP_SPEEDS = [10, 15, 20, 25, 30] as const;
/** The time offsets from the top of the throw at which the mirror figure pairs the way up with the way down, s. */
export const MIRROR_OFFSETS = [0.5, 1, 1.5] as const;

export function scene(p: MotionParams): MotionScene {
  return sceneFor(p);
}

/** Mover A's [x, v, a] at time t. */
export function stateA(p: MotionParams, t: number): [number, number, number] {
  return exact(pieces(moverA(p)), t);
}

/** Mover B's [x, v, a] at time t. */
export function stateB(p: MotionParams, t: number): [number, number, number] {
  return exact(pieces(moverB(p)), t);
}

/**
 * A mover's position (`which` 0) or velocity (1) against time from 0 to `end` (the run's own end by default), with
 * every corner where its acceleration changes, so a stop is drawn sharp.
 */
export function curve(p: MotionParams, which: 0 | 1, opts: { mover?: "A" | "B"; end?: number; n?: number } = {}): Pt[] {
  const m = opts.mover === "B" ? moverB(p) : moverA(p);
  const ps = pieces(m);
  const end = opts.end ?? scene(p).end;
  const n = opts.n ?? 160;
  const ts = [...Array.from({ length: n + 1 }, (_, i) => (end * i) / n), ...ps.map((q) => q.t).filter((t) => t > 0 && t < end)].sort((a, b) => a - b);
  return ts.map((t) => [t, exact(ps, t)[which]] as const);
}

/** The stopping distance from `v0` with the reaction preset's reaction time and braking: [during the reaction, in all]. */
export function stopping(v0: number): { reaction: number; total: number } {
  const p = { ...REACTION, v0, duration: 30 };
  return { reaction: stateA(p, p.reaction)[0], total: scene(p).stopA!.x };
}
