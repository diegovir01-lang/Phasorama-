import type { Ctx2D } from "../contract";
import type { VectorField } from "../numerics/jacobian";
import { arrowHeadPath } from "./shapes";
import type { Viewport, Window2D } from "./viewport";

/** A vector field sampled at cell centers, row-major from the bottom-left cell. Store it in `run.scene`. */
export interface FieldSamples {
  nx: number;
  ny: number;
  x: Float64Array;
  y: Float64Array;
  u: Float64Array;
  v: Float64Array;
}

export function sampleField(f: VectorField, window: Window2D, nx: number, ny: number): FieldSamples {
  if (!Number.isInteger(nx) || !Number.isInteger(ny) || nx < 1 || ny < 1 || nx * ny > 10_000) {
    throw new RangeError("grid must be between 1×1 and 10 000 cells");
  }
  const n = nx * ny;
  const s: FieldSamples = { nx, ny, x: new Float64Array(n), y: new Float64Array(n), u: new Float64Array(n), v: new Float64Array(n) };
  const p = new Float64Array(2);
  const out = new Float64Array(2);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const idx = j * nx + i;
      p[0] = window.x0 + ((window.x1 - window.x0) * (2 * i + 1)) / (2 * nx);
      p[1] = window.y0 + ((window.y1 - window.y0) * (2 * j + 1)) / (2 * ny);
      f(p, out);
      s.x[idx] = p[0];
      s.y[idx] = p[1];
      s.u[idx] = out[0]!;
      s.v[idx] = out[1]!;
    }
  }
  return s;
}

export interface FieldStyle {
  color: string;
  /** "direction": equal-length arrows (a direction field); "scaled": length grows with speed. Default "direction". */
  mode?: "direction" | "scaled";
  /** Arrow length as a fraction of the cell. Default 0.7. */
  length?: number;
  width?: number;
  /**
   * Opacity grows with speed in four steps (40 % to 100 %), so fast and slow regions read apart. Off by default:
   * faded arrows drop below the 3:1 contrast that meaningful graphics need, so use it only as an extra cue.
   */
  fade?: boolean;
}

const LEVELS = 4;

/**
 * Draws sampled arrows, centered on their sample points. Lengths are measured on screen, so the field looks
 * right on stretched axes. Arrows are batched into one path per opacity level, which keeps 60 fps cheap.
 */
export function drawField(ctx: Ctx2D, vp: Viewport, field: FieldSamples, style: FieldStyle): void {
  const n = field.nx * field.ny;
  const cell = Math.min(vp.rect.width / field.nx, vp.rect.height / field.ny);
  const maxLen = cell * (style.length ?? 0.7);
  const width = style.width ?? 1.25;
  const head = Math.min(3 + 1.5 * width, maxLen * 0.45);

  // Screen-space speed of each arrow; non-finite samples are skipped.
  const speed = new Float64Array(n);
  let top = 0;
  for (let i = 0; i < n; i++) {
    const px = field.u[i]! * vp.sx;
    const py = field.v[i]! * vp.sy;
    const s = Math.sqrt(px * px + py * py);
    speed[i] = Number.isFinite(s) ? s : -1;
    if (s > top && Number.isFinite(s)) top = s;
  }
  if (!(top > 0)) return;

  const fade = style.fade ?? false;
  ctx.save();
  ctx.strokeStyle = style.color;
  ctx.fillStyle = style.color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  for (let level = fade ? 0 : LEVELS - 1; level < LEVELS; level++) {
    ctx.globalAlpha = fade ? 0.4 + (0.6 * level) / (LEVELS - 1) : 1;
    const shafts: number[] = [];
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const s = speed[i]!;
      if (!(s > 0)) continue;
      const r = s / top;
      // Level by sqrt(speed), so slow regions do not all collapse into the faintest step.
      const l = Math.min(LEVELS - 1, Math.floor(Math.sqrt(r) * LEVELS));
      if (fade && l !== level) continue;
      const len = (style.mode ?? "direction") === "scaled" ? maxLen * Math.sqrt(r) : maxLen;
      const dx = ((field.u[i]! * vp.sx) / s) * (len / 2);
      const dy = ((-field.v[i]! * vp.sy) / s) * (len / 2);
      const cx = vp.x(field.x[i]!);
      const cy = vp.y(field.y[i]!);
      const end = arrowHeadPath(ctx, cx - dx, cy - dy, cx + dx, cy + dy, head);
      if (end) shafts.push(cx - dx, cy - dy, end[0], end[1]);
    }
    ctx.fill();
    ctx.beginPath();
    for (let q = 0; q < shafts.length; q += 4) {
      ctx.moveTo(shafts[q]!, shafts[q + 1]!);
      ctx.lineTo(shafts[q + 2]!, shafts[q + 3]!);
    }
    ctx.stroke();
  }
  ctx.restore();
}
