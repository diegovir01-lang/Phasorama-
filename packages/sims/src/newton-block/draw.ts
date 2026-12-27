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
} from "@phasorama/sim-core";
import { DIM, pieceAt, type BlockParams, type BlockScene } from "./model";

type BlockRun = Run<BlockParams, BlockScene>;

/** The clock: the time each frame holds, in seconds to the hundredth. */
export function clock(run: BlockRun, k: number, view: Pick<View, "number" | "text">): ClockReading {
  const kk = Math.max(0, Math.min(k, run.frameCount - 1));
  return { symbol: "t", value: formatFixed(run.timeline[0]![kk * DIM]!, 2, view.number.decimal), unit: "s" };
}

const text = (view: View, key: string, fallback: string) => view.text[key] ?? fallback;

export interface BlockLayout {
  /** The block on its surface with the forces on it. */
  scene: Rect;
  /** The forces along the slope at the present moment, as bars. */
  bars: Rect;
  /** Velocity against time. */
  velocity: Rect;
}

const GAP = 10;

/** Three panels stacked under the band for the clock: the scene, the bars of the forces along the slope, and the velocity. */
export function layout(width: number, height: number): BlockLayout {
  const body = insetRect({ x: 0, y: 0, width, height }, { top: 30, right: 12, bottom: 6, left: 12 });
  const { x, y, width: W, height: H } = body;
  const free = H - 2 * GAP;
  const hs = [0.47, 0.22].map((s) => Math.round(s * free));
  const scene = { x, y, width: W, height: hs[0]! };
  const bars = { x, y: y + hs[0]! + GAP, width: W, height: hs[1]! };
  const velocity = { x, y: bars.y + hs[1]! + GAP, width: W, height: free - hs[0]! - hs[1]! };
  return { scene, bars, velocity };
}

/** The scene's scale: pixels per meter along the surface, so that about 7 m fit; the block's side is 0.9 m. */
export function sceneScale(r: Rect): number {
  return Math.min(r.width, r.height * 1.8) / 7;
}

/** The largest force the run shows, N: the weight, the push, and every friction and net force it reaches. */
export function forceMax(run: BlockRun): number {
  const p = run.config.params;
  let max = run.scene.weight;
  for (const q of run.scene.pieces) max = Math.max(max, dmath.abs(q.push), dmath.abs(q.friction), dmath.abs(p.m * q.a));
  return max;
}

type Pt = [number, number];

/** Where a force's label goes: past its tip along the arrow, beside the tip on the right or the left, or past its tail. */
type LabelSide = "tip" | "right" | "left" | "tail";

/** An arrow from a point along a screen direction, signed length in pixels, with a label; nothing for a force of zero. */
function force(ctx: Ctx2D, from: Pt, dir: Pt, len: number, color: string, label: string, theme: Theme, opts: { dashed?: boolean; font: string; side?: LabelSide }): void {
  if (dmath.abs(len) < 0.5) return;
  const sx = len > 0 ? dir[0] : -dir[0];
  const sy = len > 0 ? dir[1] : -dir[1];
  const to: Pt = [from[0] + dir[0] * len, from[1] + dir[1] * len];
  if (opts.dashed) {
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(from[0], from[1]);
    ctx.lineTo(to[0] - sx * 7, to[1] - sy * 7);
    ctx.stroke();
    ctx.restore();
    drawArrow(ctx, to[0] - sx * 8, to[1] - sy * 8, to[0], to[1], { color, width: 1.5 });
  } else {
    drawArrow(ctx, from[0], from[1], to[0], to[1], { color, width: 2.25 });
  }
  const side = opts.side ?? "tip";
  const style = { color: theme.ink, font: opts.font, baseline: "middle" as const, halo: theme.surface };
  if (side === "right") drawLabel(ctx, label, to[0] + 7, to[1] - sy * 4, { ...style, align: "left" });
  else if (side === "left") drawLabel(ctx, label, to[0] - 7, to[1] - sy * 4, { ...style, align: "right" });
  else if (side === "tail") drawLabel(ctx, label, from[0] - sx * 7, from[1] - sy * 9, { ...style, align: sx < -0.3 ? "left" : sx > 0.3 ? "right" : "center" });
  else drawLabel(ctx, label, to[0] + sx * 7, to[1] + sy * 9, { ...style, align: sx > 0.3 ? "left" : sx < -0.3 ? "right" : "center" });
}

/**
 * The block on its surface, seen from the side, the camera following it: ticks every meter along the surface, labelled
 * every two, slide past as it moves. The forces on it, to one scale: its weight mg from its center; the normal force N
 * up from the face it rests on; the friction f along that face, from its edge; the push F from the face it pulls.
 * Layers: `net`, the sum ΣF = ma above the block; `components`, the weight's parts along and across the slope (on a
 * slope only).
 */
function drawScene(ctx: Ctx2D, r: Rect, run: BlockRun, k: number, view: View, theme: Theme): void {
  const font = `11px ${theme.fontSans}`;
  const p = run.config.params;
  const s = run.scene;
  const layers = view.layers ?? {};
  const tl = run.timeline[0]!;
  const kk = Math.max(0, Math.min(k, run.frameCount - 1));
  const xb = tl[kk * DIM + 1]!;
  const push = tl[kk * DIM + 4]!;
  const friction = tl[kk * DIM + 5]!;
  const net = p.m * tl[kk * DIM + 3]!;
  drawLabel(ctx, text(view, "scene", "the block and the forces on it"), r.x, r.y + 5, { color: theme.ink, font, baseline: "middle" });
  drawLabel(ctx, `m = ${formatFixed(p.m, 1, view.number.decimal)} kg`, r.x + r.width, r.y + 5, { color: theme.ink, font, align: "right", baseline: "middle" });

  const plot = insetRect(r, { top: 14, left: 0, right: 0, bottom: 0 });
  const th = (p.theta * dmath.PI) / 180;
  const c = dmath.cos(th);
  const sn = dmath.sin(th);
  const u: Pt = [c, -sn];
  const n: Pt = [-sn, -c];
  const px = sceneScale(plot);
  const S = 0.9 * px;
  const P: Pt = [plot.x + plot.width * 0.5, plot.y + plot.height * 0.6];
  const at = (q: Pt, d: Pt, len: number): Pt => [q[0] + d[0] * len, q[1] + d[1] * len];

  ctx.save();
  ctx.beginPath();
  ctx.rect(plot.x, plot.y, plot.width, plot.height);
  ctx.clip();

  // The ground under the surface.
  const L = plot.width + plot.height;
  const left = at(P, u, -L);
  const right = at(P, u, L);
  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = theme.muted;
  ctx.beginPath();
  ctx.moveTo(left[0], left[1]);
  ctx.lineTo(right[0], right[1]);
  ctx.lineTo(right[0], plot.y + plot.height + L);
  ctx.lineTo(left[0], plot.y + plot.height + L);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = theme.muted;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(left[0], left[1]);
  ctx.lineTo(right[0], right[1]);
  ctx.stroke();

  // Ticks every meter along the surface, labelled every two (every five when they crowd), sliding past with the block.
  const reach = L / px;
  const every = px < 22 ? 5 : 2;
  for (let m = Math.ceil(xb - reach); m <= Math.floor(xb + reach); m++) {
    const q = at(P, u, (m - xb) * px);
    const major = m % every === 0;
    const tip = at(q, n, major ? -7 : -4);
    ctx.strokeStyle = theme.muted;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(q[0], q[1]);
    ctx.lineTo(tip[0], tip[1]);
    ctx.stroke();
    // No label under the block, where it would show through.
    if (major && dmath.abs(m - xb) > 0.6) {
      const lab = at(q, n, -17);
      drawLabel(ctx, formatFixed(m, 0, view.number.decimal), lab[0], lab[1], { color: theme.muted, font: `10px ${theme.fontMono}`, align: "center", baseline: "middle" });
    }
  }

  // The block: a square of side 0.9 m resting on the surface at x.
  const a0 = at(P, u, -S / 2);
  const a1 = at(P, u, S / 2);
  const a2 = at(a1, n, S);
  const a3 = at(a0, n, S);
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = theme.series[0];
  ctx.beginPath();
  ctx.moveTo(a0[0], a0[1]);
  ctx.lineTo(a1[0], a1[1]);
  ctx.lineTo(a2[0], a2[1]);
  ctx.lineTo(a3[0], a3[1]);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = theme.series[0];
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(a0[0], a0[1]);
  ctx.lineTo(a1[0], a1[1]);
  ctx.lineTo(a2[0], a2[1]);
  ctx.lineTo(a3[0], a3[1]);
  ctx.closePath();
  ctx.stroke();
  const C = at(P, n, S / 2);

  // The forces, to one scale. The push and the friction start at the face they point away from, so they stay clear of
  // the block; the sum ΣF lies above the block's upper side, right of the normal force, with its label at its right end.
  const k1 = (0.34 * Math.min(plot.width, plot.height)) / forceMax(run);
  const N1 = (x: number) => `${formatFixed(dmath.abs(x), 1, view.number.decimal)} N`;
  const opts = { font };
  if (layers["components"] !== false && p.theta > 0) {
    force(ctx, C, u, -s.along * k1, theme.muted, text(view, "along", "mg sin θ"), theme, { ...opts, dashed: true });
    force(ctx, C, n, -s.normal * k1, theme.muted, text(view, "across", "mg cos θ"), theme, { ...opts, dashed: true });
  }
  force(ctx, C, [0, 1], s.weight * k1, theme.ink, `mg = ${N1(s.weight)}`, theme, { ...opts, side: "left" });
  force(ctx, at(P, u, -S * 0.25), n, s.normal * k1, theme.ink, `N = ${N1(s.normal)}`, theme, { ...opts, side: "left" });
  force(ctx, at(at(P, u, friction > 0 ? S / 2 : -S / 2), n, 3), u, friction * k1, theme.series[2], `f = ${N1(friction)}`, theme, opts);
  force(ctx, at(at(P, n, S * 0.6), u, push > 0 ? S / 2 : -S / 2), u, push * k1, theme.series[1], `F = ${N1(push)}`, theme, opts);
  if (layers["net"] !== false) {
    const L = net * k1;
    const tail = at(at(P, n, S + 12), u, S / 4 + (L < 0 ? -L : 0));
    force(ctx, tail, u, L, theme.series[0], `ΣF = ${N1(net)}`, theme, { ...opts, side: L < 0 ? "tail" : "tip" });
  }
  ctx.restore();
}

/**
 * The forces along the slope at the present moment, positive up the slope: the push F, the weight's part −mg sin θ,
 * the friction f and their sum ΣF = ma, as bars from zero to one scale.
 */
function drawBars(ctx: Ctx2D, r: Rect, run: BlockRun, k: number, view: View, theme: Theme): void {
  const font = `11px ${theme.fontSans}`;
  const p = run.config.params;
  const tl = run.timeline[0]!;
  const kk = Math.max(0, Math.min(k, run.frameCount - 1));
  const push = tl[kk * DIM + 4]!;
  const friction = tl[kk * DIM + 5]!;
  const net = p.m * tl[kk * DIM + 3]!;
  const resting = pieceAt(run.scene.pieces, tl[kk * DIM]!).motion === 0;
  drawLabel(ctx, text(view, "bars", "forces along the slope (N), + up the slope"), r.x, r.y + 5, { color: theme.ink, font, baseline: "middle" });
  const rows: [string, number, string][] = [
    ["F", push, theme.series[1]],
    ["−mg sin θ", -run.scene.along, theme.ink],
    [resting ? text(view, "fStatic", "f, static") : text(view, "fKinetic", "f, kinetic"), friction, theme.series[2]],
    [`ΣF = ma`, net, theme.series[0]],
  ];
  let M = run.scene.along;
  for (const q of run.scene.pieces) M = Math.max(M, dmath.abs(q.push), dmath.abs(q.friction), dmath.abs(p.m * q.a));
  M = Math.max(M * 1.1, 1);
  const plot = insetRect(r, { top: 16, left: 78, right: 12, bottom: 2 });
  const zero = plot.x + plot.width / 2;
  const half = plot.width / 2 - 44;
  const step = plot.height / rows.length;
  ctx.save();
  ctx.strokeStyle = theme.grid;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(zero, plot.y);
  ctx.lineTo(zero, plot.y + plot.height);
  ctx.stroke();
  rows.forEach(([label, value, color], i) => {
    const cy = plot.y + step * (i + 0.5);
    drawLabel(ctx, label, plot.x - 8, cy, { color: theme.ink, font, align: "right", baseline: "middle" });
    const w = (value / M) * half;
    if (dmath.abs(w) > 0.25) {
      ctx.fillStyle = color;
      ctx.fillRect(w > 0 ? zero : zero + w, cy - 4, dmath.abs(w), 8);
    }
    drawLabel(ctx, formatFixed(value, 1, view.number.decimal), w >= 0 ? zero + w + 5 : zero + w - 5, cy, {
      color: theme.ink,
      font: `11px ${theme.fontMono}`,
      align: w >= 0 ? "left" : "right",
      baseline: "middle",
    });
  });
  ctx.restore();
}

/** A window [lo, hi] around values, never empty, with a little room on both sides. */
function span(values: readonly number[], pad = 0.12): [number, number] {
  let lo = 0;
  let hi = 0;
  for (const v of values) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  if (hi - lo < 1e-9) return [lo - 1, hi + 1];
  const d = hi - lo;
  return [lo - pad * d, hi + pad * d];
}

/** Velocity against time up to frame k, with the acceleration of the moment, a = ΣF/m, at the top right. */
function drawVelocity(ctx: Ctx2D, r: Rect, run: BlockRun, k: number, view: View, theme: Theme): void {
  const font = `11px ${theme.fontSans}`;
  const plot = insetRect(r, { left: 40, bottom: 19, right: 6, top: 16 });
  const tl = run.timeline[0]!;
  const vs: number[] = [];
  for (let j = 0; j < run.frameCount; j++) vs.push(tl[j * DIM + 2]!);
  const [y0, y1] = span(vs);
  const vp = createViewport({ x0: 0, x1: Math.max(run.scene.end, 0.5), y0, y1 }, plot);
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "t", xSpacing: 64, ySpacing: 30, fontSize: 11, edges: true });
  drawLabel(ctx, text(view, "velocity", "velocity v (m/s)"), r.x, r.y + 5, { color: theme.ink, font, baseline: "middle" });
  const kk = Math.max(0, Math.min(k, run.frameCount - 1));
  const a = tl[kk * DIM + 3]!;
  drawLabel(ctx, `a = ΣF/m = ${formatFixed(a, 2, view.number.decimal)} m/s²`, r.x + r.width - 6, r.y + 5, { color: theme.ink, font, align: "right", baseline: "middle" });
  const tNow = tl[kk * DIM]!;
  ctx.save();
  ctx.strokeStyle = theme.muted;
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 3]);
  ctx.beginPath();
  ctx.moveTo(vp.x(tNow), plot.y);
  ctx.lineTo(vp.x(tNow), plot.y + plot.height);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = theme.series[0];
  ctx.lineWidth = 2.25;
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let j = 0; j <= kk; j++) {
    const X = vp.x(tl[j * DIM]!);
    const Y = vp.y(tl[j * DIM + 2]!);
    if (j === 0) ctx.moveTo(X, Y);
    else ctx.lineTo(X, Y);
  }
  ctx.stroke();
  ctx.restore();
  drawMarker(ctx, vp.x(tNow), vp.y(tl[kk * DIM + 2]!), "filled", { color: theme.series[0], surface: theme.surface, r: 4 });
}

export function draw(ctx: Ctx2D, run: BlockRun, k: number, view: View, theme: Theme): void {
  const lay = layout(view.width, view.height);
  ctx.save();
  ctx.fillStyle = theme.surface;
  ctx.fillRect(0, 0, view.width, view.height);
  drawScene(ctx, lay.scene, run, k, view, theme);
  drawBars(ctx, lay.bars, run, k, view, theme);
  drawVelocity(ctx, lay.velocity, run, k, view, theme);
  drawLabel(ctx, formatClock(clock(run, k, view)), lay.scene.x + 4, 9, { color: theme.ink, font: `13px ${theme.fontMono}`, baseline: "top" });
  const tl = run.timeline[0]!;
  const kk = Math.max(0, Math.min(k, run.frameCount - 1));
  drawLabel(ctx, `x = ${formatFixed(tl[kk * DIM + 1]!, 2, view.number.decimal)} m`, lay.scene.x + lay.scene.width, 14, {
    color: theme.ink,
    font: `12px ${theme.fontMono}`,
    align: "right",
    baseline: "middle",
  });
  ctx.restore();
}
