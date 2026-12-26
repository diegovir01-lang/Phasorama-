import { bestAngle, CURVE_ANGLES, curveStep, DT, exact, fly, projectile, rangeAt, type ProjectileParams } from "@phasorama/sims/projectile";

/**
 * The numbers behind the projectile unit's figures, from the simulation's own model: the laboratory's RK4 flight (the
 * only one there is with drag ∝ v², and the closed forms' twin without air or with drag ∝ v), the closed forms of
 * lessons 1 to 3, and the range against the angle as the laboratory's lower panel computes it. The parameters are the
 * laboratory's presets.
 */

export type Pt = readonly [number, number];

/** A preset's parameters, with some changed. */
export function preset(name: string, params: Partial<ProjectileParams> = {}): ProjectileParams {
  return { ...projectile.defaults, ...projectile.presets[name]!.params, ...params };
}

/** The kick at 20 m/s and 45° from the ground, without air (lessons 1 and 2). */
export const BASIC = preset("basic");
/** Thrown level at 10 m/s off the 20 m cliff (lesson 1). */
export const CLIFF = preset("cliff");
/** The same kick with drag ∝ v, vₜ = 20 m/s (lesson 3). */
export const LINEAR = preset("linear");
/** The light ball: 25 m/s at 45° with drag ∝ v², vₜ = 10 m/s (lesson 4). */
export const LIGHT = preset("light");

/** The moments of the strobe, every 0.2 s, as the laboratory's hollow dots. */
export const STROBE = 0.2;
/** The moments of the velocity figure: nine, from the kick to the landing. */
export const VELOCITY_MOMENTS = 9;
/** The angles of the five throws of lesson 2, degrees. */
export const ANGLES = [15, 30, 45, 60, 75] as const;
/** The coarse steps of lesson 4's figure, s, beside the laboratory's DT. */
export const COARSE_STEPS = [0.5, 0.25] as const;
/** The terminal speeds of lesson 4's range curves, m/s, for a throw at 25 m/s from the ground. */
export const RANGE_TERMINALS = [30, 20, 10] as const;
export const RANGE_SPEED = 25;

/** A flight as the laboratory computes it: the state every `every` steps of h, and the landing, with their times. */
export function trace(p: ProjectileParams, h = DT, every = 20): { t: number; u: readonly number[] }[] {
  const out: { t: number; u: readonly number[] }[] = [];
  const f = fly(p, h, 70, (n, u) => {
    if (n % every === 0) out.push({ t: n * h, u: Array.from(u) });
  });
  if (f.landed) out.push({ t: f.time, u: f.landing });
  return out;
}

/** The path [x, y] of a flight, every 5 ms of the laboratory's steps, to the landing. */
export const path = (p: ProjectileParams, h = DT, every = 5): Pt[] => trace(p, h, every).map(({ u }) => [u[0]!, u[1]!] as const);

/** The flight's summary, as the laboratory's results table measures it. */
export const flight = (p: ProjectileParams, h = DT) => fly(p, h);

/** The exact state [x, y, ẋ, ẏ] at t, without air or with drag ∝ v. */
export const stateAt = (p: ProjectileParams, t: number) => exact(p, t);

/** The range against the angle, every 2° as the laboratory's lower panel draws it, and the best angle. */
export function rangeCurve(p: ProjectileParams): { curve: Pt[]; best: { angle: number; range: number } } {
  const h = curveStep(p);
  const ranges = CURVE_ANGLES.map((a) => rangeAt(p, a, h));
  return { curve: CURVE_ANGLES.map((a, i) => [a, ranges[i]!] as const), best: bestAngle(p, ranges, h) };
}
