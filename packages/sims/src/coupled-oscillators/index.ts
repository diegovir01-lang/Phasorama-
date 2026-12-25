import { createOdeRunner, formatFixed, frameTime, simulateOde, type RunConfig, type SimModule } from "@phasorama/sim-core";
import { clock, draw } from "./draw";
import { antiresonance, derivative, schema, sceneFor, type CoupledParams, type CoupledScene } from "./model";

export type { CoupledParams, CoupledScene, Energies, Envelope, Exchange, MassSwing, Mode, Swing } from "./model";
export { antiresonance, energies, envelopeAt, envelopeOf, exact, exchangeOf, measureSwing, modes, normal, steady } from "./model";
export { layout, swingSoFar } from "./draw";

/** Frames 0.02 s apart, in twenty steps of 1 ms: a step is at most 0.005 rad of the fastest swing. */
const STEP = { dt: 0.001, substeps: 20 } as const;

const W0 = 2;
/** Weak coupling: the second mode at √(4 + 0.84) = 2.2 rad/s, 0.2 above the first. */
const WEAK = 0.42;
/** Strong coupling: the second mode at √(4 + 5) = 3 rad/s. */
const STRONG = 2.5;

const preset = (params: Partial<CoupledParams>, start: number[], frames: number): Partial<RunConfig<CoupledParams>> => ({
  params: { omega0: W0, kappa: STRONG, gamma: 0, force: 0, omega: W0, ...params },
  initial: [start],
  ...STEP,
  frames,
});

/**
 * Two equal masses between two walls, joined by three springs, the first one optionally pushed by F cos ωt. One
 * trajectory: the state [x₁, v₁, x₂, v₂]; the laboratory sets where each mass starts, from rest. The scene carries the
 * theory: both normal modes, the exchange time, the steady swings under a drive, the free motion's envelope. Its SciPy
 * and SymPy references are science/fixtures/coupled-oscillators.json, coupled-oscillators-driven.json and
 * coupled-oscillators-structure.json.
 */
export const coupledOscillators: SimModule<CoupledParams, CoupledScene> = {
  id: "coupled-oscillators",
  version: "1.0.0",
  meta: {
    subject: "physics",
    level: "university",
    plan: "pro",
    slug: { en: "coupled-oscillators", es: "osciladores-acoplados" },
    title: { en: "Two coupled oscillators", es: "Dos osciladores acoplados" },
    equations: ["\\ddot x_1 = -\\omega_0^2 x_1 - \\kappa (x_1 - x_2) - \\gamma \\dot x_1 + F \\cos \\omega t", "\\ddot x_2 = -\\omega_0^2 x_2 - \\kappa (x_2 - x_1) - \\gamma \\dot x_2"],
  },
  schema,
  limits: { dim: 4, dt: { min: 1e-4, max: 0.02 }, maxSubsteps: 200, maxFrames: 6000, maxTrajectories: 1, maxSteps: 4e6 },
  defaults: { omega0: W0, kappa: WEAK, gamma: 0, force: 0, omega: W0 },
  initialControls: [
    { key: "x10", traj: 0, index: 0, min: -1, max: 1, step: 0.05 },
    { key: "x20", traj: 0, index: 2, min: -1, max: 1, step: 0.05 },
  ],
  layers: ["modes", "energy", "panel"],
  presets: {
    // Weak coupling, mass 1 pulled aside: its swing passes entirely to mass 2 after π/0.2 = 15.7 s and comes back.
    exchange: preset({ kappa: WEAK }, [1, 0, 0, 0], 1600),
    // Mode 1: both pulled the same way, they swing together at ω₀ = 2 and the coupling spring never stretches.
    together: preset({}, [0.8, 0, 0.8, 0], 500),
    // Mode 2: pulled opposite ways, they swing in opposition at √(ω₀² + 2κ) = 3.
    opposite: preset({}, [0.8, 0, -0.8, 0], 500),
    // Strong coupling, mass 1 alone: both modes at once, 2 and 3 rad/s, repeating every 2π s.
    mixed: preset({}, [1, 0, 0, 0], 630),
    // Driven at the first mode's frequency, with damping: both masses swing in step, large.
    first: preset({ gamma: 0.2, force: 0.5, omega: W0 }, [0, 0, 0, 0], 3000),
    // Driven at the second mode's frequency: the masses swing in opposition.
    second: preset({ gamma: 0.2, force: 0.5, omega: 3 }, [0, 0, 0, 0], 3000),
    // Driven at √(ω₀² + κ), between the modes: mass 1, the one pushed, barely moves, and mass 2 takes the swing.
    absorber: preset({ gamma: 0.2, force: 0.5, omega: antiresonance({ omega0: W0, kappa: STRONG, gamma: 0, force: 0, omega: W0 }) }, [0, 0, 0, 0], 3000),
  },
  simulate: (config) => simulateOde(config, derivative(config.params), 4, sceneFor(config)),
  createRunner: (config) => createOdeRunner(config, derivative(config.params), 4, sceneFor(config)),
  draw,
  clock,
  /**
   * `start`: whether the start is mode 1 alone ("together"), mode 2 alone ("opposite"), both ("mixed") or rest
   * ("rest"). `driven`: "yes" or "no". Frequencies in rad/s and times in s as printed.
   */
  describe: (run, number) => {
    const p = run.config.params;
    const s = run.scene;
    const u = run.config.initial[0]!;
    const q1 = Math.abs(u[0]! + u[2]!) + Math.abs(u[1]! + u[3]!);
    const q2 = Math.abs(u[0]! - u[2]!) + Math.abs(u[1]! - u[3]!);
    const start = q1 === 0 && q2 === 0 ? "rest" : q2 === 0 ? "together" : q1 === 0 ? "opposite" : "mixed";
    return {
      omega0: formatFixed(p.omega0, 2, number.decimal),
      kappa: formatFixed(p.kappa, 2, number.decimal),
      omega1: formatFixed(s.modes[0].omega, 2, number.decimal),
      omega2: formatFixed(s.modes[1].omega, 2, number.decimal),
      omega: formatFixed(p.omega, 2, number.decimal),
      gamma: formatFixed(p.gamma, 2, number.decimal),
      transfer: Number.isFinite(s.exchange.transfer) ? formatFixed(s.exchange.transfer, 1, number.decimal) : "∞",
      amplitude1: s.steady ? formatFixed(s.steady[0].amplitude, 2, number.decimal) : "",
      amplitude2: s.steady ? formatFixed(s.steady[1].amplitude, 2, number.decimal) : "",
      x10: formatFixed(u[0]!, 2, number.decimal),
      x20: formatFixed(u[2]!, 2, number.decimal),
      duration: formatFixed(frameTime(run.config, run.config.frames), 0, number.decimal),
      start,
      driven: p.force > 0 ? "yes" : "no",
    };
  },
};
