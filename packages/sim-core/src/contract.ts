/**
 * The deterministic simulation contract (docs/DECISIONS.md, ADR-001).
 *
 * A simulation is computed ahead of time by a pure `simulate(config)` with a fixed step, and drawn by a
 * pure `draw(ctx, run, k, view, theme)`. Nothing in this package may touch the DOM, the clock, `Math.random`
 * or engine-dependent math: the tsconfig has no DOM lib and ESLint bans those globals.
 */
import type { ZodType } from "zod";

/** Everything needed to reproduce a run, bit for bit. Saved experiments, share links and video scripts embed it. */
export interface RunConfig<P> {
  /** Simulation id, e.g. "lorenz". */
  simId: string;
  /** Must equal the module's `version`; any change to numbers or pixels bumps it. */
  simVersion: string;
  /** Model parameters, validated by the module's schema. */
  params: P;
  /** One initial state per trajectory. */
  initial: number[][];
  /** uint32 seed for the PRNG; used only by simulations with randomness. */
  seed: number;
  /** Fixed internal step. */
  dt: number;
  /** Internal steps per frame. */
  substeps: number;
  /** Number of frames after t0; the run holds frames + 1 states per trajectory. */
  frames: number;
  /** Initial time; defaults to 0. */
  t0?: number;
}

/** The immutable output of `simulate`. `draw` may read any of it, including history for trails. */
export interface Run<P, S = unknown> {
  config: RunConfig<P>;
  /**
   * frames + 1, or fewer for a run that ends by itself before its last frame (a thrown ball ends where it lands); never
   * more. Hosts play frames 0 … frameCount − 1.
   */
  frameCount: number;
  /** State dimension. */
  dim: number;
  /** One array per trajectory, frameCount * dim values, frame-major: state k starts at k * dim. */
  timeline: Float64Array[];
  /** Precomputed static layers: vector field, nullclines, equilibria, and so on. */
  scene: S;
}

export interface Camera {
  yaw: number;
  pitch: number;
  zoom: number;
}

/** How to look at a run. Everything locale- or device-dependent arrives here, never read from the environment. */
export interface View {
  /** Drawing units; the host applies device-pixel scaling before calling draw. */
  width: number;
  height: number;
  window?: { x0: number; x1: number; y0: number; y1: number };
  camera?: Camera;
  /** Layer switches, e.g. { field: true, nullclines: false }. */
  layers?: Record<string, boolean>;
  /** Translated labels, passed in by the host. */
  text: Record<string, string>;
  /** Deterministic number formatting (no Intl). */
  number: { decimal: "." | ","; digits: number };
  aspect?: "16:9" | "9:16" | "1:1";
}

export interface Theme {
  surface: string;
  ink: string;
  muted: string;
  grid: string;
  field: string;
  /** A validated colorblind-safe trio; at most three colored series per plot. */
  series: readonly [string, string, string];
  /** Font family names; the host guarantees they are loaded before drawing. */
  fontSans: string;
  fontMono: string;
}

export type Subject = "math" | "physics" | "dynamics";
export type Level = "school" | "university";
export type Plan = "free" | "pro";
export type Locale = "en" | "es";

export interface SimMeta {
  subject: Subject;
  level: Level;
  /** Lowest plan that can open the full simulation. */
  plan: Plan;
  /** Localized URL slugs. */
  slug: Record<Locale, string>;
  title: Record<Locale, string>;
  /** Governing equations in TeX, rendered by the host. */
  equations: string[];
}

/** Numeric limits a config must respect, so shared links can't request runs that are inaccurate or too large. */
export interface RunLimits {
  dim: number;
  dt: { min: number; max: number };
  maxSubsteps: number;
  maxFrames: number;
  maxTrajectories: number;
  /** Upper bound on frames * substeps * trajectories, the total step count. */
  maxSteps: number;
}

/**
 * Optional streaming producer. It fills `run.timeline` progressively, in place, and must end with exactly
 * the same bytes as `simulate(config)`. `ready` counts frames already valid for every trajectory.
 */
export interface Runner<P, S = unknown> {
  readonly run: Run<P, S>;
  readonly ready: number;
  /** Computes up to `maxFrames` more frames and returns the new `ready`. */
  advance(maxFrames: number): number;
}

/**
 * One component of an initial state that a host may offer as a control, such as the pendulum's starting angle.
 * Bounds are in display units; the state holds `value * scale` (π/180 turns degrees into radians).
 */
export interface InitialControl {
  /** Stable id, also the message key of its label, e.g. "theta0". */
  key: string;
  /** Trajectory and component it sets: `initial[traj][index]`. */
  traj: number;
  index: number;
  min: number;
  max: number;
  step: number;
  /** Display unit to state unit. Defaults to 1. */
  scale?: number;
  /** Unit symbol shown next to the value, e.g. "°". */
  unit?: string;
}

/** What a host's clock shows at frame k, in the notation of the lessons: "t = 2.40 s", "n = 16", "s = 0.45". */
export interface ClockReading {
  /** The symbol of what advances, as the lessons write it. */
  symbol: string;
  /** Its value, formatted with the view's decimal mark. */
  value: string;
  /** The unit after the value, already translated ("s", "d", "years"); none for a dimensionless quantity. */
  unit?: string;
}

export interface SimModule<P, S = unknown> {
  id: string;
  version: string;
  meta: SimMeta;
  schema: ZodType<P>;
  limits: RunLimits;
  defaults: P;
  presets: Record<string, Partial<RunConfig<P>>>;
  /** Initial-state components a host may expose next to the parameters. */
  initialControls?: readonly InitialControl[];
  /** Keys of the optional layers `draw` honours through `view.layers`; every layer is on unless set to false. */
  layers?: readonly string[];
  simulate(config: RunConfig<P>): Run<P, S>;
  createRunner?(config: RunConfig<P>): Runner<P, S>;
  draw(ctx: Ctx2D, run: Run<P, S>, k: number, view: View, theme: Theme): void;
  /**
   * Values for the host's translated description of the run, the canvas's text alternative: numbers already
   * formatted with `number`, and select keys made of letters, digits and underscores (ICU forbids hyphens).
   */
  describe?(run: Run<P, S>, number: View["number"]): Record<string, string>;
  /**
   * What advances as the run plays, in the notation the lessons use: the time with its unit, or the number of
   * strips, the order or the morph's parameter when frames step through something else. The host's clock beside
   * the timeline shows it; the canvas's own readout should be built from it, so the two always agree. Without
   * it, a host shows t = frameTime(config, k).
   */
  clock?(run: Run<P, S>, k: number, view: Pick<View, "number" | "text">): ClockReading;
}

/**
 * Any simulation, for code that handles the whole catalogue (registry, player, golden tests). P and S vary per
 * simulation and SimModule is invariant in P, so this is the one place `any` is allowed; values still enter
 * a module only through `parseRunConfig`, which validates them against its own schema.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnySimModule = SimModule<any, any>;

export type CanvasLineCap = "butt" | "round" | "square";
export type CanvasLineJoin = "bevel" | "miter" | "round";
export type CanvasTextAlign = "center" | "end" | "left" | "right" | "start";
export type CanvasTextBaseline = "alphabetic" | "bottom" | "hanging" | "ideographic" | "middle" | "top";

/**
 * The subset of the Canvas 2D API that `draw` may use. Browser canvases, OffscreenCanvas, @napi-rs/canvas and
 * the recording context in ./render/recording-ctx all satisfy it.
 *
 * Left out on purpose: shadows, filters, gradients, patterns, images, `measureText` (renderer-dependent layout,
 * so no layout decision may depend on text width) and `rotate` (it would use the engine's own trigonometry;
 * build the matrix with dmath and `setTransform`).
 */
export interface Ctx2D {
  save(): void;
  restore(): void;
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void;
  translate(x: number, y: number): void;
  scale(x: number, y: number): void;

  beginPath(): void;
  closePath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void;
  bezierCurveTo(cp1x: number, cp1y: number, cp2x: number, cp2y: number, x: number, y: number): void;
  arc(x: number, y: number, radius: number, startAngle: number, endAngle: number, counterclockwise?: boolean): void;
  rect(x: number, y: number, w: number, h: number): void;
  fill(): void;
  stroke(): void;
  clip(): void;

  fillRect(x: number, y: number, w: number, h: number): void;
  strokeRect(x: number, y: number, w: number, h: number): void;
  clearRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number): void;
  /** Used for label halos: stroke the text in the surface color, then fill it. */
  strokeText(text: string, x: number, y: number): void;
  setLineDash(segments: number[]): void;

  /** Only CSS color strings are used; `object` is here so real canvas types (which allow gradients) are assignable. */
  fillStyle: string | object;
  strokeStyle: string | object;
  lineWidth: number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  lineDashOffset: number;
  globalAlpha: number;
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
}
