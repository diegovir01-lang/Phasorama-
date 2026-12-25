import {
  createViewport,
  dmath,
  drawArrow,
  drawAxes,
  drawLabel,
  drawMarker,
  formatClock,
  formatFixed,
  insetRect,
  type ClockReading,
  type Ctx2D,
  type Rect,
  type Run,
  type Theme,
  type View,
  type Viewport,
} from "@phasorama/sim-core";
import { apply, between, CIRCLE_POINTS, morphAt, type MapParams, type MapScene, type Matrix } from "./model";

type MapRun = Run<MapParams, MapScene>;

/** The clock: the morph's parameter s of M(s) = (1 − s)I + sA, from 0 to 1, as the lessons write it. */
export function clock(run: MapRun, k: number, view: Pick<View, "number" | "text">): ClockReading {
  return { symbol: "s", value: formatFixed(morphAt(k, run.config.frames), 2, view.number.decimal) };
}

const STRIP = 34;

/** One panel: the plane, under a strip of two lines of numbers. */
export function layout(width: number, height: number): { plane: Rect } {
  return { plane: insetRect({ x: 0, y: 0, width, height }, { top: STRIP, right: 12, bottom: 12, left: 12 }) };
}

function clipTo(ctx: Ctx2D, r: Rect): void {
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.width, r.height);
  ctx.clip();
}

const inside = (r: Rect, px: number, py: number) => px >= r.x && px <= r.x + r.width && py >= r.y && py <= r.y + r.height;

/** "λ₁ = 3.00   λ₂ = 1.00", "λ₁ = λ₂ = 1.00" or "λ = 1.00 ± 1.00i": A's eigenvalues as the strip shows them. */
export function eigenLabel(scene: MapScene, decimal: View["number"]["decimal"]): string {
  const f = (v: number) => formatFixed(v, 2, decimal);
  const [l1, l2] = scene.eigenvalues;
  if (scene.eigenKind === "complex") return `λ = ${f(l1.re)} ± ${f(Math.abs(l1.im))}i`;
  if (scene.eigenKind === "repeated" || scene.eigenKind === "scalar") return `λ₁ = λ₂ = ${f(l1.re)}`;
  return `λ₁ = ${f(l1.re)}   λ₂ = ${f(l2.re)}`;
}

/** The lines x = k and y = k of the original grid, carried by M: a linear map sends each line to a line. */
function drawGrid(ctx: Ctx2D, vp: Viewport, m: Matrix, n: number, theme: Theme): void {
  const segment = (x0: number, y0: number, x1: number, y1: number) => {
    const [ax, ay] = apply(m, x0, y0);
    const [bx, by] = apply(m, x1, y1);
    ctx.moveTo(vp.x(ax), vp.y(ay));
    ctx.lineTo(vp.x(bx), vp.y(by));
  };
  ctx.strokeStyle = theme.field;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let k = -n; k <= n; k++) {
    if (k === 0) continue;
    segment(k, -n, k, n);
    segment(-n, k, n, k);
  }
  ctx.stroke();
  // Where the axes went: thicker, so the image of each axis can be told from the other lines.
  ctx.strokeStyle = theme.ink;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  segment(0, -n, 0, n);
  segment(-n, 0, n, 0);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** A name beyond the tip of an arrow from the origin, pushed out along it so it never sits on the shaft. */
function tipLabel(ctx: Ctx2D, text: string, vp: Viewport, x: number, y: number, theme: Theme, color: string): void {
  const px = vp.x(x);
  const py = vp.y(y);
  const dx = px - vp.x(0);
  const dy = py - vp.y(0);
  const len = Math.sqrt(dx * dx + dy * dy);
  if (!(len > 1)) return;
  drawLabel(ctx, text, px + (14 * dx) / len, py + (14 * dy) / len, {
    color,
    font: `italic 14px ${theme.fontSans}`,
    align: "center",
    baseline: "middle",
    halo: theme.surface,
    haloWidth: 3,
  });
}

/**
 * One frame: the faint original grid and axes; the grid lines, the unit square and the unit circle carried by
 * M(s) = (1 − s)I + sA, where s goes from 0 to 1 as the run plays; the images of e₁ and e₂ (the columns of
 * M(s)); A's eigen-directions, which M(s) keeps for every s; and each start v with its image, the first one in
 * ink and the others muted. Layers: `circle`, `eigenvectors` (both default on). Text key: `area`.
 */
export function draw(ctx: Ctx2D, run: MapRun, k: number, view: View, theme: Theme): void {
  const { plane } = layout(view.width, view.height);
  const scene = run.scene;
  const decimal = view.number.decimal;
  const frames = run.config.frames;
  const s = morphAt(k, frames);
  const m = between(run.config.params, s);
  const done = s === 1;

  ctx.save();
  ctx.fillStyle = theme.surface;
  ctx.fillRect(0, 0, view.width, view.height);

  // x and y share units, so angles and areas are true on the screen.
  const vp = createViewport(view.window ?? scene.window, plane, "equal");
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "x", yLabel: "y" });

  ctx.save();
  clipTo(ctx, plane);
  drawGrid(ctx, vp, m, scene.grid, theme);

  // The unit square's image, the parallelogram on the two columns: its signed area is det M(s).
  const corners: [number, number][] = [apply(m, 0, 0), apply(m, 1, 0), apply(m, 1, 1), apply(m, 0, 1)];
  ctx.beginPath();
  for (const [i, [x, y]] of corners.entries()) {
    if (i === 0) ctx.moveTo(vp.x(x), vp.y(y));
    else ctx.lineTo(vp.x(x), vp.y(y));
  }
  ctx.closePath();
  ctx.fillStyle = theme.ink;
  ctx.globalAlpha = 0.1;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 1.25;
  ctx.stroke();

  if (view.layers?.["circle"] !== false) {
    ctx.strokeStyle = theme.series[2];
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let j = 0; j <= CIRCLE_POINTS; j++) {
      const t = (dmath.TAU * j) / CIRCLE_POINTS;
      const [x, y] = apply(m, dmath.cos(t), dmath.sin(t));
      if (j === 0) ctx.moveTo(vp.x(x), vp.y(y));
      else ctx.lineTo(vp.x(x), vp.y(y));
    }
    ctx.closePath();
    ctx.stroke();
  }

  const eigen = view.layers?.["eigenvectors"] !== false;
  const reach = 2 * (vp.window.x1 - vp.window.x0 + vp.window.y1 - vp.window.y0);
  if (eigen) {
    ctx.strokeStyle = theme.muted;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    for (const { v } of scene.directions) {
      ctx.moveTo(vp.x(-reach * v[0]), vp.y(-reach * v[1]));
      ctx.lineTo(vp.x(reach * v[0]), vp.y(reach * v[1]));
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Each start moves on a straight line, from v to Av: the path so far, dotted, and the start, hollow.
  const vectors = run.timeline.map((tl) => ({ x0: tl[0]!, y0: tl[1]!, x: tl[2 * k]!, y: tl[2 * k + 1]! }));
  vectors.forEach((v, i) => {
    const color = i === 0 ? theme.ink : theme.muted;
    if (s > 0) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.25;
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.moveTo(vp.x(v.x0), vp.y(v.y0));
      ctx.lineTo(vp.x(v.x), vp.y(v.y));
      ctx.stroke();
      ctx.setLineDash([]);
    }
  });
  ctx.restore();

  for (let i = vectors.length - 1; i >= 0; i--) {
    const v = vectors[i]!;
    const color = i === 0 ? theme.ink : theme.muted;
    if (s > 0 && inside(plane, vp.x(v.x0), vp.y(v.y0))) drawMarker(ctx, vp.x(v.x0), vp.y(v.y0), "hollow", { color, surface: theme.surface, r: 3.5, width: 1.5 });
    drawArrow(ctx, vp.x(0), vp.y(0), vp.x(v.x), vp.y(v.y), { color, width: i === 0 ? 2.25 : 1.5 });
  }
  const [e1x, e1y] = apply(m, 1, 0);
  const [e2x, e2y] = apply(m, 0, 1);
  drawArrow(ctx, vp.x(0), vp.y(0), vp.x(e1x), vp.y(e1y), { color: theme.series[0], width: 2.5 });
  drawArrow(ctx, vp.x(0), vp.y(0), vp.x(e2x), vp.y(e2y), { color: theme.series[1], width: 2.5 });

  tipLabel(ctx, done ? "Ae₁" : "e₁", vp, e1x, e1y, theme, theme.ink);
  tipLabel(ctx, done ? "Ae₂" : "e₂", vp, e2x, e2y, theme, theme.ink);
  const first = vectors[0];
  if (first) tipLabel(ctx, done ? "Av" : "v", vp, first.x, first.y, theme, theme.ink);

  if (eigen) {
    // Each eigen-direction named near where it leaves the window, on the side facing +x.
    const names = scene.directions.length === 2 ? ["λ₁", "λ₂"] : ["λ"];
    scene.directions.forEach(({ v }, i) => {
      const exit = Math.min(Math.abs(v[0]) > 1e-9 ? vp.window.x1 / Math.abs(v[0]) : Infinity, Math.abs(v[1]) > 1e-9 ? vp.window.y1 / Math.abs(v[1]) : Infinity);
      const nx = v[1] >= 0 ? v[1] : -v[1];
      const ny = v[1] >= 0 ? -v[0] : v[0];
      drawLabel(ctx, names[i]!, vp.x(0.8 * exit * v[0]) + 10 * nx, vp.y(0.8 * exit * v[1]) - 10 * ny, {
        color: theme.ink,
        font: `italic 13px ${theme.fontSans}`,
        align: nx > 0.3 ? "left" : "center",
        baseline: "middle",
        halo: theme.surface,
        haloWidth: 3,
      });
    });
  }

  const mono = { color: theme.ink, font: `12px ${theme.fontMono}`, baseline: "top" as const };
  const area = m[0] * m[3] - m[1] * m[2];
  drawLabel(ctx, formatClock(clock(run, k, view)), 16, 4, mono);
  drawLabel(ctx, `${view.text["area"] ?? "area"} = ${formatFixed(area, 2, decimal)}`, 16, 18, mono);
  const right = view.width - 16;
  drawLabel(ctx, `det A = ${formatFixed(scene.det, 2, decimal)}`, right, 4, { ...mono, align: "right" });
  drawLabel(ctx, eigenLabel(scene, decimal), right, 18, { ...mono, align: "right" });
  ctx.restore();
}
