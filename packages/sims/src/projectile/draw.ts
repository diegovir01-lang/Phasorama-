import {
  createViewport,
  drawArrow,
  drawAxes,
  drawLabel,
  drawMarker,
  formatClock,
  formatFixed,
  insetRect,
  timeClock,
  type Ctx2D,
  type Rect,
  type Run,
  type Theme,
  type View,
  type Viewport,
} from "@phasorama/sim-core";
import { exact, type ProjectileParams, type ProjectileScene } from "./model";

type ProjectileRun = Run<ProjectileParams, ProjectileScene>;

const seconds = timeClock<ProjectileParams, ProjectileScene>(2, "s");

/** The clock: time in seconds, to the hundredth, stopped at the run's last frame, where the ball lands. */
export const clock: typeof seconds = (run, k, view) => seconds(run, Math.max(0, Math.min(k, run.frameCount - 1)), view);

/** The legend's text keys for each law (flat: the host's message keys cannot hold dots), and their English fallbacks. */
const LAW_KEY = { none: "noAir", linear: "linearDrag", quadratic: "quadraticDrag" } as const;
const LAW_FALLBACK = { none: "no air", linear: "drag ∝ v", quadratic: "drag ∝ v²" } as const;

/** The ghost positions of the `strobe` layer, every 10 frames: every 0.2 s. */
export const STROBE_EVERY = 10;

const DASH_VACUUM = [6, 4];

export interface ProjectileLayout {
  /** The flight, x across and y up at the same scale. */
  flight: Rect;
  /** Range against launch angle; null when the `range` layer is off. */
  range: Rect | null;
}

const GAP = 12;

/** The flight across the top; the range against angle below it, about a third of the height, when that layer is on. */
export function layout(width: number, height: number, range: boolean): ProjectileLayout {
  const body = insetRect({ x: 0, y: 0, width, height }, { top: 34, right: 12, bottom: 8, left: 12 });
  const { x, y, width: W, height: H } = body;
  if (!range) return { flight: body, range: null };
  const rangeH = Math.round(Math.max(96, Math.min(0.36 * H, 170)));
  return { flight: { x, y, width: W, height: H - rangeH - GAP }, range: { x, y: y + H - rangeH, width: W, height: rangeH } };
}

const text = (view: View, key: string, fallback: string) => view.text[key] ?? fallback;

/** The fastest the ball goes in the run: at the launch or, falling from a height, at the landing. */
function topSpeed(run: ProjectileRun): number {
  const tl = run.timeline[0]!;
  let top2 = 0;
  for (let k = 0; k < run.frameCount; k++) {
    const vx = tl[k * run.dim + 2]!;
    const vy = tl[k * run.dim + 3]!;
    top2 = Math.max(top2, vx * vx + vy * vy);
  }
  return Math.sqrt(top2);
}

/** Velocity arrows, in pixels per m/s: one scale for the whole run, the run's top speed a fifth of the plot's smaller side. */
export function arrowScale(plot: Rect, run: ProjectileRun): number {
  return (0.2 * Math.min(plot.width, plot.height)) / Math.max(topSpeed(run), 1e-9);
}

/**
 * The window of the flight: from the launch to past the landing, from just below the ground to above the top, at one
 * scale for both axes so that angles are true, the launch at the left. With the `vacuum` layer on it also holds the
 * flight without air; with the `vectors` layer on it leaves room right of and below the landing for the arrows there.
 * The strip below the ground always holds the range's label.
 */
export function flightWindow(run: ProjectileRun, plot: Rect, vacuumShown: boolean, vectorsShown = false): { x0: number; x1: number; y0: number; y1: number } {
  const s = run.scene;
  const f = s.flight;
  const tl = run.timeline[0]!;
  const last = (run.frameCount - 1) * run.dim;
  let X = f.landed ? f.range : tl[last]!;
  let Y = Math.max(f.apexHeight, run.config.params.height);
  if (!f.landed) for (let k = 0; k < run.frameCount; k++) Y = Math.max(Y, tl[k * run.dim + 1]!);
  if (vacuumShown) {
    X = Math.max(X, s.vacuum.range);
    Y = Math.max(Y, s.vacuum.apexHeight);
  }
  X = Math.max(X, 0.25 * Y, 1);
  Y = Math.max(Y, 0.05 * X, 1);
  const scale = vectorsShown ? arrowScale(plot, run) : 0;
  const right = Math.max(0, tl[last + 2]!) * scale + 8;
  const below = Math.max(Math.max(0, -tl[last + 3]!) * scale + 4, 18);
  const unit = Math.max((1.06 * X) / Math.max(plot.width - right, 0.5 * plot.width), (1.1 * Y) / Math.max(plot.height - below, 0.5 * plot.height));
  const x0 = -0.03 * X;
  const y0 = -below * unit;
  return { x0, x1: x0 + unit * plot.width, y0, y1: y0 + unit * plot.height };
}

/** The flight without air from the same launch, dashed, from the launch to the ground. */
function drawVacuum(ctx: Ctx2D, vp: Viewport, run: ProjectileRun, theme: Theme): void {
  const p = { ...run.config.params, law: "none" as const };
  const T = run.scene.vacuum.time;
  const n = Math.max(40, Math.ceil(vp.rect.width / 3));
  ctx.save();
  ctx.strokeStyle = theme.muted;
  ctx.lineWidth = 1.5;
  ctx.setLineDash(DASH_VACUUM);
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const u = exact(p, (T * i) / n);
    const y = i === n ? 0 : u[1];
    if (i === 0) ctx.moveTo(vp.x(u[0]), vp.y(y));
    else ctx.lineTo(vp.x(u[0]), vp.y(y));
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * The ball at frame k with its path so far. Layers: `vacuum`, the same launch without air (dashed gray; with no air,
 * the parabola the ball is about to follow); `strobe`, where the ball was every 0.2 s, with a tick on the ground under
 * each; `vectors`, its velocity at frame k (ink) and the velocity's two parts, across (orange) and up (magenta).
 */
function drawFlight(ctx: Ctx2D, r: Rect, run: ProjectileRun, k: number, view: View, theme: Theme): void {
  const plot = insetRect(r, { left: 38, bottom: 19, right: 6, top: 4 });
  const layers = view.layers ?? {};
  const vacuumShown = layers["vacuum"] !== false;
  const vectorsShown = layers["vectors"] !== false;
  const vp = createViewport(flightWindow(run, plot, vacuumShown, vectorsShown), plot);
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "x", yLabel: "y", xSpacing: 70, ySpacing: 44, fontSize: 11, edges: true });
  const p = run.config.params;
  const s = run.scene;
  const tl = run.timeline[0]!;
  const d = run.dim;
  const font = `11px ${theme.fontSans}`;
  const last = run.frameCount - 1;
  const kk = Math.max(0, Math.min(k, last));

  // The ground, and the launch height as a post.
  ctx.save();
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(plot.x, vp.y(0));
  ctx.lineTo(plot.x + plot.width, vp.y(0));
  ctx.stroke();
  if (p.height > 0) {
    ctx.strokeStyle = theme.muted;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(vp.x(0), vp.y(0));
    ctx.lineTo(vp.x(0), vp.y(p.height));
    ctx.stroke();
  }
  ctx.restore();

  if (vacuumShown) drawVacuum(ctx, vp, run, theme);

  // The path so far.
  ctx.save();
  ctx.strokeStyle = theme.series[0];
  ctx.lineWidth = 2.25;
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let j = 0; j <= kk; j++) {
    if (j === 0) ctx.moveTo(vp.x(tl[0]!), vp.y(tl[1]!));
    else ctx.lineTo(vp.x(tl[j * d]!), vp.y(tl[j * d + 1]!));
  }
  ctx.stroke();
  ctx.restore();

  if (layers["strobe"] !== false) {
    for (let j = STROBE_EVERY; j <= kk && j < last; j += STROBE_EVERY) {
      const gx = vp.x(tl[j * d]!);
      drawMarker(ctx, gx, vp.y(tl[j * d + 1]!), "hollow", { color: theme.series[0], surface: theme.surface, r: 3.5 });
      ctx.save();
      ctx.strokeStyle = theme.series[0];
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(gx, vp.y(0) - 5);
      ctx.lineTo(gx, vp.y(0) + 1);
      ctx.stroke();
      ctx.restore();
    }
  }

  const bx = vp.x(tl[kk * d]!);
  const by = vp.y(tl[kk * d + 1]!);
  if (vectorsShown) {
    const vx = tl[kk * d + 2]!;
    const vy = tl[kk * d + 3]!;
    const scale = arrowScale(plot, run);
    drawArrow(ctx, bx, by, bx + vx * scale, by, { color: theme.series[1], width: 2 });
    drawArrow(ctx, bx, by, bx, by - vy * scale, { color: theme.series[2], width: 2 });
    drawArrow(ctx, bx, by, bx + vx * scale, by - vy * scale, { color: theme.ink, width: 1.5 });
  }
  drawMarker(ctx, bx, by, "filled", { color: theme.series[0], surface: theme.surface, r: 5 });

  if (kk === last && s.flight.landed && s.flight.range > 0) {
    const label = `R = ${formatFixed(s.flight.range, 2, view.number.decimal)} m`;
    // Below the ground, left of the landing, clear of the path, the last strobe dot and the arrows.
    const left = bx - plot.x > 84;
    drawLabel(ctx, label, left ? bx - 9 : bx + 9, vp.y(0) + 4, { color: theme.ink, font, align: left ? "right" : "left", baseline: "top", halo: theme.surface });
  }

  // Legend in the band above the plot, opposite the clock: the path, and the flight without air when air is on.
  const right = plot.x + plot.width;
  const rows: [string, number[] | null, string][] = [[theme.series[0], null, text(view, LAW_KEY[p.law], LAW_FALLBACK[p.law])]];
  if (vacuumShown && p.law !== "none") rows.push([theme.muted, DASH_VACUUM, text(view, "vacuum", "without air")]);
  rows.forEach(([color, dash, label], i) => {
    const y = 9 + 14 * i;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = dash ? 1.5 : 2.25;
    ctx.setLineDash(dash ?? []);
    ctx.beginPath();
    ctx.moveTo(right - 18, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    ctx.restore();
    drawLabel(ctx, label, right - 24, y, { color: theme.ink, font, baseline: "middle", align: "right" });
  });
}

/**
 * Range against launch angle for the run's speed, height and gravity: with the run's air (blue) and without it
 * (dashed gray), the run's angle as a dot on each, and the best angle as a dotted line.
 */
function drawRange(ctx: Ctx2D, r: Rect, run: ProjectileRun, view: View, theme: Theme): void {
  const font = `11px ${theme.fontSans}`;
  const plot = insetRect(r, { left: 38, bottom: 19, right: 6, top: 18 });
  const s = run.scene;
  const p = run.config.params;
  const air = p.law !== "none";
  let top = 0;
  for (const v of s.curve.ranges) top = Math.max(top, v);
  if (air) for (const v of s.curve.vacuum) top = Math.max(top, v);
  top = Math.max(top, 1);
  const vp = createViewport({ x0: 0, x1: 90, y0: 0, y1: 1.15 * top }, plot);
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "θ", yLabel: "R", xSpacing: 48, ySpacing: 34, fontSize: 11, edges: true });
  drawLabel(ctx, text(view, "rangeTitle", "range R (m) against launch angle θ (°)"), r.x, r.y + 6, { color: theme.ink, font, baseline: "middle" });

  const line = (values: readonly number[], color: string, dash: number[], width: number) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    s.curve.angles.forEach((a, i) => {
      if (i === 0) ctx.moveTo(vp.x(a), vp.y(values[i]!));
      else ctx.lineTo(vp.x(a), vp.y(values[i]!));
    });
    ctx.stroke();
    ctx.restore();
  };
  if (air) line(s.curve.vacuum, theme.muted, DASH_VACUUM, 1.5);
  line(s.curve.ranges, theme.series[0], [], 2);

  // The best angle.
  const bx = vp.x(s.best.angle);
  ctx.save();
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 1;
  ctx.setLineDash([1.5, 3]);
  ctx.beginPath();
  ctx.moveTo(bx, vp.y(0));
  ctx.lineTo(bx, vp.y(s.best.range));
  ctx.stroke();
  ctx.restore();
  const best = `θ* = ${formatFixed(s.best.angle, 1, view.number.decimal)}°`;
  drawLabel(ctx, best, bx, vp.y(s.best.range) - 6, { color: theme.ink, font, align: bx > plot.x + plot.width - 50 ? "right" : bx < plot.x + 50 ? "left" : "center", baseline: "bottom", halo: theme.surface });

  // The run's angle.
  if (air) drawMarker(ctx, vp.x(p.angle), vp.y(s.vacuum.range), "hollow", { color: theme.muted, surface: theme.surface, r: 4 });
  const R = s.flight.landed ? s.flight.range : NaN;
  if (Number.isFinite(R)) drawMarker(ctx, vp.x(p.angle), vp.y(R), "filled", { color: theme.series[0], surface: theme.surface, r: 4.5 });
}

export function draw(ctx: Ctx2D, run: ProjectileRun, k: number, view: View, theme: Theme): void {
  const lay = layout(view.width, view.height, view.layers?.["range"] !== false);
  ctx.save();
  ctx.fillStyle = theme.surface;
  ctx.fillRect(0, 0, view.width, view.height);
  drawFlight(ctx, lay.flight, run, k, view, theme);
  if (lay.range) drawRange(ctx, lay.range, run, view, theme);
  drawLabel(ctx, formatClock(clock(run, k, view)), lay.flight.x + 4, 11, { color: theme.ink, font: `13px ${theme.fontMono}`, baseline: "top" });
  ctx.restore();
}
