import { formatFixed, type RunConfig, type SimModule } from "@phasorama/sim-core";
import { clock, draw } from "./draw";
import { DT, MAX_TIME, schema, simulate, SUBSTEPS, type ProjectileParams, type ProjectileScene } from "./model";

export type { Flight, Law, ProjectileParams, ProjectileScene, Shot } from "./model";
export {
  bestAngle,
  CURVE_ANGLES,
  curveStep,
  derivative,
  dragCoefficient,
  DT,
  energy,
  exact,
  fly,
  lambertW0,
  launch,
  LAWS,
  linearShot,
  MAX_TIME,
  rangeAt,
  sceneFor,
  startState,
  SUBSTEPS,
  theory,
  vacuum,
  vacuumBest,
  vacuumRange,
  vertical,
} from "./model";
export { arrowScale, flightWindow, layout, STROBE_EVERY } from "./draw";

/** Frames 0.02 s apart in twenty steps of 1 ms, up to MAX_TIME; a run ends one frame after the landing. */
const FRAMES = Math.round(MAX_TIME / (DT * SUBSTEPS));

const DEFAULTS: ProjectileParams = { speed: 20, angle: 45, height: 0, gravity: 9.81, law: "none", terminal: 30 };

const preset = (params: Partial<ProjectileParams>): Partial<RunConfig<ProjectileParams>> => ({
  params: { ...DEFAULTS, ...params },
  initial: [[]],
  dt: DT,
  substeps: SUBSTEPS,
  frames: FRAMES,
});

/**
 * A ball thrown at speed v₀ and angle θ from a height h₀ (roadmap: kinematics), under gravity g and, optionally, air
 * resistance proportional to the speed or to its square, both written with the terminal speed v_T. The laboratory
 * follows it with RK4 in steps of 1 ms, frames every 0.02 s, and finds the landing within its step; the run ends at the
 * landing, so its frame count depends on the flight. The config has no initial state (`initial: [[]]`): the start comes
 * from v₀, θ and h₀. The scene carries the flight without air, the closed form the run is checked against, the range
 * for every angle and the best angle. Its SymPy, mpmath and SciPy references are science/fixtures/projectile-structure.json.
 */
export const projectile: SimModule<ProjectileParams, ProjectileScene> = {
  id: "projectile",
  version: "1.0.0",
  meta: {
    subject: "physics",
    level: "school",
    plan: "pro",
    slug: { en: "projectile", es: "proyectil" },
    title: { en: "A ball thrown through the air", es: "Una bola lanzada por el aire" },
    equations: ["\\ddot x = -D(v)\\,\\dot x", "\\ddot y = -g - D(v)\\,\\dot y"],
  },
  schema,
  limits: { dim: 0, dt: { min: 0.0005, max: 0.005 }, maxSubsteps: 40, maxFrames: FRAMES, maxTrajectories: 1, maxSteps: 2e5 },
  defaults: DEFAULTS,
  layers: ["vacuum", "strobe", "vectors", "range"],
  presets: {
    // Without air at 20 m/s and 45°: a parabola 40.8 m long and 10.2 m high, 2.88 s in the air.
    basic: preset({}),
    // Thrown level at 10 m/s from 20 m up: it lands after √(2h₀/g) = 2.02 s, as a ball dropped beside it, 20.2 m out.
    cliff: preset({ speed: 10, angle: 0, height: 20 }),
    // The basic throw on the Moon: g six times smaller, six times the time, height and range (247 m).
    moon: preset({ gravity: 1.62 }),
    // Drag proportional to the speed, v_T = 20 m/s: shorter, lower and steeper coming down; Lambert's W gives the landing.
    linear: preset({ law: "linear", terminal: 20 }),
    // A fast ball with drag growing as v², v_T = 35 m/s, thrown at 40 m/s and 40°.
    fast: preset({ law: "quadratic", terminal: 35, speed: 40, angle: 40 }),
    // A light ball, v_T = 10 m/s, thrown at 25 m/s: far shorter than the parabola, and its best angle well below 45°.
    light: preset({ law: "quadratic", terminal: 10, speed: 25 }),
    // Straight up at 30 m/s with v_T = 20 m/s: up in 2.00 s, down in 2.44 s, landing at 16.6 m/s.
    vertical: preset({ law: "quadratic", terminal: 20, speed: 30, angle: 90 }),
  },
  simulate,
  draw,
  clock,
  /** `law`: "none", "linear" or "quadratic"; `landed`: "yes" or "no". Speeds in m/s, the angle in degrees, lengths in m, times in s. */
  describe: (run, number) => {
    const p = run.config.params;
    const s = run.scene;
    const f = s.flight;
    const n = (x: number, d = 2) => formatFixed(x, d, number.decimal);
    return {
      speed: n(p.speed, 1),
      angle: n(p.angle, 0),
      height: n(p.height, 1),
      gravity: n(p.gravity, 2),
      law: p.law,
      terminal: n(p.terminal, 1),
      time: f.landed ? n(f.time) : "",
      range: f.landed ? n(f.range) : "",
      top: n(f.apexHeight),
      best: n(s.best.angle, 1),
      landed: f.landed ? "yes" : "no",
    };
  },
};
