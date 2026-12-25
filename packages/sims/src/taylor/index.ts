import { formatFixed, formatScientific, type Run, type SimModule } from "@phasorama/sim-core";
import { clock, draw } from "./draw";
import { orderAt, schema, sceneFor, truncationError, type TaylorParams, type TaylorScene } from "./model";

export type { Singularity, TaylorFunction, TaylorParams, TaylorScene, Window } from "./model";
export { coefficients, evaluate, FUNCTIONS, lagrangeBounds, MAX_ORDER, orderAt, radius, SAMPLES, sceneFor, singularities, taylorValue, truncationError, WINDOWS } from "./model";
export { layout as taylorLayout, nearestSingularity, shownOrder, wrapWords } from "./draw";

/** 50 frames a second, and one second per order (each held, then the next term grows in). */
const RUN = { dt: 0.02, substeps: 1 } as const;
const framesFor = (order: number) => 50 * (order + 1);

const SINE: TaylorParams = { fn: "sin", center: 0, order: 15 };

/** The point where `describe` reports the error: halfway to the edge of convergence, or 1 from the center. */
export function probePoint(scene: TaylorScene): number {
  return scene.center + (Number.isFinite(scene.radius) ? scene.radius / 2 : 1);
}

function simulate(config: Parameters<SimModule<TaylorParams, TaylorScene>["simulate"]>[0]): Run<TaylorParams, TaylorScene> {
  const scene = sceneFor(config.params);
  const timeline = new Float64Array(config.frames + 1);
  for (let k = 0; k <= config.frames; k++) timeline[k] = orderAt(k, config.frames, config.params.order);
  return { config, frameCount: config.frames + 1, dim: 1, timeline: [timeline], scene };
}

/**
 * Taylor polynomials (roadmap week 6). Not an ODE: the timeline holds the order being shown at each frame, so
 * the polynomial grows term by term. The scene holds f, every partial sum T_0 … T_n and the Lagrange bound on
 * a fixed grid. The config has no initial state (`initial: [[]]`). Reference: science/fixtures/taylor.json.
 */
export const taylor: SimModule<TaylorParams, TaylorScene> = {
  id: "taylor",
  version: "1.0.0",
  meta: {
    subject: "math",
    level: "university",
    plan: "free",
    slug: { en: "taylor-polynomials", es: "polinomios-de-taylor" },
    title: { en: "Taylor polynomials", es: "Polinomios de Taylor" },
    equations: ["T_n(x) = \\sum_{k=0}^{n} \\frac{f^{(k)}(a)}{k!}(x-a)^k"],
  },
  schema,
  limits: { dim: 0, dt: { min: 0.005, max: 0.1 }, maxSubsteps: 10, maxFrames: 3000, maxTrajectories: 1, maxSteps: 30000 },
  defaults: SINE,
  layers: ["radius", "bound"],
  presets: {
    // sin x about 0: only odd powers appear, and each new term hugs the curve further out.
    sine: { params: SINE, initial: [[]], frames: framesFor(15), ...RUN },
    // ln(1 + x) about 0: R = 1, set by the singularity at x = −1. Inside, the error shrinks; past x = 1 it explodes.
    log: { params: { fn: "ln1p", center: 0, order: 20 }, initial: [[]], frames: framesFor(20), ...RUN },
    // arctan x about 0: smooth on the whole real line, yet R = 1, because of the singularities at ±i.
    arctan: { params: { fn: "atan", center: 0, order: 20 }, initial: [[]], frames: framesFor(20), ...RUN },
  },
  simulate,
  draw,
  clock,
  /**
   * `fn` is the function's id, `finite` whether the radius is finite; `from` and `to` bound the interval of
   * convergence; `error` is |f − T_n| at x = `point` for the full order n, summed from the omitted terms so
   * it is right even far below double precision of f (10⁻²⁰ for sin at order 20).
   */
  describe: (run, number) => {
    const { scene } = run;
    const f = (x: number, digits: number) => formatFixed(x, digits, number.decimal);
    const x = probePoint(scene);
    const e = truncationError(scene.fn, scene.center, x, scene.order);
    const finite = Number.isFinite(scene.radius);
    return {
      order: String(scene.order),
      fn: scene.fn,
      center: f(scene.center, 2),
      finite: finite ? "yes" : "no",
      radius: finite ? f(scene.radius, 2) : "",
      from: finite ? f(scene.center - scene.radius, 2) : "",
      to: finite ? f(scene.center + scene.radius, 2) : "",
      point: f(x, 2),
      error: e === 0 ? "0" : e >= 0.01 ? f(e, 2) : formatScientific(e, 1, number.decimal),
    };
  },
};
