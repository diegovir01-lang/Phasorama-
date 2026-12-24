import type { RunConfig } from "@phasorama/sim-core";
import { conserved, finalSusceptible, measureOutbreak, sir, vectorField, type SirParams } from "@phasorama/sims/sir";

/**
 * The numbers behind the epidemic unit's figures, from the simulation's own equations and integrator: every curve
 * drawn is a run of s' = −βsi, i' = βsi − γi, measured the way the laboratory measures it. Unless a figure says
 * otherwise, the rates are the unit's example, β = 0.5 and γ = 0.2 per day, so R₀ = 2.5.
 */

export type Vec = readonly [number, number];

export const EXAMPLE: SirParams = sir.defaults;
/** The outbreak preset's start: 0.1 % of the population infectious. */
export const START: Vec = [0.999, 0.001];

/** A run of the simulation's equations from one start, built directly, with its outbreak measured. */
export function sirRun(start: Vec, days: number, params: Partial<SirParams> = {}, dt = 0.05, substeps = 4) {
  const frames = Math.round(days / (dt * substeps));
  const config: RunConfig<SirParams> = {
    simId: sir.id,
    simVersion: sir.version,
    seed: 0,
    params: { ...EXAMPLE, ...params },
    initial: [[start[0], start[1]]],
    dt,
    substeps,
    frames,
  };
  const tl = sir.simulate(config).timeline[0]!;
  const h = dt * substeps;
  const points: { t: number; u: Vec }[] = [];
  for (let k = 0; k <= frames; k++) points.push({ t: k * h, u: [tl[2 * k]!, tl[2 * k + 1]!] });
  return { config, tl, points, outbreak: measureOutbreak(tl, config), sEnd: finalSusceptible(config.params, start[0], start[1]) };
}

/** The starts of the level-curve figure: four on the edge s + i = 1, two near the bottom edge. */
export const LEVEL_STARTS: readonly Vec[] = [
  [0.999, 0.001],
  [0.85, 0.15],
  [0.7, 0.3],
  [0.55, 0.45],
  [0.75, 0.001],
  [0.55, 0.001],
];

/** H of the example, constant along each of its trajectories. */
export const exampleH = conserved(EXAMPLE);

/** The direction of the example's field at a point of the triangle. */
export function fieldAt(s: number, i: number, params: SirParams = EXAMPLE): Vec {
  const out = new Float64Array(2);
  vectorField(params)(Float64Array.of(s, i), out);
  return [out[0]!, out[1]!];
}

/** The two sides of the example's final-size equation, ln(x/s₀) and −R₀(s₀ + i₀ − x), and their root below 1/R₀. */
export function finalSizeSides(params: SirParams = EXAMPLE, start: Vec = START) {
  const R0 = params.beta / params.gamma;
  return {
    left: (x: number) => Math.log(x / start[0]),
    right: (x: number) => -R0 * (start[0] + start[1] - x),
    root: finalSusceptible(params, start[0], start[1]),
    threshold: 1 / R0,
  };
}

/** The vaccination figure's starts: 0 %, 40 % and 65 % vaccinated, 0.1 % infectious. */
export const VACCINATED: readonly { share: number; start: Vec }[] = [
  { share: 0, start: [0.999, 0.001] },
  { share: 0.4, start: [0.599, 0.001] },
  { share: 0.65, start: [0.349, 0.001] },
];

/** The quiz's three outbreaks, γ = 0.2 for all: A has R₀ = 2.5, B 4 and C 1.5. */
export const QUIZ_R0 = { a: 2.5, b: 4, c: 1.5 } as const;
