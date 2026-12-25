import {
  clockAxisLabel,
  createViewport,
  dmath,
  drawArrow,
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
import { energies, envelopeAt, steady, type CoupledParams, type CoupledScene } from "./model";

type CoupledRun = Run<CoupledParams, CoupledScene>;

/** The clock: time in seconds, as the lessons measure it. */
export const clock = timeClock<CoupledParams, CoupledScene>(1, "s");

export interface CoupledLayout {
  /** The two masses between their walls, with the energy bars at the end when that layer is on. */
  picture: Rect;
  /** x₁(t) and x₂(t). */
  time: Rect;
  /** The configuration plane (x₁, x₂) without a drive, the response curves with one; null when the `panel` layer is off. */
  side: Rect | null;
}

const GAP = 12;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * The masses run across the top. Below them, landscape (the lesson players on a wide screen) puts x(t) on the left and
 * the side panel on the right, as wide as it is tall up to 40% of the width; portrait (a phone) stacks x(t) above the
 * side panel. Without the panel, x(t) fills the space below the masses.
 */
export function layout(width: number, height: number, panel: boolean): CoupledLayout {
  const body = insetRect({ x: 0, y: 0, width, height }, { top: 34, right: 12, bottom: 12, left: 12 });
  const { x, y, width: W, height: H } = body;
  const landscape = width > 1.25 * height;
  const picH = Math.round(landscape ? clamp(0.26 * H, 46, 100) : clamp(0.18 * H, 50, 90));
  const picture: Rect = { x, y, width: W, height: picH };
  const top = y + picH + GAP;
  const rest = H - picH - GAP;
  if (!panel) return { picture, time: { x, y: top, width: W, height: rest }, side: null };
  if (landscape) {
    const sideW = Math.round(Math.min(0.4 * W, rest));
    return { picture, time: { x, y: top, width: W - sideW - GAP, height: rest }, side: { x: x + W - sideW, y: top, width: sideW, height: rest } };
  }
  const timeH = Math.round(0.52 * (rest - GAP));
  return { picture, time: { x, y: top, width: W, height: timeH }, side: { x, y: top + timeH + GAP, width: W, height: rest - timeH - GAP } };
}

const text = (view: View, key: string, fallback: string) => view.text[key] ?? fallback;

function clipTo(ctx: Ctx2D, r: Rect): void {
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.width, r.height);
  ctx.clip();
}

/** A spring from x0 to x1 at height y: straight leads at both ends and eight zigzags between. */
function spring(ctx: Ctx2D, x0: number, x1: number, y: number, amp: number): void {
  const lead = Math.min(5, Math.abs(x1 - x0) / 6);
  const a = x0 + lead;
  const b = x1 - lead;
  const n = 16;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(a, y);
  for (let i = 1; i < n; i++) ctx.lineTo(a + ((b - a) * i) / n, y + (i % 2 === 1 ? -amp : amp));
  ctx.lineTo(b, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
}

/** A wall: a vertical line with short hatches on the side away from the masses. */
function wall(ctx: Ctx2D, x: number, y0: number, y1: number, outward: number, theme: Theme): void {
  ctx.save();
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y0);
  ctx.lineTo(x, y1);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.strokeStyle = theme.muted;
  ctx.beginPath();
  for (let yy = y0 + 2; yy < y1; yy += 6) {
    ctx.moveTo(x, yy + 4);
    ctx.lineTo(x + outward * 5, yy);
  }
  ctx.stroke();
  ctx.restore();
}

/** Width of the energy bars at the end of the picture: three bars and their labels. */
const BARS = 64;

/**
 * The energy bars: mass 1 with its spring, mass 2 with its spring, and the coupling spring, at frame k, as fractions of
 * the most the run's total reaches. They share one scale, so energy flowing from one mass to the other shows as one bar
 * falling while the other rises.
 */
function drawBars(ctx: Ctx2D, r: Rect, run: CoupledRun, k: number, view: View, theme: Theme): void {
  const tl = run.timeline[0]!;
  const u = [tl[4 * k]!, tl[4 * k + 1]!, tl[4 * k + 2]!, tl[4 * k + 3]!];
  const e = energies(run.config.params, u);
  const max = run.scene.energyMax;
  const base = r.y + r.height - 15;
  const tall = Math.max(10, base - r.y - 4);
  const bw = 10;
  const step = 20;
  const x0 = r.x + r.width - 3 * step + (step - bw) / 2;
  ctx.save();
  ctx.strokeStyle = theme.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0 - 4, base - tall);
  ctx.lineTo(x0 + 2 * step + bw + 4, base - tall);
  ctx.moveTo(x0 - 4, base);
  ctx.lineTo(x0 + 2 * step + bw + 4, base);
  ctx.stroke();
  const items: [number, string, string][] = [
    [e.mass1, theme.series[0], "E₁"],
    [e.mass2, theme.series[1], "E₂"],
    [e.coupling, theme.series[2], text(view, "couplingShort", "U")],
  ];
  const font = `10px ${theme.fontMono}`;
  items.forEach(([v, color, label], i) => {
    const bx = x0 + i * step;
    const h = Number.isFinite(v) ? clamp(v / max, 0, 1) * tall : 0;
    ctx.fillStyle = color;
    if (h > 0) ctx.fillRect(bx, base - h, bw, h);
    drawLabel(ctx, label, bx + bw / 2, base + 3, { color: theme.ink, font, align: "center", baseline: "top" });
  });
  ctx.restore();
}

/**
 * The two masses between their walls at frame k, each shifted from its rest position (dotted ticks) by its x, on the
 * same scale for both and never far enough to touch. The coupling spring is in the third series color; a drive shows as
 * an arrow over mass 1, its length following F cos ωt.
 */
function drawPicture(ctx: Ctx2D, r: Rect, run: CoupledRun, k: number, view: View, theme: Theme): void {
  const bars = view.layers?.["energy"] !== false;
  if (bars) drawBars(ctx, { x: r.x + r.width - BARS, y: r.y, width: BARS, height: r.height }, run, k, view, theme);
  const area: Rect = bars ? { ...r, width: r.width - BARS - 10 } : r;
  const p = run.config.params;
  const tl = run.timeline[0]!;
  const x1 = tl[4 * k]!;
  const x2 = tl[4 * k + 2]!;
  const sx0 = area.x + 8;
  const sx1 = area.x + area.width - 8;
  const L = sx1 - sx0;
  const s = Math.round(Math.min(32, 0.5 * area.height, L / 7));
  const cy = area.y + area.height / 2 + 5;
  const floor = cy + s / 2 + 2;
  const c1 = sx0 + L / 3;
  const c2 = sx0 + (2 * L) / 3;
  const reach = Math.max(1, (0.9 * (L / 3 - s - 6)) / 2);
  const scale = reach / run.scene.timeWindow.y1;
  const p1 = c1 + scale * (Number.isFinite(x1) ? clamp(x1, -run.scene.timeWindow.y1, run.scene.timeWindow.y1) : 0);
  const p2 = c2 + scale * (Number.isFinite(x2) ? clamp(x2, -run.scene.timeWindow.y1, run.scene.timeWindow.y1) : 0);

  wall(ctx, sx0, cy - s / 2 - 6, floor, -1, theme);
  wall(ctx, sx1, cy - s / 2 - 6, floor, 1, theme);
  ctx.save();
  ctx.strokeStyle = theme.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(sx0, floor);
  ctx.lineTo(sx1, floor);
  ctx.stroke();
  ctx.strokeStyle = theme.muted;
  ctx.setLineDash([2, 2]);
  ctx.beginPath();
  for (const c of [c1, c2]) {
    ctx.moveTo(c, floor);
    ctx.lineTo(c, floor + 6);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  const amp = Math.max(2.5, 0.2 * s);
  ctx.lineJoin = "round";
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = theme.ink;
  spring(ctx, sx0, p1 - s / 2, cy, amp);
  spring(ctx, p2 + s / 2, sx1, cy, amp);
  ctx.lineWidth = 1.75;
  ctx.strokeStyle = theme.series[2];
  spring(ctx, p1 + s / 2, p2 - s / 2, cy, amp);

  const label = `bold 12px ${theme.fontSans}`;
  ([
    [p1, theme.series[0], "1"],
    [p2, theme.series[1], "2"],
  ] as const).forEach(([px, color, name]) => {
    ctx.fillStyle = color;
    ctx.fillRect(px - s / 2, cy - s / 2, s, s);
    drawLabel(ctx, name, px, cy + 0.5, { color: theme.surface, font: label, align: "center", baseline: "middle" });
  });
  ctx.restore();

  if (p.force > 0) {
    const push = dmath.cos(p.omega * frameTime(run.config, k));
    const len = 0.9 * s * push;
    const ay = cy - s / 2 - 6;
    if (Math.abs(len) > 2) drawArrow(ctx, p1, ay, p1 + len, ay, { color: theme.ink, width: 1.5, head: 6 });
  }
}

/** A polyline of one state component against time, frames 0 to k, broken where it is not finite. */
function series(ctx: Ctx2D, vp: Viewport, run: CoupledRun, tl: Float64Array, index: number, k: number): void {
  ctx.beginPath();
  let pen = false;
  for (let f = 0; f <= k; f++) {
    const v = tl[4 * f + index]!;
    if (!Number.isFinite(v)) {
      pen = false;
      continue;
    }
    const px = vp.x(frameTime(run.config, f));
    const py = vp.y(v);
    if (pen) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
    pen = true;
  }
  ctx.stroke();
}

/** A function of the horizontal coordinate, drawn across the viewport about every 1.5 drawing units. */
function curve(ctx: Ctx2D, vp: Viewport, g: (w: number) => number): void {
  const n = Math.max(40, Math.ceil(vp.rect.width / 1.5));
  const { x0, x1 } = vp.window;
  ctx.beginPath();
  let pen = false;
  for (let i = 0; i <= n; i++) {
    const w = x0 + ((x1 - x0) * i) / n;
    const v = g(w);
    if (!Number.isFinite(v)) {
      pen = false;
      continue;
    }
    const px = vp.x(w);
    const py = vp.y(v);
    if (pen) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
    pen = true;
  }
  ctx.stroke();
}

/** Two short colored lines with their names, in the top right corner of a plot. */
function legend(ctx: Ctx2D, plot: Rect, theme: Theme): void {
  const font = `11px ${theme.fontMono}`;
  const right = plot.x + plot.width - 4;
  const y = plot.y + 9;
  ([
    [right - 64, theme.series[0], "x₁"],
    [right - 26, theme.series[1], "x₂"],
  ] as const).forEach(([lx, color, name]) => {
    ctx.save();
    ctx.fillStyle = theme.surface;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(lx - 3, y - 8, 36, 16);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx, y);
    ctx.lineTo(lx + 12, y);
    ctx.stroke();
    ctx.restore();
    drawLabel(ctx, name, lx + 16, y, { color: theme.ink, font, baseline: "middle" });
  });
}

/** x₁(t) and x₂(t) up to frame k, with the free motion's envelope (dashed, `modes` layer) that bounds each. */
function drawTime(ctx: Ctx2D, r: Rect, run: CoupledRun, k: number, view: View, theme: Theme): void {
  const plot = insetRect(r, { left: 34, bottom: 19, right: 8 });
  const vp = createViewport(run.scene.timeWindow, plot);
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: clockAxisLabel(clock(run, k, view)), yLabel: "x", xSpacing: 60, ySpacing: Math.min(40, plot.height / 3), fontSize: 11, edges: true });
  const tl = run.timeline[0]!;
  ctx.save();
  clipTo(ctx, plot);
  ctx.lineJoin = "round";
  const env = run.scene.envelope;
  if (env && view.layers?.["modes"] !== false) {
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    for (const [i, color] of [
      [0, theme.series[0]],
      [1, theme.series[1]],
    ] as const) {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.7;
      curve(ctx, vp, (t) => envelopeAt(env, t)[i]);
      curve(ctx, vp, (t) => -envelopeAt(env, t)[i]);
    }
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
  }
  ctx.lineWidth = 1.75;
  ctx.strokeStyle = theme.series[0];
  series(ctx, vp, run, tl, 0, k);
  ctx.strokeStyle = theme.series[1];
  series(ctx, vp, run, tl, 2, k);
  ctx.restore();
  const tk = vp.x(frameTime(run.config, k));
  for (const [index, color] of [
    [0, theme.series[0]],
    [2, theme.series[1]],
  ] as const) {
    const v = tl[4 * k + index]!;
    if (!Number.isFinite(v)) continue;
    const py = vp.y(v);
    if (py >= plot.y && py <= plot.y + plot.height) drawMarker(ctx, tk, py, "filled", { color, surface: theme.surface, r: 4 });
  }
  legend(ctx, plot, theme);
}

/**
 * The configuration plane: x₁ across, x₂ up, on one scale, with the path of the point (x₁, x₂) up to frame k. The
 * `modes` layer draws the two modes' lines: x₂ = x₁ (mode 1, in step) and x₂ = −x₁ (mode 2, opposite). A start on one
 * of them stays on it.
 */
function drawPlane(ctx: Ctx2D, r: Rect, run: CoupledRun, k: number, view: View, theme: Theme): void {
  const inner = insetRect(r, { left: 30, bottom: 19, right: 6 });
  const side = Math.max(20, Math.min(inner.width, inner.height));
  const plot: Rect = { x: inner.x + (inner.width - side) / 2, y: inner.y + (inner.height - side) / 2, width: side, height: side };
  const X = run.scene.timeWindow.y1;
  const vp = createViewport({ x0: -X, x1: X, y0: -X, y1: X }, plot);
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "x₁", yLabel: "x₂", xSpacing: 48, ySpacing: 48, fontSize: 11, edges: true });
  const font = `11px ${theme.fontSans}`;
  ctx.save();
  clipTo(ctx, plot);
  if (view.layers?.["modes"] !== false) {
    ctx.strokeStyle = theme.muted;
    ctx.lineWidth = 1.25;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(vp.x(-X), vp.y(-X));
    ctx.lineTo(vp.x(X), vp.y(X));
    ctx.moveTo(vp.x(-X), vp.y(X));
    ctx.lineTo(vp.x(X), vp.y(-X));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const tl = run.timeline[0]!;
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 1.25;
  ctx.lineJoin = "round";
  ctx.beginPath();
  let pen = false;
  for (let f = 0; f <= k; f++) {
    const a = tl[4 * f]!;
    const b = tl[4 * f + 2]!;
    if (!Number.isFinite(a) || !Number.isFinite(b)) {
      pen = false;
      continue;
    }
    if (pen) ctx.lineTo(vp.x(a), vp.y(b));
    else ctx.moveTo(vp.x(a), vp.y(b));
    pen = true;
  }
  ctx.stroke();
  ctx.restore();
  if (view.layers?.["modes"] !== false) {
    const d = 0.86 * X;
    // Both on the right, one above the other, so they never meet the x₂ label at the top left.
    drawLabel(ctx, text(view, "mode1", "mode 1"), vp.x(d) - 6, vp.y(d), { color: theme.muted, font, align: "right", baseline: "middle", halo: theme.surface });
    drawLabel(ctx, text(view, "mode2", "mode 2"), vp.x(d) - 6, vp.y(-d), { color: theme.muted, font, align: "right", baseline: "middle", halo: theme.surface });
  }
  const a = tl[4 * k]!;
  const b = tl[4 * k + 2]!;
  if (Number.isFinite(a) && Number.isFinite(b)) drawMarker(ctx, vp.x(a), vp.y(b), "filled", { color: theme.ink, surface: theme.surface, r: 4 });
}

/**
 * The largest |x| of one mass over the last drive period up to frame k: how big its swing is so far. It climbs toward
 * the steady amplitude as the start is forgotten.
 */
export function swingSoFar(run: CoupledRun, k: number, mass: 0 | 1): number {
  const tl = run.timeline[0];
  if (!tl) return NaN;
  const h = run.config.dt * run.config.substeps;
  const back = Math.ceil(dmath.TAU / run.config.params.omega / h);
  let m = 0;
  for (let f = Math.max(0, k - back); f <= k; f++) {
    const v = Math.abs(tl[4 * f + 2 * mass]!);
    if (Number.isFinite(v)) m = Math.max(m, v);
  }
  return m;
}

/**
 * The response curves: each mass's steady amplitude against the drive's ω, mass 1 and mass 2 in their colors, with the
 * drive's ω dashed, the theory's amplitudes there (hollow) and the swings so far (filled). The `modes` layer marks the
 * modes' frequencies ω₁ and ω₂, dotted.
 */
function drawResponse(ctx: Ctx2D, r: Rect, run: CoupledRun, k: number, view: View, theme: Theme): void {
  const p = run.config.params;
  const plot = insetRect(r, { left: 34, bottom: 19, right: 8 });
  const vp = createViewport(run.scene.responseWindow, plot);
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "ω", yLabel: "A", xSpacing: 52, ySpacing: Math.min(40, plot.height / 3), fontSize: 11, edges: true });
  const font = `11px ${theme.fontMono}`;
  if (view.layers?.["modes"] !== false) {
    ctx.save();
    ctx.strokeStyle = theme.muted;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 3]);
    run.scene.modes.forEach((m, i) => {
      const x = vp.x(m.omega);
      if (x < plot.x || x > plot.x + plot.width) return;
      ctx.beginPath();
      ctx.moveTo(x, plot.y);
      ctx.lineTo(x, plot.y + plot.height);
      ctx.stroke();
      drawLabel(ctx, i === 0 ? "ω₁" : "ω₂", x + 3, plot.y + 2, { color: theme.muted, font, baseline: "top", halo: theme.surface });
    });
    ctx.setLineDash([]);
    ctx.restore();
  }
  ctx.save();
  clipTo(ctx, { ...plot, y: plot.y - 2, height: plot.height + 4 });
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.strokeStyle = theme.series[1];
  curve(ctx, vp, (w) => steady(p, w)?.[1].amplitude ?? NaN);
  ctx.strokeStyle = theme.series[0];
  curve(ctx, vp, (w) => steady(p, w)?.[0].amplitude ?? NaN);
  const xw = vp.x(p.omega);
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 1.25;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(xw, plot.y);
  ctx.lineTo(xw, plot.y + plot.height);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  const top = plot.y;
  const bottom = plot.y + plot.height;
  const sw = run.scene.steady;
  ([0, 1] as const).forEach((i) => {
    const so = swingSoFar(run, k, i);
    if (Number.isFinite(so)) drawMarker(ctx, xw, clamp(vp.y(so), top, bottom), "filled", { color: theme.series[i], surface: theme.surface, r: 4.5 });
  });
  if (sw) {
    for (const s of sw) {
      const ya = vp.y(s.amplitude);
      if (ya >= top) drawMarker(ctx, xw, ya, "hollow", { color: theme.ink, surface: theme.surface, r: 5 });
    }
  }
}

/**
 * One frame: the masses and springs (with the energy bars), x₁(t) and x₂(t), and beside them the configuration plane
 * or, with a drive, the response curves; a t readout above. Layers: `modes`, `energy`, `panel` (all default on).
 */
export function draw(ctx: Ctx2D, run: CoupledRun, k: number, view: View, theme: Theme): void {
  const lay = layout(view.width, view.height, view.layers?.["panel"] !== false);
  ctx.save();
  ctx.fillStyle = theme.surface;
  ctx.fillRect(0, 0, view.width, view.height);
  drawPicture(ctx, lay.picture, run, k, view, theme);
  drawTime(ctx, lay.time, run, k, view, theme);
  if (lay.side) {
    if (run.config.params.force > 0) drawResponse(ctx, lay.side, run, k, view, theme);
    else drawPlane(ctx, lay.side, run, k, view, theme);
  }
  drawLabel(ctx, formatClock(clock(run, k, view)), lay.picture.x + 4, 11, { color: theme.ink, font: `13px ${theme.fontMono}`, baseline: "top" });
  ctx.restore();
}
