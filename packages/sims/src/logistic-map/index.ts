import { formatFixed, type Run, type RunConfig, type SimModule } from "@phasorama/sim-core";
import { clock, draw, formatSeparation } from "./draw";
import { schema, sceneFor, step, twinStart, type LogisticParams, type LogisticScene } from "./model";

export type { Cycle2, FixedPoint, LogisticParams, LogisticScene } from "./model";
export {
  accumulation,
  APART,
  BIFURCATION,
  bifurcationMap,
  cycle2,
  DOUBLINGS,
  doublings,
  fixedPoints,
  LYAPUNOV_N,
  lyapunov,
  MAX_PERIOD,
  ONSET_3,
  orbit,
  periodOf,
  sceneFor,
  settle,
  slope,
  step,
  TRANSIENT,
  twinStart,
} from "./model";
export { formatSeparation, layout as logisticLayout } from "./draw";

/** 100 generations, ten a second. */
const RUN = { dt: 0.1, substeps: 1, frames: 100 } as const;
const run = (r: number, x0 = 0.2, separation = -9) => ({ params: { r, separation }, initial: [[x0]], ...RUN });

const SUPERSCRIPT: Record<string, string> = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
const powerLabel = (n: number) => `10${[...String(n)].map((c) => SUPERSCRIPT[c] ?? c).join("")}`;

function simulate(config: RunConfig<LogisticParams>): Run<LogisticParams, LogisticScene> {
  const { r, separation } = config.params;
  const x0 = config.initial[0]?.[0] ?? 0.2;
  const frames = config.frames;
  const timeline = new Float64Array(2 * (frames + 1));
  let a = x0;
  let b = twinStart(x0, separation);
  for (let n = 0; n <= frames; n++) {
    timeline[2 * n] = a;
    timeline[2 * n + 1] = b;
    a = step(r, a);
    b = step(r, b);
  }
  return { config, frameCount: frames + 1, dim: 2, timeline: [timeline], scene: sceneFor(config.params, x0, frames) };
}

/**
 * The logistic map (roadmap: maps and routes to chaos). Not an ODE: each frame is one generation,
 * xₙ₊₁ = r xₙ (1 − xₙ). The config's initial state is [x₀]; the run iterates start A and start B = x₀ + 10^separation
 * side by side, so the timeline holds two numbers a frame. The scene holds the fixed points and the period-2
 * orbit with their multipliers, the period the orbit settles on, the Lyapunov exponent, and the bifurcation
 * diagram. Reference: science/fixtures/logistic-map.json (SymPy and 50-digit mpmath).
 */
export const logisticMap: SimModule<LogisticParams, LogisticScene> = {
  id: "logistic-map",
  version: "1.0.0",
  meta: {
    subject: "dynamics",
    level: "university",
    plan: "pro",
    slug: { en: "logistic-map", es: "mapa-logistico" },
    title: { en: "The logistic map", es: "El mapa logístico" },
    equations: ["x_{n+1} = r\\,x_n\\,(1 - x_n)"],
  },
  schema,
  limits: { dim: 1, dt: { min: 0.02, max: 0.5 }, maxSubsteps: 1, maxFrames: 400, maxTrajectories: 1, maxSteps: 400 },
  defaults: { r: 3.2, separation: -9 },
  layers: ["twin", "fixed"],
  initialControls: [{ key: "x0", traj: 0, index: 0, min: 0, max: 1, step: 0.01 }],
  presets: {
    // r = 1.8: the fixed point 1 − 1/r ≈ 0.444 attracts from one side (f′ = 0.2).
    growth: run(1.8, 0.05),
    // r = 2.8: the fixed point 1 − 1/r ≈ 0.643 attracts, and the orbit closes in on it from alternate sides (f′ = −0.8).
    settle: run(2.8),
    // r = 3.2: past r₁ = 3 the fixed point repels, and the orbit settles on two values, 0.513 and 0.799.
    two: run(3.2),
    // r = 3.5: past r₂ = 1 + √6, four values.
    four: run(3.5),
    // r = 3.7: chaos. Two starts 10⁻⁹ apart stay together for about 50 generations, then separate.
    chaos: run(3.7),
    // r = 3.835: inside the period-3 window, which opens at 1 + √8 ≈ 3.828.
    three: run(3.835),
    // r = 4: λ = ln 2, the separation doubles every generation on average; B leaves A after about 27.
    full: run(4),
    // r = 0.8: fewer than one offspring per individual, and the population dies out.
    extinction: run(0.8, 0.5),
  },
  simulate,
  draw,
  clock,
  /**
   * `regime`: extinct (r ≤ 1, the population dies out), fixed (it settles on 1 − 1/r), cycle (a period of 2 or
   * more), chaos (no period up to 64 and λ > 0) or slow (no period found and λ ≤ 0: next to a bifurcation,
   * where the orbit settles very slowly). `final` is xₙ at the end of the run, `apart` the generation at which
   * B first differs from A by 0.1 ("" if it does not) and `split` whether it does; `gap` is |A − B| at the end.
   */
  describe: (r, number) => {
    const s = r.scene;
    const f = (x: number, digits: number) => formatFixed(x, digits, number.decimal);
    const tl = r.timeline[0]!;
    const frames = r.config.frames;
    const regime = s.r <= 1 ? "extinct" : s.period === 1 ? "fixed" : s.period > 1 ? "cycle" : s.lyapunov > 0 ? "chaos" : "slow";
    return {
      r: f(s.r, 3),
      x0: f(s.x0, 2),
      separation: powerLabel(r.config.params.separation),
      frames: String(frames),
      regime,
      period: String(s.period),
      fixed: s.r > 1 ? f(1 - 1 / s.r, 4) : f(0, 4),
      lyapunov: Number.isFinite(s.lyapunov) ? f(s.lyapunov, 3) : "−∞",
      final: f(tl[2 * frames]!, 4),
      gap: formatSeparation(Math.abs(tl[2 * frames]! - tl[2 * frames + 1]!), number.decimal),
      apart: s.apart >= 0 ? String(s.apart) : "",
      split: s.apart >= 0 ? "yes" : "no",
    };
  },
};
