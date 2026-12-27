import { exact, forces, pieceAt, pieces, sceneFor, springForce, workBlock, works, type WorkParams, type WorkScene } from "@phasorama/sims/work-block";

/**
 * The numbers behind the mechanical work unit's figures, from the simulation's own model: the block's exact motion
 * stretch by stretch (`pieces`, `exact`), the work each force has done up to a moment (`works`), the forces its
 * mass, the rope and the slope fix (`forces`), the spring's push (`springForce`) and the scene the laboratory
 * computes (`sceneFor`: the end of the run, stops, turns and returns). The parameters are the laboratory's presets.
 */

export type Pt = readonly [number, number];

/** A preset's parameters, with some changed. */
export function preset(name: string, params: Partial<WorkParams> = {}): WorkParams {
  return { ...workBlock.defaults, ...workBlock.presets[name]!.params, ...params };
}

export const PULL = preset("pull");
export const TILT = preset("tilt");
export const BRAKE = preset("brake");
export const UPDOWN = preset("updown");
export const LAUNCH = preset("launch");

/** The coefficients of kinetic friction the braking figure compares: the brake preset's and twice it. */
export const BRAKE_MU = [BRAKE.muK, 2 * BRAKE.muK] as const;
/** The start speeds the braking figure marks: the brake preset's and twice it, m/s. */
export const BRAKE_SPEEDS = [BRAKE.v0, 2 * BRAKE.v0] as const;
/** The width of the strips under the spring's force, m. */
export const STRIP = 0.02;

export function scene(p: WorkParams): WorkScene {
  return sceneFor(p);
}

export { forces, springForce };

/** The work of the rope's pull over its whole stretch at the angle φ, F L cos φ, from the model's forces. */
export function ropeWork(p: WorkParams, phi: number): number {
  return forces({ ...p, phi }).pullAlong * p.reach;
}

/** The works of every force, and the kinetic energy, at time t. */
export function worksAt(p: WorkParams, t: number) {
  const ps = pieces(p, scene(p).end);
  const [x, v] = exact(p, ps, t);
  return works(p, pieceAt(ps, t), x, v);
}

/** The works of gravity and of friction against time from 0 to `end` (the run's end by default), with every corner where a force changes. */
export function workCurves(p: WorkParams, end = scene(p).end, n = 160): { gravity: Pt[]; friction: Pt[] } {
  const ps = pieces(p, scene(p).end);
  const ts = [...Array.from({ length: n + 1 }, (_, i) => (end * i) / n), ...ps.map((q) => q.t).filter((t) => t > 0 && t < end)].sort((a, b) => a - b);
  const w = ts.map((t) => [t, worksAt(p, t)] as const);
  return { gravity: w.map(([t, u]) => [t, u.gravity] as const), friction: w.map(([t, u]) => [t, u.friction] as const) };
}

/** How far a block sliding at v₀ on the brake preset's floor goes before it stops, with kinetic friction μ_k, from the model. */
export function brakingDistance(v0: number, muK: number): number {
  if (v0 === 0) return 0;
  const p = preset("brake", { v0, muK, muS: Math.max(BRAKE.muS, muK), duration: 20 });
  return scene(p).stops[0]!.x;
}
