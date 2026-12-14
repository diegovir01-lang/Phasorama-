import type { Ctx2D, Run } from "../contract";
import type { Projection } from "./project3d";
import type { Viewport } from "./viewport";

/** Maps a state vector to a point in drawing units: out[0] = x, out[1] = y. */
export type StateMap = (state: Float64Array, out: Float64Array) => void;

/** Components i and j of the state on a 2D viewport (a phase plane, or time series with a time component). */
export function planar(vp: Viewport, i = 0, j = 1): StateMap {
  return (s, out) => {
    out[0] = vp.x(s[i]!);
    out[1] = vp.y(s[j]!);
  };
}

/** Components i, j, l of the state through a 3D projection. */
export function projected(p: Projection, i = 0, j = 1, l = 2): StateMap {
  const tmp = new Float64Array(3);
  return (s, out) => {
    p.project(s[i]!, s[j]!, s[l]!, tmp);
    out[0] = tmp[0]!;
    out[1] = tmp[1]!;
  };
}

export interface TrailStyle {
  color: string;
  /** Line width. Default 2. */
  width?: number;
  /** How many frames of history to draw. Default: all of them. */
  length?: number;
  /** Older parts fade out in this many opacity steps. Default 1 (no fade). */
  fade?: number;
}

type TimelineRun = Pick<Run<unknown>, "dim" | "timeline" | "frameCount">;

/**
 * The path of trajectory `traj` from frame k − length to frame k. Non-finite states (a blow-up) break the
 * line instead of drawing a spike to the corner.
 */
export function drawTrail(ctx: Ctx2D, run: TimelineRun, traj: number, k: number, map: StateMap, style: TrailStyle): void {
  const tl = run.timeline[traj];
  if (!tl) throw new RangeError(`no trajectory ${traj}`);
  if (!Number.isInteger(k) || k < 0 || k >= run.frameCount) throw new RangeError(`frame ${k} out of range`);
  const first = Math.max(0, k - (style.length ?? run.frameCount));
  const steps = Math.max(1, Math.min(style.fade ?? 1, k - first));
  const pt = new Float64Array(2);

  ctx.save();
  ctx.strokeStyle = style.color;
  ctx.lineWidth = style.width ?? 2;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (let c = 0; c < steps; c++) {
    // Chunk c covers frames [a, b]; consecutive chunks share a frame so the line stays continuous.
    const a = first + Math.floor(((k - first) * c) / steps);
    const b = first + Math.floor(((k - first) * (c + 1)) / steps);
    ctx.globalAlpha = steps === 1 ? 1 : (c + 1) / steps;
    ctx.beginPath();
    let pen = false;
    for (let f = a; f <= b; f++) {
      map(tl.subarray(f * run.dim, (f + 1) * run.dim), pt);
      if (!Number.isFinite(pt[0]!) || !Number.isFinite(pt[1]!)) {
        pen = false;
        continue;
      }
      if (pen) ctx.lineTo(pt[0]!, pt[1]!);
      else ctx.moveTo(pt[0]!, pt[1]!);
      pen = true;
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** The current position of a trajectory in drawing units, or null if it is not finite. */
export function headOf(run: TimelineRun, traj: number, k: number, map: StateMap): [number, number] | null {
  const tl = run.timeline[traj];
  if (!tl) throw new RangeError(`no trajectory ${traj}`);
  if (!Number.isInteger(k) || k < 0 || k >= run.frameCount) throw new RangeError(`frame ${k} out of range`);
  const pt = new Float64Array(2);
  map(tl.subarray(k * run.dim, (k + 1) * run.dim), pt);
  return Number.isFinite(pt[0]!) && Number.isFinite(pt[1]!) ? [pt[0]!, pt[1]!] : null;
}
