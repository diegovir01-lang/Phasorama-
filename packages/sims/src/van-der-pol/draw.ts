import {
  clockAxisLabel,
  createViewport,
  drawAxes,
  drawField,
  drawLabel,
  drawMarker,
  drawTrail,
  formatFixed,
  frameTime,
  headOf,
  insetRect,
  markerFor,
  planar,
  sampleField,
  timeClock,
  type Ctx2D,
  type Rect,
  type Run,
  type Theme,
  type View,
  type Window2D,
} from "@phasorama/sim-core";
import { vectorField, type VdpParams, type VdpScene } from "./model";

type VdpRun = Run<VdpParams, VdpScene>;

/** The clock: time in the units that make the natural angular frequency 1 (the laboratory says so), so no unit. */
export const clock = timeClock<VdpParams, VdpScene>(2);

export interface VdpLayout {
  /** The phase plane (x, y = dx/dt), every trajectory. */
  phase: Rect;
  /** x(t) of every trajectory; null when the `series` layer is off. */
  series: Rect | null;
}

const GAP = 14;

/**
 * Without the time series (the home page's hero) the phase plane fills the canvas below the readout strip, as it
 * always has. With it: landscape (the lesson players on a wide screen) puts the plane on the left, as wide as its
 * equal-scale window needs, and x(t) on the right; portrait (a phone) puts the plane on top and x(t) below.
 */
export function layout(width: number, height: number, window: Window2D, series: boolean): VdpLayout {
  // The top strip holds the readout, so it never collides with tick labels or trajectories.
  const body = insetRect({ x: 0, y: 0, width, height }, { top: 34, right: 12, bottom: 12, left: 12 });
  if (!series) return { phase: body, series: null };
  const { x, y, width: W, height: H } = body;
  if (width > 1.25 * height) {
    const wanted = (H * (window.x1 - window.x0)) / (window.y1 - window.y0);
    const phaseW = Math.round(Math.max(0.42 * W, Math.min(0.6 * W, wanted)));
    return {
      phase: { x, y, width: phaseW, height: H },
      series: { x: x + phaseW + GAP, y, width: W - phaseW - GAP, height: H },
    };
  }
  const rowA = Math.round(0.6 * H);
  return {
    phase: { x, y, width: W, height: rowA },
    series: { x, y: y + rowA + GAP, width: W, height: H - rowA - GAP },
  };
}

const inside = (r: Rect, px: number, py: number) => px >= r.x && px <= r.x + r.width && py >= r.y && py <= r.y + r.height;

/** x(t) of every trajectory up to frame k, in the colors of the phase plane, with the current values marked. */
function drawSeries(ctx: Ctx2D, r: Rect, run: VdpRun, k: number, view: View, theme: Theme): void {
  const plot = insetRect(r, { left: 30, bottom: 19 });
  const t0 = frameTime(run.config, 0);
  const t1 = frameTime(run.config, run.config.frames);
  const w = view.window ?? run.scene.window;
  const vp = createViewport({ x0: t0, x1: t1 > t0 ? t1 : t0 + 1, y0: w.x0, y1: w.x1 }, plot);
  drawAxes(ctx, vp, theme, {
    number: view.number,
    xLabel: clockAxisLabel(clock(run, k, view)),
    yLabel: "x",
    xSpacing: 60,
    ySpacing: Math.min(34, plot.height / 3),
    fontSize: 11,
    edges: true,
  });

  ctx.save();
  ctx.beginPath();
  ctx.rect(plot.x, plot.y, plot.width, plot.height);
  ctx.clip();
  ctx.lineJoin = "round";
  ctx.lineWidth = 1.75;
  for (let i = 0; i < run.timeline.length; i++) {
    const tl = run.timeline[i]!;
    ctx.strokeStyle = theme.series[i % 3]!;
    ctx.beginPath();
    let pen = false;
    for (let f = 0; f <= k; f++) {
      const v = tl[2 * f]!;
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
  ctx.restore();

  const tk = vp.x(frameTime(run.config, k));
  for (let i = 0; i < run.timeline.length; i++) {
    const py = vp.y(run.timeline[i]![2 * k]!);
    if (inside(plot, tk, py)) drawMarker(ctx, tk, py, "filled", { color: theme.series[i % 3]!, surface: theme.surface, r: 4 });
  }
}

/**
 * One frame: direction field, axes, every trajectory up to frame k, the equilibrium (its marker shape says
 * stable or not), the current positions, a μ / t readout, and x(t) of every trajectory beside the plane.
 * Layers: `field`, `series` (both default on; with `series` off the frame is the plane alone).
 */
export function draw(ctx: Ctx2D, run: VdpRun, k: number, view: View, theme: Theme): void {
  const { mu } = run.config.params;
  const window = view.window ?? run.scene.window;
  const lay = layout(view.width, view.height, window, view.layers?.["series"] !== false);
  const rect = lay.phase;
  // x and y = dx/dt share units in this nondimensional system: equal scales keep circles round.
  const vp = createViewport(window, rect, "equal");
  const decimal = view.number.decimal;

  ctx.save();
  ctx.fillStyle = theme.surface;
  ctx.fillRect(0, 0, view.width, view.height);

  if (view.layers?.["field"] !== false) {
    const nx = Math.max(6, Math.min(30, Math.round(rect.width / 24)));
    const ny = Math.max(6, Math.min(30, Math.round(rect.height / 24)));
    drawField(ctx, vp, sampleField(vectorField(mu), vp.window, nx, ny), { color: theme.field });
  }
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "x", yLabel: "y" });

  const map = planar(vp);
  for (let i = 0; i < run.timeline.length; i++) {
    drawTrail(ctx, run, i, k, map, { color: theme.series[i % 3]!, width: 2 });
  }
  const eq = run.scene.equilibrium;
  drawMarker(ctx, vp.x(eq.x), vp.y(eq.y), markerFor(eq.classification), { color: theme.ink, surface: theme.surface });
  for (let i = 0; i < run.timeline.length; i++) {
    const head = headOf(run, i, k, map);
    if (head) drawMarker(ctx, head[0], head[1], "filled", { color: theme.series[i % 3]!, surface: theme.surface, r: 4.5 });
  }
  if (lay.series) drawSeries(ctx, lay.series, run, k, view, theme);

  const readout = `μ = ${formatFixed(mu, 2, decimal)}   t = ${formatFixed(frameTime(run.config, k), 1, decimal)}`;
  drawLabel(ctx, readout, rect.x + 4, 11, { color: theme.ink, font: `13px ${theme.fontMono}`, baseline: "top" });
  ctx.restore();
}
