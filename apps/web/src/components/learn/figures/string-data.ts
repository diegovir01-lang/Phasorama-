import { coefficient, createStepper, energies, exact, halves, LENGTH, POINTS, sceneFor, stepsPerFrame, vibratingString, type StringParams } from "@phasorama/sims/vibrating-string";

/**
 * The numbers behind the waves-on-a-string unit's figures, from the simulation's own model: d'Alembert's exact solution
 * ½F(x − ct) + ½F(x + ct) of y_tt = c²y_xx with fixed ends (F the start's odd, 2L-periodic extension), its two halves,
 * the Fourier sine coefficients Bₙ of each start, and the laboratory's own stepper for the damped run. The parameters
 * are the laboratory's presets.
 */

export type Pt = readonly [number, number];

/** A preset's parameters. */
export function preset(name: string, params: Partial<StringParams> = {}): StringParams {
  return { ...vibratingString.defaults, ...vibratingString.presets[name]!.params, ...params };
}

/** The bump in the middle of lesson 1: c = 1 m/s, A = 5 cm at x₀ = 0.5 m. */
export const BUMP = preset("bump");
/** The off-center bump of lesson 2, at x₀ = 0.3 m. */
export const OFFCENTER = preset("offcenter");
/** The pluck in the middle. */
export const PLUCK = preset("pluck");
/** The pluck at x₀ = 0.2 m, as on a guitar. */
export const GUITAR = preset("guitar");
/** The same pluck with damping γ = 0.4 s⁻¹. */
export const DAMPED = preset("damped");

/** The moments of the bump's five rows in lesson 1, s. */
export const PULSE_TIMES = [0, 0.25, 0.45, 0.75, 1] as const;
/** The moment of the two halves in lesson 2, s. */
export const HALVES_TIME = 0.05;
/** The moment of the mirror images in lesson 2, s. */
export const IMAGES_TIME = 0.25;

/** `n + 1` points of fn from a to b. */
export const samples = (a: number, b: number, n: number, fn: (x: number) => number): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const x = a + ((b - a) * i) / n;
    return [x, fn(x)] as const;
  });

/** The string at time t, from end to end, exactly (d'Alembert, or the damped series). */
export const stringAt = (p: StringParams, t: number, n = 400): Pt[] => samples(0, LENGTH, n, (x) => exact(p, x, t));

/** The two traveling halves at t over [a, b], which may reach beyond the ends: [moving right, moving left]. */
export function halvesAt(p: StringParams, t: number, a = 0, b = LENGTH, n = 600): [Pt[], Pt[]] {
  const right = samples(a, b, n, (x) => halves(p, x, t)[0]);
  const left = samples(a, b, n, (x) => halves(p, x, t)[1]);
  return [right, left];
}

/** Harmonic n's shape, sin(nπx/L). */
export const mode = (n: number, x: number): number => Math.sin((n * Math.PI * x) / LENGTH);

/** The first `terms` harmonics of a start's Fourier sine series at x. */
export function partialSum(p: StringParams, terms: number, x: number): number {
  let y = 0;
  for (let n = 1; n <= terms; n++) y += coefficient(p, n) * mode(n, x);
  return y;
}

/** The start's share of energy in harmonics 1 … 10, percent. */
export const sharesOf = (p: StringParams): readonly number[] => Array.from(sceneFor(p).shares, (s) => 100 * s);

/**
 * The laboratory's own run of a preset, as the energy left at every `every` seconds over [0, to]: the points stepped
 * with the laboratory's stepper and frame (0.02 s), the energy of the points divided by their energy at the start.
 */
export function energyLeft(p: StringParams, to: number, every: number): Pt[] {
  const frame = 0.02;
  const steps = stepsPerFrame(p, frame);
  const stepper = createStepper(p);
  const u = new Float64Array(2 * POINTS);
  u.set(sceneFor(p).start);
  const total = () => energies(p, u).total;
  const start = total();
  const per = Math.round(every / frame);
  const out: Pt[] = [[0, 1]];
  for (let f = 1; f * frame <= to + 1e-9; f++) {
    stepper(u, frame / steps, steps);
    if (f % per === 0) out.push([f * frame, total() / start]);
  }
  return out;
}
