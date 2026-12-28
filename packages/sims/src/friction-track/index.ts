import { formatFixed, type RunConfig, type SimModule } from "@phasorama/sim-core";
import { clock, draw } from "./draw";
import { DT, heightAt, MAX_TIME, schema, simulate, SUBSTEPS, type FrictionParams, type FrictionScene } from "./model";

export type { Energies, EventKind, Exit, FrictionParams, FrictionScene, Journey, Profile, Region, Track, TrackEvent } from "./model";
export {
  bendAt,
  derivative,
  DIM,
  DT,
  energies,
  follow,
  frameOf,
  G,
  heightAt,
  MAX_TIME,
  normalPerMass,
  onRough,
  potential,
  profile,
  region,
  roughStretch,
  sceneFor,
  slopeAt,
  smoothBend,
  SUBSTEPS,
  TRACKS,
  X_MAX,
  X_MIN,
} from "./model";
export { energyWindow, layout, speedMax, timeSpan, trackWindow } from "./draw";

/** Frames 0.02 s apart in forty steps of 0.5 ms, up to 30 s; a run ends one frame after the car reaches an end of the track. */
const FRAMES = Math.round(MAX_TIME / (DT * SUBSTEPS));

const DEFAULTS: FrictionParams = { track: "valley", H: 10, m: 1, k: 0, mu: 0.1, xa: 0, xb: 12, x0: 3, v0: 0, duration: 12 };

const preset = (params: Partial<FrictionParams>): Partial<RunConfig<FrictionParams>> => ({
  params: { ...DEFAULTS, ...params },
  initial: [[]],
  dt: DT,
  substeps: SUBSTEPS,
  frames: FRAMES,
});

/**
 * A car on a track with hills and valleys, held on its rails, with kinetic friction over a rough stretch and a spring
 * at its start (roadmap: work and energy, conservation of energy). The laboratory follows it with RK4 in steps of
 * 0.5 ms along the track, cut where it passes a node or an end of the rough stretch, turns back or comes to rest, and
 * exactly where it is off the track's start; the run ends where it reaches an end of the track. Every frame carries K,
 * U_g, U_e, their sum E, which friction lowers, and the thermal energy Q, integrated with the motion: E + Q stays what E
 * was at the start. The config has no initial state (`initial: [[]]`). Its SymPy and SciPy references are
 * science/fixtures/friction-track-structure.json.
 */
export const frictionTrack: SimModule<FrictionParams, FrictionScene> = {
  id: "friction-track",
  version: "1.0.0",
  meta: {
    subject: "physics",
    level: "school",
    plan: "pro",
    slug: { en: "friction-track", es: "pista-rozamiento" },
    title: { en: "A car on a track with friction, and where its energy goes", es: "Un carrito en una pista con rozamiento, y adónde va su energía" },
    equations: ["E = K + U_g + U_e", "W_f = -\\mu N d", "E + Q = E_0"],
  },
  schema,
  limits: { dim: 0, dt: { min: 0.00025, max: 0.002 }, maxSubsteps: 80, maxFrames: FRAMES, maxTrajectories: 1, maxSteps: 2e5 },
  defaults: DEFAULTS,
  layers: ["height", "turning"],
  presets: {
    // 1 kg let go 5 m up a valley rough all along with μ = 0.1: each swing climbs less, and it comes to rest near the bottom after 10 s.
    valley: preset({}),
    // The same valley without friction: E stays 49.05 J, and the car climbs back to 5 m.
    smooth: preset({ mu: 0, duration: 6 }),
    // 1 kg at 6 m/s on a level track through a rough patch from 4 to 8 m with μ = 0.2: it loses μ m g L = 7.85 J and leaves at 4.51 m/s.
    patch: preset({ track: "level", x0: 0, v0: 6, mu: 0.2, xa: 4, xb: 8, duration: 3 }),
    // At 6 m/s on a level track rough all along with μ = 0.3: it stops after v₀²/(2μg) = 6.12 m, all 18 J turned into heat.
    stop: preset({ track: "level", x0: 0, v0: 6, mu: 0.3, duration: 3 }),
    // Let go 2 m up a smooth slide onto a rough floor with μ = 0.4: it slides h/μ = 5 m and stops at 11 m.
    slide: preset({ track: "slide", H: 4, mu: 0.4, xa: 6, xb: 12, duration: 4 }),
    // A spring of 1000 N/m compressed 0.2 m launches it onto a floor rough all along with μ = 0.25: ½kx²/(μmg) = 8.15 m.
    launch: preset({ track: "level", k: 1000, x0: -0.2, mu: 0.25, duration: 4 }),
    // Let go 5 m up a slide rough all along with μ = 0.1: at the bottom at 8.53 m/s instead of 9.90 m/s.
    rough: preset({ track: "slide", mu: 0.1, duration: 4 }),
    // At rest near the top of the slide, where tan α = 0.17: friction with μ = 0.3 holds it.
    stick: preset({ track: "slide", x0: 0.6, mu: 0.3, duration: 3 }),
    // The same place with μ = 0.1: friction cannot hold it, and it slides down.
    slip: preset({ track: "slide", x0: 0.6, mu: 0.1, duration: 3 }),
    // At 9 m/s towards a hill 4 m high, rough all along with μ = 0.1: without friction √(2g·4) = 8.86 m/s would do; with it, the car turns back at 3.12 m.
    hill: preset({ track: "hill", H: 4, x0: 0, v0: 9, duration: 5 }),
    // Let go near the top of a coaster with μ = 0.03: over the 6 m hill and back over it, then trapped in the first valley, each swing lower.
    coaster: preset({ track: "coaster", x0: 0.5, mu: 0.03, duration: 20 }),
  },
  simulate,
  draw,
  clock,
  /**
   * `rough`, `spring`, `stops`, `turns`, `exits`, `level`: "yes" or "no"; `track` its name; heights and positions in m,
   * velocities in m/s, energies in J, times in s.
   */
  describe: (run, number) => {
    const p = run.config.params;
    const s = run.scene;
    const n = (x: number, d = 2) => formatFixed(x, d, number.decimal);
    const tl = run.timeline[0]!;
    const last = (run.frameCount - 1) * run.dim;
    const turn = s.events.find((e) => e.kind === "turn");
    return {
      m: n(p.m, 1),
      track: p.track,
      level: p.track === "level" ? "yes" : "no",
      H: n(p.H, 1),
      mu: n(p.mu, 2),
      rough: s.rough ? "yes" : "no",
      xa: s.rough ? n(s.rough.lo, 1) : "",
      xb: s.rough ? n(s.rough.hi, 1) : "",
      k: n(p.k, 0),
      spring: p.k > 0 ? "yes" : "no",
      x0: n(p.x0, 2),
      v0: n(p.v0, 1),
      duration: n(p.duration, 1),
      h0: n(s.h0),
      E0: n(s.start.E),
      turns: turn ? "yes" : "no",
      turnTime: turn ? n(turn.time) : "",
      turnX: turn ? n(turn.x) : "",
      turnH: turn ? n(heightAt(s.profile, turn.x)) : "",
      stops: s.stop ? "yes" : "no",
      stopTime: s.stop ? n(s.stop.time) : "",
      stopX: s.stop ? n(s.stop.x) : "",
      exits: s.exit ? "yes" : "no",
      exitTime: s.exit ? n(s.exit.time) : "",
      exitV: s.exit ? n(Math.abs(s.exit.v)) : "",
      time: n(s.end),
      x: n(tl[last + 1]!),
      v: n(tl[last + 2]!),
      K: n(tl[last + 4]!),
      Ug: n(tl[last + 5]!),
      Ue: n(tl[last + 6]!),
      Q: n(tl[last + 7]!),
      E: n(tl[last + 8]!),
    };
  },
};
