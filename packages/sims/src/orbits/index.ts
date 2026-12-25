import { createOdeRunner, dmath, formatFixed, simulateOde, type RunConfig, type SimModule } from "@phasorama/sim-core";
import { clock, draw } from "./draw";
import { circularSpeed, derivative, escapeSpeed, schema, sceneFor, type OrbitParams, type OrbitScene } from "./model";

export type { Apsis, Orbit, OrbitKind, OrbitParams, OrbitScene } from "./model";
export {
  apsidesOnRun,
  circularSpeed,
  conic,
  crashFrame,
  CRASH_RADIUS,
  effectivePotential,
  escapeSpeed,
  gm,
  kepler,
  measurePeriod,
  orbitOf,
  reachOf,
  sectorFramesOf,
  sweptArea,
} from "./model";
export { layout, potentialRange } from "./draw";

/** A hundredth of a year per frame, in twenty steps of 0.0005 years. */
const STEP = { dt: 0.0005, substeps: 20 } as const;

const SUN: OrbitParams = { mass: 1 };

const preset = (mass: number, initial: number[][], frames: number, step: { dt: number; substeps: number } = STEP): Partial<RunConfig<OrbitParams>> => ({
  params: { mass },
  initial,
  ...step,
  frames,
});

/** Half the step, for the fastest perihelion: frames 0.005 years apart, so each sector of a 0.38-year orbit spans six. */
const FINE = { dt: 0.00025, substeps: 20 } as const;

/** A start on the x axis at distance r, moving straight up at speed v. */
const across = (r: number, v: number): number[] => [r, 0, 0, v];

/**
 * A planet around a star held fixed at the origin, in astronomical units and years: r'' = −GM r/|r|³ with
 * GM = 4π² M. Trajectory 0 is the followed one: the laboratory sets its start (x₀, 0) and its velocity (u₀, v₀), u₀
 * away from the star and v₀ across, and the readout and the effective potential follow it. The scene carries the
 * theory: each start's orbit (energy, angular momentum, eccentricity, perihelion and aphelion, period) and the conic
 * it traces. Its SciPy and mpmath references are science/fixtures/orbits.json, orbits-oblique.json and
 * orbits-structure.json.
 */
export const orbits: SimModule<OrbitParams, OrbitScene> = {
  id: "orbits",
  version: "1.0.0",
  meta: {
    subject: "physics",
    level: "school",
    plan: "pro",
    slug: { en: "orbits", es: "orbitas" },
    title: { en: "A planet around a star", es: "Un planeta alrededor de una estrella" },
    equations: ["\\ddot{\\mathbf r} = -\\frac{GM}{r^3}\\,\\mathbf r", "GM = 4\\pi^2 M"],
  },
  schema,
  limits: { dim: 4, dt: { min: 1e-4, max: 0.002 }, maxSubsteps: 100, maxFrames: 2000, maxTrajectories: 4, maxSteps: 4e6 },
  defaults: { mass: 1 },
  layers: ["conic", "sectors", "vectors", "potential"],
  initialControls: [
    { key: "x0", traj: 0, index: 0, min: 0.3, max: 3, step: 0.01 },
    { key: "u0", traj: 0, index: 2, min: -8, max: 8, step: 0.05 },
    { key: "v0", traj: 0, index: 3, min: 0, max: 16, step: 0.01 },
  ],
  presets: {
    // The Earth at 1 AU at its circular speed 2π AU/yr, with Venus and Mars on their circles: one year, 0.61 and 1.88.
    planets: preset(1, [across(1, circularSpeed(SUN, 1)), across(0.723, circularSpeed(SUN, 0.723)), across(1.524, circularSpeed(SUN, 1.524))], 400),
    // Faster than circular at 1 AU: 1 AU is the perihelion of an ellipse with e = 0.42 reaching out to 2.48 AU.
    ellipse: preset(1, [across(1, 7.5)], 500),
    // e = 0.53 from 0.5 AU: fast near the Sun, slow far from it, every shaded sector the same area.
    areas: preset(1, [across(0.5, 11)], 240),
    // A comet: e = 0.90, from perihelion at 0.3 AU out to 5.5 AU and back in five years.
    comet: preset(1, [across(0.3, 15.8)], 600),
    // A start that is neither perihelion nor aphelion: the ellipse is turned, its perihelion off the x axis.
    oblique: preset(1, [[1, 0, 3, 6]], 300),
    // The Earth's start around a star twice as heavy: no longer a circle, but an ellipse with 1 AU its aphelion. The
    // second start, √2 times faster, is the circle at 1 AU for this star.
    heavy: preset(2, [across(1, circularSpeed(SUN, 1)), across(1, circularSpeed({ mass: 2 }, 1))], 200, FINE),
    // At the escape speed 2π√2 AU/yr the orbit is a parabola and the planet never returns; faster, a hyperbola.
    escape: preset(1, [across(1, escapeSpeed(SUN, 1)), across(1, 10)], 300),
  },
  simulate: (config) => simulateOde(config, derivative(config.params), 4, sceneFor(config)),
  createRunner: (config) => createOdeRunner(config, derivative(config.params), 4, sceneFor(config)),
  draw,
  clock,
  /**
   * `kind`: the followed orbit's kind (circle, ellipse, parabola, hyperbola or crash). `eccentricity` and `period`
   * (years; "∞" when open) as printed.
   */
  describe: (run, number) => {
    const o = run.scene.orbits[0]!;
    return {
      mass: formatFixed(run.config.params.mass, 2, number.decimal),
      kind: o.kind,
      eccentricity: formatFixed(o.eccentricity, 3, number.decimal),
      period: Number.isFinite(o.period) ? formatFixed(o.period, 2, number.decimal) : "∞",
      distance: formatFixed(dmath.hypot(run.config.initial[0]![0]!, run.config.initial[0]![1]!), 2, number.decimal),
    };
  },
};
