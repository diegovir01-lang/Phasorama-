import { formatFixed, type RunConfig, type SimModule } from "@phasorama/sim-core";
import { clock, draw } from "./draw";
import { DT, heightAt, MAX_TIME, schema, simulate, SUBSTEPS, type EnergyParams, type EnergyScene } from "./model";

export type { Energies, EnergyParams, EnergyScene, EventKind, Exit, Journey, Profile, Region, Track, TrackEvent } from "./model";
export {
  derivative,
  DIM,
  DT,
  energies,
  equilibria,
  follow,
  frameOf,
  G,
  heightAt,
  MAX_TIME,
  potential,
  profile,
  region,
  sceneFor,
  SHAPES,
  slopeAt,
  smooth,
  smoothRate,
  SUBSTEPS,
  TRACKS,
  X_MAX,
  X_MIN,
} from "./model";
export { energyMax, energyWindow, layout, speedMax, trackWindow } from "./draw";

/** Frames 0.02 s apart in forty steps of 0.5 ms, up to 20 s; a run ends one frame after the car reaches an end of the track. */
const FRAMES = Math.round(MAX_TIME / (DT * SUBSTEPS));

const DEFAULTS: EnergyParams = { track: "valley", H: 10, m: 1, k: 0, x0: 3, v0: 0, href: 0, duration: 6 };

const preset = (params: Partial<EnergyParams>): Partial<RunConfig<EnergyParams>> => ({
  params: { ...DEFAULTS, ...params },
  initial: [[]],
  dt: DT,
  substeps: SUBSTEPS,
  frames: FRAMES,
});

/**
 * A car on a track with hills and valleys, held on its rails, with no friction, and a spring at its start (roadmap: work
 * and energy, kinetic and potential energy). The laboratory follows it with RK4 in steps of 0.5 ms along the track,
 * frames every 0.02 s, exactly where it is off the track's start, and finds its turns, the nodes it passes and where it
 * reaches an end of the track within their steps; the run ends there. Every frame carries K, U_g, U_e and their sum E,
 * which stays what it was at the start. The config has no initial state (`initial: [[]]`). The scene carries the track,
 * the start's energies, the interval the energy lets the car cover, the equilibria, the turns and passes, and the
 * greatest compression of the spring. Its SymPy and SciPy references are science/fixtures/energy-track-structure.json.
 */
export const energyTrack: SimModule<EnergyParams, EnergyScene> = {
  id: "energy-track",
  version: "1.0.0",
  meta: {
    subject: "physics",
    level: "school",
    plan: "pro",
    slug: { en: "energy-track", es: "pista-energia" },
    title: { en: "A car on a track and its energy", es: "Un carrito en una pista y su energía" },
    equations: ["K = \\tfrac12 m v^2", "U_g = m g (h - h_{\\text{ref}})", "U_e = \\tfrac12 k x^2", "E = K + U_g + U_e"],
  },
  schema,
  limits: { dim: 0, dt: { min: 0.00025, max: 0.002 }, maxSubsteps: 80, maxFrames: FRAMES, maxTrajectories: 1, maxSteps: 1e5 },
  defaults: DEFAULTS,
  layers: ["height", "turning"],
  presets: {
    // 1 kg let go 5 m up the valley's left side: through the bottom at √(2g·5) = 9.90 m/s, up to 5 m on the right side at x = 9 m, and back.
    valley: preset({}),
    // 2 kg rolling at 4 m/s on a level track: K = 16 J throughout, to the track's end at 12 m after 3 s.
    cruise: preset({ track: "level", m: 2, v0: 4, x0: 0, duration: 4 }),
    // The same car at 6 m/s towards a rise 10 m high: it climbs v₀²/(2g) = 1.83 m, turns back, and passes its start at 6 m/s.
    climb: preset({ track: "step", m: 2, v0: 6, x0: 0, duration: 4 }),
    // Let go 5 m up a slide: at the bottom at 9.90 m/s, and on to the track's end.
    slide: preset({ track: "slide", duration: 3 }),
    // Let go 5 m up a drop twice as steep: at the bottom at the same 9.90 m/s, sooner.
    drop: preset({ track: "drop", x0: 1.5, duration: 3 }),
    // The valley with U_g = 0 at 5 m: U_g runs from +49.05 J down to −49.05 J and back, E = 0, and the motion is unchanged.
    zero: preset({ href: 5 }),
    // 1 kg against a spring of 1000 N/m compressed 0.2 m on a level track: ½kx² = 20 J, out at √(2·20/1) = 6.32 m/s.
    launch: preset({ track: "level", k: 1000, x0: -0.2, duration: 3 }),
    // The same launch towards a rise 3 m high: up to 20/(1·9.81) = 2.04 m, back, onto the spring 0.2 m again, and out.
    launchup: preset({ track: "step", H: 3, k: 1000, x0: -0.2, duration: 5 }),
    // Let go 2 m up a hill 4 m high, a spring of 200 N/m at its foot: it compresses it √(2·19.62/200) = 0.44 m and climbs back to 2 m.
    bounce: preset({ track: "hill", H: 4, k: 200, duration: 5 }),
    // At 10 m/s from the bottom of the first valley of a coaster: up to 5.10 m each side, short of the 6 m hill.
    trapped: preset({ track: "coaster", v0: 10, duration: 6 }),
    // At 12 m/s: up to 7.34 m, over the hill at 5.13 m/s, through the second valley and back.
    over: preset({ track: "coaster", v0: 12, duration: 8 }),
    // At rest on the top of the coaster's hill: no force along the track, and it stays.
    perch: preset({ track: "coaster", x0: 6, duration: 4 }),
    // Nudged off the top at 0.5 m/s: it rolls away, and the slightest energy above the top's takes it over again.
    nudge: preset({ track: "coaster", x0: 6, v0: 0.5, duration: 12 }),
  },
  simulate,
  draw,
  clock,
  /**
   * `level`, `spring`, `wall`, `escapes`, `turns`, `passes`, `leaves`, `exits`: "yes" or "no"; `track` its name;
   * heights and positions in m, velocities in m/s, energies in J, times in s.
   */
  describe: (run, number) => {
    const p = run.config.params;
    const s = run.scene;
    const n = (x: number, d = 2) => formatFixed(x, d, number.decimal);
    const tl = run.timeline[0]!;
    const last = (run.frameCount - 1) * run.dim;
    const turn = s.events.find((e) => e.kind === "turn");
    const pass = s.events.find((e) => e.kind === "pass");
    const leave = s.events.find((e) => e.kind === "leave");
    return {
      m: n(p.m, 1),
      track: p.track,
      level: p.track === "level" ? "yes" : "no",
      H: n(p.H, 1),
      k: n(p.k, 0),
      spring: p.k > 0 ? "yes" : "no",
      x0: n(p.x0, 2),
      v0: n(p.v0, 1),
      href: n(p.href, 1),
      duration: n(p.duration, 1),
      h0: n(s.h0),
      K0: n(s.start.K),
      Ug0: n(s.start.gravity),
      Ue0: n(s.start.spring),
      E0: n(s.start.E),
      left: n(s.region.left),
      right: n(s.region.right),
      wall: s.region.wall ? "yes" : "no",
      escapes: s.region.escapes ? "yes" : "no",
      turns: turn ? "yes" : "no",
      turnTime: turn ? n(turn.time) : "",
      turnX: turn ? n(turn.x) : "",
      turnH: turn ? n(heightAt(s.profile, turn.x)) : "",
      passes: pass ? "yes" : "no",
      passX: pass ? n(pass.x) : "",
      passV: pass ? n(Math.abs(pass.v)) : "",
      leaves: leave ? "yes" : "no",
      leaveV: leave ? n(leave.v) : "",
      compression: n(s.compression),
      exits: s.exit ? "yes" : "no",
      exitTime: s.exit ? n(s.exit.time) : "",
      exitV: s.exit ? n(Math.abs(s.exit.v)) : "",
      time: n(s.end),
      x: n(tl[last + 1]!),
      v: n(tl[last + 2]!),
      K: n(tl[last + 4]!),
      Ug: n(tl[last + 5]!),
      Ue: n(tl[last + 6]!),
      E: n(tl[last + 7]!),
    };
  },
};
