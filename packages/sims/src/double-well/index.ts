import { createOdeRunner, formatFixed, simulateOde, type RunConfig, type SimModule } from "@phasorama/sim-core";
import { clock, draw } from "./draw";
import { derivative, fate, schema, sceneFor, type WellParams, type WellScene } from "./model";

export type { EigenDirection, EquilibriumRole, Fate, WellEquilibrium, WellParams, WellPeriod, WellScene } from "./model";
export { CRITICAL_FORCE, energy, equilibria, fate, jacobian, measurePeriod, potential, roots, trappedFrame, vectorField, WINDOW } from "./model";
export { landscapeRange, layout } from "./draw";

/** Every preset steps 0.05 time units per frame. */
const STEP = { dt: 0.005, substeps: 10 } as const;

const preset = (gamma: number, force: number, initial: [number, number][], frames: number): Partial<RunConfig<WellParams>> => ({
  params: { gamma, force },
  initial,
  ...STEP,
  frames,
});

/**
 * A ball in a double well with friction, pushed sideways: x' = y, y' = x − x³ − γ y + F. Trajectory 0 is the followed
 * one (its start is the laboratory's x₀, y₀; the landscape shows its energy); the others fill in the picture. The scene
 * carries the theory: each equilibrium with its Jacobian, eigenvalues and kind, and the saddle's separatrices.
 * References: science/fixtures/double-well.json, double-well-snap.json and double-well-structure.json.
 */
export const doubleWell: SimModule<WellParams, WellScene> = {
  id: "double-well",
  version: "1.0.0",
  meta: {
    subject: "dynamics",
    level: "university",
    plan: "pro",
    slug: { en: "double-well", es: "pozo-doble" },
    title: { en: "A ball in a double well", es: "Una bola en un pozo doble" },
    equations: ["\\dot x = y", "\\dot y = x - x^3 - \\gamma y + F"],
  },
  schema,
  limits: { dim: 2, dt: { min: 1e-3, max: 0.02 }, maxSubsteps: 50, maxFrames: 2000, maxTrajectories: 6, maxSteps: 2e6 },
  defaults: { gamma: 0.3, force: 0 },
  layers: ["field", "nullclines", "separatrices", "linear", "landscape"],
  initialControls: [
    { key: "x0", traj: 0, index: 0, min: -2, max: 2, step: 0.05 },
    { key: "y0", traj: 0, index: 1, min: -1.5, max: 1.5, step: 0.05 },
  ],
  presets: {
    // Friction 0.3, no push: three equilibria, x = −1, 0, 1. The followed start has energy to spare, crosses the
    // hump and settles in the right valley; the other two settle where they started.
    wells: preset(
      0.3,
      0,
      [
        [-1.7, 1],
        [-0.5, -0.6],
        [1.6, 0.3],
      ],
      800,
    ),
    // γ = 0.5 < 2√2: the valleys are stable spirals, and a ball released on either side of the right one overshoots
    // its bottom again and again.
    spiral: preset(
      0.5,
      0,
      [
        [1.4, 0],
        [0.45, 0],
      ],
      500,
    ),
    // γ = 3 > 2√2: stable nodes, eigenvalues −1 and −2. The same two balls creep into the bottom without overshooting.
    node: preset(
      3,
      0,
      [
        [1.4, 0],
        [0.45, 0],
      ],
      500,
    ),
    // Two starts on either side of the saddle's incoming separatrix, which crosses x = −1.5 at y ≈ 0.527: both come in
    // to the hump, then part along the outgoing directions, one to each valley.
    saddle: preset(
      0.3,
      0,
      [
        [-1.5, 0.5],
        [-1.5, 0.55],
      ],
      600,
    ),
    // γ = 0: no friction, the energy is conserved, and the valleys are true centers. Inside the figure eight an orbit
    // circles one valley; outside it, both.
    center: preset(
      0,
      0,
      [
        [1.3, 0],
        [-0.6, 0],
        [1.6, 0],
      ],
      400,
    ),
    // Low friction: three balls released from rest 0.1 apart end in the right, left and right valleys, because the
    // basins wind around each other.
    basins: preset(
      0.15,
      0,
      [
        [-1.9, 0],
        [-1.8, 0],
        [-1.6, 0],
      ],
      1000,
    ),
    // Pushed with F = 0.3: the left valley is shallower and close to the hump. A ball released at x = −1.3 has
    // enough energy to leave it; one released at x = −0.75 has not.
    tilt: preset(
      0.3,
      0.3,
      [
        [-1.3, 0],
        [-0.75, 0],
        [1.4, -0.6],
      ],
      800,
    ),
    // F = 0.4 > 2/(3√3): the left valley and the hump have met and vanished; from rest at x = −1 the ball snaps through.
    snap: preset(0.3, 0.4, [[-1, 0]], 800),
    // γ = −0.1: friction pumps energy in, the valleys are unstable spirals, and the ball climbs out.
    pumped: preset(-0.1, 0, [[1.1, 0]], 800),
  },
  simulate: (config) => simulateOde(config, derivative(config.params), 2, sceneFor(config)),
  createRunner: (config) => createOdeRunner(config, derivative(config.params), 2, sceneFor(config)),
  draw,
  clock,
  /**
   * `count`: 3 or 1 equilibria. `valley`: the kind of the valley the followed ball ends in (or of the deepest one),
   * with underscores. `fate`: where the followed ball is at the end of the run (left, right or undecided).
   */
  describe: (run, number) => {
    const s = run.scene;
    const tl = run.timeline[0]!;
    const f = run.config.frames;
    const end = fate(run.config.params, tl[2 * f]!, tl[2 * f + 1]!);
    const valleys = s.equilibria.filter((e) => e.role !== "hump");
    const valley = valleys.find((e) => e.role === end) ?? valleys.reduce((a, b) => (b.energy < a.energy ? b : a));
    return {
      gamma: formatFixed(run.config.params.gamma, 2, number.decimal),
      force: formatFixed(run.config.params.force, 2, number.decimal),
      count: String(s.equilibria.length),
      valley: valley.classification.kind.replace(/-/g, "_"),
      fate: end,
    };
  },
};
