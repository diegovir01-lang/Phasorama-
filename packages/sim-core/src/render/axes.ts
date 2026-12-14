import type { Ctx2D, Theme } from "../contract";
import type { NumberFormat } from "./format";
import { drawLabel } from "./shapes";
import { formatTick, niceTicks, type Ticks } from "./ticks";
import type { Viewport } from "./viewport";

export interface AxesOptions {
  number: NumberFormat;
  /** Axis names drawn at the positive ends, e.g. "x" and "ẋ". */
  xLabel?: string;
  yLabel?: string;
  /** Roughly how many drawing units apart ticks should be. Defaults 90 (x) and 60 (y). */
  xSpacing?: number;
  ySpacing?: number;
  grid?: boolean;
  fontSize?: number;
}

const tickTarget = (pixels: number, spacing: number) => Math.max(2, Math.min(20, Math.round(pixels / spacing)));

/**
 * Grid, axes through the origin (or along the edges when the origin is outside the window), tick labels and
 * axis names. Labels sit on a halo of the surface color, so they stay legible when trajectories cross them.
 * Returns the ticks it used.
 */
export function drawAxes(ctx: Ctx2D, vp: Viewport, theme: Theme, opts: AxesOptions): { x: Ticks; y: Ticks } {
  const { rect, window: w } = vp;
  const xt = niceTicks(w.x0, w.x1, tickTarget(rect.width, opts.xSpacing ?? 90));
  const yt = niceTicks(w.y0, w.y1, tickTarget(rect.height, opts.ySpacing ?? 60));
  const size = opts.fontSize ?? 12;
  const left = rect.x;
  const right = rect.x + rect.width;
  const top = rect.y;
  const bottom = rect.y + rect.height;
  const originX = w.x0 <= 0 && w.x1 >= 0;
  const originY = w.y0 <= 0 && w.y1 >= 0;
  const axisX = originX ? vp.x(0) : left; // where the vertical axis is drawn
  const axisY = originY ? vp.y(0) : bottom; // where the horizontal axis is drawn

  ctx.save();
  if (opts.grid ?? true) {
    ctx.strokeStyle = theme.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const v of xt.values) {
      ctx.moveTo(vp.x(v), top);
      ctx.lineTo(vp.x(v), bottom);
    }
    for (const v of yt.values) {
      ctx.moveTo(left, vp.y(v));
      ctx.lineTo(right, vp.y(v));
    }
    ctx.stroke();
  }

  ctx.strokeStyle = theme.muted;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(left, axisY);
  ctx.lineTo(right, axisY);
  ctx.moveTo(axisX, top);
  ctx.lineTo(axisX, bottom);
  ctx.stroke();

  const font = `${size}px ${theme.fontMono}`;
  const tick = { color: theme.muted, font, halo: theme.surface, haloWidth: 3 };
  const crossing = originX && originY;
  // Labels this close to the plot edge would be cut off or collide with corner text, so they are skipped.
  const EDGE = 12;
  for (const v of xt.values) {
    if (v === 0 && crossing) continue;
    if (vp.x(v) - left < EDGE || right - vp.x(v) < EDGE) continue;
    drawLabel(ctx, formatTick(v, xt, opts.number.decimal), vp.x(v), axisY + 4, { ...tick, align: "center", baseline: "top" });
  }
  for (const v of yt.values) {
    if (v === 0 && crossing) continue;
    if (vp.y(v) - top < EDGE || bottom - vp.y(v) < EDGE) continue;
    drawLabel(ctx, formatTick(v, yt, opts.number.decimal), axisX - 5, vp.y(v), { ...tick, align: "right", baseline: "middle" });
  }
  if (crossing) drawLabel(ctx, "0", axisX - 5, axisY + 4, { ...tick, align: "right", baseline: "top" });

  const name = { color: theme.ink, font: `italic ${size + 2}px ${theme.fontSans}`, halo: theme.surface, haloWidth: 4 };
  if (opts.xLabel) drawLabel(ctx, opts.xLabel, right - 4, axisY - 6, { ...name, align: "right", baseline: "bottom" });
  if (opts.yLabel) drawLabel(ctx, opts.yLabel, axisX + 8, top + 4, { ...name, align: "left", baseline: "top" });
  ctx.restore();
  return { x: xt, y: yt };
}
