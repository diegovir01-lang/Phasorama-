import {
  arrowHeadPath,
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
  timeClock,
  type Ctx2D,
  type Rect,
  type Run,
  type Theme,
  type View,
} from "@phasorama/sim-core";
import { vectorField, type LinearParams, type LinearScene } from "./model";

type LinearRun = Run<LinearParams, LinearScene>;

/** The clock: time, in whatever unit the entries of A use (the laboratory says so), so it shows none. */
export const clock = timeClock<LinearParams, LinearScene>(2);

export interface LinearLayout {
  landscape: boolean;
  /** The phase plane, every trajectory. */
  phase: Rect;
  /** x(t) and y(t) of the followed solution. */
  series: Rect;
  /** The trace–determinant plane with the current matrix. */
  plane: Rect;
}

const READOUT = 34;
const GAP = 14;

/**
 * Landscape (16:9, the lesson players on a wide screen): the phase plane on the left, the trace–determinant plane
 * and the time series stacked on the right. Portrait (the laboratory on a phone): the phase plane on top, the time
 * series and the trace–determinant plane side by side below it.
 */
export function layout(width: number, height: number): LinearLayout {
  const body = insetRect({ x: 0, y: 0, width, height }, { top: READOUT, right: 12, bottom: 12, left: 12 });
  const { x, y, width: W, height: H } = body;
  if (width > 1.25 * height) {
    const leftW = Math.round(0.52 * W);
    const rx = x + leftW + GAP;
    const rw = W - leftW - GAP;
    const planeH = Math.round((H - GAP) / 2);
    return {
      landscape: true,
      phase: { x, y, width: leftW, height: H },
      plane: { x: rx, y, width: rw, height: planeH },
      series: { x: rx, y: y + planeH + GAP, width: rw, height: H - planeH - GAP },
    };
  }
  const rowA = Math.round(0.52 * H);
  const by = y + rowA + GAP;
  const bh = y + H - by;
  const sw = Math.round(0.56 * (W - GAP));
  return {
    landscape: false,
    phase: { x, y, width: W, height: rowA },
    series: { x, y: by, width: sw, height: bh },
    plane: { x: x + sw + GAP, y: by, width: W - sw - GAP, height: bh },
  };
}

function clipTo(ctx: Ctx2D, r: Rect): void {
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.width, r.height);
  ctx.clip();
}

const inside = (r: Rect, px: number, py: number) => px >= r.x && px <= r.x + r.width && py >= r.y && py <= r.y + r.height;

/** A window from lo to hi that leaves `top` drawing units free above the data and `bottom` below it. */
function padded(lo: number, hi: number, height: number, top: number, bottom: number): [number, number] {
  const free = height - top - bottom;
  if (!(free > 0) || !(hi > lo)) return [lo, hi];
  const unit = (hi - lo) / free;
  return [lo - bottom * unit, hi + top * unit];
}

/** "λ₁ = 3.00   λ₂ = −1.00" or "λ = −0.50 ± 1.94i": the eigenvalues as the canvas strip shows them. */
export function eigenLabel(scene: LinearScene, decimal: View["number"]["decimal"]): string {
  const f = (v: number) => formatFixed(v, 2, decimal);
  const [l1, l2] = scene.eigenvalues;
  if (scene.discriminant < 0 && scene.kind !== "singular") return `λ = ${f(l1.re)} ± ${f(Math.abs(l1.im))}i`;
  if (scene.repeated) return `λ₁ = λ₂ = ${f(l1.re)}`;
  return `λ₁ = ${f(l1.re)}   λ₂ = ${f(l2.re)}`;
}

function drawPhase(ctx: Ctx2D, r: Rect, run: LinearRun, k: number, view: View, theme: Theme): void {
  const scene = run.scene;
  // x and y share units: equal scales keep angles true, so eigen-directions show at their real slopes.
  const vp = createViewport(view.window ?? scene.window, r, "equal");

  if (view.layers?.["field"] !== false) {
    const nx = Math.max(6, Math.min(30, Math.round(r.width / 24)));
    const ny = Math.max(6, Math.min(30, Math.round(r.height / 24)));
    drawField(ctx, vp, sampleField(vectorField(run.config.params), vp.window, nx, ny), { color: theme.field });
  }
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "x", yLabel: "y" });

  const reach = 2 * Math.max(vp.window.x1 - vp.window.x0, vp.window.y1 - vp.window.y0);
  const span = Math.min(vp.window.x1, vp.window.y1);
  const eigen = view.layers?.["eigenvectors"] !== false;
  ctx.save();
  clipTo(ctx, r);
  if (eigen) {
    ctx.strokeStyle = theme.series[1];
    ctx.fillStyle = theme.series[1];
    ctx.lineWidth = 1.75;
    ctx.lineCap = "round";
    for (const { lambda, v } of scene.directions) {
      const still = Math.abs(lambda) <= 1e-9;
      // A zero eigenvalue: every point of the line is an equilibrium, so it is dashed and carries no arrows.
      ctx.setLineDash(still ? [6, 5] : []);
      ctx.beginPath();
      ctx.moveTo(vp.x(-reach * v[0]), vp.y(-reach * v[1]));
      ctx.lineTo(vp.x(reach * v[0]), vp.y(reach * v[1]));
      ctx.stroke();
      ctx.setLineDash([]);
      if (still) continue;
      // Arrows on both half-lines: toward the origin for λ < 0, away from it for λ > 0.
      for (const side of [1, -1]) {
        for (const at of [0.35, 0.75]) {
          const px = vp.x(side * at * span * v[0]);
          const py = vp.y(side * at * span * v[1]);
          const dir = lambda > 0 ? side : -side;
          ctx.beginPath();
          arrowHeadPath(ctx, px - dir * v[0] * 10, py + dir * v[1] * 10, px, py, 8);
          ctx.fill();
        }
      }
    }
  }
  const map = planar(vp);
  for (let i = 1; i < run.timeline.length; i++) drawTrail(ctx, run, i, k, map, { color: theme.muted, width: 1.25 });
  drawTrail(ctx, run, 0, k, map, { color: theme.series[0], width: 2.25 });
  ctx.restore();

  drawMarker(ctx, vp.x(0), vp.y(0), markerFor(scene.classification), { color: theme.ink, surface: theme.surface });
  for (let i = 1; i < run.timeline.length; i++) {
    const head = headOf(run, i, k, map);
    if (head && inside(r, head[0], head[1])) drawMarker(ctx, head[0], head[1], "filled", { color: theme.muted, surface: theme.surface, r: 3 });
  }
  const head = headOf(run, 0, k, map);
  if (head && inside(r, head[0], head[1])) drawMarker(ctx, head[0], head[1], "filled", { color: theme.series[0], surface: theme.surface, r: 4.5 });

  if (eigen) {
    // Each direction named λ₁ or λ₂ (largest first, as in the strip above), near where it leaves the window,
    // on the side of the line facing +x so the name never sits on the y-axis.
    const names = scene.directions.length === 2 ? ["λ₁", "λ₂"] : ["λ"];
    scene.directions.forEach(({ v }, i) => {
      const exit = Math.min(Math.abs(v[0]) > 1e-9 ? vp.window.x1 / Math.abs(v[0]) : Infinity, Math.abs(v[1]) > 1e-9 ? vp.window.y1 / Math.abs(v[1]) : Infinity);
      const nx = v[1] >= 0 ? v[1] : -v[1];
      const ny = v[1] >= 0 ? -v[0] : v[0];
      drawLabel(ctx, names[i]!, vp.x(0.72 * exit * v[0]) + 10 * nx, vp.y(0.72 * exit * v[1]) - 10 * ny, {
        color: theme.ink,
        font: `italic 13px ${theme.fontSans}`,
        align: nx > 0.3 ? "left" : "center",
        baseline: "middle",
        halo: theme.surface,
        haloWidth: 3,
      });
    });
  }
}

function drawSeries(ctx: Ctx2D, r: Rect, run: LinearRun, k: number, view: View, theme: Theme): void {
  const plot = insetRect(r, { left: 30, bottom: 19 });
  const t0 = frameTime(run.config, 0);
  const t1 = frameTime(run.config, run.config.frames);
  const w = view.window ?? run.scene.window;
  const R = Math.max(w.x1, w.y1);
  const [ylo, yhi] = padded(-R, R, plot.height, 20, 6);
  const vp = createViewport({ x0: t0, x1: t1 > t0 ? t1 : t0 + 1, y0: ylo, y1: yhi }, plot);
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: clockAxisLabel(clock(run, k, view)), yLabel: "x, y", xSpacing: 60, ySpacing: Math.min(34, plot.height / 3), fontSize: 11, edges: true });

  const tl = run.timeline[0]!;
  ctx.save();
  clipTo(ctx, plot);
  ctx.strokeStyle = theme.series[0];
  ctx.lineJoin = "round";
  ctx.lineWidth = 1.75;
  for (const [c, dash] of [
    [1, [5, 4]],
    [0, []],
  ] as const) {
    ctx.setLineDash([...dash]);
    ctx.beginPath();
    let pen = false;
    for (let f = 0; f <= k; f++) {
      const v = tl[2 * f + c]!;
      if (!Number.isFinite(v)) {
        pen = false;
        continue;
      }
      const px = vp.x(frameTime(run.config, f));
      // Values far outside the panel are drawn at its edge plus a margin, so the line leaves it cleanly.
      const py = vp.y(Math.max(ylo - R, Math.min(yhi + R, v)));
      if (pen) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
      pen = true;
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();

  const tk = vp.x(frameTime(run.config, k));
  const hy = vp.y(tl[2 * k + 1]!);
  const hx = vp.y(tl[2 * k]!);
  if (inside(plot, tk, hy)) drawMarker(ctx, tk, hy, "hollow", { color: theme.series[0], surface: theme.surface, r: 4 });
  if (inside(plot, tk, hx)) drawMarker(ctx, tk, hx, "filled", { color: theme.series[0], surface: theme.surface, r: 4 });

  // Key in the top right corner: solid x, dashed y.
  const ky = plot.y + 8;
  const right = plot.x + plot.width;
  ctx.save();
  ctx.strokeStyle = theme.series[0];
  ctx.lineWidth = 1.75;
  for (const [label, dash, x] of [
    ["x", [], right - 62],
    ["y", [5, 4], right - 26],
  ] as const) {
    ctx.setLineDash([...dash]);
    ctx.beginPath();
    ctx.moveTo(x, ky);
    ctx.lineTo(x + 16, ky);
    ctx.stroke();
    drawLabel(ctx, label, x + 20, ky, { color: theme.ink, font: `italic 12px ${theme.fontSans}`, baseline: "middle", halo: theme.surface, haloWidth: 3 });
  }
  ctx.setLineDash([]);
  ctx.restore();
}

function drawPlane(ctx: Ctx2D, r: Rect, run: LinearRun, view: View, theme: Theme): void {
  const scene = run.scene;
  const plot = insetRect(r, { top: 1, right: 1, bottom: 1, left: 1 });
  const w = scene.planeWindow;
  const vp = createViewport(w, plot);
  const T = w.x1;

  // A map, not a graph to read values from (the strip above gives τ and Δ): no ticks, so the regions keep
  // their names. The stable region (τ < 0 < Δ: both eigenvalues have negative real part) is lightly shaded.
  ctx.save();
  ctx.fillStyle = theme.ink;
  ctx.globalAlpha = 0.06;
  ctx.fillRect(vp.x(w.x0), vp.y(w.y1), vp.x(0) - vp.x(w.x0), vp.y(0) - vp.y(w.y1));
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = theme.grid;
  ctx.lineWidth = 1;
  ctx.strokeRect(plot.x, plot.y, plot.width, plot.height);
  ctx.strokeStyle = theme.muted;
  ctx.beginPath();
  ctx.moveTo(vp.x(0), vp.y(0));
  ctx.lineTo(vp.x(0), vp.y(w.y0));
  ctx.stroke();

  clipTo(ctx, plot);
  // The borders between kinds: Δ = 0 (saddles below), τ = 0 above it (centers), and Δ = τ²/4 (nodes below,
  // spirals above).
  ctx.strokeStyle = theme.series[2];
  ctx.lineWidth = 1.75;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(vp.x(w.x0), vp.y(0));
  ctx.lineTo(vp.x(w.x1), vp.y(0));
  ctx.moveTo(vp.x(0), vp.y(0));
  ctx.lineTo(vp.x(0), vp.y(w.y1));
  const n = 64;
  for (let i = 0; i <= n; i++) {
    const tau = w.x0 + ((w.x1 - w.x0) * i) / n;
    if (i === 0) ctx.moveTo(vp.x(tau), vp.y((tau * tau) / 4));
    else ctx.lineTo(vp.x(tau), vp.y((tau * tau) / 4));
  }
  ctx.stroke();

  const small = { color: theme.muted, font: `11px ${theme.fontSans}`, align: "center" as const, baseline: "middle" as const, halo: theme.surface, haloWidth: 3 };
  const text = (key: string, fallback: string) => view.text[key] ?? fallback;
  drawLabel(ctx, text("saddle", "saddle"), vp.x(0), vp.y(0.5 * w.y0), small);
  // Spirals between the parabola's arms; nodes between the parabola and Δ = 0, against the panel's sides.
  // Low enough to clear the "stable" name in the corner, which a short panel would otherwise run into.
  const spiralY = Math.max(plot.y + 26, vp.y(0.8 * w.y1));
  for (const s of [-1, 1]) drawLabel(ctx, text("spiral", "spiral"), vp.x(s * 0.45 * T), spiralY, small);
  const nodeY = Math.min(vp.y(0) - 9, vp.y((T * T) / 4) + 0.55 * (vp.y(0) - vp.y((T * T) / 4)));
  // A short upper half (the compact players on a phone) has room for one row of names only: the spirals'.
  if (vp.y(0) - plot.y >= 80) {
    drawLabel(ctx, text("node", "node"), plot.x + 4, nodeY, { ...small, align: "left" });
    drawLabel(ctx, text("node", "node"), plot.x + plot.width - 4, nodeY, { ...small, align: "right" });
  }
  drawLabel(ctx, text("stable", "stable"), plot.x + 4, plot.y + 3, { ...small, align: "left", baseline: "top", color: theme.ink });
  const name = { color: theme.ink, font: `italic 12px ${theme.fontSans}`, halo: theme.surface, haloWidth: 3 };
  drawLabel(ctx, "τ", plot.x + plot.width - 5, vp.y(0) + 4, { ...name, align: "right", baseline: "top" });
  drawLabel(ctx, "Δ", vp.x(0) + 6, plot.y + 3, { ...name, baseline: "top" });
  ctx.restore();

  drawMarker(ctx, vp.x(scene.trace), vp.y(scene.det), markerFor(scene.classification), { color: theme.ink, surface: theme.surface, r: 4.5 });
}

/**
 * One frame: the phase plane (direction field, eigen-directions with arrows, every trajectory, the equilibrium),
 * x(t) and y(t) of the followed solution, and the trace–determinant plane with the current matrix. Layers:
 * `field`, `eigenvectors` (both default on). Text keys: `saddle`, `node`, `spiral`, `stable`.
 */
export function draw(ctx: Ctx2D, run: LinearRun, k: number, view: View, theme: Theme): void {
  const lay = layout(view.width, view.height);
  const decimal = view.number.decimal;
  const scene = run.scene;

  ctx.save();
  ctx.fillStyle = theme.surface;
  ctx.fillRect(0, 0, view.width, view.height);

  drawPhase(ctx, lay.phase, run, k, view, theme);
  drawSeries(ctx, lay.series, run, k, view, theme);
  drawPlane(ctx, lay.plane, run, view, theme);

  const mono = { color: theme.ink, font: `12px ${theme.fontMono}`, baseline: "top" as const };
  drawLabel(ctx, formatClock(clock(run, k, view)), 16, 4, mono);
  drawLabel(ctx, eigenLabel(scene, decimal), 16, 18, mono);
  const right = view.width - 16;
  drawLabel(ctx, `τ = ${formatFixed(scene.trace, 2, decimal)}`, right, 4, { ...mono, align: "right" });
  drawLabel(ctx, `Δ = ${formatFixed(scene.det, 2, decimal)}`, right, 18, { ...mono, align: "right" });
  ctx.restore();
}
