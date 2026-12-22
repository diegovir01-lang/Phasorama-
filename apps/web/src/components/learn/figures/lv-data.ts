import type { RunConfig } from "@phasorama/sim-core";
import { lotkaVolterra, lyapunov, measureCycle, type LvParams } from "@phasorama/sims/lotka-volterra";

/**
 * The numbers behind the predator–prey unit's figures, from the simulation's own equations and integrator: every
 * curve drawn is a run of x' = αx(1 − crowding) − βxy − fx, y' = δxy − γy − fy, measured the way the laboratory
 * measures it. Unless a figure says otherwise, the rates are the unit's example: α = 1, β = 0.5, γ = 1, δ = 0.25.
 */

export type Vec = readonly [number, number];

export const EXAMPLE: LvParams = lotkaVolterra.defaults;

/** A run of the simulation's equations from one start, built directly. */
export function lvRun(start: Vec, duration: number, params: Partial<LvParams> = {}, dt = 0.005, substeps = 2) {
  const frames = Math.round(duration / (dt * substeps));
  const config: RunConfig<LvParams> = {
    simId: lotkaVolterra.id,
    simVersion: lotkaVolterra.version,
    seed: 0,
    params: { ...EXAMPLE, ...params },
    initial: [[start[0], start[1]]],
    dt,
    substeps,
    frames,
  };
  const tl = lotkaVolterra.simulate(config).timeline[0]!;
  const h = dt * substeps;
  const points: { t: number; u: Vec }[] = [];
  for (let k = 0; k <= frames; k++) points.push({ t: k * h, u: [tl[2 * k]!, tl[2 * k + 1]!] });
  return { config, tl, points, cycle: measureCycle(tl, config) };
}

/**
 * One closed orbit through `start`, a point where the prey are at their largest (on the line y = (α − f)/β), so
 * the orbit's next prey maximum is the start again: the frames up to it, closed. Also its period.
 */
export function closedOrbit(start: Vec, params: Partial<LvParams> = {}) {
  const run = lvRun(start, 20, params);
  const T = run.cycle.preyTimes.find((t) => t > 1)!;
  const loop = run.points.filter((q) => q.t <= T).map((q) => q.u);
  return { points: [...loop, start], period: T, run };
}

/** The period of the example's orbits through (x₀, 2), the prey's largest number on each, for the given x₀. */
export function periodBySize(starts: readonly number[]): { x0: number; period: number }[] {
  return starts.map((x0) => ({ x0, period: lvRun([x0, 2], 20).cycle.period }));
}

/** V of the example: constant along each of its orbits. */
export const exampleV = lyapunov(EXAMPLE)!;
