import { formatFixed, type RunConfig, type SimModule } from "@phasorama/sim-core";
import { clock, draw } from "./draw";
import { FRAME, MAX_TIME, schema, simulate, type BlockParams, type BlockScene } from "./model";

export type { BlockParams, BlockScene, Motion, Piece } from "./model";
export { DIM, exact, forces, FRAME, G, MAX_TIME, pieceAt, pieces, sceneFor, stretch } from "./model";
export { forceMax, layout, sceneScale } from "./draw";

/** Frames 0.02 s apart, up to 20 s. */
const FRAMES = Math.round(MAX_TIME / FRAME);

const DEFAULTS: BlockParams = { m: 2, F: 10, push: 20, theta: 0, muS: 0, muK: 0, v0: 0, duration: 4 };

const preset = (params: Partial<BlockParams>): Partial<RunConfig<BlockParams>> => ({
  params: { ...DEFAULTS, ...params },
  initial: [[]],
  dt: FRAME,
  substeps: 1,
  frames: FRAMES,
});

/**
 * A block pushed along a level floor or a slope, with static and kinetic friction (roadmap: dynamics, Newton's laws).
 * The forces are constant between the moments the push stops and the block stops or starts, so the laboratory
 * evaluates the motion's formulas at every frame and its states are exact; the config has no initial state
 * (`initial: [[]]`). The scene carries the stretches of constant forces, the weight, its parts along and across the
 * slope, the most static friction can hold, and where the block comes to rest or turns back. Its SymPy and SciPy
 * references are science/fixtures/newton-block-structure.json.
 */
export const newtonBlock: SimModule<BlockParams, BlockScene> = {
  id: "newton-block",
  version: "1.0.0",
  meta: {
    subject: "physics",
    level: "school",
    plan: "pro",
    slug: { en: "newtons-laws-block", es: "leyes-de-newton-bloque" },
    title: { en: "A block, its forces and Newton's laws", es: "Un bloque, sus fuerzas y las leyes de Newton" },
    equations: ["\\Sigma F = m a", "N = m g \\cos\\theta", "f_k = \\mu_k N,\\quad |f_s| \\le \\mu_s N"],
  },
  schema,
  limits: { dim: 0, dt: { min: 0.01, max: 0.05 }, maxSubsteps: 5, maxFrames: FRAMES, maxTrajectories: 1, maxSteps: 2e5 },
  defaults: DEFAULTS,
  layers: ["net", "components"],
  presets: {
    // 2 kg pushed with 10 N on ice: a = F/m = 5 m/s², 20 m/s and 40 m after 4 s.
    push: preset({}),
    // Sliding at 3 m/s with no force at all: it keeps going, 18 m in 6 s.
    coast: preset({ F: 0, push: 0, v0: 3, duration: 6 }),
    // 8 N on 2 kg for 1 s, then nothing: 4 m/s after the push, and 4 m/s ever after; 22 m at 6 s.
    nudge: preset({ F: 8, push: 1, duration: 6 }),
    // Sliding at 3 m/s on a floor with μ_k = 0.15: slowed at μ_k g = 1.47 m/s², at rest after 2.04 s and 3.06 m.
    rough: preset({ F: 0, push: 0, muS: 0.2, muK: 0.15, v0: 3, duration: 5 }),
    // 15 N on 5 kg with μ_s = 0.4: static friction can hold up to 19.6 N, so it holds with 15 N and the block stays put.
    hold: preset({ m: 5, F: 15, muS: 0.4, muK: 0.3 }),
    // 25 N on the same block: more than 19.6 N, so it slides; kinetic friction 14.7 N leaves 10.3 N, a = 2.06 m/s².
    slide: preset({ m: 5, F: 25, muS: 0.4, muK: 0.3 }),
    // The same push for 2 s, then let go: 4.11 m/s, then slowed at 2.94 m/s² to rest at 3.40 s.
    release: preset({ m: 5, F: 25, push: 2, muS: 0.4, muK: 0.3, duration: 5 }),
    // At rest on a 20° slope with μ_s = 0.5: tan 20° = 0.36 is less, so friction holds it with mg sin θ = 6.71 N.
    perch: preset({ F: 0, push: 0, theta: 20, muS: 0.5, muK: 0.4 }),
    // On a 30° slope tan 30° = 0.58 is more than μ_s = 0.5: it slides down at g(sin θ − μ_k cos θ) = 1.51 m/s².
    slope: preset({ F: 0, push: 0, theta: 30, muS: 0.5, muK: 0.4 }),
    // Sent up the 30° slope at 6 m/s: slowed at g(sin θ + μ_k cos θ) = 8.30 m/s², it stops after 0.72 s and slides back.
    upslope: preset({ F: 0, push: 0, theta: 30, muS: 0.5, muK: 0.4, v0: 6 }),
  },
  simulate,
  draw,
  clock,
  /** `level`, `moves`, `turns`, `stops`, `pushed`: "yes" or "no"; forces in N, positions in m, velocities in m/s, accelerations in m/s², times in s. */
  describe: (run, number) => {
    const p = run.config.params;
    const s = run.scene;
    const n = (x: number, d = 2) => formatFixed(x, d, number.decimal);
    const tl = run.timeline[0]!;
    const last = (run.frameCount - 1) * run.dim;
    const first = s.pieces[0]!;
    const stop = s.stops[0];
    const turn = s.turns[0];
    return {
      m: n(p.m, 1),
      F: n(p.F, 1),
      push: n(p.push, 1),
      pushed: p.F !== 0 && p.push > 0 ? "yes" : "no",
      theta: n(p.theta, 0),
      level: p.theta === 0 ? "yes" : "no",
      muS: n(p.muS, 2),
      muK: n(p.muK, 2),
      v0: n(p.v0, 1),
      duration: n(p.duration, 1),
      weight: n(s.weight),
      along: n(s.along),
      normal: n(s.normal),
      holdMax: n(s.holdMax),
      moves: s.pieces.some((q) => q.motion !== 0) ? "yes" : "no",
      a0: n(first.a),
      friction0: n(first.friction),
      net0: n(p.m * first.a),
      time: n(s.end),
      x: n(tl[last + 1]!),
      v: n(tl[last + 2]!),
      stops: stop ? "yes" : "no",
      stopTime: stop ? n(stop.time) : "",
      stopX: stop ? n(stop.x) : "",
      turns: turn ? "yes" : "no",
      turnTime: turn ? n(turn.time) : "",
      turnX: turn ? n(turn.x) : "",
    };
  },
};
