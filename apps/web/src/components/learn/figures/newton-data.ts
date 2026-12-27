import { exact, forces, newtonBlock, pieces, sceneFor, stretch, type BlockParams, type BlockScene } from "@phasorama/sims/newton-block";

/**
 * The numbers behind the Newton's laws unit's figures, from the simulation's own model: the block's exact motion
 * stretch by stretch (`pieces`, `exact`), the forces its mass and the slope fix (`forces`), the friction a push meets
 * at rest (`stretch`) and the scene the laboratory computes (`sceneFor`: the end of the run, stops and turns). The
 * parameters are the laboratory's presets.
 */

export type Pt = readonly [number, number];

/** A preset's parameters, with some changed. */
export function preset(name: string, params: Partial<BlockParams> = {}): BlockParams {
  return { ...newtonBlock.defaults, ...newtonBlock.presets[name]!.params, ...params };
}

export const PUSH = preset("push");
export const COAST = preset("coast");
export const NUDGE = preset("nudge");
export const ROUGH = preset("rough");
export const HOLD = preset("hold");
export const SLIDE = preset("slide");
export const RELEASE = preset("release");
export const PERCH = preset("perch");

/** The masses of the second-law figure, kg, and the net force its dots mark, N. */
export const MASSES = [1, 2, 4] as const;
export const MASS_FORCE = 10;
/** The pushes the friction figure marks on the hold preset's block: one it holds, one that slides it, N. */
export const FRICTION_PUSHES = [HOLD.F, SLIDE.F] as const;

export function scene(p: BlockParams): BlockScene {
  return sceneFor(p);
}

export { forces };

/** The block's [x, v, a] at time t. */
export function state(p: BlockParams, t: number): [number, number, number] {
  return exact(pieces(p, scene(p).end), t);
}

/** The block's velocity against time from 0 to `end` (the run's own end by default), with every corner where its forces change. */
export function velocity(p: BlockParams, end = scene(p).end, n = 160): Pt[] {
  const ps = pieces(p, end);
  const ts = [...Array.from({ length: n + 1 }, (_, i) => (end * i) / n), ...ps.map((q) => q.t).filter((t) => t > 0 && t < end)].sort((a, b) => a - b);
  return ts.map((t) => [t, exact(ps, t)[1]] as const);
}

/** The acceleration a net force F gives a mass m on a level floor without friction, from the model's first stretch. */
export function acceleration(m: number, F: number): number {
  return stretch(preset("push", { m, F }), 0, 0, 0, F).a;
}

/**
 * The size of the friction on a block at rest pushed with F along a level floor (the hold preset's block by default):
 * as large as the push while static friction holds, then the kinetic friction μ_k N once it slides.
 */
export function frictionFor(F: number, p: BlockParams = HOLD): { friction: number; slides: boolean } {
  const s = stretch({ ...p, F }, 0, 0, 0, F);
  return { friction: Math.abs(s.friction), slides: s.motion !== 0 };
}
