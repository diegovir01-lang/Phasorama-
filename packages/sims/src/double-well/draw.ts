import {
  arrowHeadPath,
  createViewport,
  drawAxes,
  drawField,
  drawLabel,
  drawMarker,
  drawTrail,
  formatClock,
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
  type Viewport,
} from "@phasorama/sim-core";
import { energy, potential, roots, vectorField, type WellParams, type WellScene } from "./model";

type WellRun = Run<WellParams, WellScene>;

/** The clock: time in the model's time units (the equations are dimensionless), as the lessons count it. */
export const clock = timeClock<WellParams, WellScene>(2);

export interface WellLayout {
  /** The phase plane: position x across, velocity y up, the same scale on both. */
  phase: Rect;
  /** The landscape V(x) with the balls on it; null when the `landscape` layer is off. */
  landscape: Rect | null;
}

const GAP = 14;

/**
 * Landscape (the lesson players on a wide screen) puts the plane on the left and the landscape V(x) on the right;
 * portrait (a phone) puts the plane on top and the landscape below it. Without the landscape the plane fills the
 * canvas below the readout strip.
 */
export function layout(width: number, height: number, landscape: boolean): WellLayout {
  const body = insetRect({ x: 0, y: 0, width, height }, { top: 34, right: 12, bottom: 12, left: 12 });
  if (!landscape) return { phase: body, landscape: null };
  const { x, y, width: W, height: H } = body;
  if (width > 1.25 * height) {
    const phaseW = Math.round(0.56 * W);
    return {
      phase: { x, y, width: phaseW, height: H },
      landscape: { x: x + phaseW + GAP, y, width: W - phaseW - GAP, height: H },
    };
  }
  const rowA = Math.round(0.6 * H);
  return {
    phase: { x, y, width: W, height: rowA },
    landscape: { x, y: y + rowA + GAP, width: W, height: H - rowA - GAP },
  };
}

const inside = (r: Rect, px: number, py: number) => px >= r.x && px <= r.x + r.width && py >= r.y && py <= r.y + r.height;

function clipTo(ctx: Ctx2D, r: Rect): void {
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.width, r.height);
  ctx.clip();
}

/** A flat [x, y, x, y, …] polyline in plane coordinates. */
function strokePolyline(ctx: Ctx2D, vp: Viewport, pts: Float64Array): void {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 2) {
    const px = vp.x(pts[i]!);
    const py = vp.y(pts[i + 1]!);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

/**
 * The nullclines, in the third series color with a short dash: x' = 0 is the axis y = 0, and y' = 0 is the curve
 * y = (x − x³ + F)/γ (with γ = 0, the vertical lines through the equilibria). Equilibria sit where they cross.
 */
function drawNullclines(ctx: Ctx2D, vp: Viewport, p: WellParams, theme: Theme): void {
  const w = vp.window;
  ctx.save();
  clipTo(ctx, vp.rect);
  ctx.strokeStyle = theme.series[2];
  ctx.lineWidth = 1.5;
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.moveTo(vp.x(w.x0), vp.y(0));
  ctx.lineTo(vp.x(w.x1), vp.y(0));
  if (p.gamma === 0) {
    for (const x of roots(p.force)) {
      ctx.moveTo(vp.x(x), vp.y(w.y0));
      ctx.lineTo(vp.x(x), vp.y(w.y1));
    }
  } else {
    // Sampled finely enough for the steep flanks; points far outside the window are clamped so the path stays finite.
    const n = 240;
    const lim = 4 * Math.max(Math.abs(w.y0), Math.abs(w.y1));
    for (let i = 0; i <= n; i++) {
      const x = w.x0 + ((w.x1 - w.x0) * i) / n;
      const y = Math.max(-lim, Math.min(lim, (x - x * x * x + p.force) / p.gamma));
      if (i === 0) ctx.moveTo(vp.x(x), vp.y(y));
      else ctx.lineTo(vp.x(x), vp.y(y));
    }
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

/**
 * The saddle's separatrices in the second series color: the two stable ones solid (the trajectories that end at the
 * saddle, the border between the basins of the two valleys), the two unstable ones dashed (where trajectories that
 * pass near the saddle go next).
 */
function drawSeparatrices(ctx: Ctx2D, vp: Viewport, scene: WellScene, theme: Theme): void {
  ctx.save();
  clipTo(ctx, vp.rect);
  ctx.strokeStyle = theme.series[1];
  ctx.lineJoin = "round";
  ctx.lineWidth = 2;
  for (const b of scene.stable) strokePolyline(ctx, vp, b);
  ctx.lineWidth = 1.75;
  ctx.setLineDash([8, 5]);
  for (const b of scene.unstable) strokePolyline(ctx, vp, b);
  ctx.setLineDash([]);
  ctx.restore();
}

/**
 * The linearization at each equilibrium with real eigenvalues: a short segment along each eigen-direction, with
 * arrowheads pointing in (λ < 0) or out (λ > 0). A spiral or a center has no real direction and gets none.
 */
function drawEigen(ctx: Ctx2D, vp: Viewport, scene: WellScene, theme: Theme): void {
  const half = 0.42;
  ctx.save();
  clipTo(ctx, vp.rect);
  ctx.strokeStyle = theme.ink;
  ctx.fillStyle = theme.ink;
  ctx.lineWidth = 1.75;
  ctx.lineCap = "round";
  for (const eq of scene.equilibria) {
    for (const { lambda, v } of eq.directions) {
      const still = Math.abs(lambda) <= 1e-9;
      ctx.setLineDash(still ? [5, 4] : []);
      ctx.beginPath();
      ctx.moveTo(vp.x(eq.x - half * v[0]), vp.y(-half * v[1]));
      ctx.lineTo(vp.x(eq.x + half * v[0]), vp.y(half * v[1]));
      ctx.stroke();
      ctx.setLineDash([]);
      if (still) continue;
      for (const side of [1, -1]) {
        const px = vp.x(eq.x + side * 0.7 * half * v[0]);
        const py = vp.y(side * 0.7 * half * v[1]);
        const dir = lambda > 0 ? side : -side;
        ctx.beginPath();
        arrowHeadPath(ctx, px - dir * v[0] * 9, py + dir * v[1] * 9, px, py, 7);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawPhase(ctx: Ctx2D, r: Rect, run: WellRun, k: number, view: View, theme: Theme): void {
  const p = run.config.params;
  const scene = run.scene;
  const vp = createViewport(view.window ?? scene.window, r, "equal");
  const on = (key: string) => view.layers?.[key] !== false;

  if (on("field")) {
    const nx = Math.max(6, Math.min(28, Math.round(r.width / 24)));
    const ny = Math.max(6, Math.min(28, Math.round(r.height / 24)));
    drawField(ctx, vp, sampleField(vectorField(p), vp.window, nx, ny), { color: theme.field });
  }
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "x", yLabel: "y" });
  if (on("nullclines")) drawNullclines(ctx, vp, p, theme);
  if (on("separatrices")) drawSeparatrices(ctx, vp, scene, theme);
  if (on("linear")) drawEigen(ctx, vp, scene, theme);

  const map = planar(vp);
  ctx.save();
  clipTo(ctx, r);
  for (let i = 1; i < run.timeline.length; i++) drawTrail(ctx, run, i, k, map, { color: theme.muted, width: 1.25 });
  drawTrail(ctx, run, 0, k, map, { color: theme.series[0], width: 2.25 });
  ctx.restore();

  for (const eq of scene.equilibria) {
    const px = vp.x(eq.x);
    const py = vp.y(0);
    if (inside(r, px, py)) drawMarker(ctx, px, py, markerFor(eq.classification), { color: theme.ink, surface: theme.surface });
  }
  for (let i = 1; i < run.timeline.length; i++) {
    const head = headOf(run, i, k, map);
    if (head && inside(r, head[0], head[1])) drawMarker(ctx, head[0], head[1], "filled", { color: theme.muted, surface: theme.surface, r: 3 });
  }
  const head = headOf(run, 0, k, map);
  if (head && inside(r, head[0], head[1])) drawMarker(ctx, head[0], head[1], "filled", { color: theme.series[0], surface: theme.surface, r: 4.5 });
}

/** The vertical range of the landscape: from a little below the deepest valley to 1.15 above that. */
export function landscapeRange(scene: WellScene): [number, number] {
  let lo = Infinity;
  for (const e of scene.equilibria) lo = Math.min(lo, e.energy);
  lo -= 0.12;
  return [lo, lo + 1.15];
}

/**
 * The landscape V(x) = x⁴/4 − x²/2 − F x, its flat points (the equilibria, marked as in the plane), a ball for each
 * trajectory at (x, V(x)), and the followed ball's energy E = y²/2 + V(x) as a dashed level: the ball can only be
 * where the curve is below it, and friction lowers it.
 */
function drawLandscape(ctx: Ctx2D, r: Rect, run: WellRun, k: number, view: View, theme: Theme): void {
  const p = run.config.params;
  const scene = run.scene;
  const plot = insetRect(r, { left: 34, bottom: 19, right: 18 });
  const w = view.window ?? scene.window;
  const [lo, hi] = landscapeRange(scene);
  const vp = createViewport({ x0: w.x0, x1: w.x1, y0: lo, y1: hi }, plot);
  drawAxes(ctx, vp, theme, {
    number: view.number,
    xLabel: "x",
    yLabel: "V",
    xSpacing: 60,
    ySpacing: Math.min(34, plot.height / 3),
    fontSize: 11,
    edges: true,
  });

  ctx.save();
  clipTo(ctx, plot);
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.beginPath();
  const n = 200;
  for (let i = 0; i <= n; i++) {
    const x = w.x0 + ((w.x1 - w.x0) * i) / n;
    const v = Math.min(hi + 1, potential(p.force, x));
    if (i === 0) ctx.moveTo(vp.x(x), vp.y(v));
    else ctx.lineTo(vp.x(x), vp.y(v));
  }
  ctx.stroke();

  const tl = run.timeline[0];
  if (tl) {
    const e = energy(p, tl[2 * k]!, tl[2 * k + 1]!);
    if (Number.isFinite(e) && e >= lo && e <= hi) {
      ctx.strokeStyle = theme.series[0];
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(plot.x, vp.y(e));
      ctx.lineTo(plot.x + plot.width, vp.y(e));
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  ctx.restore();

  for (const eq of scene.equilibria) {
    const px = vp.x(eq.x);
    const py = vp.y(eq.energy);
    if (inside(plot, px, py)) drawMarker(ctx, px, py, markerFor(eq.classification), { color: theme.ink, surface: theme.surface, r: 4 });
  }
  for (let i = run.timeline.length - 1; i >= 0; i--) {
    const t = run.timeline[i]!;
    const x = t[2 * k]!;
    const px = vp.x(x);
    const py = vp.y(potential(p.force, x));
    if (!inside(plot, px, py)) continue;
    const first = i === 0;
    drawMarker(ctx, px, py, "filled", { color: first ? theme.series[0] : theme.muted, surface: theme.surface, r: first ? 6 : 3.5 });
  }
  if (tl) {
    const e = energy(p, tl[2 * k]!, tl[2 * k + 1]!);
    if (Number.isFinite(e) && e >= lo && e <= hi) {
      drawLabel(ctx, "E", plot.x + plot.width + 4, vp.y(e), { color: theme.ink, font: `italic 13px ${theme.fontSans}`, baseline: "middle", halo: theme.surface });
    }
  }
}

/**
 * One frame: the phase plane (direction field, nullclines, the saddle's separatrices, the linearization's
 * eigen-directions at each equilibrium, every trajectory up to frame k, the equilibria marked stable, saddle or
 * unstable) and beside it the landscape V(x) with the balls and the followed ball's energy. Layers: `field`,
 * `nullclines`, `separatrices`, `linear`, `landscape` (all default on).
 */
export function draw(ctx: Ctx2D, run: WellRun, k: number, view: View, theme: Theme): void {
  const lay = layout(view.width, view.height, view.layers?.["landscape"] !== false);
  ctx.save();
  ctx.fillStyle = theme.surface;
  ctx.fillRect(0, 0, view.width, view.height);
  drawPhase(ctx, insetRect(lay.phase, { left: 6, bottom: 4 }), run, k, view, theme);
  if (lay.landscape) drawLandscape(ctx, lay.landscape, run, k, view, theme);
  drawLabel(ctx, formatClock(clock(run, k, view)), lay.phase.x + 4, 11, { color: theme.ink, font: `13px ${theme.fontMono}`, baseline: "top" });
  ctx.restore();
}
