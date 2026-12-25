import { createOdeRunner, formatFixed, simulateOde, type SimModule } from "@phasorama/sim-core";
import { clock, draw } from "./draw";
import { derivative, schema, sceneFor, type LinearParams, type LinearScene } from "./model";

export type { EigenDirection, LinearKind, LinearParams, LinearScene } from "./model";
export { exactError, flow, kindOf, measuredPeriod, measuredRate, vectorField } from "./model";
export { eigenLabel, layout as linearLayout } from "./draw";

/** Every preset steps 0.02 time units per frame. */
const STEP = { dt: 0.002, substeps: 10 } as const;

/**
 * Linear systems in the plane, u' = A u. Trajectory 0 is the followed solution (its start is the laboratory's
 * x₀, y₀); the others fill in the phase portrait. The scene carries the theory (trace, determinant, eigenvalues,
 * eigen-directions, kind); the readout sets it beside what the run measures. References:
 * science/fixtures/linear-plane.json and linear-plane-saddle.json, and the exact solution `flow`.
 */
export const linearPlane: SimModule<LinearParams, LinearScene> = {
  id: "linear-plane",
  version: "1.0.0",
  meta: {
    subject: "math",
    level: "university",
    plan: "free",
    slug: { en: "linear-systems", es: "sistemas-lineales" },
    title: { en: "Linear systems in the plane", es: "Sistemas lineales en el plano" },
    equations: ["\\dot x = a x + b y", "\\dot y = c x + d y"],
  },
  schema,
  limits: { dim: 2, dt: { min: 1e-4, max: 0.01 }, maxSubsteps: 100, maxFrames: 2000, maxTrajectories: 8, maxSteps: 2e6 },
  defaults: { a: 0, b: 1, c: -4, d: -1 },
  layers: ["field", "eigenvectors"],
  initialControls: [
    { key: "x0", traj: 0, index: 0, min: -3, max: 3, step: 0.1 },
    { key: "y0", traj: 0, index: 1, min: -3, max: 3, step: 0.1 },
  ],
  presets: {
    // λ = 3 along (1, 2), λ = −1 along (1, −2). The followed start sits just off the incoming line: it comes in
    // toward the origin, then leaves along the outgoing one.
    saddle: {
      params: { a: 1, b: 1, c: 4, d: 1 },
      initial: [
        [-1.2, 2.3],
        [1.2, -2.3],
        [-1, 2.4],
        [1, -2.4],
        [-2.5, 0.5],
        [2.5, -0.5],
        [0.5, 2.5],
        [-0.5, -2.5],
      ],
      ...STEP,
      frames: 150,
    },
    // λ = −1 along (1, 1), λ = −4 along (1, −2): the fast part dies first, so trajectories arrive along (1, 1).
    node: {
      params: { a: -2, b: 1, c: 2, d: -3 },
      initial: [
        [2.4, 0],
        [1.7, 1.7],
        [0, 2.4],
        [-1.7, 1.7],
        [-2.4, 0],
        [-1.7, -1.7],
        [0, -2.4],
        [1.7, -1.7],
      ],
      ...STEP,
      frames: 300,
    },
    // The damped oscillator x'' + x' + 4x = 0: λ = −1/2 ± i√15/2.
    spiral: {
      params: { a: 0, b: 1, c: -4, d: -1 },
      initial: [
        [2, 0],
        [-2, 0],
        [0, 3],
        [0, -3],
      ],
      ...STEP,
      frames: 500,
    },
    // No damping: λ = ±2i, closed ellipses 4x² + y² = const, period π.
    center: {
      params: { a: 0, b: 1, c: -4, d: 0 },
      initial: [
        [1, 0],
        [0.5, 0],
        [1.5, 0],
      ],
      ...STEP,
      frames: 320,
    },
  },
  simulate: (config) => simulateOde(config, derivative(config.params), 2, sceneFor(config)),
  createRunner: (config) => createOdeRunner(config, derivative(config.params), 2, sceneFor(config)),
  draw,
  clock,
  /**
   * `kind`: the scene's kind with underscores. `l1`, `l2` are the real eigenvalues (largest first); for complex
   * ones `re` and `im` give α ± iβ with β > 0.
   */
  describe: (run, number) => {
    const { a, b, c, d } = run.config.params;
    const s = run.scene;
    const f = (v: number, digits = 2) => formatFixed(v, digits, number.decimal);
    const [x0 = 0, y0 = 0] = run.config.initial[0] ?? [];
    const [l1, l2] = s.eigenvalues;
    const complex = s.discriminant < 0 && s.kind !== "singular";
    return {
      a: f(a, 1),
      b: f(b, 1),
      c: f(c, 1),
      d: f(d, 1),
      x0: f(x0, 1),
      y0: f(y0, 1),
      kind: s.kind.replace(/-/g, "_"),
      complex: complex ? "yes" : "no",
      l1: f(l1.re),
      l2: f(l2.re),
      re: f(l1.re),
      im: f(Math.abs(l1.im)),
      duration: f(run.config.frames * run.config.substeps * run.config.dt, 1),
    };
  },
};
