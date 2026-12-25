import { formatFixed, formatScientific, type Run, type RunConfig, type SimModule } from "@phasorama/sim-core";
import { clock, draw } from "./draw";
import { FRAMES, isRounding, measuredOrder, ruleSum, schema, sceneFor, stageAt, type RiemannParams, type RiemannScene } from "./model";

export type { FunctionDef, RiemannFunction, RiemannParams, RiemannScene, Rule } from "./model";
export {
  DEFS,
  derivative,
  evaluate,
  evaluations,
  FRAMES,
  FUNCTIONS,
  isRounding,
  leadingError,
  MAX_N,
  measuredOrder,
  middle,
  node,
  ORDER,
  ROUNDING,
  ruleSum,
  RULES,
  SAMPLES,
  sceneFor,
  stageAt,
  stagesFor,
  stripHeight,
  TABLE_N,
  thirdDerivative,
} from "./model";
export { layout as riemannLayout, powerOfTen, shownStage } from "./draw";

/** 50 frames a second for 8 s, shared among the stages as n doubles up to the chosen value. */
const run = (params: RiemannParams) => ({ params, initial: [[]], dt: 0.02, substeps: 1, frames: FRAMES });

function simulate(config: RunConfig<RiemannParams>): Run<RiemannParams, RiemannScene> {
  const scene = sceneFor(config.params);
  const frames = config.frames;
  const timeline = new Float64Array(2 * (frames + 1));
  for (let k = 0; k <= frames; k++) {
    const j = stageAt(k, scene.stages.length, frames);
    timeline[2 * k] = scene.stages[j]!;
    timeline[2 * k + 1] = scene.sums[j]!;
  }
  return { config, frameCount: frames + 1, dim: 2, timeline: [timeline], scene };
}

/**
 * Riemann sums and numerical integration (roadmap sim 8). Not an ODE: the run shows n doubling up to the chosen
 * value, so the strips split in two at each stage and the sum closes in on the integral. The timeline holds, at
 * each frame, the strip count on show and the rule's sum for it. The scene holds f, the exact integral, the
 * sums of each stage and the error of every rule for n = 1, 2, 4, …, 256. The config has no initial state
 * (`initial: [[]]`). Reference: science/fixtures/riemann.json (SymPy and mpmath).
 */
export const riemann: SimModule<RiemannParams, RiemannScene> = {
  id: "riemann",
  version: "1.0.0",
  meta: {
    subject: "math",
    level: "university",
    plan: "pro",
    slug: { en: "riemann-sums", es: "sumas-de-riemann" },
    title: { en: "Riemann sums and numerical integration", es: "Sumas de Riemann e integración numérica" },
    equations: ["\\int_a^b f(x)\\,dx = \\lim_{n\\to\\infty} \\sum_{i=0}^{n-1} f(x_i^*)\\,h"],
  },
  schema,
  limits: { dim: 0, dt: { min: 0.005, max: 0.1 }, maxSubsteps: 10, maxFrames: 3000, maxTrajectories: 1, maxSteps: 30000 },
  defaults: { fn: "square", rule: "left", n: 8 },
  presets: {
    // x² on [0, 2] with left sums: every one falls short of 8/3, by 4/n − 4/(3n²).
    left: run({ fn: "square", rule: "left", n: 16 }),
    // x³ − 3x on [0, 2]: strips below the axis subtract, and the integral is −2.
    signed: run({ fn: "cubic", rule: "left", n: 16 }),
    // x² with midpoints: short of 8/3 by exactly 2/(3n²), a quarter as much each time n doubles.
    midpoint: run({ fn: "square", rule: "midpoint", n: 16 }),
    // e^(−x²) on [0, 2], which has no elementary antiderivative, with trapezoids.
    trapezoid: run({ fn: "gauss", rule: "trapezoid", n: 8 }),
    // The work of the force 4/x² from x = 1 to 4, which is 3, with left sums: the error halves as n doubles.
    work: run({ fn: "force", rule: "left", n: 64 }),
    // e^(−x²) with Simpson's rule: the error falls by 16 each time n doubles.
    simpson: run({ fn: "gauss", rule: "simpson", n: 8 }),
    // A cubic with Simpson's rule: exact, to rounding, from n = 1.
    cubic: run({ fn: "cubic", rule: "simpson", n: 2 }),
    // sin x on [0, π] with left sums: f(a) = f(b), so the left sum is the trapezoid sum, and of order 2.
    sine: run({ fn: "sine", rule: "left", n: 16 }),
    // √x on [0, 1] with Simpson's rule: f′ is infinite at 0, and the error falls by 2^1.5, not 16.
    sqrt: run({ fn: "sqrt", rule: "simpson", n: 64 }),
  },
  simulate,
  draw,
  clock,
  /**
   * `sum`, `exact` and `error` (I − S_n, as the lessons print it) for the chosen n; `fn` and `rule` are ids;
   * `sign` says whether the sum falls short (under), overshoots (over) or is exact to rounding; `order` is
   * log₂(E_n / E_2n), and `measured` says whether it could be measured (no when an error is rounding).
   */
  describe: (r, number) => {
    const { fn, rule, n } = r.config.params;
    const s = r.scene;
    const f = (x: number, digits = 5) => formatFixed(x, digits, number.decimal);
    const sum = ruleSum(fn, rule, n);
    const error = s.exact - sum;
    const p = measuredOrder(fn, rule, n);
    return {
      sum: f(sum),
      exact: f(s.exact),
      error: isRounding(error, s.exact) ? "0" : Math.abs(error) >= 0.001 ? f(error, 4) : formatScientific(error, 2, number.decimal),
      n: String(n),
      fn,
      rule,
      sign: isRounding(error, s.exact) ? "exact" : error > 0 ? "under" : "over",
      measured: Number.isFinite(p) ? "yes" : "no",
      order: Number.isFinite(p) ? f(p, 2) : "",
    };
  },
};
