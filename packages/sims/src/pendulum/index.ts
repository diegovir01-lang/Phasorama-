import { createOdeRunner, formatFixed, simulateOde, type SimModule } from "@phasorama/sim-core";
import { clock, draw } from "./draw";
import { derivative, lift, schema, sceneFor, wrapAngle, type PendulumParams, type PendulumScene } from "./model";

export type { Contour, Motion, MotionKind, PendulumParams, PendulumScene } from "./model";
export { contour, energy, measuredPeriod, motionFor, swingPeriod, wrapAngle } from "./model";
export { layout as pendulumLayout } from "./draw";

const deg = (d: number) => (d * Math.PI) / 180;
const EARTH = { g: 9.81, L: 1, gamma: 0 };

/**
 * Pendulum lab (roadmap week 4). The config's initial state is [θ₀, ω₀] (rad, rad/s); the run integrates
 * [θ, ω, θ_lin, ω_lin], the pendulum and its small-angle twin, so `run.dim` is 4 while `limits.dim` is 2.
 * References: science/fixtures/pendulum.json, pendulum-spin.json and pendulum-period.json.
 */
export const pendulum: SimModule<PendulumParams, PendulumScene> = {
  id: "pendulum",
  version: "1.0.0",
  meta: {
    subject: "physics",
    level: "school",
    plan: "free",
    slug: { en: "pendulum", es: "pendulo" },
    title: { en: "Pendulum lab", es: "Laboratorio del péndulo" },
    equations: [
      "\\ddot\\theta = -\\frac{g}{L}\\sin\\theta - \\gamma\\,\\dot\\theta",
      "\\ddot\\theta_{\\mathrm{lin}} = -\\frac{g}{L}\\,\\theta_{\\mathrm{lin}} - \\gamma\\,\\dot\\theta_{\\mathrm{lin}}",
    ],
  },
  schema,
  limits: { dim: 2, dt: { min: 1e-4, max: 0.005 }, maxSubsteps: 200, maxFrames: 6000, maxTrajectories: 3, maxSteps: 3e6 },
  defaults: EARTH,
  layers: ["smallAngle", "contours"],
  initialControls: [
    { key: "theta0", traj: 0, index: 0, min: -179, max: 179, step: 1, scale: Math.PI / 180, unit: "°" },
    { key: "omega0", traj: 0, index: 1, min: -30, max: 30, step: 0.1, unit: "rad/s" },
  ],
  presets: {
    // At 10° the two models agree to within a fraction of a degree for many swings.
    small: { params: EARTH, initial: [[deg(10), 0]], dt: 0.001, substeps: 20, frames: 500 },
    // At 170° the true period is 2.44 times the small-angle one: the twin finishes more than two swings per swing.
    large: { params: EARTH, initial: [[deg(170), 0]], dt: 0.001, substeps: 20, frames: 1000 },
    // Damping drains the energy: the phase-plane path crosses the contours inward and spirals to the bottom.
    damped: { params: { ...EARTH, gamma: 0.3 }, initial: [[deg(120), 0]], dt: 0.001, substeps: 20, frames: 1500 },
    // Two pushes from the bottom, just under and just over the separatrix speed 2√(g/L) ≈ 6.26 rad/s.
    "swing-or-spin": {
      params: EARTH,
      initial: [
        [0, 6.1],
        [0, 6.4],
      ],
      dt: 0.001,
      substeps: 20,
      frames: 500,
    },
  },
  simulate: (config) => simulateOde(config, derivative(config.params), 4, sceneFor(config), lift),
  createRunner: (config) => createOdeRunner(config, derivative(config.params), 4, sceneFor(config), lift),
  draw,
  clock,
  /**
   * `motion` is the first pendulum's: swing, spin, separatrix or rest when undamped; damped (it settles at the
   * bottom) otherwise. `period` is the exact swing or revolution time, `ratio` the swing period over 2π√(L/g).
   */
  describe: (run, number) => {
    const { g, L, gamma } = run.config.params;
    const [theta0 = 0, omega0 = 0] = run.config.initial[0] ?? [];
    const m = run.scene.motions[0];
    const f = (x: number, digits: number) => formatFixed(x, digits, number.decimal);
    const motion = gamma > 0 && m && m.kind !== "rest" ? "damped" : (m?.kind ?? "rest");
    const finite = m !== undefined && Number.isFinite(m.period);
    return {
      g: f(g, 2),
      L: f(L, 2),
      gamma: f(gamma, 2),
      theta0: f((wrapAngle(theta0) * 180) / Math.PI, 0),
      omega0: f(omega0, 2),
      motion,
      moving: omega0 === 0 ? "no" : "yes",
      period: finite ? f(m.period, 2) : "",
      ratio: finite ? f(m.period / run.scene.smallAnglePeriod, 2) : "",
      smallAnglePeriod: f(run.scene.smallAnglePeriod, 2),
    };
  },
};
