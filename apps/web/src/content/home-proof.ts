import { frameTime, parseRunConfig } from "@phasorama/sim-core";
import { measuredPeriod, pendulum, swingPeriod } from "@phasorama/sims";

/**
 * The home page's proof (ADR-032): one comparison of theory and simulation, computed when the site is built
 * from the same model and the same run the laboratory shows, so the page can never print a number the code
 * did not produce. The pendulum's "large" preset: 1 m on Earth, released from rest at 170°.
 */
export interface HomeProof {
  /** The release angle, in degrees. */
  amplitude: number;
  L: number;
  g: number;
  /** The small-angle formula 2π√(L/g), in seconds. */
  smallAngle: number;
  /** The exact period 4√(L/g)K(m), in seconds. */
  exact: number;
  /** The period the simulation measures: the time between two downward crossings of θ = 0. */
  measured: number;
  /** |measured − exact| / exact. */
  relative: number;
  /** θ(t) in degrees, one point per frame, from the release to a little past one exact period. */
  curve: readonly (readonly [number, number])[];
  /** The plotted time span, in seconds. */
  span: number;
}

let cached: HomeProof | null = null;

export function homeProof(): HomeProof {
  if (cached) return cached;
  const preset = pendulum.presets.large;
  if (!preset?.initial?.[0]) throw new Error("the pendulum has no large preset");
  const params = { ...pendulum.defaults, ...preset.params };
  const config = parseRunConfig(pendulum, { simId: pendulum.id, simVersion: pendulum.version, seed: 0, ...preset, params });
  const run = pendulum.simulate(config);
  const theta0 = preset.initial[0][0]!;
  const exact = swingPeriod(params, theta0);
  const measured = measuredPeriod(run);
  const span = 1.25 * exact;
  const tl = run.timeline[0]!;
  const curve: [number, number][] = [];
  for (let k = 0; k < run.frameCount; k++) {
    const t = frameTime(config, k);
    if (t > span) break;
    curve.push([t, (tl[k * run.dim]! * 180) / Math.PI]);
  }
  cached = {
    amplitude: (theta0 * 180) / Math.PI,
    L: params.L,
    g: params.g,
    smallAngle: 2 * Math.PI * Math.sqrt(params.L / params.g),
    exact,
    measured,
    relative: Math.abs(measured - exact) / exact,
    curve,
    span,
  };
  return cached;
}
