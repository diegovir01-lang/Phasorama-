import { createOdeRunner, formatFixed, frameTime, simulateOde, type SimModule } from "@phasorama/sim-core";
import { clock, draw } from "./draw";
import { derivative, reproductionNumber, schema, sceneFor, type SirParams, type SirScene } from "./model";

export type { SirOutbreak, SirParams, SirScene } from "./model";
export {
  attackRate,
  conserved,
  fieldInTriangle,
  finalSusceptible,
  growthRate,
  herdThreshold,
  measureOutbreak,
  peak,
  reproductionNumber,
  trajectory,
  vectorField,
} from "./model";
export { layout } from "./draw";

/** Days per frame in every preset: dt = 0.05 d, 4 steps per frame. */
const DT = 0.05;
const SUBSTEPS = 4;

/**
 * The SIR model of one epidemic: s' = −βsi, i' = βsi − γi, r = 1 − s − i, as fractions of the population and
 * with time in days. Its SciPy references are science/fixtures/sir.json and sir-outbreak.json.
 */
export const sir: SimModule<SirParams, SirScene> = {
  id: "sir",
  version: "1.0.0",
  meta: {
    subject: "dynamics",
    level: "university",
    plan: "pro",
    slug: { en: "sir-model", es: "modelo-sir" },
    title: { en: "The SIR model of an epidemic", es: "El modelo SIR de una epidemia" },
    equations: ["\\dot s = -\\beta s i", "\\dot i = \\beta s i - \\gamma i"],
  },
  schema,
  limits: { dim: 2, dt: { min: 1e-3, max: 0.1 }, maxSubsteps: 100, maxFrames: 3000, maxTrajectories: 3, maxSteps: 3e6 },
  defaults: { beta: 0.5, gamma: 0.2 },
  // The first start, the one the time plot and the readout follow, in percent of the population.
  initialControls: [
    { key: "s0", traj: 0, index: 0, min: 5, max: 99.9, step: 0.1, scale: 0.01, unit: "%" },
    { key: "i0", traj: 0, index: 1, min: 0.1, max: 1, step: 0.1, scale: 0.01, unit: "%" },
  ],
  layers: ["field", "threshold", "series"],
  presets: {
    // R₀ = 2.5, five days infectious, one person in a thousand infectious at the start and everyone else susceptible.
    outbreak: {
      params: { beta: 0.5, gamma: 0.2 },
      initial: [[0.999, 0.001]],
      dt: DT,
      substeps: SUBSTEPS,
      frames: 600,
    },
    // The same disease where 40 % and 65 % were vaccinated beforehand: the threshold is 1 − 1/R₀ = 60 %.
    vaccination: {
      params: { beta: 0.5, gamma: 0.2 },
      initial: [
        [0.999, 0.001],
        [0.599, 0.001],
        [0.349, 0.001],
      ],
      dt: DT,
      substeps: SUBSTEPS,
      frames: 1000,
    },
    // Fewer contacts: β from 0.5 to 0.3 a day, so R₀ = 1.5. A lower, later peak and fewer infected in all.
    distancing: {
      params: { beta: 0.3, gamma: 0.2 },
      initial: [[0.999, 0.001]],
      dt: DT,
      substeps: SUBSTEPS,
      frames: 1000,
    },
    // R₀ = 2.5 again, but infections last ten days: the same peak height and final size, twice as slowly.
    slow: {
      params: { beta: 0.25, gamma: 0.1 },
      initial: [[0.999, 0.001]],
      dt: DT,
      substeps: SUBSTEPS,
      frames: 1200,
    },
    // Three starts with different shares infectious: each one's infections peak on the line s = 1/R₀ = 0.4.
    peaks: {
      params: { beta: 0.5, gamma: 0.2 },
      initial: [
        [0.999, 0.001],
        [0.9, 0.1],
        [0.7, 0.3],
      ],
      dt: DT,
      substeps: SUBSTEPS,
      frames: 600,
    },
  },
  simulate: (config) => simulateOde(config, derivative(config.params), 2, sceneFor(config)),
  createRunner: (config) => createOdeRunner(config, derivative(config.params), 2, sceneFor(config)),
  draw,
  clock,
  describe: (run, number) => {
    const R0 = reproductionNumber(run.config.params);
    const first = run.scene.starts[0];
    return {
      duration: formatFixed(frameTime(run.config, run.config.frames), 0, number.decimal),
      r0: formatFixed(R0, 2, number.decimal),
      grows: first?.peak.grows ? "yes" : "no",
      final: first ? formatFixed(100 * (first.s0 + first.i0 - first.sEnd), 0, number.decimal) : "",
    };
  },
};
