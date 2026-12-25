import { createOdeRunner, formatFixed, simulateOde, type SimModule } from "@phasorama/sim-core";
import { clock, draw, formatSeparation } from "./draw";
import { derivative, liftFor, schema, sceneFor, separationAt, type LorenzParams, type LorenzScene } from "./model";

export type { LorenzEquilibrium, LorenzParams, LorenzScene } from "./model";
export { derivative, equilibria, hopfRho, jacobian, powerOfTen, separationAt, separationRate } from "./model";
export { cameraAt as lorenzCamera, layout as lorenzLayout } from "./draw";

const CLASSIC = { sigma: 10, rho: 28, beta: 8 / 3, separation: -9 };
const START: number[] = [1, 1, 20];
const RUN = { dt: 0.001, substeps: 10, frames: 4000 } as const;

const SUPERSCRIPT: Record<string, string> = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
/** "10⁻⁹" for −9. */
export const powerLabel = (n: number) => `10${[...String(n)].map((c) => SUPERSCRIPT[c] ?? c).join("")}`;

/**
 * Lorenz attractor (roadmap week 5). The config's initial state is [x₀, y₀, z₀]; the run integrates start A and
 * start B = A + (10^separation, 0, 0) side by side, so `run.dim` is 6 while `limits.dim` is 3. References:
 * science/fixtures/lorenz.json, lorenz-divergence.json and lorenz-equilibria.json.
 */
export const lorenz: SimModule<LorenzParams, LorenzScene> = {
  id: "lorenz",
  version: "1.0.0",
  meta: {
    subject: "dynamics",
    level: "university",
    plan: "free",
    slug: { en: "lorenz-attractor", es: "atractor-de-lorenz" },
    title: { en: "Lorenz attractor", es: "Atractor de Lorenz" },
    equations: ["\\dot x = \\sigma (y - x)", "\\dot y = x(\\rho - z) - y", "\\dot z = xy - \\beta z"],
  },
  schema,
  limits: { dim: 3, dt: { min: 1e-4, max: 0.002 }, maxSubsteps: 100, maxFrames: 6000, maxTrajectories: 1, maxSteps: 6e5 },
  defaults: CLASSIC,
  layers: ["twin", "equilibria", "rotate"],
  initialControls: [
    { key: "x0", traj: 0, index: 0, min: -25, max: 25, step: 0.1 },
    { key: "y0", traj: 0, index: 1, min: -25, max: 25, step: 0.1 },
    { key: "z0", traj: 0, index: 2, min: 0, max: 50, step: 0.1 },
  ],
  presets: {
    // ρ = 28: two starts 10⁻⁹ apart stay together for about 20 s, then go separate ways on the attractor.
    butterfly: { params: CLASSIC, initial: [START], ...RUN },
    // ρ = 10, below the Hopf value: C+ and C− attract, and the two starts end up together, spiralling into one.
    spiral: { params: { ...CLASSIC, rho: 10 }, initial: [START], ...RUN },
    // ρ = 0.5: the origin is the only equilibrium and everything decays to it.
    rest: { params: { ...CLASSIC, rho: 0.5 }, initial: [START], ...RUN },
  },
  simulate: (config) => simulateOde(config, derivative(config.params), 6, sceneFor(config), liftFor(config.params.separation)),
  createRunner: (config) => createOdeRunner(config, derivative(config.params), 6, sceneFor(config), liftFor(config.params.separation)),
  draw,
  clock,
  /**
   * `regime`: origin (ρ ≤ 1, the origin attracts everything), settle (C± are stable) or wander (no stable
   * equilibrium). `final` is the distance between the starts at the end of the run, `grew` whether it is
   * larger than at the start.
   */
  describe: (run, number) => {
    const { sigma, rho, beta, separation } = run.config.params;
    const [x0 = 0, y0 = 0, z0 = 0] = run.config.initial[0] ?? [];
    const f = (x: number, digits: number) => formatFixed(x, digits, number.decimal);
    const tl = run.timeline[0]!;
    const first = separationAt(tl, 0);
    const last = separationAt(tl, run.config.frames);
    const regime = rho <= 1 ? "origin" : rho < run.scene.rhoHopf ? "settle" : "wander";
    return {
      sigma: f(sigma, 2),
      rho: f(rho, 2),
      beta: f(beta, 2),
      x0: f(x0, 1),
      y0: f(y0, 1),
      z0: f(z0, 1),
      separation: powerLabel(separation),
      duration: f(run.config.frames * run.config.substeps * run.config.dt, 0),
      final: formatSeparation(last, number.decimal),
      grew: last > first ? "yes" : "no",
      regime,
    };
  },
};
