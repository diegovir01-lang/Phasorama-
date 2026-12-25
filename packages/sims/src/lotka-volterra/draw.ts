import {
  clockAxisLabel,
  createViewport,
  drawAxes,
  drawField,
  drawLabel,
  drawMarker,
  drawTrail,
  formatClock,
  formatFixed,
  frameTime,
  headOf,
  insetRect,
  markerFor,
  planar,
  sampleField,
  type ClockReading,
  type Ctx2D,
  type Rect,
  type Run,
  type Theme,
  type View,
  type Viewport,
} from "@phasorama/sim-core";
import { netRates, vectorField, type LvParams, type LvScene } from "./model";

type LvRun = Run<LvParams, LvScene>;

/** The clock: time in years, the unit the laboratory states. */
export function clock(run: LvRun, k: number, view: Pick<View, "number" | "text">): ClockReading {
  return { symbol: "t", value: formatFixed(frameTime(run.config, k), 1, view.number.decimal), unit: view.text["years"] ?? "years" };
}

export interface LvLayout {
  /** The phase plane: prey x across, predators y up, every trajectory. */
  phase: Rect;
  /** x(t) and y(t) of the first trajectory; null when the `series` layer is off. */
  series: Rect | null;
}

const GAP = 14;

/**
 * Landscape (the lesson players on a wide screen) puts the plane on the left and the populations against time on
 * the right; portrait (a phone) puts the plane on top and the time plot below. Without the time plot the plane
 * fills the canvas below the readout strip.
 */
export function layout(width: number, height: number, series: boolean): LvLayout {
  const body = insetRect({ x: 0, y: 0, width, height }, { top: 34, right: 12, bottom: 12, left: 12 });
  if (!series) return { phase: body, series: null };
  const { x, y, width: W, height: H } = body;
  if (width > 1.25 * height) {
    const phaseW = Math.round(0.5 * W);
    return {
      phase: { x, y, width: phaseW, height: H },
      series: { x: x + phaseW + GAP, y, width: W - phaseW - GAP, height: H },
    };
  }
  const rowA = Math.round(0.58 * H);
  return {
    phase: { x, y, width: W, height: rowA },
    series: { x, y: y + rowA + GAP, width: W, height: H - rowA - GAP },
  };
}

const inside = (r: Rect, px: number, py: number) => px >= r.x && px <= r.x + r.width && py >= r.y && py <= r.y + r.height;

/**
 * The nullclines inside the window, dashed: where x' = 0 away from the axis (y = (α(1 − x/K) − f)/β, a level line
 * with unlimited growth) and where y' = 0 away from the axis (the vertical line x = (γ + f)/δ). The axes x = 0 and
 * y = 0 are nullclines too; they are drawn as axes.
 */
function drawNullclines(ctx: Ctx2D, vp: Viewport, p: LvParams, theme: Theme): void {
  const { a, c } = netRates(p);
  const w = vp.window;
  const crowd = p.growth === "logistic" ? p.alpha / p.capacity : 0;
  ctx.save();
  ctx.beginPath();
  ctx.rect(vp.rect.x, vp.rect.y, vp.rect.width, vp.rect.height);
  ctx.clip();
  ctx.strokeStyle = theme.muted;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 5]);
  // Prey nullcline: y = (a − crowd·x)/β, a straight line.
  ctx.beginPath();
  ctx.moveTo(vp.x(w.x0), vp.y((a - crowd * w.x0) / p.beta));
  ctx.lineTo(vp.x(w.x1), vp.y((a - crowd * w.x1) / p.beta));
  ctx.stroke();
  // Predator nullcline: x = c/δ.
  const xs = c / p.delta;
  ctx.beginPath();
  ctx.moveTo(vp.x(xs), vp.y(w.y0));
  ctx.lineTo(vp.x(xs), vp.y(w.y1));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

/** x(t) solid and y(t) dashed for the first trajectory up to frame k, each named at its current value. */
function drawSeries(ctx: Ctx2D, r: Rect, run: LvRun, k: number, view: View, theme: Theme): void {
  const plot = insetRect(r, { left: 30, bottom: 19, right: 16 });
  const t0 = frameTime(run.config, 0);
  const t1 = frameTime(run.config, run.config.frames);
  const w = view.window ?? run.scene.window;
  const top = Math.max(w.x1, w.y1);
  const vp = createViewport({ x0: t0, x1: t1 > t0 ? t1 : t0 + 1, y0: 0, y1: top }, plot);
  drawAxes(ctx, vp, theme, {
    number: view.number,
    xLabel: clockAxisLabel(clock(run, k, view)),
    yLabel: "x, y",
    xSpacing: 60,
    ySpacing: Math.min(34, plot.height / 3),
    fontSize: 11,
    edges: true,
  });
  const tl = run.timeline[0];
  if (!tl) return;
  const color = theme.series[0];
  ctx.save();
  ctx.beginPath();
  ctx.rect(plot.x, plot.y, plot.width, plot.height);
  ctx.clip();
  ctx.lineJoin = "round";
  ctx.lineWidth = 1.75;
  ctx.strokeStyle = color;
  for (const comp of [0, 1] as const) {
    ctx.setLineDash(comp === 0 ? [] : [6, 4]);
    ctx.beginPath();
    let pen = false;
    for (let f = 0; f <= k; f++) {
      const v = tl[2 * f + comp]!;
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
  ctx.setLineDash([]);
  ctx.restore();

  const tk = vp.x(frameTime(run.config, k));
  const font = `12px ${theme.fontMono}`;
  for (const comp of [0, 1] as const) {
    const py = vp.y(tl[2 * k + comp]!);
    if (!inside(plot, tk, py)) continue;
    drawMarker(ctx, tk, py, comp === 0 ? "filled" : "hollow", { color, surface: theme.surface, r: 4 });
    drawLabel(ctx, comp === 0 ? "x" : "y", tk + 7, py, { color: theme.ink, font, baseline: "middle", halo: theme.surface });
  }
}

/**
 * One frame: direction field, the two nullclines, axes, every trajectory up to frame k, the equilibria (each
 * marker's shape says stable, unstable or neither), the current positions, a t readout, and the first trajectory's
 * populations against time beside the plane. Layers: `field`, `nullclines`, `series` (all default on).
 */
export function draw(ctx: Ctx2D, run: LvRun, k: number, view: View, theme: Theme): void {
  const p = run.config.params;
  const window = view.window ?? run.scene.window;
  const lay = layout(view.width, view.height, view.layers?.["series"] !== false);
  const rect = insetRect(lay.phase, { left: 6, bottom: 4 });
  // Prey and predators are counted in different units: each axis gets its own scale.
  const vp = createViewport(window, rect);

  ctx.save();
  ctx.fillStyle = theme.surface;
  ctx.fillRect(0, 0, view.width, view.height);

  if (view.layers?.["field"] !== false) {
    const nx = Math.max(6, Math.min(26, Math.round(rect.width / 26)));
    const ny = Math.max(6, Math.min(26, Math.round(rect.height / 26)));
    drawField(ctx, vp, sampleField(vectorField(p), vp.window, nx, ny), { color: theme.field });
  }
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "x", yLabel: "y" });
  if (view.layers?.["nullclines"] !== false) drawNullclines(ctx, vp, p, theme);

  const map = planar(vp);
  for (let i = 0; i < run.timeline.length; i++) {
    drawTrail(ctx, run, i, k, map, { color: theme.series[i % 3]!, width: 2 });
  }
  for (const eq of run.scene.equilibria) {
    const px = vp.x(eq.x);
    const py = vp.y(eq.y);
    if (inside(rect, px, py)) drawMarker(ctx, px, py, markerFor(eq.classification), { color: theme.ink, surface: theme.surface });
  }
  for (let i = 0; i < run.timeline.length; i++) {
    const head = headOf(run, i, k, map);
    if (head) drawMarker(ctx, head[0], head[1], "filled", { color: theme.series[i % 3]!, surface: theme.surface, r: 4.5 });
  }
  if (lay.series) drawSeries(ctx, lay.series, run, k, view, theme);

  const readout = formatClock(clock(run, k, view));
  drawLabel(ctx, readout, lay.phase.x + 4, 11, { color: theme.ink, font: `13px ${theme.fontMono}`, baseline: "top" });
  ctx.restore();
}
