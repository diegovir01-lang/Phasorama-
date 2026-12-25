import { formatFixed, frameTime, type RunConfig, type SimModule } from "@phasorama/sim-core";
import { clock, draw } from "./draw";
import { schema, simulate, type StringParams, type StringScene } from "./model";

export type { Energies, Harmonic, Shape, StringParams, StringScene, Timing } from "./model";
export {
  BUMP,
  closestShape,
  coefficient,
  createStepper,
  dampedPeriod,
  energies,
  exact,
  halves,
  harmonic,
  harmonicEnergy,
  HARMONICS,
  LENGTH,
  measureTiming,
  mirrored,
  pointAt,
  pointCoefficient,
  POINTS,
  sceneFor,
  SHAPES,
  SPACING,
  speed,
  startEnergy,
  stepsPerFrame,
  startPoints,
  startShape,
} from "./model";
export { layout } from "./draw";

/** Frames 0.02 s apart; inside each the points take as many steps as keep a wave within one spacing per step (4 at c = 1 m/s). */
const STEP = { dt: 0.02, substeps: 1 } as const;

const DEFAULTS: StringParams = { tension: 1, density: 1, gamma: 0, shape: "pluck", at: 0.5, n: 1, height: 0.05 };

const preset = (params: Partial<StringParams>, frames: number): Partial<RunConfig<StringParams>> => ({
  params: { ...DEFAULTS, ...params },
  initial: [[]],
  ...STEP,
  frames,
});

/**
 * A string held at both ends (roadmap: mechanical waves), 1 m long, under tension T with mass μ per meter, released
 * from rest from a bump, a pluck or one harmonic. The laboratory follows 199 points 5 mm apart with the Störmer–Verlet
 * method, `dt × substeps` being the frame interval and the step inside it chosen from c; the timeline holds [y₁ … y₁₉₉, v₁ … v₁₉₉] at each frame, and the config has no initial state (`initial:
 * [[]]`): the start comes from the parameters. The scene carries the speed, the periods, the start and its harmonics.
 * Its SciPy and SymPy references are science/fixtures/vibrating-string.json and vibrating-string-structure.json.
 */
export const vibratingString: SimModule<StringParams, StringScene> = {
  id: "vibrating-string",
  version: "1.0.0",
  meta: {
    subject: "physics",
    level: "university",
    plan: "pro",
    slug: { en: "vibrating-string", es: "cuerda-vibrante" },
    title: { en: "A string held at both ends", es: "Una cuerda sujeta por los dos extremos" },
    equations: ["\\frac{\\partial^2 y}{\\partial t^2} = \\frac{T}{\\mu}\\,\\frac{\\partial^2 y}{\\partial x^2} - \\gamma\\,\\frac{\\partial y}{\\partial t}", "y(0, t) = y(L, t) = 0"],
  },
  schema,
  limits: { dim: 0, dt: { min: 0.002, max: 0.04 }, maxSubsteps: 10, maxFrames: 3000, maxTrajectories: 1, maxSteps: 30000 },
  defaults: DEFAULTS,
  layers: ["start", "halves", "harmonics"],
  presets: {
    // A bump in the middle, released: two half-size bumps run apart at c = 1 m/s, flip at the ends and meet upside down at 1 s.
    bump: preset({ shape: "bump", at: 0.5 }, 300),
    // The same bump at 0.3 m: the halves reach the ends at 0.3 s and 0.7 s; at 1 s the string is the start mirrored and upside down.
    offcenter: preset({ shape: "bump", at: 0.3 }, 300),
    // The first harmonic: the whole string swings as one arch, once every 2L/c = 2 s.
    fundamental: preset({ shape: "harmonic", n: 1 }, 300),
    // The third: three arches with two still points between them, three times as often.
    third: preset({ shape: "harmonic", n: 3 }, 200),
    // Plucked in the middle: only odd harmonics, each a fixed share of the energy, and the start back every 2 s.
    pluck: preset({ shape: "pluck", at: 0.5 }, 300),
    // Plucked at 0.2 m, as a guitar near the bridge: every harmonic but the fifth and the tenth.
    guitar: preset({ shape: "pluck", at: 0.2 }, 300),
    // The guitar pluck with damping: the whole shape fades as e^(−γt/2), still returning every 2 s.
    damped: preset({ shape: "pluck", at: 0.2, gamma: 0.4 }, 500),
  },
  simulate,
  draw,
  clock,
  /** `shape`: "bump", "pluck" or "harmonic"; `damped`: "yes" or "no". Speeds in m/s, frequencies in Hz, the height in cm. */
  describe: (run, number) => {
    const p = run.config.params;
    const s = run.scene;
    return {
      tension: formatFixed(p.tension, 2, number.decimal),
      density: formatFixed(p.density, 2, number.decimal),
      shape: p.shape,
      speed: formatFixed(s.speed, 2, number.decimal),
      fundamental: formatFixed(s.fundamental, 2, number.decimal),
      period: formatFixed(s.period, 2, number.decimal),
      at: formatFixed(p.at, 2, number.decimal),
      n: String(p.n),
      height: formatFixed(p.height * 100, 1, number.decimal),
      gamma: formatFixed(p.gamma, 2, number.decimal),
      damped: p.gamma > 0 ? "yes" : "no",
      duration: formatFixed(frameTime(run.config, run.config.frames), 0, number.decimal),
    };
  },
};
