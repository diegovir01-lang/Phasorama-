import { createOdeRunner, formatFixed, simulateOde, type SimModule } from "@phasorama/sim-core";
import { clock, draw } from "./draw";
import { derivative, schema, sceneFor, type VdpParams, type VdpScene } from "./model";

export type { CycleMeasure, VdpParams, VdpScene } from "./model";
export { largeMuPeriod, measureCycle, smallMuPeriod } from "./model";
export { layout } from "./draw";

/**
 * Van der Pol oscillator. The contract's toy simulation (roadmap week 2) and the live hero of the home page;
 * its SciPy reference is science/fixtures/van-der-pol.json.
 */
export const vanDerPol: SimModule<VdpParams, VdpScene> = {
  id: "van-der-pol",
  version: "1.1.0",
  meta: {
    subject: "dynamics",
    level: "university",
    plan: "free",
    slug: { en: "van-der-pol-oscillator", es: "oscilador-de-van-der-pol" },
    title: { en: "Van der Pol oscillator", es: "Oscilador de Van der Pol" },
    equations: ["\\dot x = y", "\\dot y = \\mu\\,(1 - x^2)\\,y - x"],
  },
  schema,
  limits: { dim: 2, dt: { min: 1e-4, max: 0.01 }, maxSubsteps: 200, maxFrames: 5000, maxTrajectories: 3, maxSteps: 3e6 },
  defaults: { mu: 1.5 },
  layers: ["field", "series"],
  presets: {
    // The brand portrait: one start inside the cycle, two outside; all three end on the same cycle.
    portrait: {
      params: { mu: 1.5 },
      initial: [
        [0.1, 0],
        [-3.2, 4.2],
        [3.2, -4.2],
      ],
      dt: 0.002,
      substeps: 10,
      frames: 1000,
    },
    // Large μ: slow drifts along the cubic nullcline and fast jumps between its branches.
    relaxation: { params: { mu: 4 }, initial: [[0.5, 0]], dt: 0.001, substeps: 20, frames: 1500 },
    // Small μ: one start near the origin grows, one far outside shrinks, both to the same nearly circular cycle of
    // amplitude 2. Sixty time units: growth from 0.1 takes about 40 at this μ.
    weak: {
      params: { mu: 0.25 },
      initial: [
        [0.1, 0],
        [3.5, 0],
      ],
      dt: 0.005,
      substeps: 4,
      frames: 3000,
    },
    // μ = 0: the harmonic oscillator, a center; every orbit is a circle and none attracts.
    harmonic: {
      params: { mu: 0 },
      initial: [
        [1, 0],
        [2.5, 0],
      ],
      dt: 0.002,
      substeps: 10,
      frames: 700,
    },
  },
  simulate: (config) => simulateOde(config, derivative(config.params.mu), 2, sceneFor(config)),
  createRunner: (config) => createOdeRunner(config, derivative(config.params.mu), 2, sceneFor(config)),
  draw,
  clock,
  describe: (run, number) => ({
    mu: formatFixed(run.config.params.mu, 2, number.decimal),
    kind: run.scene.equilibrium.classification.kind.replace(/-/g, "_"),
  }),
};
