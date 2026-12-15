import type { InitialControl, Theme } from "@phasorama/sim-core";
import { z } from "zod";

/** Font stacks shared with globals.css (a test keeps the two in sync). */
export const FONT_SANS = '"Atkinson Hyperlegible", "Atkinson Fallback", system-ui, sans-serif';
export const FONT_MONO = '"DM Mono", "DM Mono Fallback", ui-monospace, monospace';

// ---------------------------------------------------------------- clock → frame

/** Longest wall-clock gap one tick may advance: a backgrounded tab must not jump to the end. */
export const MAX_TICK_SECONDS = 0.1;

/**
 * Advances a fractional frame position by `seconds` of wall-clock time at `speed` simulated seconds per second.
 * Frames are `frameDuration` simulated seconds apart. The result is clamped to [0, lastFrame].
 */
export function advanceFrame(position: number, seconds: number, speed: number, frameDuration: number, lastFrame: number): number {
  const dt = Math.min(Math.max(seconds, 0), MAX_TICK_SECONDS);
  return Math.min(lastFrame, Math.max(0, position + (dt * speed) / frameDuration));
}

// ---------------------------------------------------------------- transport state

export interface PlayerState {
  k: number;
  playing: boolean;
}

export type PlayerAction =
  | { type: "toggle" }
  | { type: "pause" }
  | { type: "step"; by: number }
  | { type: "seek"; k: number }
  | { type: "first" }
  | { type: "last" }
  | { type: "restart" };

export function playerReducer(state: PlayerState, action: PlayerAction, lastFrame: number): PlayerState {
  const clamp = (k: number) => Math.min(lastFrame, Math.max(0, Math.round(k)));
  switch (action.type) {
    case "toggle":
      // Playing from the last frame starts over.
      if (state.playing) return { ...state, playing: false };
      return { k: state.k >= lastFrame ? 0 : state.k, playing: true };
    case "pause":
      return { ...state, playing: false };
    case "step":
      return { k: clamp(state.k + action.by), playing: false };
    case "seek":
      return { ...state, k: clamp(action.k) };
    case "first":
      return { k: 0, playing: false };
    case "last":
      return { k: lastFrame, playing: false };
    case "restart":
      return { k: 0, playing: true };
  }
}

/** Keyboard shortcuts of a focused player: Space or K, arrows (Shift for ×10), Home and End. */
export function keyToAction(key: string, shift: boolean): PlayerAction | null {
  switch (key) {
    case " ":
    case "k":
    case "K":
      return { type: "toggle" };
    case "ArrowLeft":
      return { type: "step", by: shift ? -10 : -1 };
    case "ArrowRight":
      return { type: "step", by: shift ? 10 : 1 };
    case "Home":
      return { type: "first" };
    case "End":
      return { type: "last" };
    default:
      return null;
  }
}

// ---------------------------------------------------------------- parameter controls

export type Control =
  | { key: string; kind: "range"; min: number; max: number; step: number; unit?: string }
  | { key: string; kind: "toggle" }
  | { key: string; kind: "select"; options: string[] };

interface JsonProp {
  type?: string;
  minimum?: number;
  maximum?: number;
  step?: number;
  unit?: string;
  enum?: unknown[];
}

/**
 * The controls of a simulation's parameter panel, derived from its zod schema through JSON Schema: bounded
 * numbers become sliders (step from `.meta({ step })`, else 1/100 of the range), booleans toggles, enums menus.
 * Anything else is not user-editable and is left out.
 */
export function controlsFromSchema(schema: z.ZodType): Control[] {
  const json = z.toJSONSchema(schema) as { properties?: Record<string, JsonProp> };
  const out: Control[] = [];
  for (const [key, p] of Object.entries(json.properties ?? {})) {
    if ((p.type === "number" || p.type === "integer") && p.minimum !== undefined && p.maximum !== undefined) {
      const step = p.step ?? (p.type === "integer" ? 1 : (p.maximum - p.minimum) / 100);
      const control: Control = { key, kind: "range", min: p.minimum, max: p.maximum, step };
      if (typeof p.unit === "string") control.unit = p.unit;
      out.push(control);
    } else if (p.type === "boolean") {
      out.push({ key, kind: "toggle" });
    } else if (Array.isArray(p.enum) && p.enum.every((v) => typeof v === "string")) {
      out.push({ key, kind: "select", options: p.enum as string[] });
    }
  }
  return out;
}

// ---------------------------------------------------------------- initial-state controls

/** The slider for one initial-state component; only components of trajectories the run has are offered. */
export function initialControlsFor(controls: readonly InitialControl[] | undefined, initial: readonly number[][]): (Control & { kind: "range" })[] {
  return (controls ?? [])
    .filter((c) => c.traj < initial.length)
    .map((c) => {
      const control: Control & { kind: "range" } = { key: c.key, kind: "range", min: c.min, max: c.max, step: c.step };
      if (c.unit !== undefined) control.unit = c.unit;
      return control;
    });
}

/** The number of decimals a step has (0.1 → 1, 0.05 → 2, 1 → 0, 1e-7 → 7). */
export function stepDecimals(step: number): number {
  const [mantissa = "", exponent = "0"] = String(step).split("e");
  return Math.max(0, (mantissa.split(".")[1] ?? "").length - Number(exponent));
}

/** Display values of the initial-state controls (state / scale), rounded to the control's step. */
export function initialValues(controls: readonly InitialControl[] | undefined, initial: readonly number[][]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const c of controls ?? []) {
    const v = initial[c.traj]?.[c.index];
    if (v === undefined) continue;
    const display = v / (c.scale ?? 1);
    // toFixed removes binary noise such as 61 × 0.1 = 6.1000000000000005; + 0 turns −0 into 0.
    out[c.key] = Number((Math.round(display / c.step) * c.step).toFixed(stepDecimals(c.step))) + 0;
  }
  return out;
}

/** A copy of `initial` with one component set from its control's display value. */
export function withInitial(initial: readonly number[][], control: InitialControl, display: number): number[][] {
  return initial.map((state, i) => (i === control.traj ? state.map((v, j) => (j === control.index ? display * (control.scale ?? 1) : v)) : [...state]));
}

// ---------------------------------------------------------------- theme

/** The canvas theme from the page's CSS custom properties, so simulations follow light and dark mode. */
export function themeFromCss(get: (name: string) => string): Theme {
  const v = (name: string) => get(name).trim();
  return {
    surface: v("--surface"),
    ink: v("--ink"),
    muted: v("--muted"),
    grid: v("--border"),
    field: v("--field"),
    series: [v("--series-1"), v("--series-2"), v("--series-3")],
    fontSans: FONT_SANS,
    fontMono: FONT_MONO,
  };
}
