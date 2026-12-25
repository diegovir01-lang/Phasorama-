import { createOdeRunner, dmath, formatFixed, frameTime, simulateOde, type SimModule } from "@phasorama/sim-core";
import { clock, draw } from "./draw";
import { derivative, schema, sceneFor, type DrivenParams, type DrivenScene } from "./model";

export type { DrivenParams, DrivenScene, DrivenSwing, FreeMotion, Peak, Regime, Steady } from "./model";
export { averagePower, exact, freeMotion, halfPowerPoints, measureSwing, peakOf, quality, response, transient } from "./model";
export { layout, swingSoFar } from "./draw";

/**
 * A driven, damped oscillator: x'' + γx' + ω₀²x = F cos ωt. Its SciPy references are
 * science/fixtures/driven-oscillator.json, driven-oscillator-beats.json and driven-oscillator-response.json.
 */
export const drivenOscillator: SimModule<DrivenParams, DrivenScene> = {
  id: "driven-oscillator",
  version: "1.0.0",
  meta: {
    subject: "physics",
    level: "university",
    plan: "pro",
    slug: { en: "driven-oscillator", es: "oscilador-forzado" },
    title: { en: "Driven oscillator and resonance", es: "Oscilador forzado y resonancia" },
    equations: ["\\ddot x + \\gamma \\dot x + \\omega_0^2 x = F \\cos \\omega t"],
  },
  schema,
  limits: { dim: 2, dt: { min: 1e-4, max: 0.02 }, maxSubsteps: 200, maxFrames: 6000, maxTrajectories: 3, maxSteps: 3e6 },
  defaults: { omega0: 2, gamma: 0.4, force: 1, omega: 1.5 },
  // The first start, the one the response panel and the readout follow.
  initialControls: [
    { key: "x0", traj: 0, index: 0, min: -3, max: 3, step: 0.1 },
    { key: "v0", traj: 0, index: 1, min: -6, max: 6, step: 0.1 },
  ],
  layers: ["drive", "steady", "response"],
  presets: {
    // Two starts, at rest and pulled to x = 1.5: different transients, the same steady swing (Q = 5, ω below ω₀).
    transient: {
      params: { omega0: 2, gamma: 0.4, force: 1, omega: 1.5 },
      initial: [
        [0, 0],
        [1.5, 0],
      ],
      dt: 0.0025,
      substeps: 8,
      frames: 2000,
    },
    // Driven at ω = ω₀ with Q = 10, from rest: the swing builds up to F/(γω₀) = 2.5, a quarter period behind the drive.
    resonance: {
      params: { omega0: 2, gamma: 0.2, force: 1, omega: 2 },
      initial: [[0, 0]],
      dt: 0.0025,
      substeps: 8,
      frames: 3000,
    },
    // Light damping, ω close to ω₀, from rest: the transient and the steady swing beat at |ω − ω₀| = 0.2 rad/s.
    beats: {
      params: { omega0: 2, gamma: 0.05, force: 1, omega: 1.8 },
      initial: [[0, 0]],
      dt: 0.0025,
      substeps: 8,
      frames: 4000,
    },
    // Driven well above ω₀: a small swing, nearly opposite the drive.
    fast: {
      params: { omega0: 2, gamma: 0.4, force: 1, omega: 4 },
      initial: [[0, 0]],
      dt: 0.0025,
      substeps: 8,
      frames: 1500,
    },
  },
  simulate: (config) => simulateOde(config, derivative(config.params), 2, sceneFor(config)),
  createRunner: (config) => createOdeRunner(config, derivative(config.params), 2, sceneFor(config)),
  draw,
  clock,
  describe: (run, number) => {
    const s = run.scene.steady;
    return {
      duration: formatFixed(frameTime(run.config, run.config.frames), 0, number.decimal),
      omega0: formatFixed(run.config.params.omega0, 2, number.decimal),
      omega: formatFixed(run.config.params.omega, 2, number.decimal),
      amplitude: s ? formatFixed(s.amplitude, 2, number.decimal) : "",
      phase: s ? formatFixed((s.phase * 180) / dmath.PI, 0, number.decimal) : "",
      steady: s ? "yes" : "no",
    };
  },
};
