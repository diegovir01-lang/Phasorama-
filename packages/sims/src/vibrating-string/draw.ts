import {
  createViewport,
  dmath,
  drawAxes,
  drawLabel,
  drawMarker,
  formatClock,
  frameTime,
  insetRect,
  timeClock,
  type Ctx2D,
  type Rect,
  type Run,
  type Theme,
  type View,
  type Viewport,
} from "@phasorama/sim-core";
import { halves, HARMONICS, LENGTH, pointAt, pointCoefficient, POINTS, type StringParams, type StringScene } from "./model";

type StringRun = Run<StringParams, StringScene>;

/** The two halves' dashes: dashed for the half moving right, dotted for the one moving left. */
const DASH_RIGHT = [6, 3];
const DASH_LEFT = [1.5, 2.5];

/** The clock: time in seconds, to the hundredth, since a wave crosses the string in about a second. */
export const clock = timeClock<StringParams, StringScene>(2, "s");

export interface StringLayout {
  /** The string between its two fixed ends. */
  string: Rect;
  /** The harmonics' bars; null when the `harmonics` layer is off. */
  bars: Rect | null;
}

const GAP = 10;

/** The string across the top; the harmonics' bars below it, about a third of the height, when that layer is on. */
export function layout(width: number, height: number, bars: boolean): StringLayout {
  const body = insetRect({ x: 0, y: 0, width, height }, { top: 34, right: 12, bottom: 10, left: 12 });
  const { x, y, width: W, height: H } = body;
  if (!bars) return { string: body, bars: null };
  const barsH = Math.round(Math.max(70, Math.min(0.34 * H, 150)));
  return { string: { x, y, width: W, height: H - barsH - GAP }, bars: { x, y: y + H - barsH, width: W, height: barsH } };
}

const text = (view: View, key: string, fallback: string) => view.text[key] ?? fallback;

/** A function of x across the string, drawn about every 1.5 drawing units. */
function curve(ctx: Ctx2D, vp: Viewport, g: (x: number) => number): void {
  const n = Math.max(60, Math.ceil(vp.rect.width / 1.5));
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const x = (LENGTH * i) / n;
    if (i === 0) ctx.moveTo(vp.x(x), vp.y(g(x)));
    else ctx.lineTo(vp.x(x), vp.y(g(x)));
  }
  ctx.stroke();
}

/** The points' displacements as one line, from the fixed end at 0 to the fixed end at L. */
function points(ctx: Ctx2D, vp: Viewport, y: ArrayLike<number>, offset: number): void {
  ctx.beginPath();
  ctx.moveTo(vp.x(0), vp.y(0));
  for (let j = 1; j <= POINTS; j++) ctx.lineTo(vp.x(pointAt(j)), vp.y(y[offset + j - 1]!));
  ctx.lineTo(vp.x(LENGTH), vp.y(0));
  ctx.stroke();
}

/**
 * The string at frame k, its fixed ends as two dots. The `start` layer draws the shape it was released from, dashed
 * gray; the `halves` layer, without damping, the two waves d'Alembert's solution adds: ½F(x − ct) moving right
 * (orange) and ½F(x + ct) moving left (magenta), whose sum is the string.
 */
function drawString(ctx: Ctx2D, r: Rect, run: StringRun, k: number, view: View, theme: Theme): void {
  const plot = insetRect(r, { left: 40, bottom: 19, right: 10, top: 4 });
  const Y = run.scene.yMax;
  const vp = createViewport({ x0: 0, x1: LENGTH, y0: -Y, y1: Y }, plot);
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "x", yLabel: "y", xSpacing: 70, ySpacing: Math.max(24, plot.height / 4), fontSize: 11, edges: true });
  const p = run.config.params;
  const t = frameTime(run.config, k);
  const font = `11px ${theme.fontSans}`;
  ctx.save();
  ctx.beginPath();
  ctx.rect(plot.x, plot.y, plot.width, plot.height);
  ctx.clip();
  ctx.lineJoin = "round";
  if (view.layers?.["start"] !== false) {
    ctx.strokeStyle = theme.muted;
    ctx.lineWidth = 1.25;
    ctx.setLineDash([5, 4]);
    points(ctx, vp, run.scene.start, 0);
    ctx.setLineDash([]);
  }
  const showHalves = view.layers?.["halves"] !== false && p.gamma === 0;
  if (showHalves) {
    // Each half has its own dash as well as its own color: dashed moving right, dotted moving left.
    ctx.lineWidth = 1.75;
    ctx.setLineDash(DASH_RIGHT);
    ctx.strokeStyle = theme.series[1];
    curve(ctx, vp, (x) => halves(p, x, t)[0]);
    ctx.setLineDash(DASH_LEFT);
    ctx.strokeStyle = theme.series[2];
    curve(ctx, vp, (x) => halves(p, x, t)[1]);
    ctx.setLineDash([]);
  }
  ctx.strokeStyle = theme.series[0];
  ctx.lineWidth = 2.25;
  points(ctx, vp, run.timeline[0]!, k * run.dim);
  ctx.restore();
  for (const x of [0, LENGTH]) drawMarker(ctx, vp.x(x), vp.y(0), "filled", { color: theme.ink, surface: theme.surface, r: 4 });
  if (showHalves) {
    // A legend in the band above the plot, opposite the clock: one row per half, the text right-aligned and its dash
    // after it, so no row needs the width of its text (the drawing contract measures none).
    const right = plot.x + plot.width;
    ([
      [9, theme.series[1], DASH_RIGHT, text(view, "toRight", "→ moving right")],
      [23, theme.series[2], DASH_LEFT, text(view, "toLeft", "← moving left")],
    ] as const).forEach(([y, color, dash, label]) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.75;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(right - 18, y);
      ctx.lineTo(right, y);
      ctx.stroke();
      ctx.restore();
      drawLabel(ctx, label, right - 24, y, { color: theme.ink, font, baseline: "middle", align: "right" });
    });
  }
}

/**
 * The harmonics: for n = 1 … 10, a bar of how much of sin(nπx/L) the string holds at frame k (the points' discrete
 * sine transform), inside a gray outline of the most it can hold, |Bₙ| e^(−γt/2). Each bar swings at its own
 * frequency, n times the first; a harmonic the start lacks stays empty.
 */
function drawBars(ctx: Ctx2D, r: Rect, run: StringRun, k: number, view: View, theme: Theme): void {
  const font = `11px ${theme.fontSans}`;
  const plot = insetRect(r, { left: 40, bottom: 16, right: 10, top: 16 });
  const s = run.scene;
  let top = 0;
  for (const b of s.coefficients) top = Math.max(top, Math.abs(b));
  drawLabel(ctx, text(view, "harmonics", "harmonics n"), r.x, r.y + 6, { color: theme.ink, font, baseline: "middle" });
  const mid = plot.y + plot.height / 2;
  const half = plot.height / 2;
  ctx.save();
  ctx.strokeStyle = theme.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(plot.x, mid);
  ctx.lineTo(plot.x + plot.width, mid);
  ctx.stroke();
  ctx.restore();
  if (!(top > 0)) return;
  const t = frameTime(run.config, k);
  const fade = dmath.exp((-run.config.params.gamma * t) / 2);
  const slot = plot.width / HARMONICS;
  const bw = Math.max(4, Math.min(22, 0.5 * slot));
  const y = run.timeline[0]!.subarray(k * run.dim, k * run.dim + POINTS);
  for (let n = 1; n <= HARMONICS; n++) {
    const cx = plot.x + (n - 0.5) * slot;
    const env = (Math.abs(s.coefficients[n - 1]!) * fade * half) / top;
    if (env > 0.5) {
      ctx.save();
      ctx.strokeStyle = theme.muted;
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - bw / 2, mid - env, bw, 2 * env);
      ctx.restore();
    }
    const q = (pointCoefficient(y, n) * half) / top;
    if (Math.abs(q) > 0.25) {
      ctx.save();
      ctx.fillStyle = theme.series[0];
      ctx.fillRect(cx - bw / 2, q > 0 ? mid - q : mid, bw, Math.abs(q));
      ctx.restore();
    }
    drawLabel(ctx, String(n), cx, plot.y + plot.height + 3, { color: theme.muted, font, align: "center", baseline: "top" });
  }
}

export function draw(ctx: Ctx2D, run: StringRun, k: number, view: View, theme: Theme): void {
  const lay = layout(view.width, view.height, view.layers?.["harmonics"] !== false);
  ctx.save();
  ctx.fillStyle = theme.surface;
  ctx.fillRect(0, 0, view.width, view.height);
  drawString(ctx, lay.string, run, k, view, theme);
  if (lay.bars) drawBars(ctx, lay.bars, run, k, view, theme);
  drawLabel(ctx, formatClock(clock(run, k, view)), lay.string.x + 4, 11, { color: theme.ink, font: `13px ${theme.fontMono}`, baseline: "top" });
  ctx.restore();
}
