import {
  clockAxisLabel,
  createProjection,
  createViewport,
  dmath,
  drawAxes,
  drawLabel,
  drawMarker,
  formatClock,
  formatFixed,
  formatScientific,
  frameTime,
  insetRect,
  markerFor,
  timeClock,
  type Camera,
  type Ctx2D,
  type Projection,
  type Rect,
  type Run,
  type Theme,
  type View,
} from "@phasorama/sim-core";
import { separationAt, type LorenzParams, type LorenzScene } from "./model";

type LorenzRun = Run<LorenzParams, LorenzScene>;

/** The clock: time in the model's time units, as the lessons count it (the equations are dimensionless). */
export const clock = timeClock<LorenzParams, LorenzScene>(2);

export interface LorenzLayout {
  landscape: boolean;
  /** The trajectories in 3D. */
  space: Rect;
  /** One row for the legend (start A, start B), two fixed columns. */
  legend: Rect;
  /** x(t) for both starts. */
  series: Rect;
  /** log₁₀|δ(t)|, the distance between the starts. */
  separation: Rect;
}

const READOUT = 34;
const GAP = 14;
const LEGEND = 16;

/** The view the 3D panel opens and ends on: looking along +y, x to the right and z up, slightly from above. */
export const DEFAULT_CAMERA: Camera = { yaw: 0, pitch: 0.25, zoom: 1 };
/** How far the camera swings to each side while the run plays, rad. */
const SWING = 0.9;

/**
 * Portrait (the page player, 9:16 videos): 3D view on top, then x(t) and the separation. Landscape (16:9):
 * 3D view on the left, x(t) and the separation stacked on the right.
 */
export function layout(width: number, height: number): LorenzLayout {
  const body = insetRect({ x: 0, y: 0, width, height }, { top: READOUT, right: 12, bottom: 12, left: 12 });
  const { x, y, width: W, height: H } = body;
  if (width > 1.25 * height) {
    const leftW = Math.round(0.56 * W);
    const rx = x + leftW + GAP;
    const rw = W - leftW - GAP;
    const seriesH = Math.round((H - GAP) / 2);
    return {
      landscape: true,
      space: { x, y, width: leftW, height: H - LEGEND - 8 },
      legend: { x, y: y + H - LEGEND, width: leftW, height: LEGEND },
      series: { x: rx, y, width: rw, height: seriesH },
      separation: { x: rx, y: y + seriesH + GAP, width: rw, height: H - seriesH - GAP },
    };
  }
  const rowA = Math.round(0.46 * H);
  const legendY = y + rowA + 8;
  const seriesY = legendY + LEGEND + 10;
  const seriesH = Math.round(0.22 * H);
  const sepY = seriesY + seriesH + GAP;
  return {
    landscape: false,
    space: { x, y, width: W, height: rowA },
    legend: { x, y: legendY, width: W, height: LEGEND },
    series: { x, y: seriesY, width: W, height: seriesH },
    separation: { x, y: sepY, width: W, height: y + H - sepY },
  };
}

interface Bounds {
  center: [number, number, number];
  /** Largest distance of any state from `center` (at least 1): the 3D view fits this sphere at any angle. */
  radius: number;
  /** Largest |x| of either start. */
  xMax: number;
  /** Smallest and largest finite log₁₀|δ| over the run. */
  logLo: number;
  logHi: number;
}

/** Over the whole run, not up to frame k, so the views stay still while the run plays. */
function boundsOf(run: LorenzRun): Bounds {
  const tl = run.timeline[0]!;
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  let xMax = 0;
  let logLo = Infinity;
  let logHi = -Infinity;
  for (let k = 0; k < run.frameCount; k++) {
    for (let o = 0; o < 6; o += 3) {
      for (let c = 0; c < 3; c++) {
        const v = tl[k * 6 + o + c]!;
        if (!Number.isFinite(v)) continue;
        lo[c] = Math.min(lo[c]!, v);
        hi[c] = Math.max(hi[c]!, v);
      }
      const x = tl[k * 6 + o]!;
      if (Number.isFinite(x)) xMax = Math.max(xMax, Math.abs(x));
    }
    const d = separationAt(tl, k);
    if (d > 0 && Number.isFinite(d)) {
      const l = dmath.log10(d);
      logLo = Math.min(logLo, l);
      logHi = Math.max(logHi, l);
    }
  }
  // The equilibria belong to the picture even when the run stays far from them (the origin, below a run that
  // settles on C+), so they count toward the frame; switching their layer off does not rezoom the view.
  for (const eq of run.scene.equilibria) {
    for (let c = 0; c < 3; c++) {
      lo[c] = Math.min(lo[c]!, eq.point[c]!);
      hi[c] = Math.max(hi[c]!, eq.point[c]!);
    }
  }
  const center: [number, number, number] = [0, 1, 2].map((c) => (Number.isFinite(lo[c]!) ? (lo[c]! + hi[c]!) / 2 : 0)) as [number, number, number];
  let r2 = 0;
  for (let k = 0; k < run.frameCount; k++) {
    for (let o = 0; o < 6; o += 3) {
      const dx = tl[k * 6 + o]! - center[0];
      const dy = tl[k * 6 + o + 1]! - center[1];
      const dz = tl[k * 6 + o + 2]! - center[2];
      const q = dx * dx + dy * dy + dz * dz;
      if (Number.isFinite(q)) r2 = Math.max(r2, q);
    }
  }
  if (!Number.isFinite(logLo)) {
    logLo = -16;
    logHi = 0;
  }
  return { center, radius: Math.max(1, Math.sqrt(r2)), xMax: Math.max(1, xMax), logLo: Math.max(-30, logLo), logHi };
}

/**
 * Drawing units per world unit that fit every state into `r` at every angle the camera takes during the run
 * (sampled across its swing), so the view fills the panel without zooming as it turns.
 */
const MARGIN = 16;

/**
 * A window from lo to hi that leaves `top` drawing units free above the data, where the y-axis name sits, and
 * `bottom` below it, so the curve runs through neither the name nor the axis.
 */
function padded(lo: number, hi: number, height: number, top: number, bottom: number): [number, number] {
  const free = height - top - bottom;
  if (!(free > 0) || !(hi > lo)) return [lo, hi];
  const unit = (hi - lo) / free;
  return [lo - bottom * unit, hi + top * unit];
}

function fitScale(run: LorenzRun, b: Bounds, base: Camera, rotate: boolean, r: Rect): number {
  const yaws = rotate ? [-1, -0.5, 0, 0.5, 1].map((s) => base.yaw + s * SWING) : [base.yaw];
  const tl = run.timeline[0]!;
  const pt = [0, 0, 0];
  let hw = 0;
  let hh = 0;
  for (const yaw of yaws) {
    const p = createProjection({ yaw, pitch: base.pitch, zoom: 1 }, { center: b.center, scale: 1, origin: [0, 0] });
    for (let k = 0; k < run.frameCount; k += 2) {
      for (let o = 0; o < 6; o += 3) {
        p.project(tl[k * 6 + o]!, tl[k * 6 + o + 1]!, tl[k * 6 + o + 2]!, pt);
        if (Number.isFinite(pt[0]!)) hw = Math.max(hw, Math.abs(pt[0]!));
        if (Number.isFinite(pt[1]!)) hh = Math.max(hh, Math.abs(pt[1]!));
      }
    }
    for (const eq of run.scene.equilibria) {
      p.project(eq.point[0], eq.point[1], eq.point[2], pt);
      hw = Math.max(hw, Math.abs(pt[0]!));
      hh = Math.max(hh, Math.abs(pt[1]!));
    }
  }
  // MARGIN leaves room for a marker and its label at the edge of the panel.
  const fit = 0.95 * Math.min(Math.max(1, r.width / 2 - MARGIN) / Math.max(hw, 1e-9), Math.max(1, r.height / 2 - MARGIN) / Math.max(hh, 1e-9));
  // A run that barely moves (a start at an equilibrium) would otherwise be magnified without limit: one world
  // unit never spans more than about half the panel.
  return Math.min(fit, 0.46 * Math.min(r.width, r.height));
}

function clipTo(ctx: Ctx2D, r: Rect): void {
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.width, r.height);
  ctx.clip();
}

/** The camera at frame k: it swings out and back once over the run, so the first and last frames match. */
export function cameraAt(run: LorenzRun, k: number, view: View): Camera {
  const base = view.camera ?? DEFAULT_CAMERA;
  if (view.layers?.["rotate"] === false || run.config.frames === 0) return base;
  return { ...base, yaw: base.yaw + SWING * dmath.sin((dmath.TAU * k) / run.config.frames) };
}

function strokePath(ctx: Ctx2D, p: Projection, tl: Float64Array, o: number, to: number, color: string, alpha: number): void {
  const pt = [0, 0, 0];
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  let pen = false;
  for (let f = 0; f <= to; f++) {
    p.project(tl[f * 6 + o]!, tl[f * 6 + o + 1]!, tl[f * 6 + o + 2]!, pt);
    if (!Number.isFinite(pt[0]!) || !Number.isFinite(pt[1]!)) {
      pen = false;
      continue;
    }
    if (pen) ctx.lineTo(pt[0]!, pt[1]!);
    else ctx.moveTo(pt[0]!, pt[1]!);
    pen = true;
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawSpace(ctx: Ctx2D, r: Rect, run: LorenzRun, k: number, view: View, theme: Theme, b: Bounds, twin: boolean): void {
  const camera = cameraAt(run, k, view);
  const p = createProjection(camera, {
    center: b.center,
    scale: fitScale(run, b, view.camera ?? DEFAULT_CAMERA, view.layers?.["rotate"] !== false, r),
    origin: [r.x + r.width / 2, r.y + r.height / 2],
  });
  const tl = run.timeline[0]!;

  ctx.save();
  clipTo(ctx, r);
  ctx.lineJoin = "round";
  ctx.lineWidth = 1.25;
  if (twin) strokePath(ctx, p, tl, 3, k, theme.series[1], 0.9);
  strokePath(ctx, p, tl, 0, k, theme.series[0], 1);

  if (view.layers?.["equilibria"] !== false) {
    const pt = [0, 0, 0];
    const labels: Record<string, string> = { origin: "O", cPlus: "C+", cMinus: "C−" };
    for (const eq of run.scene.equilibria) {
      p.project(...eq.point, pt);
      drawMarker(ctx, pt[0]!, pt[1]!, markerFor(eq.classification), { color: theme.ink, surface: theme.surface, r: 4.5 });
      drawLabel(ctx, labels[eq.id]!, pt[0]! + 9, pt[1]! - 7, { color: theme.ink, font: `italic 12px ${theme.fontSans}`, halo: theme.surface, haloWidth: 3 });
    }
  }
  const head = [0, 0, 0];
  if (twin) {
    p.project(tl[k * 6 + 3]!, tl[k * 6 + 4]!, tl[k * 6 + 5]!, head);
    drawMarker(ctx, head[0]!, head[1]!, "hollow", { color: theme.series[1], surface: theme.surface, r: 7 });
  }
  p.project(tl[k * 6]!, tl[k * 6 + 1]!, tl[k * 6 + 2]!, head);
  drawMarker(ctx, head[0]!, head[1]!, "filled", { color: theme.series[0], surface: theme.surface, r: 4.5 });
  ctx.restore();

  // Axis directions, so the rotation reads as a rotation.
  const axes = createProjection(camera, { center: [0, 0, 0], scale: 22, origin: [r.x + 30, r.y + r.height - 26] });
  const tip = [0, 0, 0];
  ctx.save();
  ctx.strokeStyle = theme.muted;
  ctx.lineWidth = 1.25;
  (["x", "y", "z"] as const).forEach((name, i) => {
    axes.project(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0, tip);
    ctx.beginPath();
    ctx.moveTo(r.x + 30, r.y + r.height - 26);
    ctx.lineTo(tip[0]!, tip[1]!);
    ctx.stroke();
    const lx = tip[0]! + (tip[0]! - (r.x + 30)) * 0.35;
    const ly = tip[1]! + (tip[1]! - (r.y + r.height - 26)) * 0.35;
    drawLabel(ctx, name, lx, ly, { color: theme.muted, font: `italic 12px ${theme.fontSans}`, align: "center", baseline: "middle" });
  });
  ctx.restore();
}

function drawLegend(ctx: Ctx2D, r: Rect, view: View, theme: Theme): void {
  const entries: [string, string][] = [
    [view.text["startA"] ?? "A", theme.series[0]],
    [view.text["startB"] ?? "B", theme.series[1]],
  ];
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

function drawSeries(ctx: Ctx2D, r: Rect, run: LorenzRun, k: number, view: View, theme: Theme, b: Bounds, twin: boolean): void {
  const plot = insetRect(r, { left: 30, bottom: 19 });
  const t0 = frameTime(run.config, 0);
  const t1 = frameTime(run.config, run.config.frames);
  const [ylo, yhi] = padded(-b.xMax, b.xMax, plot.height, 20, 10);
  // On a phone the panel is about 60 units tall: spacing ticks a third of it apart keeps at least two labels.
  const vp = createViewport({ x0: t0, x1: t1 > t0 ? t1 : t0 + 1, y0: ylo, y1: yhi }, plot);
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: clockAxisLabel(clock(run, k, view)), yLabel: "x", xSpacing: 70, ySpacing: Math.min(34, plot.height / 3), fontSize: 11, edges: true });
  const tl = run.timeline[0]!;
  ctx.save();
  clipTo(ctx, plot);
  ctx.lineJoin = "round";
  ctx.lineWidth = 1.5;
  for (const [o, color, on] of [
    [3, theme.series[1], twin],
    [0, theme.series[0], true],
  ] as const) {
    if (!on) continue;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(vp.x(t0), vp.y(tl[o]!));
    for (let f = 1; f <= k; f++) ctx.lineTo(vp.x(frameTime(run.config, f)), vp.y(tl[f * 6 + o]!));
    ctx.stroke();
  }
  ctx.restore();
  const tk = vp.x(frameTime(run.config, k));
  if (twin) drawMarker(ctx, tk, vp.y(tl[k * 6 + 3]!), "hollow", { color: theme.series[1], surface: theme.surface, r: 6 });
  drawMarker(ctx, tk, vp.y(tl[k * 6]!), "filled", { color: theme.series[0], surface: theme.surface, r: 4 });
}

function drawSeparation(ctx: Ctx2D, r: Rect, run: LorenzRun, k: number, view: View, theme: Theme, b: Bounds): void {
  const plot = insetRect(r, { left: 30, bottom: 19 });
  const t0 = frameTime(run.config, 0);
  const t1 = frameTime(run.config, run.config.frames);
  const mid = (b.logLo + b.logHi) / 2;
  const half = Math.max(1, (b.logHi - b.logLo) / 2);
  const [y0, y1] = padded(mid - half, mid + half, plot.height, 20, 10);
  const vp = createViewport({ x0: t0, x1: t1 > t0 ? t1 : t0 + 1, y0, y1 }, plot);
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: clockAxisLabel(clock(run, k, view)), yLabel: "log₁₀|δ|", xSpacing: 70, ySpacing: Math.min(30, plot.height / 3), fontSize: 11, edges: true });
  const tl = run.timeline[0]!;
  ctx.save();
  clipTo(ctx, plot);
  ctx.lineJoin = "round";
  ctx.lineWidth = 1.75;
  ctx.strokeStyle = theme.ink;
  ctx.beginPath();
  let pen = false;
  for (let f = 0; f <= k; f++) {
    const d = separationAt(tl, f);
    // δ = 0 (both starts rounded to the same state) has no logarithm: the line breaks.
    if (!(d > 0) || !Number.isFinite(d)) {
      pen = false;
      continue;
    }
    const px = vp.x(frameTime(run.config, f));
    const py = vp.y(dmath.log10(d));
    if (pen) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
    pen = true;
  }
  ctx.stroke();
  ctx.restore();
  const d = separationAt(tl, k);
  if (d > 0 && Number.isFinite(d)) drawMarker(ctx, vp.x(frameTime(run.config, k)), vp.y(dmath.log10(d)), "filled", { color: theme.ink, surface: theme.surface, r: 4 });
}

/** |δ| for the readout: fixed when it is visible at plot scale, scientific when it is tiny. */
export function formatSeparation(d: number, decimal: View["number"]["decimal"]): string {
  if (d === 0) return "0";
  return d >= 0.01 ? formatFixed(d, 2, decimal) : formatScientific(d, 1, decimal);
}

/**
 * One frame: the two starts in 3D (with the equilibria), x(t), and log₁₀ of the distance between them.
 * Layers: `twin` (start B), `equilibria`, `rotate` (the camera swings out and back over the run); all default
 * on. `view.camera` replaces the default camera. Text keys: `startA`, `startB`.
 */
export function draw(ctx: Ctx2D, run: LorenzRun, k: number, view: View, theme: Theme): void {
  const lay = layout(view.width, view.height);
  const twin = view.layers?.["twin"] !== false;
  const decimal = view.number.decimal;
  const b = boundsOf(run);

  ctx.save();
  ctx.fillStyle = theme.surface;
  ctx.fillRect(0, 0, view.width, view.height);

  drawSpace(ctx, lay.space, run, k, view, theme, b, twin);
  if (twin) drawLegend(ctx, lay.legend, view, theme);
  drawSeries(ctx, lay.series, run, k, view, theme, b, twin);
  drawSeparation(ctx, lay.separation, run, k, view, theme, b);

  const mono = { color: theme.ink, font: `12px ${theme.fontMono}`, baseline: "top" as const };
  drawLabel(ctx, formatClock(clock(run, k, view)), 16, 4, mono);
  drawLabel(ctx, `|δ| = ${formatSeparation(separationAt(run.timeline[0]!, k), decimal)}`, 16, 18, mono);
  const right = view.width - 16;
  drawLabel(ctx, `ρ = ${formatFixed(run.config.params.rho, 2, decimal)}`, right, 4, { ...mono, align: "right" });
  const hopf = run.scene.rhoHopf;
  drawLabel(ctx, `Hopf: ρ = ${Number.isFinite(hopf) ? formatFixed(hopf, 2, decimal) : "∞"}`, right, 18, { ...mono, color: theme.muted, align: "right" });
  ctx.restore();
}
