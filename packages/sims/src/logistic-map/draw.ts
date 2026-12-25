import {
  createViewport,
  dmath,
  drawAxes,
  drawLabel,
  drawMarker,
  formatClock,
  formatFixed,
  formatScientific,
  insetRect,
  type ClockReading,
  type Ctx2D,
  type Rect,
  type Run,
  type Theme,
  type View,
  type Viewport,
} from "@phasorama/sim-core";
import { BIFURCATION, step, type LogisticParams, type LogisticScene } from "./model";

type LogisticRun = Run<LogisticParams, LogisticScene>;

/** The clock: the generation n on show, as the lessons write xₙ. */
export const clock = (run: LogisticRun, k: number): ClockReading => ({ symbol: "n", value: String(Math.max(0, Math.min(k, run.config.frames))) });

export interface LogisticLayout {
  landscape: boolean;
  /** f, the diagonal and the cobweb of start A. */
  cobweb: Rect;
  /** One row: start A and start B. */
  legend: Rect;
  /** xₙ against n for both starts. */
  series: Rect;
  /** Where the orbit settles for every r, with the chosen r marked. */
  bifurcation: Rect;
}

const READOUT = 34;
const GAP = 12;
const LEGEND = 16;
/** The cobweb's older steps are drawn faintly; the last few at full strength. */
const RECENT = 3;

/**
 * Portrait (the page player, 9:16 videos): the cobweb on top, then the legend, xₙ against n and the bifurcation
 * diagram. Landscape (16:9): the cobweb on the left, xₙ and the bifurcation diagram stacked on the right.
 */
export function layout(width: number, height: number): LogisticLayout {
  const body = insetRect({ x: 0, y: 0, width, height }, { top: READOUT, right: 12, bottom: 12, left: 12 });
  const { x, y, width: W, height: H } = body;
  if (width > 1.25 * height) {
    const leftW = Math.round(0.46 * W);
    const rightX = x + leftW + GAP;
    const rightW = W - leftW - GAP;
    const seriesH = Math.round(0.45 * H);
    return {
      landscape: true,
      cobweb: { x, y, width: leftW, height: H - LEGEND - 8 },
      legend: { x, y: y + H - LEGEND, width: leftW, height: LEGEND },
      series: { x: rightX, y, width: rightW, height: seriesH },
      bifurcation: { x: rightX, y: y + seriesH + GAP, width: rightW, height: H - seriesH - GAP },
    };
  }
  const cobwebH = Math.round(0.42 * H);
  const cobwebW = Math.min(W, Math.round(1.35 * cobwebH));
  const legendY = y + cobwebH + 6;
  const seriesY = legendY + LEGEND + 8;
  const seriesH = Math.round(0.22 * H);
  const bifY = seriesY + seriesH + GAP;
  return {
    landscape: false,
    cobweb: { x: x + Math.round((W - cobwebW) / 2), y, width: cobwebW, height: cobwebH },
    legend: { x, y: legendY, width: W, height: LEGEND },
    series: { x, y: seriesY, width: W, height: seriesH },
    bifurcation: { x, y: bifY, width: W, height: y + H - bifY },
  };
}

const DEFAULT_TEXT: Record<string, string> = {
  startA: "start A",
  startB: "start B (A + δ)",
};
const text = (view: View, key: string) => view.text[key] ?? DEFAULT_TEXT[key] ?? key;

function clipTo(ctx: Ctx2D, r: Rect): void {
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.width, r.height);
  ctx.clip();
}

/** The distance between the starts, as the readout prints it. */
export function formatSeparation(d: number, decimal: View["number"]["decimal"]): string {
  if (d === 0) return "0";
  return d >= 0.01 ? formatFixed(d, 2, decimal) : formatScientific(d, 1, decimal);
}

const layerOn = (view: View, key: string) => view.layers?.[key] ?? true;

function drawCobweb(ctx: Ctx2D, r: Rect, run: LogisticRun, k: number, view: View, theme: Theme): void {
  const plot = insetRect(r, { left: 30, bottom: 18 });
  const vp = createViewport({ x0: 0, x1: 1, y0: 0, y1: 1 }, plot);
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "xₙ", yLabel: "xₙ₊₁", xSpacing: 60, ySpacing: 40, fontSize: 11 });
  const { r: rate } = run.scene;
  const tl = run.timeline[0]!;
  ctx.save();
  clipTo(ctx, plot);
  // The diagonal x_{n+1} = x_n, where a point maps onto itself.
  ctx.strokeStyle = theme.muted;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(vp.x(0), vp.y(0));
  ctx.lineTo(vp.x(1), vp.y(1));
  ctx.stroke();
  ctx.setLineDash([]);
  // f(x) = r x (1 − x).
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 1.75;
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let i = 0; i <= 120; i++) {
    const x = i / 120;
    const px = vp.x(x);
    const py = vp.y(step(rate, x));
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  // The cobweb: up (or down) to the curve, across to the diagonal, and again. Older steps faint.
  const last = Math.min(k, run.config.frames);
  const path = (from: number, to: number) => {
    ctx.beginPath();
    const x0 = tl[2 * from]!;
    ctx.moveTo(vp.x(x0), vp.y(from === 0 ? 0 : x0));
    for (let n = from; n < to; n++) {
      const xn = tl[2 * n]!;
      const xn1 = tl[2 * (n + 1)]!;
      ctx.lineTo(vp.x(xn), vp.y(xn1));
      ctx.lineTo(vp.x(xn1), vp.y(xn1));
    }
    ctx.stroke();
  };
  ctx.strokeStyle = theme.series[0];
  ctx.lineCap = "round";
  if (last > 0) {
    const recentFrom = Math.max(0, last - RECENT);
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1;
    if (recentFrom > 0) path(0, recentFrom);
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1.75;
    path(recentFrom, last);
  }
  ctx.restore();
  if (layerOn(view, "fixed")) {
    for (const fp of run.scene.fixed) {
      if (fp.x < 0 || fp.x > 1) continue;
      drawMarker(ctx, vp.x(fp.x), vp.y(fp.x), Math.abs(fp.multiplier) < 1 ? "filled" : "hollow", { color: theme.ink, surface: theme.surface, r: 3.5 });
    }
  }
  drawMarker(ctx, vp.x(tl[0]!), vp.y(0), "hollow", { color: theme.series[0], surface: theme.surface, r: 3 });
  const xk = tl[2 * last]!;
  drawMarker(ctx, vp.x(xk), vp.y(last === 0 ? 0 : xk), "filled", { color: theme.series[0], surface: theme.surface, r: 4 });
}

function drawLegend(ctx: Ctx2D, r: Rect, view: View, theme: Theme, twin: boolean): void {
  const entries: [string, string][] = [[text(view, "startA"), theme.series[0]]];
  if (twin) entries.push([text(view, "startB"), theme.series[1]]);
  ctx.save();
  ctx.lineWidth = 2;
  entries.forEach(([label, color], i) => {
    const x = r.x + (i * r.width) / 2;
    const y = r.y + r.height / 2;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(x + 2, y);
    ctx.lineTo(x + 22, y);
    ctx.stroke();
    drawLabel(ctx, label, x + 28, y, { color: theme.ink, font: `12px ${theme.fontSans}`, baseline: "middle" });
  });
  ctx.restore();
}

function strokeSeries(ctx: Ctx2D, vp: Viewport, tl: Float64Array, offset: number, last: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let n = 0; n <= last; n++) {
    const px = vp.x(n);
    const py = vp.y(tl[2 * n + offset]!);
    if (n === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  // Each generation is one point; they are marked while they are far enough apart to tell.
  if (vp.sx >= 4) {
    ctx.fillStyle = color;
    for (let n = 0; n <= last; n++) {
      ctx.beginPath();
      ctx.arc(vp.x(n), vp.y(tl[2 * n + offset]!), 1.75, 0, dmath.TAU);
      ctx.fill();
    }
  }
}

function drawSeries(ctx: Ctx2D, r: Rect, run: LogisticRun, k: number, view: View, theme: Theme, twin: boolean): void {
  const plot = insetRect(r, { left: 30, bottom: 19 });
  const frames = run.config.frames;
  const vp = createViewport({ x0: 0, x1: Math.max(1, frames), y0: 0, y1: 1 }, plot);
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "n", yLabel: "xₙ", xSpacing: 70, ySpacing: Math.min(34, plot.height / 2.5), fontSize: 11, edges: true });
  const tl = run.timeline[0]!;
  const last = Math.min(k, frames);
  ctx.save();
  clipTo(ctx, insetRect(plot, { top: -4, bottom: -4, right: -4 }));
  // B underneath, so it shows only where it has left A.
  if (twin) strokeSeries(ctx, vp, tl, 1, last, theme.series[1]);
  strokeSeries(ctx, vp, tl, 0, last, theme.series[0]);
  ctx.restore();
  drawMarker(ctx, vp.x(last), vp.y(tl[2 * last]!), "filled", { color: theme.series[0], surface: theme.surface, r: 3.5 });
}

function drawBifurcation(ctx: Ctx2D, r: Rect, run: LogisticRun, view: View, theme: Theme): void {
  const plot = insetRect(r, { left: 30, bottom: 19 });
  const { r0, r1, columns, rows } = BIFURCATION;
  const vp = createViewport({ x0: r0, x1: r1, y0: 0, y1: 1 }, plot);
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "r", yLabel: "x", xSpacing: 60, ySpacing: Math.min(34, plot.height / 2.5), fontSize: 11, edges: true });
  const map = run.scene.bifurcation;
  const colW = (vp.x(r1) - vp.x(r0)) / columns;
  const rowH = (vp.y(0) - vp.y(1)) / rows;
  ctx.save();
  clipTo(ctx, plot);
  ctx.fillStyle = theme.ink;
  ctx.globalAlpha = 0.6;
  for (let c = 0; c < columns; c++) {
    const px = vp.x(r0) + c * colW;
    let j = 0;
    while (j < rows) {
      if (map[c * rows + j] === 0) {
        j++;
        continue;
      }
      let top = j;
      while (top + 1 < rows && map[c * rows + top + 1] === 1) top++;
      // Rows j … top, x from j/rows to (top + 1)/rows; at least a pixel tall so lone points show.
      const yTop = vp.y((top + 1) / rows);
      ctx.fillRect(px, yTop, colW + 0.4, Math.max(1, (top - j + 1) * rowH));
      j = top + 1;
    }
  }
  ctx.globalAlpha = 1;
  const rate = run.scene.r;
  const mono = { color: theme.series[0], font: `11px ${theme.fontMono}`, halo: theme.surface, haloWidth: 3 };
  if (rate >= r0) {
    const px = vp.x(rate);
    ctx.strokeStyle = theme.series[0];
    ctx.lineWidth = 1.25;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.moveTo(px, plot.y);
    ctx.lineTo(px, plot.y + plot.height);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.restore();
    for (const x of run.scene.attractor) drawMarker(ctx, px, vp.y(x), "filled", { color: theme.series[0], surface: theme.surface, r: 2.25, width: 1 });
  } else {
    ctx.restore();
    // r is left of the diagram: say so at its left edge.
    drawLabel(ctx, `◂ r = ${formatFixed(rate, 3, view.number.decimal)}`, plot.x + 4, plot.y + 4, { ...mono, align: "left", baseline: "top" });
  }
}

function drawReadout(ctx: Ctx2D, run: LogisticRun, k: number, view: View, theme: Theme, twin: boolean): void {
  const d = view.number.decimal;
  const last = Math.min(k, run.config.frames);
  const tl = run.timeline[0]!;
  const mono = { color: theme.ink, font: `12px ${theme.fontMono}`, baseline: "top" as const };
  const muted = { ...mono, color: theme.muted };
  drawLabel(ctx, formatClock(clock(run, k)), 16, 4, mono);
  drawLabel(ctx, `xₙ = ${formatFixed(tl[2 * last]!, 5, d)}`, 16, 18, muted);
  const right = view.width - 16;
  drawLabel(ctx, `r = ${formatFixed(run.scene.r, 3, d)}`, right, 4, { ...mono, align: "right" });
  if (twin) drawLabel(ctx, `|δ| = ${formatSeparation(Math.abs(tl[2 * last]! - tl[2 * last + 1]!), d)}`, right, 18, { ...muted, align: "right" });
}

/** One frame: the cobweb of start A up to generation k, xₙ of both starts, and the bifurcation diagram. */
export function draw(ctx: Ctx2D, run: LogisticRun, k: number, view: View, theme: Theme): void {
  const lay = layout(view.width, view.height);
  const twin = layerOn(view, "twin");
  ctx.save();
  ctx.fillStyle = theme.surface;
  ctx.fillRect(0, 0, view.width, view.height);
  drawReadout(ctx, run, k, view, theme, twin);
  drawCobweb(ctx, lay.cobweb, run, k, view, theme);
  drawLegend(ctx, lay.legend, view, theme, twin);
  drawSeries(ctx, lay.series, run, k, view, theme, twin);
  drawBifurcation(ctx, lay.bifurcation, run, view, theme);
  ctx.restore();
}
