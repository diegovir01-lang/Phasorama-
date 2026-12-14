import {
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
  type Ctx2D,
  type Run,
  type Theme,
  type View,
} from "@phasorama/sim-core";
import { vectorField, type VdpParams, type VdpScene } from "./model";

/**
 * One frame: direction field, axes, every trajectory up to frame k, the equilibrium (its marker shape says
 * stable or not), the current positions, and a μ / t readout. Layers: `field` (default on).
 */
export function draw(ctx: Ctx2D, run: Run<VdpParams, VdpScene>, k: number, view: View, theme: Theme): void {
  const { mu } = run.config.params;
  // The top strip holds the readout, so it never collides with tick labels or trajectories.
  const rect = insetRect({ x: 0, y: 0, width: view.width, height: view.height }, { top: 34, right: 12, bottom: 12, left: 12 });
  // x and y = dx/dt share units in this nondimensional system: equal scales keep circles round.
  const vp = createViewport(view.window ?? run.scene.window, rect, "equal");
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

  const readout = `μ = ${formatFixed(mu, 2, decimal)}   t = ${formatFixed(frameTime(run.config, k), 1, decimal)}`;
  drawLabel(ctx, readout, rect.x + 4, 11, { color: theme.ink, font: `13px ${theme.fontMono}`, baseline: "top" });
  ctx.restore();
}
