import {
  createViewport,
  drawAxes,
  drawLabel,
  drawMarker,
  formatClock,
  formatFixed,
  insetRect,
  type ClockReading,
  type Ctx2D,
  type Rect,
  type Run,
  type Theme,
  type View,
  type Viewport,
} from "@phasorama/sim-core";
import { DIM, type MotionParams, type MotionScene } from "./model";

type MotionRun = Run<MotionParams, MotionScene>;

/** The clock: the time each frame holds, in seconds to the hundredth; the last frame holds the run's end itself. */
export function clock(run: MotionRun, k: number, view: Pick<View, "number" | "text">): ClockReading {
  const kk = Math.max(0, Math.min(k, run.frameCount - 1));
  return { symbol: "t", value: formatFixed(run.timeline[0]![kk * DIM]!, 2, view.number.decimal), unit: "s" };
}

const text = (view: View, key: string, fallback: string) => view.text[key] ?? fallback;

/** The `strobe` layer's spacing, s: every second for runs of 8 s or more, every half second down to 4 s, else every quarter. */
export function strobeEvery(end: number): number {
  return end >= 8 ? 1 : end >= 4 ? 0.5 : 0.25;
}

export interface MotionLayout {
  /** Position against time, with the line the movers move along at its right. */
  position: Rect;
  velocity: Rect;
  /** Acceleration against time; null when the `accel` layer is off. */
  acceleration: Rect | null;
}

const GAP = 10;
/** Room right of the position plot for the line the movers move along. */
export const TRACK = 34;

/** Three panels stacked under the band for the clock and the legend: position, velocity and, with its layer, acceleration. */
export function layout(width: number, height: number, accel: boolean): MotionLayout {
  const body = insetRect({ x: 0, y: 0, width, height }, { top: 30, right: 12, bottom: 6, left: 12 });
  const { x, y, width: W, height: H } = body;
  const free = H - GAP * (accel ? 2 : 1);
  const shares = accel ? [0.46, 0.32, 0.22] : [0.58, 0.42];
  const hs = shares.map((s) => Math.round(s * free));
  const position = { x, y, width: W, height: hs[0]! };
  const velocity = { x, y: y + hs[0]! + GAP, width: W, height: hs[1]! };
  const acceleration = accel ? { x, y: velocity.y + hs[1]! + GAP, width: W, height: free - hs[0]! - hs[1]! } : null;
  return { position, velocity, acceleration };
}

/** The plot inside a panel: room for tick labels at the left, the title above, the time labels below, the track at the right. */
const plotIn = (r: Rect) => insetRect(r, { left: 40, bottom: 19, right: 6 + TRACK, top: 16 });

/** A window [lo, hi] around values, never empty, with a little room on both sides. */
function span(values: readonly number[], pad = 0.08): [number, number] {
  let lo = 0;
  let hi = 0;
  for (const v of values) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  if (hi - lo < 1e-9) return [lo - 1, hi + 1];
  const d = hi - lo;
  return [lo - pad * d, hi + pad * d];
}

/** The values of column c (1–6) of the state at every frame. */
function column(run: MotionRun, c: number): number[] {
  const tl = run.timeline[0]!;
  const out: number[] = [];
  for (let k = 0; k < run.frameCount; k++) out.push(tl[k * DIM + c]!);
  return out;
}

/** The curve of column c against time from frame 0 to frame k. */
function curve(ctx: Ctx2D, vp: Viewport, run: MotionRun, c: number, k: number, color: string, width: number): void {
  const tl = run.timeline[0]!;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let j = 0; j <= k; j++) {
    const X = vp.x(tl[j * DIM]!);
    const Y = vp.y(tl[j * DIM + c]!);
    if (j === 0) ctx.moveTo(X, Y);
    else ctx.lineTo(X, Y);
  }
  ctx.stroke();
  ctx.restore();
}

/** A faint vertical line at time t across the plot. */
function nowLine(ctx: Ctx2D, vp: Viewport, t: number, theme: Theme): void {
  const X = vp.x(t);
  ctx.save();
  ctx.strokeStyle = theme.muted;
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 3]);
  ctx.beginPath();
  ctx.moveTo(X, vp.rect.y);
  ctx.lineTo(X, vp.rect.y + vp.rect.height);
  ctx.stroke();
  ctx.restore();
}

/** The time window shared by the three panels: the whole run, so the graphs fill in as it plays. */
const timeWindow = (run: MotionRun): [number, number] => [0, Math.max(run.scene.end, 0.5)];

/**
 * Position against time for A (blue) and B (orange) up to frame k; at the right, the line they move along with each
 * mover on it. Layers: `strobe`, where each was at equal intervals, on the curve and on the line; `tangent`, the
 * tangent to A's curve at frame k, whose slope is its velocity.
 */
function drawPosition(ctx: Ctx2D, r: Rect, run: MotionRun, k: number, view: View, theme: Theme): void {
  const font = `11px ${theme.fontSans}`;
  const plot = plotIn(r);
  const layers = view.layers ?? {};
  const two = run.scene.b !== null;
  const [t0, t1] = timeWindow(run);
  const [y0, y1] = span([...column(run, 1), ...(two ? column(run, 4) : [])]);
  const vp = createViewport({ x0: t0, x1: t1, y0, y1 }, plot);
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "t", xSpacing: 64, ySpacing: 40, fontSize: 11, edges: true });
  drawLabel(ctx, text(view, "position", "position x (m) against time t (s)"), r.x, r.y + 5, { color: theme.ink, font, baseline: "middle" });

  const tl = run.timeline[0]!;
  const last = run.frameCount - 1;
  const kk = Math.max(0, Math.min(k, last));
  const tNow = tl[kk * DIM]!;
  const trackX = plot.x + plot.width + TRACK / 2 + 3;
  const lanes: [number, number, string][] = [[1, trackX - 5, theme.series[0]]];
  if (two) lanes.push([4, trackX + 5, theme.series[1]]);

  // The line the movers move along, upright, at the scale of the x axis.
  ctx.save();
  ctx.strokeStyle = theme.grid;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(trackX, vp.y(y0));
  ctx.lineTo(trackX, vp.y(y1));
  ctx.stroke();
  ctx.restore();

  nowLine(ctx, vp, tNow, theme);
  for (const [c, , color] of lanes) curve(ctx, vp, run, c, kk, color, 2.25);

  if (layers["strobe"] !== false) {
    const every = strobeEvery(run.scene.end);
    for (let j = 0; j <= kk; j++) {
      const t = tl[j * DIM]!;
      const n = Math.round(t / every);
      if (Math.abs(t - n * every) > 1e-9) continue;
      for (const [c, laneX, color] of lanes) {
        const x = tl[j * DIM + c]!;
        drawMarker(ctx, vp.x(t), vp.y(x), "hollow", { color, surface: theme.surface, r: 3 });
        drawMarker(ctx, laneX, vp.y(x), "hollow", { color, surface: theme.surface, r: 3 });
      }
    }
  }

  if (layers["tangent"] !== false) {
    const x = tl[kk * DIM + 1]!;
    const v = tl[kk * DIM + 2]!;
    const w = 0.14 * (t1 - t0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(plot.x, plot.y, plot.width, plot.height);
    ctx.clip();
    ctx.strokeStyle = theme.ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(vp.x(tNow - w), vp.y(x - v * w));
    ctx.lineTo(vp.x(tNow + w), vp.y(x + v * w));
    ctx.stroke();
    ctx.restore();
    // The curve bends away from its tangent toward the side of a, so the label starts on the other side, where the
    // tangent runs away from it; of the spots around the point, it takes the first inside the plot that no curve or
    // the tangent crosses (11 px text, about 6.2 px a character).
    const acc = tl[kk * DIM + 3]!;
    const above = acc < 0 || (acc === 0 && v < 0);
    const prefer = above ? v <= 0 : v >= 0;
    const X = vp.x(tNow);
    const Y = vp.y(x);
    const label = `v = ${formatFixed(v, 1, view.number.decimal)} m/s`;
    const width = label.length * 6.2;
    const points: [number, number][] = [];
    const step = Math.max(1, Math.floor(kk / 240));
    for (let j = 0; j <= kk; j += step) for (const [c] of lanes) points.push([vp.x(tl[j * DIM]!), vp.y(tl[j * DIM + c]!)]);
    for (let s = -1; s <= 1.001; s += 0.05) points.push([vp.x(tNow + s * w), vp.y(x + v * s * w)]);
    const spots: [boolean, boolean, number][] = [];
    for (const dy of [13, 28, 46]) for (const [side, up] of [[prefer, above], [!prefer, above], [prefer, !above], [!prefer, !above]] as const) spots.push([side, up, dy]);
    // How many points of a curve or the tangent a spot covers, or Infinity when it is not inside the plot.
    const covered = ([side, up, dy]: [boolean, boolean, number]) => {
      const left = side ? X + 8 : X - 8 - width;
      const cy = Y + (up ? -dy : dy);
      if (left < plot.x + 2 || left + width > plot.x + plot.width - 2 || cy - 7 < plot.y || cy + 7 > plot.y + plot.height) return Infinity;
      return points.filter(([px, py]) => px > left - 3 && px < left + width + 3 && py > cy - 10 && py < cy + 10).length;
    };
    // The first free spot; failing that, the inside spot that covers the fewest points (the halo keeps it legible).
    const scores = spots.map(covered);
    const free = scores.indexOf(0);
    const best = scores.reduce((b, c, i) => (c < scores[b]! ? i : b), 0);
    const [right, up, dy] = spots[free >= 0 ? free : Number.isFinite(scores[best]!) ? best : 0]!;
    drawLabel(ctx, label, right ? X + 8 : X - 8, Y + (up ? -dy : dy), {
      color: theme.ink,
      font,
      align: right ? "left" : "right",
      baseline: "middle",
      halo: theme.surface,
    });
  }

  // Where each mover is now: on its curve, and on the line, joined by a dotted guide.
  for (const [c, laneX, color] of lanes) {
    const x = tl[kk * DIM + c]!;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.setLineDash([1.5, 3]);
    ctx.beginPath();
    ctx.moveTo(vp.x(tNow), vp.y(x));
    ctx.lineTo(laneX, vp.y(x));
    ctx.stroke();
    ctx.restore();
    drawMarker(ctx, vp.x(tNow), vp.y(x), "filled", { color, surface: theme.surface, r: 4 });
    drawMarker(ctx, laneX, vp.y(x), "filled", { color, surface: theme.surface, r: 5.5 });
  }
}

/**
 * Velocity against time up to frame k; with the `area` layer, the area under A's velocity from 0 to the moment, which is
 * how far A has moved: its displacement x − x₀ (area below the axis counts negative).
 */
function drawVelocity(ctx: Ctx2D, r: Rect, run: MotionRun, k: number, view: View, theme: Theme): void {
  const font = `11px ${theme.fontSans}`;
  const plot = plotIn(r);
  const two = run.scene.b !== null;
  const [t0, t1] = timeWindow(run);
  const [y0, y1] = span([...column(run, 2), ...(two ? column(run, 5) : [])], 0.12);
  const vp = createViewport({ x0: t0, x1: t1, y0, y1 }, plot);
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "t", xSpacing: 64, ySpacing: 30, fontSize: 11, edges: true });
  drawLabel(ctx, text(view, "velocity", "velocity v (m/s)"), r.x, r.y + 5, { color: theme.ink, font, baseline: "middle" });

  const tl = run.timeline[0]!;
  const kk = Math.max(0, Math.min(k, run.frameCount - 1));
  const tNow = tl[kk * DIM]!;
  if ((view.layers ?? {})["area"] !== false && kk > 0) {
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = theme.series[0];
    ctx.beginPath();
    ctx.moveTo(vp.x(0), vp.y(0));
    for (let j = 0; j <= kk; j++) ctx.lineTo(vp.x(tl[j * DIM]!), vp.y(tl[j * DIM + 2]!));
    ctx.lineTo(vp.x(tNow), vp.y(0));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    const dx = tl[kk * DIM + 1]! - tl[1]!;
    const label = `${text(view, "area", "area")} = x − x₀ = ${formatFixed(dx, 2, view.number.decimal)} m`;
    drawLabel(ctx, label, r.x + r.width - 6 - TRACK, r.y + 5, { color: theme.ink, font, align: "right", baseline: "middle" });
  }
  nowLine(ctx, vp, tNow, theme);
  curve(ctx, vp, run, 2, kk, theme.series[0], 2.25);
  if (two) curve(ctx, vp, run, 5, kk, theme.series[1], 2.25);
  drawMarker(ctx, vp.x(tNow), vp.y(tl[kk * DIM + 2]!), "filled", { color: theme.series[0], surface: theme.surface, r: 4 });
  if (two) drawMarker(ctx, vp.x(tNow), vp.y(tl[kk * DIM + 5]!), "filled", { color: theme.series[1], surface: theme.surface, r: 4 });
}

/** Acceleration against time up to frame k: steps where it starts (after the reaction time) or stops (at rest). */
function drawAcceleration(ctx: Ctx2D, r: Rect, run: MotionRun, k: number, view: View, theme: Theme): void {
  const font = `11px ${theme.fontSans}`;
  const plot = plotIn(r);
  const two = run.scene.b !== null;
  const [t0, t1] = timeWindow(run);
  const values = [...run.scene.a.map((p) => p.a), ...(run.scene.b ?? []).map((p) => p.a)];
  const [y0, y1] = span(values, 0.25);
  const vp = createViewport({ x0: t0, x1: t1, y0, y1 }, plot);
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "t", xSpacing: 64, ySpacing: 24, fontSize: 11, edges: true });
  drawLabel(ctx, text(view, "acceleration", "acceleration a (m/s²)"), r.x, r.y + 5, { color: theme.ink, font, baseline: "middle" });
  const kk = Math.max(0, Math.min(k, run.frameCount - 1));
  nowLine(ctx, vp, run.timeline[0]![kk * DIM]!, theme);
  curve(ctx, vp, run, 3, kk, theme.series[0], 2.25);
  if (two) curve(ctx, vp, run, 6, kk, theme.series[1], 2.25);
}

export function draw(ctx: Ctx2D, run: MotionRun, k: number, view: View, theme: Theme): void {
  const lay = layout(view.width, view.height, view.layers?.["accel"] !== false);
  ctx.save();
  ctx.fillStyle = theme.surface;
  ctx.fillRect(0, 0, view.width, view.height);
  drawPosition(ctx, lay.position, run, k, view, theme);
  drawVelocity(ctx, lay.velocity, run, k, view, theme);
  if (lay.acceleration) drawAcceleration(ctx, lay.acceleration, run, k, view, theme);
  drawLabel(ctx, formatClock(clock(run, k, view)), lay.position.x + 4, 9, { color: theme.ink, font: `13px ${theme.fontMono}`, baseline: "top" });

  // Legend, top right: which color is which mover.
  const font = `11px ${theme.fontSans}`;
  const right = lay.position.x + lay.position.width;
  const rows: [string, string][] = [[theme.series[0], "A"]];
  if (run.scene.b) rows.push([theme.series[1], "B"]);
  rows.forEach(([color, label], i) => {
    const x = right - 46 * (rows.length - 1 - i);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.25;
    ctx.beginPath();
    ctx.moveTo(x - 18, 14);
    ctx.lineTo(x, 14);
    ctx.stroke();
    ctx.restore();
    drawLabel(ctx, label, x - 24, 14, { color: theme.ink, font, baseline: "middle", align: "right" });
  });
  ctx.restore();
}
