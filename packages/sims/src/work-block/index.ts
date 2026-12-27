import { formatFixed, type RunConfig, type SimModule } from "@phasorama/sim-core";
import { clock, draw } from "./draw";
import { FRAME, hasPull, MAX_TIME, schema, simulate, type WorkParams, type WorkScene } from "./model";

export type { Forces, Motion, Piece, WorkParams, WorkScene, Works } from "./model";
export { DIM, evaluate, exact, forces, FRAME, G, hasPull, MAX_TIME, normalFor, pieceAt, pieces, region, sceneFor, springForce, stretch, until, untilRest, works } from "./model";
export { forceMax, layout, sceneScale, SIDE, workMax } from "./draw";

/** Frames 0.02 s apart, up to 20 s. */
const FRAMES = Math.round(MAX_TIME / FRAME);

const DEFAULTS: WorkParams = { m: 2, F: 10, phi: 0, reach: 5, theta: 0, muS: 0, muK: 0, k: 0, x0: 0, v0: 0, duration: 3 };

const preset = (params: Partial<WorkParams>): Partial<RunConfig<WorkParams>> => ({
  params: { ...DEFAULTS, ...params },
  initial: [[]],
  dt: FRAME,
  substeps: 1,
  frames: FRAMES,
});

/**
 * A block pulled by a rope at an angle over a stretch of floor, on a level floor or a slope, with static and kinetic
 * friction and an optional spring at the foot (roadmap: work and energy, mechanical work). The forces are constant, or
 * the spring's linear in x, between the moments the block crosses an edge or comes to rest or starts, so the laboratory
 * evaluates the motion's formulas at every frame and its states are exact, with the work of every force beside the
 * kinetic energy; the config has no initial state (`initial: [[]]`). The scene carries the stretches, the weight and its
 * parts, the rope's parts, where the block leaves the rope's stretch, touches and leaves the spring, comes to rest or
 * turns back, and how far it compresses the spring. Its SymPy and SciPy references are
 * science/fixtures/work-block-structure.json.
 */
export const workBlock: SimModule<WorkParams, WorkScene> = {
  id: "work-block",
  version: "1.0.0",
  meta: {
    subject: "physics",
    level: "school",
    plan: "pro",
    slug: { en: "work-block", es: "trabajo-bloque" },
    title: { en: "A pulled block and the work of each force", es: "Un bloque arrastrado y el trabajo de cada fuerza" },
    equations: ["W = F d \\cos\\varphi", "W_{\\text{net}} = \\tfrac12 m v^2 - \\tfrac12 m v_0^2", "W_s = \\tfrac12 k x_0^2"],
  },
  schema,
  limits: { dim: 0, dt: { min: 0.01, max: 0.05 }, maxSubsteps: 5, maxFrames: FRAMES, maxTrajectories: 1, maxSteps: 2e5 },
  defaults: DEFAULTS,
  layers: ["parts", "areas"],
  presets: {
    // 2 kg on ice, pulled with 10 N along the floor over 5 m: the rope does 50 J, so it leaves the stretch at √(2·50/2) = 7.07 m/s.
    pull: preset({}),
    // The same rope at 60°: only F cos 60° = 5 N pulls along, 25 J over the 5 m, 5 m/s at the end of the stretch.
    angle: preset({ phi: 60 }),
    // 15 N on 5 kg with μ_s = 0.4: static friction holds up to 19.62 N, the block does not move, and the rope does no work.
    hold: preset({ m: 5, F: 15, reach: 50, muS: 0.4, muK: 0.3 }),
    // 25 N on the same block: it slides against 14.72 N of friction; after 4 s, 16.46 m, the rope has done 411.4 J,
    // friction −242.2 J, and the 169.3 J left is ½mv² at 8.23 m/s.
    drag: preset({ m: 5, F: 25, reach: 50, muS: 0.4, muK: 0.3, duration: 4 }),
    // The same rope at 30°: it lifts 12.5 N off the floor, friction drops to 10.97 N, and the block gains more in 4 s.
    tilt: preset({ m: 5, F: 25, phi: 30, reach: 50, muS: 0.4, muK: 0.3, duration: 4 }),
    // Pulled with 25 N over 4 m, then let go: the rope's 100 J are all taken back by friction, at rest 100/14.72 = 6.80 m from the start.
    letgo: preset({ m: 5, F: 25, reach: 4, muS: 0.4, muK: 0.3, duration: 5 }),
    // Sliding at 4 m/s with μ_k = 0.4 and no rope: friction takes the 16 J over v₀²/(2μ_k g) = 2.04 m.
    brake: preset({ F: 0, reach: 0, muS: 0.5, muK: 0.4, v0: 4 }),
    // Sent up a 30° slope at 5 m/s with μ_k = 0.1: up 2.17 m, back down, through the start at 4.20 m/s; gravity's work on
    // the round trip is zero, friction's −3.69 J.
    updown: preset({ m: 1, F: 0, reach: 0, theta: 30, muS: 0.2, muK: 0.1, v0: 5, duration: 2.5 }),
    // 0.5 kg on ice against a spring of 200 N/m compressed 0.1 m: the spring does ½kx₀² = 1 J and the block leaves at 2 m/s.
    launch: preset({ m: 0.5, F: 0, reach: 0, k: 200, x0: -0.1, duration: 2 }),
    // 2 kg sliding at 3 m/s into a spring of 200 N/m: it stops after compressing it v₀√(m/k) = 0.3 m, and leaves at 3 m/s.
    catch: preset({ F: 0, reach: 0, k: 200, x0: 1, v0: -3, duration: 2 }),
    // 1 kg let go 2 m up a 30° ramp with no friction, a spring of 100 N/m at its foot: it compresses it 0.50 m and
    // climbs back to where it started.
    bounce: preset({ m: 1, F: 0, reach: 0, theta: 30, k: 100, x0: 2, duration: 4 }),
  },
  simulate,
  draw,
  clock,
  /** `pulled`, `level`, `spring`, `moves`, `stops`, `turns`, `released`, `leaves`: "yes" or "no"; forces in N, works in J, positions in m, velocities in m/s, times in s. */
  describe: (run, number) => {
    const p = run.config.params;
    const s = run.scene;
    const n = (x: number, d = 2) => formatFixed(x, d, number.decimal);
    const tl = run.timeline[0]!;
    const last = (run.frameCount - 1) * run.dim;
    const stop = s.stops[0];
    const turn = s.turns[0];
    const release = s.releases[0];
    const leave = s.contacts.find((c) => !c.enter);
    const wF = tl[last + 8]!;
    const wg = tl[last + 9]!;
    const wf = tl[last + 10]!;
    const ws = tl[last + 11]!;
    const K = tl[last + 12]!;
    return {
      m: n(p.m, 1),
      F: n(p.F, 1),
      phi: n(p.phi, 0),
      reach: n(p.reach, 1),
      pulled: hasPull(p) ? "yes" : "no",
      theta: n(p.theta, 0),
      level: p.theta === 0 ? "yes" : "no",
      muS: n(p.muS, 2),
      muK: n(p.muK, 2),
      k: n(p.k, 0),
      spring: p.k > 0 ? "yes" : "no",
      x0: n(p.x0, 2),
      v0: n(p.v0, 1),
      duration: n(p.duration, 1),
      weight: n(s.weight),
      along: n(s.along),
      across: n(s.across),
      pullAlong: n(s.pullAlong),
      lift: n(s.lift),
      holdMax: n(s.holdMax),
      moves: s.pieces.some((q) => q.motion !== 0) ? "yes" : "no",
      time: n(s.end),
      x: n(tl[last + 1]!),
      v: n(tl[last + 2]!),
      wF: n(wF, 1),
      wg: n(wg, 1),
      wf: n(wf, 1),
      ws: n(ws, 1),
      net: n(wF + wg + wf + ws, 1),
      K: n(K, 1),
      dK: n(K - s.K0, 1),
      stops: stop ? "yes" : "no",
      stopTime: stop ? n(stop.time) : "",
      stopX: stop ? n(stop.x) : "",
      turns: turn ? "yes" : "no",
      turnTime: turn ? n(turn.time) : "",
      turnX: turn ? n(turn.x) : "",
      released: release ? "yes" : "no",
      releaseTime: release ? n(release.time) : "",
      releaseV: release ? n(release.v) : "",
      leaves: leave ? "yes" : "no",
      leaveV: leave ? n(leave.v) : "",
      compression: n(s.compression),
    };
  },
};

