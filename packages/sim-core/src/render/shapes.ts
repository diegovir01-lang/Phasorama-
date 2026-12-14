import type { CanvasTextAlign, CanvasTextBaseline, Ctx2D } from "../contract";
import type { Classification } from "../numerics/classify";
import { dmath } from "../numerics/dmath";

export interface ArrowStyle {
  color: string;
  /** Shaft width in drawing units. Default 1.5. */
  width?: number;
  /** Head length. Default 4 + 2 × width; shortened on arrows shorter than the head. */
  head?: number;
}

/**
 * The head of an arrow from (x0, y0) to (x1, y1), added to the current path. Built from the direction vector,
 * with no trigonometry, so it is exact and identical in every engine. Returns the point where the shaft ends.
 */
export function arrowHeadPath(ctx: Ctx2D, x0: number, y0: number, x1: number, y1: number, head: number): [number, number] | null {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (!(len > 1e-9)) return null;
  const h = Math.min(head, len);
  const ux = dx / len;
  const uy = dy / len;
  const bx = x1 - ux * h;
  const by = y1 - uy * h;
  const hw = h * 0.45;
  ctx.moveTo(x1, y1);
  ctx.lineTo(bx - uy * hw, by + ux * hw);
  ctx.lineTo(bx + uy * hw, by - ux * hw);
  ctx.closePath();
  return [x1 - ux * h * 0.6, y1 - uy * h * 0.6];
}

/** An arrow in drawing units. Zero-length arrows draw nothing. */
export function drawArrow(ctx: Ctx2D, x0: number, y0: number, x1: number, y1: number, style: ArrowStyle): void {
  const width = style.width ?? 1.5;
  ctx.save();
  ctx.fillStyle = style.color;
  ctx.strokeStyle = style.color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  const end = arrowHeadPath(ctx, x0, y0, x1, y1, style.head ?? 4 + 2 * width);
  if (end) {
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(end[0], end[1]);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Equilibrium markers follow the textbook convention, so stability never depends on color alone:
 * filled = stable, hollow = unstable, half-filled = saddle (stable and unstable directions).
 */
export type MarkerShape = "filled" | "hollow" | "half";

export function markerFor(c: Classification): MarkerShape {
  if (c.stable === true) return "filled";
  if (c.kind === "saddle" || c.kind === "saddle-focus") return "half";
  return "hollow";
}

export interface MarkerStyle {
  color: string;
  /** The plot background: a ring of it separates the marker from lines underneath. */
  surface: string;
  /** Radius. Default 5. */
  r?: number;
  /** Outline width for hollow and half markers. Default 2. */
  width?: number;
}

export function drawMarker(ctx: Ctx2D, x: number, y: number, shape: MarkerShape, style: MarkerStyle): void {
  const r = style.r ?? 5;
  const width = style.width ?? 2;
  ctx.save();
  // Surface ring, so the marker reads on top of trajectories and grid lines.
  ctx.fillStyle = style.surface;
  ctx.beginPath();
  ctx.arc(x, y, r + 2, 0, dmath.TAU);
  ctx.fill();
  ctx.fillStyle = style.color;
  if (shape === "filled") {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, dmath.TAU);
    ctx.fill();
  } else {
    if (shape === "half") {
      // Right half filled.
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.arc(x, y, r, -dmath.PI / 2, dmath.PI / 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = style.color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(x, y, r - width / 2, 0, dmath.TAU);
    ctx.stroke();
  }
  ctx.restore();
}

export interface LabelStyle {
  color: string;
  /** A full CSS font, e.g. `13px "DM Mono"`. */
  font: string;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  /** Surface color for a halo that keeps the text legible over lines. */
  halo?: string;
  haloWidth?: number;
}

/** Text at a point. Placement never depends on text width, which differs between renderers. */
export function drawLabel(ctx: Ctx2D, text: string, x: number, y: number, style: LabelStyle): void {
  ctx.save();
  ctx.font = style.font;
  ctx.textAlign = style.align ?? "left";
  ctx.textBaseline = style.baseline ?? "alphabetic";
  if (style.halo !== undefined) {
    ctx.strokeStyle = style.halo;
    ctx.lineWidth = style.haloWidth ?? 4;
    ctx.lineJoin = "round";
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = style.color;
  ctx.fillText(text, x, y);
  ctx.restore();
}
