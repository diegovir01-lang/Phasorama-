import {
  clockAxisLabel,
  createViewport,
  drawAxes,
  drawField,
  drawLabel,
  drawMarker,
  drawTrail,
  formatClock,
  frameTime,
  headOf,
  insetRect,
  planar,
  sampleField,
  timeClock,
  type Ctx2D,
  type Rect,
  type Run,
  type Theme,
  type View,
  type Viewport,
} from "@phasorama/sim-core";
import { fieldInTriangle, reproductionNumber, type SirParams, type SirScene } from "./model";

type SirRun = Run<SirParams, SirScene>;

/** The clock: time in days (d), the unit of the lessons' rates. */
export const clock = timeClock<SirParams, SirScene>(1, "d");

export interface SirLayout {
  /** The phase plane: susceptible s across, infectious i up, every start. */
  phase: Rect;
  /** s(t), i(t) and r(t) of the first start; null when the `series` layer is off. */
  series: Rect | null;
}

const GAP = 14;

/**
 * As the predator–prey laboratory: on a wide canvas the plane on the left and the three shares against time on
 * the right; on a phone the plane on top and the time plot below; without the time plot the plane fills it all.
 */
export function layout(width: number, height: number, series: boolean): SirLayout {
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
  const rowA = Math.round(0.55 * H);
  return {
    phase: { x, y, width: W, height: rowA },
    series: { x, y: y + rowA + GAP, width: W, height: H - rowA - GAP },
  };
}

const inside = (r: Rect, px: number, py: number) => px >= r.x && px <= r.x + r.width && py >= r.y && py <= r.y + r.height;

/**
 * The edge of the possible states, s + i = 1, as a thin line, and, dashed, the threshold s = 1/R₀ where every
 * trajectory reaches its highest i: to its right the infections grow, to its left they fall.
 */
function drawGuides(ctx: Ctx2D, vp: Viewport, p: SirParams, theme: Theme, threshold: boolean): void {
  const w = vp.window;
  ctx.save();
  ctx.beginPath();
  ctx.rect(vp.rect.x, vp.rect.y, vp.rect.width, vp.rect.height);
  ctx.clip();
  ctx.strokeStyle = theme.muted;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(vp.x(1 - w.y1), vp.y(w.y1));
  ctx.lineTo(vp.x(1), vp.y(0));
  ctx.stroke();
  const level = 1 / reproductionNumber(p);
  if (threshold && level < w.x1) {
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(vp.x(level), vp.y(w.y0));
    ctx.lineTo(vp.x(level), vp.y(w.y1));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
  if (threshold && level < w.x1) {
    drawLabel(ctx, "1/R₀", vp.x(level) + 5, vp.rect.y + 4, { color: theme.ink, font: `12px ${theme.fontMono}`, baseline: "top", halo: theme.surface });
  }
}

const DASH: Record<0 | 1 | 2, number[]> = { 0: [], 1: [7, 4], 2: [2, 4] };
const NAME = ["s", "i", "r"] as const;

/** s(t) solid, i(t) dashed and r(t) dotted for the first start, up to frame k, each named at its current value. */
function drawSeries(ctx: Ctx2D, r: Rect, run: SirRun, k: number, view: View, theme: Theme): void {
  const plot = insetRect(r, { left: 30, bottom: 19, right: 16 });
  const t0 = frameTime(run.config, 0);
  const t1 = frameTime(run.config, run.config.frames);
  const vp = createViewport({ x0: t0, x1: t1 > t0 ? t1 : t0 + 1, y0: 0, y1: 1 }, plot);
  drawAxes(ctx, vp, theme, {
    number: view.number,
    xLabel: clockAxisLabel(clock(run, k, view)),
    yLabel: "s, i, r",
    xSpacing: 60,
    ySpacing: Math.min(34, plot.height / 3),
    fontSize: 11,
    edges: true,
  });
  const tl = run.timeline[0];
  if (!tl) return;
  const color = theme.series[0];
  const value = (f: number, comp: 0 | 1 | 2) => (comp === 2 ? 1 - tl[2 * f]! - tl[2 * f + 1]! : tl[2 * f + comp]!);
  ctx.save();
  ctx.beginPath();
  ctx.rect(plot.x, plot.y, plot.width, plot.height);
  ctx.clip();
  ctx.lineJoin = "round";
  ctx.strokeStyle = color;
  for (const comp of [0, 1, 2] as const) {
    ctx.lineWidth = comp === 1 ? 2.25 : 1.75;
    ctx.setLineDash(DASH[comp]);
    ctx.beginPath();
    let pen = false;
    for (let f = 0; f <= k; f++) {
      const v = value(f, comp);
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
  // Names sit beside their curve's current value, nudged apart when two values are within a line of each other.
  const ys = ([0, 1, 2] as const).map((comp) => ({ comp, y: vp.y(value(k, comp)) })).filter((e) => Number.isFinite(e.y));
  ys.sort((a, b) => a.y - b.y);
  for (let q = 1; q < ys.length; q++) if (ys[q]!.y - ys[q - 1]!.y < 13) ys[q]!.y = ys[q - 1]!.y + 13;
  for (const { comp, y } of ys) {
    const py = vp.y(value(k, comp));
    if (!inside(plot, tk, py)) continue;
    drawMarker(ctx, tk, py, comp === 1 ? "filled" : "hollow", { color, surface: theme.surface, r: comp === 1 ? 4 : 3.5 });
    drawLabel(ctx, NAME[comp], tk + 7, Math.min(plot.y + plot.height, y), { color: theme.ink, font, baseline: "middle", halo: theme.surface });
  }
}

/**
 * One frame: the direction field inside the triangle of possible states, its edge, the threshold s = 1/R₀, axes,
 * every start's trajectory up to frame k with its current state, a hollow marker where each one will end (its s∞
 * on the s-axis, from the final-size equation), a t readout in days, and the first start's shares against time.
 * Layers: `field`, `threshold`, `series` (all on by default).
 */
export function draw(ctx: Ctx2D, run: SirRun, k: number, view: View, theme: Theme): void {
  const p = run.config.params;
  const window = view.window ?? run.scene.window;
  const lay = layout(view.width, view.height, view.layers?.["series"] !== false);
  // Room on the left for tick labels such as 0.25: the shares are fractions, and the axis sits at s = 0.
  const rect = insetRect(lay.phase, { left: 34, bottom: 4 });
  const vp = createViewport(window, rect);
  const threshold = view.layers?.["threshold"] !== false;

  ctx.save();
  ctx.fillStyle = theme.surface;
  ctx.fillRect(0, 0, view.width, view.height);

  if (view.layers?.["field"] !== false) {
    const nx = Math.max(6, Math.min(26, Math.round(rect.width / 26)));
    const ny = Math.max(5, Math.min(26, Math.round(rect.height / 26)));
    drawField(ctx, vp, sampleField(fieldInTriangle(p), vp.window, nx, ny), { color: theme.field });
  }
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "s", yLabel: "i" });
  drawGuides(ctx, vp, p, theme, threshold);

  const map = planar(vp);
  for (let i = 0; i < run.timeline.length; i++) {
    drawTrail(ctx, run, i, k, map, { color: theme.series[i % 3]!, width: 2 });
  }
  if (threshold) {
    run.scene.starts.forEach((st, i) => {
      const px = vp.x(st.sEnd);
      const py = vp.y(0);
      if (inside(rect, px, py)) drawMarker(ctx, px, py, "hollow", { color: theme.series[i % 3]!, surface: theme.surface, r: 4 });
    });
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
