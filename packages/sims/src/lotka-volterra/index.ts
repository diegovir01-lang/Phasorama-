import { createOdeRunner, formatFixed, frameTime, simulateOde, type SimModule } from "@phasorama/sim-core";
import { clock, draw } from "./draw";
import { derivative, schema, sceneFor, type LvParams, type LvScene } from "./model";

export type { EquilibriumRole, Growth, LvCycle, LvEquilibrium, LvParams, LvScene } from "./model";
export { equilibria, GROWTHS, jacobian, lyapunov, measureCycle, netRates, smallPeriod, vectorField } from "./model";
export { layout } from "./draw";

/**
 * Predator and prey (Lotka–Volterra), with an optional harvest of both and optional logistic prey. Its SciPy
 * references are science/fixtures/lotka-volterra.json, lotka-volterra-logistic.json and lotka-volterra-cycle.json.
 */
export const lotkaVolterra: SimModule<LvParams, LvScene> = {
  id: "lotka-volterra",
  version: "1.0.0",
  meta: {
    subject: "dynamics",
    level: "university",
    plan: "pro",
    slug: { en: "predator-and-prey", es: "depredador-y-presa" },
    title: { en: "Predator and prey (Lotka–Volterra)", es: "Depredador y presa (Lotka–Volterra)" },
    equations: ["\\dot x = \\alpha x - \\beta x y", "\\dot y = \\delta x y - \\gamma y"],
  },
  schema,
  limits: { dim: 2, dt: { min: 1e-4, max: 0.02 }, maxSubsteps: 200, maxFrames: 5000, maxTrajectories: 3, maxSteps: 3e6 },
  defaults: { alpha: 1, beta: 0.5, gamma: 1, delta: 0.25, fishing: 0, growth: "unlimited", capacity: 10 },
  // The first start, the one the time plot and the readout follow.
  initialControls: [
    { key: "x0", traj: 0, index: 0, min: 0.5, max: 20, step: 0.5 },
    { key: "y0", traj: 0, index: 1, min: 0.1, max: 8, step: 0.1 },
  ],
  layers: ["field", "nullclines", "series"],
  presets: {
    // Three starts on three closed orbits around the coexistence equilibrium (4, 2); none attracts the others.
    cycles: {
      params: { alpha: 1, beta: 0.5, gamma: 1, delta: 0.25, fishing: 0, growth: "unlimited", capacity: 10 },
      initial: [
        [10, 2],
        [7, 2],
        [5, 2],
      ],
      dt: 0.005,
      substeps: 5,
      frames: 1200,
    },
    // A small oscillation about (4, 2): nearly an ellipse, with a period close to 2π/√(αγ) = 2π.
    small: {
      params: { alpha: 1, beta: 0.5, gamma: 1, delta: 0.25, fishing: 0, growth: "unlimited", capacity: 10 },
      initial: [[4.4, 2]],
      dt: 0.005,
      substeps: 5,
      frames: 1200,
    },
    // The same start with a harvest f = 0.3 of both: the equilibrium moves to ((γ + f)/δ, (α − f)/β) = (5.2, 1.4).
    fishing: {
      params: { alpha: 1, beta: 0.5, gamma: 1, delta: 0.25, fishing: 0.3, growth: "unlimited", capacity: 10 },
      initial: [[10, 2]],
      dt: 0.005,
      substeps: 5,
      frames: 1200,
    },
    // Prey limited to K = 10: the orbit spirals into the equilibrium (4, 1.2) instead of closing.
    limited: {
      params: { alpha: 1, beta: 0.5, gamma: 1, delta: 0.25, fishing: 0, growth: "logistic", capacity: 10 },
      initial: [[10, 2]],
      dt: 0.005,
      substeps: 5,
      frames: 1600,
    },
  },
  simulate: (config) => simulateOde(config, derivative(config.params), 2, sceneFor(config)),
  createRunner: (config) => createOdeRunner(config, derivative(config.params), 2, sceneFor(config)),
  draw,
  clock,
  describe: (run, number) => {
    const co = run.scene.coexistence;
    return {
      duration: formatFixed(frameTime(run.config, run.config.frames), 0, number.decimal),
      kind: co ? co.classification.kind.replace(/-/g, "_") : "none",
      growth: run.config.params.growth,
    };
  },
};
