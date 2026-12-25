import {
  createViewport,
  drawArrow,
  drawAxes,
  drawLabel,
  drawMarker,
  drawTrail,
  formatClock,
  formatFixed,
  frameTime,
  headOf,
  insetRect,
  planar,
  type ClockReading,
  type Ctx2D,
  type Rect,
  type Run,
  type Theme,
  type View,
  type Viewport,
} from "@phasorama/sim-core";
import { effectivePotential, gm, type Orbit, type OrbitParams, type OrbitScene } from "./model";

type OrbitRun = Run<OrbitParams, OrbitScene>;

/** The clock: time in years, the unit the lessons use. */
export function clock(run: OrbitRun, k: number, view: Pick<View, "number" | "text">): ClockReading {
  return { symbol: "t", value: formatFixed(frameTime(run.config, k), 2, view.number.decimal), unit: view.text["years"] ?? "years" };
}

export interface OrbitLayout {
  /** The orbit's plane: x across, y up, in AU, the same scale on both, the star at the origin. */
  plane: Rect;
  /** The effective potential with the followed planet's energy; null when the `potential` layer is off. */
  potential: Rect | null;
}

const GAP = 14;

/**
 * Landscape puts the plane on the left and the effective potential on the right; portrait (a phone) puts the plane
 * on top and the potential below. Without the potential the plane fills the canvas below the clock.
 */
export function layout(width: number, height: number, potential: boolean): OrbitLayout {
  const body = insetRect({ x: 0, y: 0, width, height }, { top: 34, right: 12, bottom: 12, left: 12 });
  if (!potential) return { plane: body, potential: null };
  const { x, y, width: W, height: H } = body;
  if (width > 1.25 * height) {
    // The plane is drawn to equal scale, so it gets a square as tall as the canvas, up to 62% of the width.
    const planeW = Math.round(Math.min(0.62 * W, H));
    return { plane: { x, y, width: planeW, height: H }, potential: { x: x + planeW + GAP, y, width: W - planeW - GAP, height: H } };
  }
  const rowA = Math.round(0.64 * H);
  return { plane: { x, y, width: W, height: rowA }, potential: { x, y: y + rowA + GAP, width: W, height: H - rowA - GAP } };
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
 * Kepler's second law: the sectors the line from the star sweeps in equal times, shaded in the first series color,
 * alternately darker and lighter. The last twelve completed sectors and the one being swept are shown, so a closed
 * orbit shows one period's worth.
 */
function drawSectors(ctx: Ctx2D, vp: Viewport, run: OrbitRun, k: number, theme: Theme): void {
  const tl = run.timeline[0]!;
  const span = run.scene.sectorFrames[0]!;
  const current = Math.floor(k / span);
  ctx.save();
  clipTo(ctx, vp.rect);
  ctx.fillStyle = theme.series[0];
  for (let s = Math.max(0, current - 12); s <= current; s++) {
    const a = s * span;
    const b = Math.min(k, (s + 1) * span);
    if (b <= a) continue;
    ctx.globalAlpha = s % 2 === 0 ? 0.24 : 0.12;
    ctx.beginPath();
    ctx.moveTo(vp.x(0), vp.y(0));
    for (let j = a; j <= b; j++) ctx.lineTo(vp.x(tl[4 * j]!), vp.y(tl[4 * j + 1]!));
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

/** The orbits Newton's law predicts from each start, dashed: the followed one in ink, the others muted. */
function drawConics(ctx: Ctx2D, vp: Viewport, scene: OrbitScene, theme: Theme): void {
  ctx.save();
  clipTo(ctx, vp.rect);
  ctx.lineJoin = "round";
  ctx.setLineDash([6, 5]);
  for (let i = scene.conics.length - 1; i >= 0; i--) {
    ctx.strokeStyle = i === 0 ? theme.ink : theme.muted;
    ctx.lineWidth = i === 0 ? 1.5 : 1.25;
    strokePolyline(ctx, vp, scene.conics[i]!);
  }
  ctx.setLineDash([]);
  ctx.restore();
}

/**
 * The followed planet's velocity (first series color, along the path) and the star's pull on it (third series
 * color, toward the star). Lengths are proportional within a run; the pull never reaches past the star.
 */
function drawVectors(ctx: Ctx2D, vp: Viewport, run: OrbitRun, k: number, theme: Theme): void {
  const tl = run.timeline[0]!;
  const x = tl[4 * k]!;
  const y = tl[4 * k + 1]!;
  const vx = tl[4 * k + 2]!;
  const vy = tl[4 * k + 3]!;
  const r = Math.sqrt(x * x + y * y);
  if (!(r > 0)) return;
  const reach = (vp.window.x1 - vp.window.x0) / 2;
  const px = vp.x(x);
  const py = vp.y(y);
  // reach/25 AU per AU/yr: the Earth's 2π AU/yr in a view 1.7 AU wide draws about 0.4 AU; never more than half the view.
  const v = Math.sqrt(vx * vx + vy * vy);
  const vs = v > 0 ? Math.min(reach / 25, (0.5 * reach) / v) : 0;
  drawArrow(ctx, px, py, vp.x(x + vs * vx), vp.y(y + vs * vy), { color: theme.series[0], width: 2, head: 9 });
  const a = gm(run.config.params) / (r * r);
  const len = Math.min(0.8 * r, (a * reach) / 150);
  drawArrow(ctx, px, py, vp.x(x - (len * x) / r), vp.y(y - (len * y) / r), { color: theme.series[2], width: 2, head: 9 });
}

function drawPlane(ctx: Ctx2D, r: Rect, run: OrbitRun, k: number, view: View, theme: Theme): void {
  const scene = run.scene;
  const vp = createViewport(view.window ?? scene.window, r, "equal");
  const on = (key: string) => view.layers?.[key] !== false;

  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "x", yLabel: "y" });
  if (on("sectors")) drawSectors(ctx, vp, run, k, theme);
  if (on("conic")) drawConics(ctx, vp, scene, theme);

  const map = planar(vp);
  ctx.save();
  clipTo(ctx, r);
  for (let i = run.timeline.length - 1; i >= 1; i--) drawTrail(ctx, run, i, k, map, { color: theme.muted, width: 1.5 });
  drawTrail(ctx, run, 0, k, map, { color: theme.series[0], width: 2.25 });
  ctx.restore();

  // The star: a disk in the second series color.
  const sx = vp.x(0);
  const sy = vp.y(0);
  if (inside(r, sx, sy)) {
    ctx.save();
    ctx.fillStyle = theme.series[1];
    ctx.beginPath();
    ctx.arc(sx, sy, 7, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();
  }

  for (let i = run.timeline.length - 1; i >= 1; i--) {
    const head = headOf(run, i, k, map);
    if (head && inside(r, head[0], head[1])) drawMarker(ctx, head[0], head[1], "filled", { color: theme.muted, surface: theme.surface, r: 4 });
  }
  if (on("vectors")) {
    ctx.save();
    clipTo(ctx, r);
    drawVectors(ctx, vp, run, k, theme);
    ctx.restore();
  }
  const head = headOf(run, 0, k, map);
  if (head && inside(r, head[0], head[1])) drawMarker(ctx, head[0], head[1], "filled", { color: theme.series[0], surface: theme.surface, r: 5.5 });
}

/**
 * The vertical range of the effective potential: from below its minimum −GM²/(2L²) to above the energy (or above 0,
 * for a bound orbit), so both the well and the energy line show. A fall (L near 0) has no minimum: the range then
 * follows −GM/r at the start.
 */
export function potentialRange(p: OrbitParams, o: Orbit, r0: number): [number, number] {
  const k = gm(p);
  const L2 = o.angularMomentum * o.angularMomentum;
  const floor = L2 > 0 ? -(k * k) / (2 * L2) : -Infinity;
  const lo = Math.max(1.3 * floor, -2.5 * (k / r0));
  const hi = Math.max(o.energy, 0) + 0.45 * Math.abs(lo);
  return [lo, hi];
}

/**
 * The effective potential U(r) = −GM/r + L²/(2r²) of the followed planet, its energy E as a dashed level, and the
 * planet at (r, U(r)): its distance can only be where the curve is below E, so E meeting the curve marks the
 * perihelion and the aphelion, and an E above 0 never meets it on the far side.
 */
function drawPotential(ctx: Ctx2D, r: Rect, run: OrbitRun, k: number, view: View, theme: Theme): void {
  const p = run.config.params;
  const o = run.scene.orbits[0]!;
  const start = run.config.initial[0]!;
  const r0 = Math.sqrt(start[0]! * start[0]! + start[1]! * start[1]!);
  const plot = insetRect(r, { left: 40, bottom: 19, right: 18 });
  const w = view.window ?? run.scene.window;
  const rMax = 1.05 * (w.x1 - w.x0) / 2;
  const [lo, hi] = potentialRange(p, o, r0);
  const vp = createViewport({ x0: 0, x1: rMax, y0: lo, y1: hi }, plot);
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "r", yLabel: "U", xSpacing: 60, ySpacing: Math.min(34, plot.height / 3), fontSize: 11, edges: true });

  const L = o.angularMomentum;
  ctx.save();
  clipTo(ctx, plot);
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.beginPath();
  const n = 240;
  let started = false;
  for (let i = 1; i <= n; i++) {
    const rr = (rMax * i) / n;
    const u = effectivePotential(p, L, rr);
    if (!Number.isFinite(u)) continue;
    const y = Math.max(lo - 1, Math.min(hi + 1, u));
    if (!started) ctx.moveTo(vp.x(rr), vp.y(y));
    else ctx.lineTo(vp.x(rr), vp.y(y));
    started = true;
  }
  ctx.stroke();

  const e = o.energy;
  const showE = Number.isFinite(e) && e >= lo && e <= hi;
  if (showE) {
    ctx.strokeStyle = theme.series[0];
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(plot.x, vp.y(e));
    ctx.lineTo(plot.x + plot.width, vp.y(e));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  const tl = run.timeline[0]!;
  const rk = Math.sqrt(tl[4 * k]! * tl[4 * k]! + tl[4 * k + 1]! * tl[4 * k + 1]!);
  const px = vp.x(rk);
  const py = vp.y(effectivePotential(p, L, rk));
  if (inside(plot, px, py)) drawMarker(ctx, px, py, "filled", { color: theme.series[0], surface: theme.surface, r: 5.5 });
  if (showE) drawLabel(ctx, "E", plot.x + plot.width + 4, vp.y(e), { color: theme.ink, font: `italic 13px ${theme.fontSans}`, baseline: "middle", halo: theme.surface });
}

/**
 * One frame: the orbit's plane (the sectors of equal time, the predicted conics, every trajectory up to frame k, the
 * star, the followed planet's velocity and the star's pull) and beside it the effective potential with the followed
 * planet's energy. Layers: `conic`, `sectors`, `vectors`, `potential` (all default on).
 */
export function draw(ctx: Ctx2D, run: OrbitRun, k: number, view: View, theme: Theme): void {
  const lay = layout(view.width, view.height, view.layers?.["potential"] !== false);
  ctx.save();
  ctx.fillStyle = theme.surface;
  ctx.fillRect(0, 0, view.width, view.height);
  drawPlane(ctx, insetRect(lay.plane, { left: 6, bottom: 4 }), run, k, view, theme);
  if (lay.potential) drawPotential(ctx, lay.potential, run, k, view, theme);
  drawLabel(ctx, formatClock(clock(run, k, view)), lay.plane.x + 4, 11, { color: theme.ink, font: `13px ${theme.fontMono}`, baseline: "top" });
  ctx.restore();
}
