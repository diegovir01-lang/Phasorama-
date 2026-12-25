import { coupledOscillators, envelopeAt, envelopeOf, exact, modes, steady, type CoupledParams } from "@phasorama/sims/coupled-oscillators";

/**
 * The numbers behind the coupled oscillators unit's figures, from the simulation's own model: the exact solution of
 * ẍ₁ = −ω₀²x₁ − κ(x₁ − x₂) − γẋ₁ + F cos ωt, ẍ₂ = −ω₀²x₂ − κ(x₂ − x₁) − γẋ₂ (each normal coordinate solved as a
 * driven oscillator), which the simulation is tested against, its envelopes and its steady swings. The parameters
 * are the laboratory's presets.
 */

export type Vec = readonly [number, number];

/** A preset's parameters. */
export function preset(name: string, params: Partial<CoupledParams> = {}): CoupledParams {
  return { ...coupledOscillators.defaults, ...coupledOscillators.presets[name]!.params, ...params };
}

/** A preset's start, [x₁, v₁, x₂, v₂]. */
export const startOf = (name: string): readonly number[] => coupledOscillators.presets[name]!.initial![0]!;

/** The weak-coupling exchange of lesson 1: ω₀ = 2 rad/s, κ = 0.42 s⁻², mass 1 alone at 1 m. */
export const EXCHANGE = preset("exchange");
/** The driven pair of lesson 4: ω₀ = 2 rad/s, κ = 2.5 s⁻², γ = 0.2 s⁻¹, F = 0.5 m/s². */
export const DRIVEN = preset("absorber");

export interface Sample {
  t: number;
  x1: number;
  v1: number;
  x2: number;
  v2: number;
}

/** The exact motion from `start` over [from, to], sampled every `dt`. */
export function motion(p: CoupledParams, start: readonly number[], to: number, dt = 0.02, from = 0): Sample[] {
  const u = new Float64Array(4);
  const n = Math.round((to - from) / dt);
  return Array.from({ length: n + 1 }, (_, k) => {
    const t = from + k * dt;
    exact(p, t, start, u);
    return { t, x1: u[0]!, v1: u[1]!, x2: u[2]!, v2: u[3]! };
  });
}

/** The envelopes of the two masses' swings, without a drive: [mass 1, mass 2] at time t. */
export function envelopes(p: CoupledParams, start: readonly number[]) {
  const e = envelopeOf(p, start);
  if (!e) throw new Error("no envelope with a drive or an overdamped mode");
  return (t: number) => envelopeAt(e, t);
}

/** The energies of a sample, per unit mass: each mass with its own spring, the coupling spring, and each mode. */
export function energiesOf(p: CoupledParams, s: Sample) {
  const w1 = p.omega0 * p.omega0;
  const w2 = w1 + 2 * p.kappa;
  const [q1, r1, q2, r2] = [(s.x1 + s.x2) / 2, (s.v1 + s.v2) / 2, (s.x1 - s.x2) / 2, (s.v1 - s.v2) / 2];
  return {
    mass1: 0.5 * s.v1 * s.v1 + 0.5 * w1 * s.x1 * s.x1,
    mass2: 0.5 * s.v2 * s.v2 + 0.5 * w1 * s.x2 * s.x2,
    coupling: 0.5 * p.kappa * (s.x1 - s.x2) ** 2,
    mode1: r1 * r1 + w1 * q1 * q1,
    mode2: r2 * r2 + w2 * q2 * q2,
  };
}

/** The steady swings of the two masses at drive frequency w: amplitudes and lags behind the drive (radians). */
export function steadyAt(p: CoupledParams, w: number) {
  const s = steady(p, w);
  if (!s) throw new Error("no steady swing without damping at a resonance");
  return s;
}

/** The two modes' angular frequencies. */
export const modeFrequencies = (p: CoupledParams): Vec => {
  const [a, b] = modes(p);
  return [a.omega, b.omega];
};
