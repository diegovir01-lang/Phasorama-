import type { RunConfig } from "@phasorama/sim-core";
import { measureCycle, vanDerPol, type VdpParams } from "@phasorama/sims/van-der-pol";

/**
 * The numbers behind the Van der Pol unit's figures, from the simulation's own equations and integrator: every
 * curve drawn is a run of x' = y, y' = μ(1 − x²)y − x, measured the way the laboratory measures it.
 */

export type Vec = readonly [number, number];

/** A run of the simulation's equations from one start; built directly, so μ may go beyond the slider. */
export function vdpRun(mu: number, start: Vec, duration: number, dt = 0.005, substeps = 2) {
  const frames = Math.round(duration / (dt * substeps));
  const config: RunConfig<VdpParams> = {
    simId: vanDerPol.id,
    simVersion: vanDerPol.version,
    seed: 0,
    params: { mu },
    initial: [[start[0], start[1]]],
    dt,
    substeps,
    frames,
  };
  const tl = vanDerPol.simulate(config).timeline[0]!;
  const h = dt * substeps;
  const points: { t: number; u: Vec }[] = [];
  for (let k = 0; k <= frames; k++) points.push({ t: k * h, u: [tl[2 * k]!, tl[2 * k + 1]!] });
  return { config, tl, points, cycle: measureCycle(tl, config) };
}

/**
 * One turn of the settled limit cycle: from (2, 0), next to it, for 100 time units, the frames between the last
 * two maxima of x, closed. Also the measured period and amplitude.
 */
export function settledCycle(mu: number) {
  const run = vdpRun(mu, [2, 0], 100, 0.002, 5);
  const { times } = run.cycle;
  const h = run.config.dt * run.config.substeps;
  const a = Math.ceil(times[times.length - 2]! / h);
  const b = Math.floor(times[times.length - 1]! / h);
  const turn = run.points.slice(a, b + 1).map((p) => p.u);
  return { points: [...turn, turn[0]!], period: run.cycle.period, amplitude: run.cycle.amplitude };
}

/** E = (x² + y²)/2, the harmonic oscillator's energy, and the rate μ(1 − x²)y² at which the friction changes it. */
export const energy = ([x, y]: Vec) => (x * x + y * y) / 2;
export const energyRate = (mu: number, [x, y]: Vec) => mu * (1 - x * x) * y * y;

/** The energy one turn of radius r gains, per unit μ, by averaging over the circle x = r cos t: πr²(1 − r²/4). */
export const gainPerTurn = (r: number) => Math.PI * r * r * (1 - (r * r) / 4);

/** The cubic of the Liénard plane, F(x) = x³/3 − x, and the plane's second coordinate w = y/μ + F(x). */
export const cubic = (x: number) => (x * x * x) / 3 - x;
export const lienard = (mu: number, [x, y]: Vec): Vec => [x, y / mu + cubic(x)];

/**
 * The limit of the cycle as μ grows, in the Liénard plane: down the right branch of the cubic from (2, 2/3) to
 * its knee (1, −2/3), a jump to (−2, −2/3), up the left branch to (−1, 2/3), and a jump back to (2, 2/3).
 */
export function limitCycle(): { slow: Vec[][]; jumps: [Vec, Vec][] } {
  const branch = (from: number, to: number) =>
    Array.from({ length: 81 }, (_, i) => {
      const x = from + ((to - from) * i) / 80;
      return [x, cubic(x)] as const;
    });
  return {
    slow: [branch(2, 1), branch(-2, -1)],
    jumps: [
      [
        [1, cubic(1)],
        [-2, cubic(-2)],
      ],
      [
        [-1, cubic(-1)],
        [2, cubic(2)],
      ],
    ],
  };
}

/** The measured period of the cycle for μ from 0 to 5, every 0.25 (μ = 0: the harmonic period 2π). */
export function periodCurve(): { mu: number; period: number }[] {
  return Array.from({ length: 21 }, (_, i) => {
    const mu = i / 4;
    return { mu, period: vdpRun(mu, [2, 0], 100, 0.005, 4).cycle.period };
  });
}
