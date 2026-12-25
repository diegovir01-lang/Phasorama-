import {
  clockAxisLabel,
  createViewport,
  dmath,
  drawAxes,
  drawLabel,
  drawMarker,
  formatClock,
  formatFixed,
  frameTime,
  insetRect,
  markerFor,
  timeClock,
  type Ctx2D,
  type Rect,
  type Run,
  type Theme,
  type View,
  type Viewport,
} from "@phasorama/sim-core";
import { wrapAngle, type PendulumParams, type PendulumScene } from "./model";

type PendulumRun = Run<PendulumParams, PendulumScene>;

/** The clock: time in seconds, as the lessons measure it. */
export const clock = timeClock<PendulumParams, PendulumScene>(2, "s");

export interface PendulumLayout {
  landscape: boolean;
  /** The swinging pendulum. */
  pendulum: Rect;
  /** One row for the line-style legend (exact vs small-angle), two fixed columns. */
  legend: Rect;
  /** Kinetic, potential and total energy of the first trajectory. */
  bars: Rect;
  /** θ(t). */
  angle: Rect;
  /** Phase plane (θ, ω). */
  phase: Rect;
}

const READOUT = 34;
const GAP = 14;
const LEGEND = 16;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * Portrait (the page player, 9:16 videos): pendulum and energy bars on top, θ(t) below, phase plane at the
 * bottom. Landscape (16:9): pendulum and bars on the left, θ(t) and the phase plane stacked on the right.
 */
export function layout(width: number, height: number): PendulumLayout {
  const body = insetRect({ x: 0, y: 0, width, height }, { top: READOUT, right: 12, bottom: 12, left: 12 });
  const { x, y, width: W, height: H } = body;
  if (width > 1.25 * height) {
    const leftW = Math.round(0.42 * W);
    const barsW = clamp(Math.round(0.22 * leftW), 56, 110);
    const topH = H - LEGEND - 8;
    const angleH = Math.round(0.4 * H);
    const rx = x + leftW + GAP;
    const rw = W - leftW - GAP;
    return {
      landscape: true,
      pendulum: { x, y, width: leftW - barsW - GAP, height: topH },
      legend: { x, y: y + H - LEGEND, width: leftW, height: LEGEND },
      bars: { x: x + leftW - barsW, y, width: barsW, height: topH },
      angle: { x: rx, y, width: rw, height: angleH },
      phase: { x: rx, y: y + angleH + GAP, width: rw, height: H - angleH - GAP },
    };
  }
  const rowA = Math.round(0.36 * H);
  const rowB = Math.round(0.22 * H);
  const barsW = clamp(Math.round(0.24 * W), 64, 120);
  const legendY = y + rowA + 8;
  const angleY = legendY + LEGEND + 10;
  const phaseY = angleY + rowB + GAP;
  return {
    landscape: false,
    pendulum: { x, y, width: W - barsW - GAP, height: rowA },
    legend: { x, y: legendY, width: W, height: LEGEND },
    bars: { x: x + W - barsW, y, width: barsW, height: rowA },
    angle: { x, y: angleY, width: W, height: rowB },
    phase: { x, y: phaseY, width: W, height: y + H - phaseY },
  };
}

function clipTo(ctx: Ctx2D, r: Rect): void {
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.width, r.height);
  ctx.clip();
}

/**
 * Strokes frames from..to of one angle component, wrapped into [−π, π]. Where the pendulum goes over the top
 * the line runs out through one edge and back in through the other (the caller clips), instead of jumping
 * across the plot.
 */
function strokeWrapped(
  ctx: Ctx2D,
  tl: Float64Array,
  dim: number,
  c: number,
  to: number,
  px: (f: number, theta: number) => number,
  py: (f: number, theta: number) => number,
): void {
  ctx.beginPath();
  let w = wrapAngle(tl[c]!);
  ctx.moveTo(px(0, w), py(0, w));
  for (let f = 1; f <= to; f++) {
    const d = tl[f * dim + c]! - tl[(f - 1) * dim + c]!;
    let we = w + d;
    if (Math.abs(d) >= Math.PI) {
      // More than half a turn in one frame: no line can show it honestly, so restart at the new angle.
      we = wrapAngle(tl[f * dim + c]!);
      ctx.moveTo(px(f, we), py(f, we));
    } else {
      ctx.lineTo(px(f, we), py(f, we));
      if (we > Math.PI || we < -Math.PI) {
        const s = we > Math.PI ? -dmath.TAU : dmath.TAU;
        ctx.moveTo(px(f - 1, w + s), py(f - 1, w + s));
        we += s;
        ctx.lineTo(px(f, we), py(f, we));
      }
    }
    w = we;
  }
  ctx.stroke();
}

function strokePlain(ctx: Ctx2D, tl: Float64Array, dim: number, c: number, to: number, px: (f: number) => number, py: (v: number) => number): void {
  ctx.beginPath();
  ctx.moveTo(px(0), py(tl[c]!));
  for (let f = 1; f <= to; f++) ctx.lineTo(px(f), py(tl[f * dim + c]!));
  ctx.stroke();
}

function drawPendulum(ctx: Ctx2D, r: Rect, run: PendulumRun, k: number, theme: Theme, twin: boolean): void {
  const cx = r.x + r.width / 2;
  const cy = r.y + r.height / 2;
  const bob = clamp(0.045 * Math.min(r.width, r.height), 6, 14);
  const R = 0.5 * Math.min(r.width, r.height) - bob - 4;

  ctx.save();
  // The circle the bob can reach: over the top is part of the story.
  ctx.strokeStyle = theme.grid;
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 5]);
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, dmath.TAU);
  ctx.stroke();
  ctx.setLineDash([]);

  const dim = run.dim;
  if (twin) {
    for (let i = 0; i < run.timeline.length; i++) {
      const th = run.timeline[i]![k * dim + 2]!;
      const bx = cx + R * dmath.sin(th);
      const by = cy + R * dmath.cos(th);
      const color = theme.series[i % 3]!;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.setLineDash([]);
      drawMarker(ctx, bx, by, "hollow", { color, surface: theme.surface, r: bob, width: 2 });
    }
  }
  for (let i = 0; i < run.timeline.length; i++) {
    const th = run.timeline[i]![k * dim]!;
    const bx = cx + R * dmath.sin(th);
    const by = cy + R * dmath.cos(th);
    ctx.strokeStyle = theme.ink;
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(bx, by);
    ctx.stroke();
    drawMarker(ctx, bx, by, "filled", { color: theme.series[i % 3]!, surface: theme.surface, r: bob });
  }
  ctx.fillStyle = theme.ink;
  ctx.beginPath();
  ctx.arc(cx, cy, 3.5, 0, dmath.TAU);
  ctx.fill();
  ctx.restore();
}

/**
 * Line style only (color stays the trajectory's identity). Two fixed columns, so placement never depends on
 * the width of the translated labels; each label has half the row, about 150 units in the page player.
 */
function drawLegend(ctx: Ctx2D, r: Rect, view: View, theme: Theme): void {
  const items: [string, number[], number][] = [
    [view.text["exact"] ?? "exact", [], 2.5],
    [view.text["smallAngle"] ?? "small-angle", [5, 4], 1.5],
  ];
  const y = r.y + r.height / 2;
  ctx.save();
  items.forEach(([label, dash, width], j) => {
    const x = r.x + (j * r.width) / 2;
    ctx.strokeStyle = theme.ink;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(x + 2, y);
    ctx.lineTo(x + 22, y);
    ctx.stroke();
    ctx.setLineDash([]);
    drawLabel(ctx, label, x + 28, y, { color: theme.ink, font: `12px ${theme.fontSans}`, baseline: "middle" });
  });
  ctx.restore();
}

function drawEnergyBars(ctx: Ctx2D, r: Rect, run: PendulumRun, k: number, view: View, theme: Theme): void {
  const { g, L } = run.config.params;
  const E0 = run.scene.motions[0]?.energy ?? 0;
  const th = run.timeline[0]![k * run.dim]!;
  const om = run.timeline[0]![k * run.dim + 1]!;
  const K = 0.5 * L * L * om * om;
  const U = g * L * (1 - dmath.cos(th));
  const bars: [string, number, string, number][] = [
    [view.text["kinetic"] ?? "K", K, theme.series[0], 1],
    [view.text["potential"] ?? "U", U, theme.series[0], 0.45],
    [view.text["total"] ?? "E", K + U, theme.muted, 1],
  ];
  const labelH = 20;
  const h = Math.min(r.height - labelH - 8, 220);
  const bottom = r.y + 8 + (r.height - labelH - 8 - h) / 2 + h;
  const bw = Math.min(20, (r.width - 16) / 3);
  const gap = (r.width - 3 * bw) / 4;

  ctx.save();
  bars.forEach(([label, value, color, alpha], i) => {
    const x = r.x + gap + i * (bw + gap);
    // Full height is the starting energy: damping visibly drains the E bar, while without it E stays full.
    const fh = E0 > 0 ? clamp(value / E0, 0, 1) * h : 0;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(x, bottom - fh, bw, fh);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = theme.muted;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, bottom - h, bw, h);
    drawLabel(ctx, label, x + bw / 2, bottom + 6, { color: theme.ink, font: `italic 13px ${theme.fontSans}`, align: "center", baseline: "top" });
  });
  ctx.restore();
}

function drawAngle(ctx: Ctx2D, r: Rect, run: PendulumRun, k: number, view: View, theme: Theme, twin: boolean): void {
  const plot = insetRect(r, { left: 30 });
  const vp = createViewport(run.scene.angleWindow, plot);
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: clockAxisLabel(clock(run, k, view)), yLabel: "θ (rad)", xSpacing: 70, ySpacing: 36, fontSize: 11 });
  const tx = (f: number) => vp.x(frameTime(run.config, f));
  ctx.save();
  clipTo(ctx, plot);
  ctx.lineJoin = "round";
  for (let i = 0; i < run.timeline.length; i++) {
    const tl = run.timeline[i]!;
    ctx.strokeStyle = theme.series[i % 3]!;
    if (twin) {
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      strokePlain(ctx, tl, run.dim, 2, k, tx, (v) => vp.y(v));
      ctx.setLineDash([]);
    }
    ctx.lineWidth = 2;
    strokeWrapped(ctx, tl, run.dim, 0, k, tx, (_f, th) => vp.y(th));
  }
  ctx.restore();
  for (let i = 0; i < run.timeline.length; i++) {
    const th = wrapAngle(run.timeline[i]![k * run.dim]!);
    drawMarker(ctx, tx(k), vp.y(th), "filled", { color: theme.series[i % 3]!, surface: theme.surface, r: 4 });
  }
}

function drawContours(ctx: Ctx2D, vp: Viewport, run: PendulumRun, theme: Theme): void {
  for (const c of run.scene.contours) {
    const sep = c.kind === "separatrix";
    ctx.strokeStyle = sep ? theme.muted : theme.field;
    ctx.lineWidth = sep ? 1.5 : 1;
    ctx.setLineDash(sep ? [6, 4] : []);
    ctx.beginPath();
    for (const line of c.lines) {
      ctx.moveTo(vp.x(line[0]!), vp.y(line[1]!));
      for (let j = 2; j < line.length; j += 2) ctx.lineTo(vp.x(line[j]!), vp.y(line[j + 1]!));
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

function drawPhase(ctx: Ctx2D, r: Rect, run: PendulumRun, k: number, view: View, theme: Theme): void {
  const vp = createViewport(run.scene.phaseWindow, r);
  if (view.layers?.["contours"] !== false) {
    ctx.save();
    clipTo(ctx, r);
    drawContours(ctx, vp, run, theme);
    ctx.restore();
  }
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "θ (rad)", yLabel: "ω (rad/s)", xSpacing: 70, ySpacing: 40, fontSize: 11 });

  ctx.save();
  clipTo(ctx, r);
  ctx.lineJoin = "round";
  for (let i = 0; i < run.timeline.length; i++) {
    const tl = run.timeline[i]!;
    ctx.strokeStyle = theme.series[i % 3]!;
    ctx.lineWidth = 2;
    strokeWrapped(ctx, tl, run.dim, 0, k, (_f, th) => vp.x(th), (f) => vp.y(tl[f * run.dim + 1]!));
  }
  ctx.restore();

  for (const eq of run.scene.equilibria) {
    drawMarker(ctx, vp.x(eq.theta), vp.y(0), markerFor(eq.classification), { color: theme.ink, surface: theme.surface });
  }
  for (let i = 0; i < run.timeline.length; i++) {
    const tl = run.timeline[i]!;
    const x = vp.x(wrapAngle(tl[k * run.dim]!));
    const y = vp.y(tl[k * run.dim + 1]!);
    drawMarker(ctx, x, y, "filled", { color: theme.series[i % 3]!, surface: theme.surface, r: 4.5 });
  }
}

/**
 * One frame: the pendulum (with its small-angle twin dashed), energy bars, θ(t) and the phase plane with the
 * undamped energy contours and the separatrix. Layers: `smallAngle` and `contours` (both default on).
 * Text keys: `exact`, `smallAngle`, `kinetic`, `potential`, `total`.
 */
export function draw(ctx: Ctx2D, run: PendulumRun, k: number, view: View, theme: Theme): void {
  const lay = layout(view.width, view.height);
  const twin = view.layers?.["smallAngle"] !== false;
  const decimal = view.number.decimal;

  ctx.save();
  ctx.fillStyle = theme.surface;
  ctx.fillRect(0, 0, view.width, view.height);

  drawPendulum(ctx, lay.pendulum, run, k, theme, twin);
  if (twin) drawLegend(ctx, lay.legend, view, theme);
  drawEnergyBars(ctx, lay.bars, run, k, view, theme);
  drawAngle(ctx, lay.angle, run, k, view, theme, twin);
  drawPhase(ctx, lay.phase, run, k, view, theme);

  // Readout: time and angle on the left; periods on the right (the exact one only for an undamped swing).
  const mono = { color: theme.ink, font: `12px ${theme.fontMono}`, baseline: "top" as const };
  const deg = (wrapAngle(run.timeline[0]![k * run.dim]!) * 180) / Math.PI;
  drawLabel(ctx, formatClock(clock(run, k, view)), 16, 4, mono);
  drawLabel(ctx, `θ = ${formatFixed(deg, 0, decimal)}°`, 16, 18, mono);
  const right = view.width - 16;
  const motion = run.scene.motions[0];
  if (run.config.params.gamma === 0 && motion?.kind === "swing") {
    drawLabel(ctx, `T = ${formatFixed(motion.period, 2, decimal)} s`, right, 4, { ...mono, align: "right" });
  }
  drawLabel(ctx, `2π√(L/g) = ${formatFixed(run.scene.smallAnglePeriod, 2, decimal)} s`, right, 18, { ...mono, color: theme.muted, align: "right" });
  ctx.restore();
}
