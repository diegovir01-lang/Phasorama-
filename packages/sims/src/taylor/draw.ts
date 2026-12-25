import {
  createViewport,
  dmath,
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
import { SAMPLES, type Singularity, type TaylorParams, type TaylorScene } from "./model";

type TaylorRun = Run<TaylorParams, TaylorScene>;

/** The order n of T_n on show: the next order as soon as its term starts growing in. */
const orderReading = (s: number): ClockReading => ({ symbol: "n", value: String(Math.ceil(s)) });

/** The clock: the order n of the polynomial on show, as the lessons write T_n. */
export const clock = (run: TaylorRun, k: number): ClockReading => orderReading(shownOrder(run, k));

export interface TaylorLayout {
  landscape: boolean;
  /** f and T_n. */
  main: Rect;
  /** One row under the main plot: f, T_n and the interval of convergence. */
  legend: Rect;
  /** log₁₀|f − T_n|, on the main plot's x scale. */
  error: Rect;
  /** The complex plane: center, singularities and the disc of convergence. */
  plane: Rect;
  /** Beside the plane: the nearest singularity. */
  note: Rect;
}

const READOUT = 34;
const GAP = 12;
const LEGEND = 16;
/** The note beside the plane keeps room for 16 characters a line, enough for every word of its text. */
const NOTE_MIN = 120;
/** log₁₀ of the error: the plot runs from below double precision to well above 1. */
const ERROR_WINDOW = { y0: -16, y1: 3 };
// Below this relative size a difference of doubles is rounding, not the truncation the panel is about.
const ROUNDING = 1e-15;
/** Tint of the interval (and disc) of convergence. */
const TINT = 0.1;

/**
 * Portrait (the page player, 9:16 videos): f and T_n on top, the error under it on the same x scale, then the
 * complex plane. Landscape (16:9): f and T_n on the left, the error and the plane stacked on the right.
 */
export function layout(width: number, height: number): TaylorLayout {
  const body = insetRect({ x: 0, y: 0, width, height }, { top: READOUT, right: 12, bottom: 12, left: 12 });
  const { x, y, width: W, height: H } = body;
  if (width > 1.25 * height) {
    const leftW = Math.round(0.6 * W);
    const rx = x + leftW + GAP;
    const rw = W - leftW - GAP;
    const errorH = Math.round(0.58 * H);
    const planeY = y + errorH + GAP;
    const side = Math.max(40, Math.min(H - errorH - GAP, Math.round(0.55 * rw), rw - GAP - NOTE_MIN));
    return {
      landscape: true,
      main: { x, y, width: leftW, height: H - LEGEND - 8 },
      legend: { x, y: y + H - LEGEND, width: leftW, height: LEGEND },
      error: { x: rx, y, width: rw, height: errorH },
      plane: { x: rx, y: planeY, width: side, height: side },
      note: { x: rx + side + GAP, y: planeY, width: Math.max(20, rw - side - GAP), height: side },
    };
  }
  const mainH = Math.round(0.42 * H);
  const errorH = Math.round(0.24 * H);
  const legendY = y + mainH + 6;
  const errorY = legendY + LEGEND + GAP;
  const planeY = errorY + errorH + GAP;
  const side = Math.max(40, Math.min(y + H - planeY, Math.round(0.5 * W)));
  return {
    landscape: false,
    main: { x, y, width: W, height: mainH },
    legend: { x, y: legendY, width: W, height: LEGEND },
    error: { x, y: errorY, width: W, height: errorH },
    plane: { x, y: planeY, width: side, height: side },
    note: { x: x + side + GAP, y: planeY, width: Math.max(20, W - side - GAP), height: side },
  };
}

const DEFAULT_TEXT: Record<string, string> = {
  fn_sin: "sin x",
  fn_cos: "cos x",
  fn_exp: "eˣ",
  fn_ln1p: "ln(1 + x)",
  fn_geometric: "1/(1 − x)",
  fn_atan: "arctan x",
  fn_sqrt1p: "√(1 + x)",
  bound: "Lagrange bound",
  nearest: "nearest singularity",
  entire: "no singularity: converges everywhere",
};
const text = (view: View, key: string) => view.text[key] ?? DEFAULT_TEXT[key] ?? key;

function clipTo(ctx: Ctx2D, r: Rect): void {
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.width, r.height);
  ctx.clip();
}

/** The order position at frame k: whole during holds, between two orders while the next term grows in. */
export function shownOrder(run: TaylorRun, k: number): number {
  return run.timeline[0]![k] ?? run.scene.order;
}

/** T at sample i for a fractional order s: T_n plus the share of the next term grown in so far. */
function taylorAt(scene: TaylorScene, s: number, i: number): number {
  const n = Math.floor(s);
  const w = s - n;
  const base = scene.partial[n * SAMPLES + i]!;
  return w > 0 && n < scene.order ? base + w * (scene.partial[(n + 1) * SAMPLES + i]! - base) : base;
}

/** Whether a real singularity lies strictly between two samples, where a curve must break. */
const straddles = (sing: readonly Singularity[], x0: number, x1: number) => sing.some((s) => s.im === 0 && s.re > x0 && s.re < x1);

/** A y in drawing units, kept within a few panel heights so huge polynomial values stay finite for the canvas. */
function boundedY(vp: Viewport, v: number): number {
  const { y: top, height } = vp.rect;
  return Math.max(top - 4 * height, Math.min(top + 5 * height, vp.y(v)));
}

function drawBand(ctx: Ctx2D, vp: Viewport, scene: TaylorScene, theme: Theme): void {
  const { rect, window: w } = vp;
  const lo = Math.max(w.x0, scene.center - scene.radius);
  const hi = Math.min(w.x1, scene.center + scene.radius);
  if (!(hi > lo)) return;
  ctx.save();
  ctx.globalAlpha = TINT;
  ctx.fillStyle = theme.series[0];
  ctx.fillRect(vp.x(lo), rect.y, vp.x(hi) - vp.x(lo), rect.height);
  ctx.restore();
}

function drawSingularLines(ctx: Ctx2D, vp: Viewport, scene: TaylorScene, theme: Theme): void {
  ctx.save();
  ctx.strokeStyle = theme.muted;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  for (const s of scene.singularities) {
    if (s.im !== 0 || !(s.re > vp.window.x0 && s.re < vp.window.x1)) continue;
    ctx.beginPath();
    ctx.moveTo(vp.x(s.re), vp.rect.y);
    ctx.lineTo(vp.x(s.re), vp.rect.y + vp.rect.height);
    ctx.stroke();
  }
  ctx.restore();
}

/** A curve through (xs[i], value(i)); it breaks where value is not finite and across real singularities. */
function strokeCurve(ctx: Ctx2D, vp: Viewport, scene: TaylorScene, value: (i: number) => number): void {
  ctx.beginPath();
  let pen = false;
  for (let i = 0; i < SAMPLES; i++) {
    const v = value(i);
    if (!Number.isFinite(v) || (i > 0 && straddles(scene.singularities, scene.xs[i - 1]!, scene.xs[i]!))) {
      pen = false;
      if (!Number.isFinite(v)) continue;
    }
    const px = vp.x(scene.xs[i]!);
    const py = boundedY(vp, v);
    if (pen) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
    pen = true;
  }
  ctx.stroke();
}

function drawMain(ctx: Ctx2D, r: Rect, run: TaylorRun, s: number, view: View, theme: Theme): void {
  const scene = run.scene;
  const vp = createViewport(scene.window, r);
  if (view.layers?.["radius"] !== false) drawBand(ctx, vp, scene, theme);
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "x", yLabel: "y", xSpacing: 60, ySpacing: 56, fontSize: 11 });
  ctx.save();
  clipTo(ctx, r);
  drawSingularLines(ctx, vp, scene, theme);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  // The polynomial underneath, wider, so where it matches f the reader sees f drawn on a blue band.
  ctx.strokeStyle = theme.series[0];
  ctx.lineWidth = 3.5;
  strokeCurve(ctx, vp, scene, (i) => taylorAt(scene, s, i));
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 1.5;
  strokeCurve(ctx, vp, scene, (i) => scene.fx[i]!);
  ctx.restore();
  const fa = scene.coefficients[0]!;
  if (vp.contains(scene.center, fa)) drawMarker(ctx, vp.x(scene.center), vp.y(fa), "filled", { color: theme.ink, surface: theme.surface, r: 4 });
}

function drawLegend(ctx: Ctx2D, r: Rect, theme: Theme): void {
  const col = r.width / 3;
  const mid = r.y + r.height / 2;
  const font = `12px ${theme.fontSans}`;
  ctx.save();
  ctx.lineCap = "round";
  // f: thin ink line; T_n: wide blue line; the interval of convergence: a tinted box.
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(r.x, mid);
  ctx.lineTo(r.x + 20, mid);
  ctx.stroke();
  drawLabel(ctx, "f(x)", r.x + 26, mid, { color: theme.ink, font, baseline: "middle" });
  ctx.strokeStyle = theme.series[0];
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(r.x + col, mid);
  ctx.lineTo(r.x + col + 20, mid);
  ctx.stroke();
  drawLabel(ctx, "Tₙ(x)", r.x + col + 26, mid, { color: theme.ink, font, baseline: "middle" });
  ctx.globalAlpha = 2 * TINT;
  ctx.fillStyle = theme.series[0];
  ctx.fillRect(r.x + 2 * col, mid - 6, 20, 12);
  ctx.globalAlpha = 1;
  drawLabel(ctx, "|x − a| < R", r.x + 2 * col + 26, mid, { color: theme.ink, font, baseline: "middle" });
  ctx.restore();
}

function drawError(ctx: Ctx2D, r: Rect, run: TaylorRun, s: number, view: View, theme: Theme): void {
  const scene = run.scene;
  const plot = insetRect(r, { left: 30, bottom: 19 });
  // 20 drawing units above the data stay free for the axis name and the bound's label.
  const span = ERROR_WINDOW.y1 - ERROR_WINDOW.y0;
  const top = ERROR_WINDOW.y1 + (span * 20) / Math.max(1, plot.height - 20);
  const vp = createViewport({ x0: scene.window.x0, x1: scene.window.x1, y0: ERROR_WINDOW.y0, y1: top }, plot);
  if (view.layers?.["radius"] !== false) drawBand(ctx, vp, scene, theme);
  drawAxes(ctx, vp, theme, {
    number: view.number,
    xLabel: "x",
    yLabel: "log₁₀|f − Tₙ|",
    xSpacing: 60,
    ySpacing: Math.min(30, plot.height / 3),
    fontSize: 11,
    edges: true,
  });
  const floor = (v: number) => Math.max(ERROR_WINDOW.y0, v);
  ctx.save();
  // Curves stop at the top of the data, so they never cross the axis name or the bound's label above it.
  clipTo(ctx, insetRect(plot, { top: 20 }));
  drawSingularLines(ctx, vp, scene, theme);
  ctx.lineJoin = "round";
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 1.75;
  // An error lost in rounding (or exactly 0, at the center) sits on the floor of the plot instead of jittering above it.
  strokeCurve(ctx, vp, scene, (i) => {
    const f = scene.fx[i]!;
    const e = Math.abs(f - taylorAt(scene, s, i));
    if (Number.isNaN(e)) return NaN;
    return e <= ROUNDING * Math.max(1, Math.abs(f)) ? ERROR_WINDOW.y0 : floor(dmath.log10(e));
  });
  // The Lagrange bound belongs to a whole order: it is drawn while an order is held, not while a term grows in.
  const whole = s === Math.floor(s);
  if (view.layers?.["bound"] !== false && whole) {
    const n = s;
    ctx.strokeStyle = theme.series[1];
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    strokeCurve(ctx, vp, scene, (i) => {
      const b = scene.bound[n * SAMPLES + i]!;
      return b > 0 && Number.isFinite(b) ? floor(dmath.log10(b)) : b === 0 ? ERROR_WINDOW.y0 : NaN;
    });
  }
  ctx.restore();
  if (view.layers?.["bound"] !== false) {
    // The label stays put while the curve blinks with the holds, so the panel does not jump.
    const lx = plot.x + plot.width - 4;
    const ly = plot.y + 10;
    ctx.save();
    ctx.strokeStyle = theme.series[1];
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(lx - 22, ly);
    ctx.lineTo(lx, ly);
    ctx.stroke();
    ctx.restore();
    drawLabel(ctx, text(view, "bound"), lx - 28, ly, { color: theme.ink, font: `11px ${theme.fontSans}`, align: "right", baseline: "middle", halo: theme.surface, haloWidth: 3 });
  }
}

const singularityLabel = (s: Singularity) => (s.im === 0 ? (s.re < 0 ? `−${-s.re}` : `${s.re}`) : s.im > 0 ? "i" : "−i");

function drawPlane(ctx: Ctx2D, r: Rect, run: TaylorRun, view: View, theme: Theme): void {
  const scene = run.scene;
  const vp = createViewport({ x0: -2.2, x1: 2.2, y0: -2.2, y1: 2.2 }, r, "equal");
  const showRadius = view.layers?.["radius"] !== false;
  ctx.save();
  clipTo(ctx, r);
  if (showRadius) {
    ctx.globalAlpha = TINT;
    ctx.fillStyle = theme.series[0];
    if (Number.isFinite(scene.radius)) {
      ctx.beginPath();
      ctx.arc(vp.x(scene.center), vp.y(0), scene.radius * vp.sx, 0, dmath.TAU);
      ctx.fill();
    } else {
      ctx.fillRect(r.x, r.y, r.width, r.height);
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  // Axes without numbers: the labels of the singularities (−1, 1, ±i) already give the scale.
  ctx.save();
  ctx.strokeStyle = theme.grid;
  ctx.lineWidth = 1;
  ctx.strokeRect(r.x, r.y, r.width, r.height);
  ctx.strokeStyle = theme.muted;
  ctx.beginPath();
  ctx.moveTo(r.x, vp.y(0));
  ctx.lineTo(r.x + r.width, vp.y(0));
  ctx.moveTo(vp.x(0), r.y);
  ctx.lineTo(vp.x(0), r.y + r.height);
  ctx.stroke();
  ctx.restore();
  const axisName = { color: theme.ink, font: `italic 11px ${theme.fontSans}`, halo: theme.surface, haloWidth: 3 };
  drawLabel(ctx, "Re", r.x + r.width - 4, vp.y(0) - 4, { ...axisName, align: "right", baseline: "bottom" });
  drawLabel(ctx, "Im", vp.x(0) - 4, r.y + 4, { ...axisName, align: "right", baseline: "top" });
  ctx.save();
  clipTo(ctx, r);
  if (showRadius && Number.isFinite(scene.radius)) {
    ctx.strokeStyle = theme.series[0];
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(vp.x(scene.center), vp.y(0), scene.radius * vp.sx, 0, dmath.TAU);
    ctx.stroke();
    // The radius itself: from the center to the nearest singularity.
    const nearest = nearestSingularity(scene);
    if (nearest) {
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(vp.x(scene.center), vp.y(0));
      ctx.lineTo(vp.x(nearest.re), vp.y(nearest.im));
      ctx.stroke();
    }
  }
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 2;
  for (const s of scene.singularities) {
    const px = vp.x(s.re);
    const py = vp.y(s.im);
    ctx.beginPath();
    ctx.moveTo(px - 4.5, py - 4.5);
    ctx.lineTo(px + 4.5, py + 4.5);
    ctx.moveTo(px - 4.5, py + 4.5);
    ctx.lineTo(px + 4.5, py - 4.5);
    ctx.stroke();
    // Real singularities are labeled below their cross, off the radius drawn along the axis; imaginary ones to the right.
    const label = { color: theme.ink, font: `italic 12px ${theme.fontSans}`, halo: theme.surface, haloWidth: 3 };
    if (s.im === 0) drawLabel(ctx, singularityLabel(s), px, py + 8, { ...label, align: "center", baseline: "top" });
    else drawLabel(ctx, singularityLabel(s), px + 8, py, { ...label, baseline: "middle" });
  }
  ctx.restore();
  drawMarker(ctx, vp.x(scene.center), vp.y(0), "filled", { color: theme.ink, surface: theme.surface, r: 3.5 });
}

export function nearestSingularity(scene: TaylorScene): Singularity | null {
  let best: Singularity | null = null;
  let d = Infinity;
  for (const s of scene.singularities) {
    const e = Math.sqrt((s.re - scene.center) * (s.re - scene.center) + s.im * s.im);
    if (e < d) {
      d = e;
      best = s;
    }
  }
  return best;
}

/** Width of one character of 12 px sans text, estimated from its length: canvas text is never measured. */
const CHAR = 0.6 * 12;
const LINE = 16;

/**
 * Words broken into lines of at most `max` characters (a longer word gets a line of its own). Line breaks
 * follow from the text's length alone, so every engine breaks the same way.
 */
export function wrapWords(textToWrap: string, max: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of textToWrap.split(" ")) {
    if (line && line.length + 1 + word.length > max) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawNote(ctx: Ctx2D, r: Rect, run: TaylorRun, view: View, theme: Theme): void {
  const scene = run.scene;
  const font = `12px ${theme.fontSans}`;
  const max = Math.max(8, Math.floor(r.width / CHAR));
  const nearest = nearestSingularity(scene);
  let y = r.y + 14;
  const lines = (t: string) => {
    for (const line of wrapWords(t, max)) {
      drawLabel(ctx, line, r.x, y, { color: theme.ink, font });
      y += LINE;
    }
  };
  if (!nearest) {
    lines(text(view, "entire"));
    return;
  }
  const distance = (s: Singularity) => Math.sqrt((s.re - scene.center) * (s.re - scene.center) + s.im * s.im);
  const others = scene.singularities.filter((s) => s !== nearest && Math.abs(distance(s) - scene.radius) < 1e-12);
  const where = others.length === 1 && nearest.im !== 0 ? "±i" : singularityLabel(nearest);
  lines(`${text(view, "nearest")}: ${where}`);
  drawLabel(ctx, `R = ${formatFixed(scene.radius, 2, view.number.decimal)}`, r.x, y + 4, { color: theme.ink, font: `13px ${theme.fontMono}` });
}

function drawReadout(ctx: Ctx2D, width: number, run: TaylorRun, s: number, view: View, theme: Theme): void {
  const scene = run.scene;
  const mono = `13px ${theme.fontMono}`;
  const d = view.number.decimal;
  drawLabel(ctx, formatClock(orderReading(s)), 12, 15, { color: theme.ink, font: mono, baseline: "middle" });
  drawLabel(ctx, `a = ${formatFixed(scene.center, 2, d)}`, 12, 29, { color: theme.muted, font: mono, baseline: "middle" });
  drawLabel(ctx, `f(x) = ${text(view, `fn_${scene.fn}`)}`, width - 12, 15, { color: theme.ink, font: `13px ${theme.fontSans}`, align: "right", baseline: "middle" });
  const r = Number.isFinite(scene.radius) ? formatFixed(scene.radius, 2, d) : "∞";
  drawLabel(ctx, `R = ${r}`, width - 12, 29, { color: theme.muted, font: mono, align: "right", baseline: "middle" });
}

export function draw(ctx: Ctx2D, run: TaylorRun, k: number, view: View, theme: Theme): void {
  const lay = layout(view.width, view.height);
  const s = shownOrder(run, k);
  ctx.save();
  ctx.fillStyle = theme.surface;
  ctx.fillRect(0, 0, view.width, view.height);
  drawReadout(ctx, view.width, run, s, view, theme);
  drawMain(ctx, lay.main, run, s, view, theme);
  drawLegend(ctx, lay.legend, theme);
  drawError(ctx, lay.error, run, s, view, theme);
  drawPlane(ctx, lay.plane, run, view, theme);
  drawNote(ctx, lay.note, run, view, theme);
  ctx.restore();
}
