import { energies, energyTrack, equilibria, heightAt, potential, profile, region, type EnergyParams } from "@phasorama/sims/energy-track";

/**
 * The numbers behind the kinetic and potential energy unit's figures, from the simulation's own model: the track's
 * height (`profile`, `heightAt`), the potential energy U(x) = m g (h − h_ref) + ½kx² (`potential`), the energies at a
 * point (`energies`), the stretch where U ≤ E (`region`) and the level points where a car can rest (`equilibria`).
 * The parameters are the laboratory's presets.
 */

export type Pt = readonly [number, number];

/** A preset's parameters, with some changed. */
export function preset(name: string, params: Partial<EnergyParams> = {}): EnergyParams {
  return { ...energyTrack.defaults, ...energyTrack.presets[name]!.params, ...params };
}

export const CRUISE = preset("cruise");
export const SLIDE = preset("slide");
export const VALLEY = preset("valley");
export const ZERO = preset("zero");
export const LAUNCH = preset("launch");
export const TRAPPED = preset("trapped");
export const OVER = preset("over");

/** The speeds the kinetic-energy figure marks: the cruise preset's and twice it, m/s. */
export const SPEEDS = [CRUISE.v0, 2 * CRUISE.v0] as const;
/** The number of straight pieces the slide is cut into, from where the car starts to the bottom. */
export const PIECES = 5;

/** ½ m v². */
export const kinetic = (m: number, v: number) => 0.5 * m * v * v;

/** The energy E = K + U_g + U_e a preset starts with. */
export function startEnergy(p: EnergyParams): number {
  return energies(p, profile(p), p.x0, p.v0).E;
}

/** The track's height at x. */
export function height(p: EnergyParams, x: number): number {
  return heightAt(profile(p), x);
}

/** The potential energy U(x), sampled at n + 1 points from a to b. */
export function potentialCurve(p: EnergyParams, a: number, b: number, n = 240): Pt[] {
  const pr = profile(p);
  return Array.from({ length: n + 1 }, (_, i) => {
    const x = a + ((b - a) * i) / n;
    return [x, potential(p, pr, x)] as const;
  });
}

/** The potential energy at x. */
export function potentialAt(p: EnergyParams, x: number): number {
  return potential(p, profile(p), x);
}

/** The slide cut into straight pieces from where the car starts to the bottom: each piece's ends and its drop. */
export function pieces(p: EnergyParams, n = PIECES): { x0: number; x1: number; h0: number; h1: number; drop: number }[] {
  const bottom = profile(p).xs[1]!;
  return Array.from({ length: n }, (_, i) => {
    const x0 = p.x0 + ((bottom - p.x0) * i) / n;
    const x1 = p.x0 + ((bottom - p.x0) * (i + 1)) / n;
    const h0 = height(p, x0);
    const h1 = height(p, x1);
    return { x0, x1, h0, h1, drop: h0 - h1 };
  });
}

/** The stretch where U ≤ E for a preset's energy. */
export function reach(p: EnergyParams) {
  return region(p);
}

/** The level points of a preset's track where a car can rest. */
export function rests(p: EnergyParams) {
  return equilibria(p, profile(p));
}
