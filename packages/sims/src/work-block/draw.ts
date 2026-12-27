import {
  createViewport,
  dmath,
  drawArrow,
  drawAxes,
  drawLabel,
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
import { DIM, hasPull, type WorkParams, type WorkScene } from "./model";

type WorkRun = Run<WorkParams, WorkScene>;

/** The clock: the time each frame holds, in seconds to the hundredth. */
export function clock(run: WorkRun, k: number, view: Pick<View, "number" | "text">): ClockReading {
  const kk = Math.max(0, Math.min(k, run.frameCount - 1));
  return { symbol: "t", value: formatFixed(run.timeline[0]![kk * DIM]!, 2, view.number.decimal), unit: "s" };
}

const text = (view: View, key: string, fallback: string) => view.text[key] ?? fallback;

export interface WorkLayout {
  /** The block on its surface with the forces on it. */
  scene: Rect;
  /** The forces along the surface against position, the works as areas. */
  force: Rect;
  /** The work each force has done, as bars, beside the change in kinetic energy. */
  bars: Rect;
}

const GAP = 10;

/** Three panels stacked under the band for the clock: the scene, the forces against position, and the works. */
export function layout(width: number, height: number): WorkLayout {
  const body = insetRect({ x: 0, y: 0, width, height }, { top: 30, right: 12, bottom: 6, left: 12 });
  const { x, y, width: W, height: H } = body;
  const free = H - 2 * GAP;
  const hs = [0.4, 0.26].map((s) => Math.round(s * free));
  const scene = { x, y, width: W, height: hs[0]! };
  const force = { x, y: y + hs[0]! + GAP, width: W, height: hs[1]! };
  const bars = { x, y: force.y + hs[1]! + GAP, width: W, height: free - hs[0]! - hs[1]! };
  return { scene, force, bars };
}

/** The block's side, m: the block spans [x, x + SIDE] along the surface, its rear face at x. */
export const SIDE = 0.9;

/** The scene's scale: pixels per meter along the surface, so that about 7 m fit. */
export function sceneScale(r: Rect): number {
  return Math.min(r.width, r.height * 1.8) / 7;
}

/** The largest force the run shows, N: the weight, the rope, and every friction, spring and net force it reaches. */
export function forceMax(run: WorkRun): number {
  const tl = run.timeline[0]!;
  let max = Math.max(run.scene.weight, run.config.params.F);
  for (let j = 0; j < run.frameCount; j++) {
    const o = j * DIM;
    max = Math.max(max, dmath.abs(tl[o + 6]!), dmath.abs(tl[o + 7]!), dmath.abs(run.config.params.m * tl[o + 3]!));
  }
  return max;
}

/** The largest work or change in kinetic energy the run reaches, J, never below 1. */
export function workMax(run: WorkRun): number {
  const tl = run.timeline[0]!;
  let max = 1;
  for (let j = 0; j < run.frameCount; j++) {
    const o = j * DIM;
    const net = tl[o + 8]! + tl[o + 9]! + tl[o + 10]! + tl[o + 11]!;
    for (const w of [tl[o + 8]!, tl[o + 9]!, tl[o + 10]!, tl[o + 11]!, net]) max = Math.max(max, dmath.abs(w));
  }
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
  if (!label) return;
  const side = opts.side ?? "tip";
  const style = { color: theme.ink, font: opts.font, baseline: "middle" as const, halo: theme.surface };
  if (side === "right") drawLabel(ctx, label, to[0] + 7, to[1] - sy * 4, { ...style, align: "left" });
  else if (side === "left") drawLabel(ctx, label, to[0] - 7, to[1] - sy * 4, { ...style, align: "right" });
  else if (side === "tail") drawLabel(ctx, label, from[0] - sx * 7, from[1] - sy * 9, { ...style, align: sx < -0.3 ? "left" : sx > 0.3 ? "right" : "center" });
  else drawLabel(ctx, label, to[0] + sx * 7, to[1] + sy * 9, { ...style, align: sx > 0.3 ? "left" : sx < -0.3 ? "right" : "center" });
}

/** A zigzag spring from a to b, with flat ends and `turns` coils. */
function spring(ctx: Ctx2D, a: Pt, b: Pt, n: Pt, width: number, color: string): void {
  const turns = 9;
  const ends = 0.12;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  const at = (s: number, off: number): Pt => [a[0] + (b[0] - a[0]) * s + n[0] * off, a[1] + (b[1] - a[1]) * s + n[1] * off];
  const s0 = at(ends, 0);
  ctx.lineTo(s0[0], s0[1]);
  for (let i = 0; i < 2 * turns; i++) {
    const q = at(ends + ((1 - 2 * ends) * (i + 0.5)) / (2 * turns), i % 2 === 0 ? width : -width);
    ctx.lineTo(q[0], q[1]);
  }
  const s1 = at(1 - ends, 0);
  ctx.lineTo(s1[0], s1[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
  ctx.restore();
}

/**
 * The block on its surface, seen from the side, the camera following it: ticks every meter along the surface, labelled
 * every two, slide past as it moves. The stretch the rope pulls over is a band along the surface, from where the block
 * starts; the spring stands at the foot of the floor, its free end at x = 0. The forces on the block, to one scale: its
 * weight mg from its center; the normal force N up from the face it rests on; the friction f along that face; the rope's
 * pull F from the front face at the angle φ; the spring's push from the rear face. Under the surface, the displacement
 * d from the start. Layer `parts`: the rope's pull split into F cos φ along the surface and F sin φ across it.
 */
function drawScene(ctx: Ctx2D, r: Rect, run: WorkRun, k: number, view: View, theme: Theme): void {
  const font = `11px ${theme.fontSans}`;
  const p = run.config.params;
  const s = run.scene;
  const layers = view.layers ?? {};
  const tl = run.timeline[0]!;
  const kk = Math.max(0, Math.min(k, run.frameCount - 1));
  const o = kk * DIM;
  const xb = tl[o + 1]!;
  const pull = tl[o + 4]!;
  const normal = tl[o + 5]!;
  const friction = tl[o + 6]!;
  const push = tl[o + 7]!;
  drawLabel(ctx, text(view, "scene", "the block and the forces on it"), r.x, r.y + 5, { color: theme.ink, font, baseline: "middle" });
  drawLabel(ctx, `m = ${formatFixed(p.m, 1, view.number.decimal)} kg`, r.x + r.width, r.y + 5, { color: theme.ink, font, align: "right", baseline: "middle" });

  const plot = insetRect(r, { top: 14, left: 0, right: 0, bottom: 0 });
  const th = (p.theta * dmath.PI) / 180;
  const ph = (p.phi * dmath.PI) / 180;
  const c = dmath.cos(th);
  const sn = dmath.sin(th);
  const u: Pt = [c, -sn];
  const n: Pt = [-sn, -c];
  const px = sceneScale(plot);
  const S = SIDE * px;
  const P: Pt = [plot.x + plot.width * 0.5, plot.y + plot.height * 0.58];
  const at = (q: Pt, d: Pt, len: number): Pt => [q[0] + d[0] * len, q[1] + d[1] * len];
  const xc = xb + SIDE / 2;
  const map = (X: number): Pt => at(P, u, (X - xc) * px);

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

  // The rope's stretch, a band just under the surface from x₀ to x₀ + L.
  if (hasPull(p)) {
    const a0 = map(p.x0);
    const a1 = map(p.x0 + p.reach);
    const b1 = at(a1, n, -5);
    const b0 = at(a0, n, -5);
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = theme.series[1];
    ctx.beginPath();
    ctx.moveTo(a0[0], a0[1]);
    ctx.lineTo(a1[0], a1[1]);
    ctx.lineTo(b1[0], b1[1]);
    ctx.lineTo(b0[0], b0[1]);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.strokeStyle = theme.muted;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(left[0], left[1]);
  ctx.lineTo(right[0], right[1]);
  ctx.stroke();

  // Ticks every meter along the surface, labelled every two (every five when they crowd), sliding past with the block.
  const reach = L / px;
  const every = px < 22 ? 5 : 2;
  for (let m = Math.ceil(xc - reach); m <= Math.floor(xc + reach); m++) {
    const q = map(m);
    const major = m % every === 0;
    const tip = at(q, n, major ? -7 : -4);
    ctx.strokeStyle = theme.muted;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(q[0], q[1]);
    ctx.lineTo(tip[0], tip[1]);
    ctx.stroke();
    if (major && dmath.abs(m - xc) > 0.6) {
      const lab = at(q, n, -17);
      drawLabel(ctx, formatFixed(m, 0, view.number.decimal), lab[0], lab[1], { color: theme.muted, font: `10px ${theme.fontMono}`, align: "center", baseline: "middle" });
    }
  }

  // The spring: a wall at the foot, the coils to its free end at x = 0, or to the block while it presses on them.
  if (p.k > 0) {
    const rest = Math.max(1.2, s.compression + 0.6);
    const wall = map(-rest);
    const end = map(Math.min(xb, 0));
    const h = Math.min(S, 0.9 * px);
    const mid = at(wall, n, h / 2);
    const top = at(wall, n, h * 1.2);
    ctx.strokeStyle = theme.ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(wall[0], wall[1]);
    ctx.lineTo(top[0], top[1]);
    ctx.stroke();
    const e = at(end, n, h / 2);
    spring(ctx, mid, e, n, Math.max(3, h * 0.18), theme.ink);
    const p0 = at(e, n, -h * 0.25);
    const p1 = at(e, n, h * 0.25);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.lineTo(p1[0], p1[1]);
    ctx.stroke();
  }

  // The block: a square of side 0.9 m resting on the surface, its rear face at x.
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

  // The displacement from the start, under the tick labels.
  const d = xb - p.x0;
  if (dmath.abs(d) * px > 14) {
    const q0 = at(map(p.x0), n, -30);
    const q1 = at(map(xb), n, -30);
    drawArrow(ctx, q0[0], q0[1], q1[0], q1[1], { color: theme.ink, width: 1.25 });
    const mid = at([(q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2], n, -10);
    drawLabel(ctx, `d = ${formatFixed(d, 2, view.number.decimal)} m`, mid[0], mid[1], { color: theme.ink, font, align: "center", baseline: "middle", halo: theme.surface });
  }

  // The forces, to one scale.
  const k1 = (0.32 * Math.min(plot.width, plot.height)) / forceMax(run);
  const N1 = (x: number) => `${formatFixed(dmath.abs(x), 1, view.number.decimal)} N`;
  const opts = { font };
  force(ctx, C, [0, 1], s.weight * k1, theme.ink, `mg = ${N1(s.weight)}`, theme, { ...opts, side: "left" });
  force(ctx, at(P, u, -S * 0.25), n, normal * k1, theme.ink, `N = ${N1(normal)}`, theme, { ...opts, side: "left" });
  force(ctx, at(at(P, u, friction > 0 ? S / 2 : -S / 2), n, 3), u, friction * k1, theme.series[2], `f = ${N1(friction)}`, theme, opts);
  force(ctx, at(at(P, u, -S / 2), n, S * 0.3), u, push * k1, theme.ink, `Fₑ = ${N1(push)}`, theme, { ...opts, side: "left" });
  if (pull !== 0) {
    // The rope leaves the front face at the angle φ above the surface.
    const ru: Pt = [u[0] * dmath.cos(ph) + n[0] * dmath.sin(ph), u[1] * dmath.cos(ph) + n[1] * dmath.sin(ph)];
    const from = at(at(P, u, S / 2), n, S / 2);
    const rope = at(from, ru, plot.width);
    ctx.strokeStyle = theme.muted;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(from[0], from[1]);
    ctx.lineTo(rope[0], rope[1]);
    ctx.stroke();
    if (layers["parts"] !== false && p.phi !== 0) {
      force(ctx, from, u, pull * k1, theme.series[1], text(view, "pullAlong", "F cos φ"), theme, { ...opts, dashed: true, side: "right" });
      force(ctx, from, n, p.F * dmath.sin(ph) * k1, theme.series[1], text(view, "pullAcross", "F sin φ"), theme, { ...opts, dashed: true, side: "left" });
    }
    force(ctx, from, ru, p.F * k1, theme.series[1], `F = ${N1(p.F)}`, theme, opts);
  }
  ctx.restore();
}

/**
 * The forces along the surface against position, positive up the slope, over the part of the floor the block has
 * covered so far: the rope's pull F cos φ over its stretch, the spring's −kx, the friction and gravity's −mg sin θ.
 * Layer `areas`: the area under the rope's pull and the spring's force, from the start to the block, is the work each
 * has done.
 */
function drawForce(ctx: Ctx2D, r: Rect, run: WorkRun, k: number, view: View, theme: Theme): void {
  const font = `11px ${theme.fontSans}`;
  const p = run.config.params;
  const s = run.scene;
  const layers = view.layers ?? {};
  const tl = run.timeline[0]!;
  const kk = Math.max(0, Math.min(k, run.frameCount - 1));
  const xb = tl[kk * DIM + 1]!;
  drawLabel(ctx, text(view, "force", "forces along the surface F(x) (N)"), r.x, r.y + 5, { color: theme.ink, font, baseline: "middle" });
  if (layers["areas"] !== false) drawLabel(ctx, text(view, "areas", "area = work"), r.x + r.width - 6, r.y + 5, { color: theme.ink, font, align: "right", baseline: "middle" });
  let lo = p.x0;
  let hi = p.x0;
  let fmin = 0;
  let fmax = 0;
  for (let j = 0; j < run.frameCount; j++) {
    const o = j * DIM;
    lo = Math.min(lo, tl[o + 1]!);
    hi = Math.max(hi, tl[o + 1]!);
    for (const f of [tl[o + 4]!, tl[o + 6]!, tl[o + 7]!]) {
      fmin = Math.min(fmin, f);
      fmax = Math.max(fmax, f);
    }
  }
  fmin = Math.min(fmin, -s.along);
  if (hi - lo < 0.5) {
    lo -= 0.25;
    hi += 0.25;
  }
  const dy = Math.max(fmax - fmin, 1);
  const plot = insetRect(r, { left: 40, bottom: 19, right: 6, top: 16 });
  const vp = createViewport({ x0: lo - 0.04 * (hi - lo), x1: hi + 0.04 * (hi - lo), y0: fmin - 0.12 * dy, y1: fmax + 0.12 * dy }, plot);
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "x", xSpacing: 64, ySpacing: 28, fontSize: 11, edges: true });
  // The part of the floor covered so far.
  let a = p.x0;
  let b = p.x0;
  for (let j = 0; j <= kk; j++) {
    a = Math.min(a, tl[j * DIM + 1]!);
    b = Math.max(b, tl[j * DIM + 1]!);
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(plot.x, plot.y, plot.width, plot.height);
  ctx.clip();
  const fill = (x0: number, x1: number, f: (x: number) => number, color: string, alpha: number) => {
    if (dmath.abs(x1 - x0) < 1e-9) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(vp.x(x0), vp.y(0));
    const N = 24;
    for (let i = 0; i <= N; i++) {
      const X = x0 + ((x1 - x0) * i) / N;
      ctx.lineTo(vp.x(X), vp.y(f(X)));
    }
    ctx.lineTo(vp.x(x1), vp.y(0));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  const line = (x0: number, x1: number, f: (x: number) => number, color: string, dashed = false) => {
    if (x1 - x0 < 1e-9) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    if (dashed) ctx.setLineDash([5, 4]);
    ctx.beginPath();
    const N = 24;
    for (let i = 0; i <= N; i++) {
      const X = x0 + ((x1 - x0) * i) / N;
      if (i === 0) ctx.moveTo(vp.x(X), vp.y(f(X)));
      else ctx.lineTo(vp.x(X), vp.y(f(X)));
    }
    ctx.stroke();
    ctx.restore();
  };
  const pullAlong = s.pullAlong;
  const rope0 = p.x0;
  const rope1 = p.x0 + p.reach;
  const springF = (x: number) => -p.k * x;
  if (layers["areas"] !== false) {
    if (hasPull(p)) fill(rope0, Math.max(rope0, Math.min(rope1, xb)), () => pullAlong, theme.series[1], 0.25);
    if (p.k > 0) fill(Math.min(p.x0, 0), Math.min(xb, 0), springF, theme.ink, 0.14);
  }
  if (s.along > 0) line(a, b, () => -s.along, theme.muted, true);
  if (hasPull(p)) line(Math.max(a, rope0), Math.min(b, rope1), () => pullAlong, theme.series[1]);
  if (p.k > 0) line(a, Math.min(b, 0), springF, theme.ink);
  // The friction, from the frames: it flips with the direction of motion and steps where the normal force changes.
  ctx.save();
  ctx.strokeStyle = theme.series[2];
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  let open = false;
  let prev = 0;
  for (let j = 0; j <= kk; j++) {
    const o = j * DIM;
    const f = tl[o + 6]!;
    const X = vp.x(tl[o + 1]!);
    const Y = vp.y(f);
    if (!open || dmath.abs(f - prev) > 1e-9) {
      if (open) ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(X, Y);
      open = true;
    } else ctx.lineTo(X, Y);
    prev = f;
  }
  if (open) ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = theme.muted;
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 3]);
  ctx.beginPath();
  ctx.moveTo(vp.x(xb), plot.y);
  ctx.lineTo(vp.x(xb), plot.y + plot.height);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

/**
 * The work each force has done from the start to the present moment, as bars from zero to one scale: the rope's, the
 * normal force's (always zero), gravity's, the friction's and the spring's, their sum, and beside it the change in the
 * kinetic energy ½mv² − ½mv₀², which the sum equals: the work–energy theorem.
 */
function drawBars(ctx: Ctx2D, r: Rect, run: WorkRun, k: number, view: View, theme: Theme): void {
  const font = `11px ${theme.fontSans}`;
  const tl = run.timeline[0]!;
  const kk = Math.max(0, Math.min(k, run.frameCount - 1));
  const o = kk * DIM;
  const wF = tl[o + 8]!;
  const wg = tl[o + 9]!;
  const wf = tl[o + 10]!;
  const ws = tl[o + 11]!;
  const K = tl[o + 12]!;
  const dK = K - run.scene.K0;
  drawLabel(ctx, text(view, "bars", "work done since the start (J)"), r.x, r.y + 5, { color: theme.ink, font, baseline: "middle" });
  drawLabel(ctx, `K = ½mv² = ${formatFixed(K, 1, view.number.decimal)} J`, r.x + r.width - 6, r.y + 5, { color: theme.ink, font, align: "right", baseline: "middle" });
  // Each row: the symbol of the lessons, its subscript (drawn smaller and lower), the force's name, the value, its color.
  const rows: [string, string, string, number, string, boolean][] = [
    ["W", "F", text(view, "wRope", "rope"), wF, theme.series[1], false],
    ["W", "N", text(view, "wNormal", "normal"), 0, theme.ink, false],
    ["W", "g", text(view, "wGravity", "gravity"), wg, theme.ink, false],
    ["W", "f", text(view, "wFriction", "friction"), wf, theme.series[2], false],
    ["W", "e", text(view, "wSpring", "spring"), ws, theme.ink, false],
    ["ΣW", "", text(view, "wNet", "sum"), wF + wg + wf + ws, theme.series[0], false],
    ["ΔK", "", "", dK, theme.series[0], true],
  ];
  const M = workMax(run) * 1.05;
  const plot = insetRect(r, { top: 16, left: 92, right: 12, bottom: 2 });
  const zero = plot.x + plot.width / 2;
  const half = plot.width / 2 - 48;
  const step = plot.height / rows.length;
  const bar = Math.max(4, Math.min(9, step * 0.45));
  ctx.save();
  ctx.strokeStyle = theme.grid;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(zero, plot.y);
  ctx.lineTo(zero, plot.y + plot.height);
  ctx.stroke();
  rows.forEach(([sym, sub, name, value, color, outline], i) => {
    const cy = plot.y + step * (i + 0.5);
    // The symbol in the monospaced face, whose width is known without measuring: 0.6 em a character.
    const mono = `12px ${theme.fontMono}`;
    drawLabel(ctx, sym, r.x, cy, { color: theme.ink, font: mono, baseline: "middle" });
    const after = r.x + 7.2 * sym.length;
    if (sub) drawLabel(ctx, sub, after + 0.5, cy + 4, { color: theme.ink, font: `9px ${theme.fontMono}`, baseline: "middle" });
    if (name) drawLabel(ctx, name, r.x + 24, cy, { color: theme.ink, font, baseline: "middle" });
    const w = (value / M) * half;
    if (dmath.abs(w) > 0.25) {
      if (outline) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(w > 0 ? zero : zero + w, cy - bar / 2, dmath.abs(w), bar);
      } else {
        ctx.fillStyle = color;
        ctx.fillRect(w > 0 ? zero : zero + w, cy - bar / 2, dmath.abs(w), bar);
      }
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

export function draw(ctx: Ctx2D, run: WorkRun, k: number, view: View, theme: Theme): void {
  const lay = layout(view.width, view.height);
  ctx.save();
  ctx.fillStyle = theme.surface;
  ctx.fillRect(0, 0, view.width, view.height);
  drawScene(ctx, lay.scene, run, k, view, theme);
  drawForce(ctx, lay.force, run, k, view, theme);
  drawBars(ctx, lay.bars, run, k, view, theme);
  drawLabel(ctx, formatClock(clock(run, k, view)), lay.scene.x + 4, 9, { color: theme.ink, font: `13px ${theme.fontMono}`, baseline: "top" });
  const tl = run.timeline[0]!;
  const kk = Math.max(0, Math.min(k, run.frameCount - 1));
  const dec = view.number.decimal;
  drawLabel(ctx, `x = ${formatFixed(tl[kk * DIM + 1]!, 2, dec)} m   v = ${formatFixed(tl[kk * DIM + 2]!, 2, dec)} m/s`, lay.scene.x + lay.scene.width, 14, {
    color: theme.ink,
    font: `12px ${theme.fontMono}`,
    align: "right",
    baseline: "middle",
  });
  ctx.restore();
}
