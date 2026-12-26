import { formatFixed, type RunConfig, type SimModule } from "@phasorama/sim-core";
import { clock, draw } from "./draw";
import { FRAME, MAX_TIME, schema, simulate, type MotionParams, type MotionScene } from "./model";

export type { MotionParams, MotionScene, Mover, Piece } from "./model";
export { DIM, encounters, exact, FRAME, groundTime, MAX_TIME, moverA, moverB, pieces, roots, sceneFor, stopOf, turnOf } from "./model";
export { layout, strobeEvery, TRACK } from "./draw";

/** Frames 0.02 s apart, up to 30 s; a run ends at its duration or when a mover comes back to x = 0. */
const FRAMES = Math.round(MAX_TIME / FRAME);

const DEFAULTS: MotionParams = { x0: 0, v0: 0, a: 2, reaction: 0, stops: true, second: false, xB: 0, vB: 24, aB: 0, duration: 10 };

const preset = (params: Partial<MotionParams>): Partial<RunConfig<MotionParams>> => ({
  params: { ...DEFAULTS, ...params },
  initial: [[]],
  dt: FRAME,
  substeps: 1,
  frames: FRAMES,
});

/**
 * Straight-line motion with constant acceleration (roadmap: kinematics): one mover, or two, A and B, each from x₀ at
 * v₀ with acceleration a; A may wait a reaction time before accelerating, and a mover may stop at rest or turn back.
 * The laboratory evaluates x = x₀ + v₀t + ½at² and v = v₀ + at at every frame, so its states are exact; the config has
 * no initial state (`initial: [[]]`). The scene carries each mover's stretches of constant acceleration, where it stops
 * or turns, when the run ends, and when A and B meet or move at the same velocity. Its SymPy and SciPy references are
 * science/fixtures/accelerated-motion-structure.json.
 */
export const acceleratedMotion: SimModule<MotionParams, MotionScene> = {
  id: "accelerated-motion",
  version: "1.0.0",
  meta: {
    subject: "physics",
    level: "school",
    plan: "pro",
    slug: { en: "accelerated-motion", es: "movimiento-acelerado" },
    title: { en: "Motion with constant acceleration", es: "Movimiento con aceleración constante" },
    equations: ["v = v_0 + a t", "x = x_0 + v_0 t + \\tfrac12 a t^2"],
  },
  schema,
  limits: { dim: 0, dt: { min: 0.01, max: 0.05 }, maxSubsteps: 5, maxFrames: FRAMES, maxTrajectories: 1, maxSteps: 2e5 },
  defaults: DEFAULTS,
  layers: ["strobe", "tangent", "area", "accel"],
  presets: {
    // From rest at 2 m/s² for 10 s: 20 m/s and 100 m; 1, 3, 5, 7 … m in successive seconds.
    start: preset({}),
    // Already at 10 m/s, speeding up at 1.5 m/s² for 8 s: 22 m/s and 128 m, the area of a trapezoid.
    moving: preset({ v0: 10, a: 1.5, duration: 8 }),
    // Braking from 20 m/s at 5 m/s²: at rest after 4 s and 40 m, and it stays there.
    brake: preset({ v0: 20, a: -5, duration: 6 }),
    // At 25 m/s (90 km/h), 1 s to react, then braking at 5 m/s²: 25 m + 62.5 m = 87.5 m, at rest at 6 s.
    reaction: preset({ v0: 25, a: -5, reaction: 1, duration: 8 }),
    // Rolled up a ramp at 6 m/s, slowing at 2 m/s²: it turns back after 3 s, 9 m up, and is back at 6 s.
    ramp: preset({ v0: 6, a: -2, stops: false, duration: 8 }),
    // Dropped from 45 m (x measured up): it lands after √(2·45/9.81) = 3.03 s at 29.7 m/s.
    drop: preset({ x0: 45, v0: 0, a: -9.81, stops: false, duration: 5 }),
    // Thrown up at 15 m/s: 11.47 m high after 1.53 s, back down at 3.06 s.
    throw: preset({ v0: 15, a: -9.81, stops: false, duration: 5 }),
    // A at rest sets off at 3 m/s² as B passes at a steady 24 m/s: farthest apart at 8 s (96 m), together at 16 s, 384 m on.
    chase: preset({ v0: 0, a: 3, second: true, xB: 0, vB: 24, aB: 0, duration: 20 }),
  },
  simulate,
  draw,
  clock,
  /** `delayed`, `stops`, `second`, `met`: "yes" or "no"; `end`: "time" or "ground"; positions in m, velocities in m/s, accelerations in m/s², times in s. */
  describe: (run, number) => {
    const p = run.config.params;
    const s = run.scene;
    const n = (x: number, d = 2) => formatFixed(x, d, number.decimal);
    const tl = run.timeline[0]!;
    const last = (run.frameCount - 1) * run.dim;
    const meet = s.meetings[0];
    return {
      x0: n(p.x0, 1),
      v0: n(p.v0, 1),
      a: n(p.a, 2),
      reaction: n(p.reaction, 1),
      delayed: p.reaction > 0 ? "yes" : "no",
      stops: p.stops ? "yes" : "no",
      second: p.second ? "yes" : "no",
      xB: n(p.xB, 1),
      vB: n(p.vB, 1),
      aB: n(p.aB, 2),
      duration: n(p.duration, 1),
      time: n(s.end),
      end: s.endReason === "ground" ? "ground" : "time",
      x: n(tl[last + 1]!),
      v: n(tl[last + 2]!),
      met: meet ? "yes" : "no",
      meet: meet ? n(meet.time) : "",
      meetX: meet ? n(meet.x) : "",
    };
  },
};
