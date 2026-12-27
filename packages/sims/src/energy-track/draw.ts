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
import { DIM, G, heightAt, potential, slopeAt, X_MAX, X_MIN, type EnergyParams, type EnergyScene } from "./model";

type EnergyRun = Run<EnergyParams, EnergyScene>;

/** The clock: the time each frame holds, in seconds to the hundredth. */
export function clock(run: EnergyRun, k: number, view: Pick<View, "number" | "text">): ClockReading {
  const kk = Math.max(0, Math.min(k, run.frameCount - 1));
  return { symbol: "t", value: formatFixed(run.timeline[0]![kk * DIM]!, 2, view.number.decimal), unit: "s" };
}

const text = (view: View, key: string, fallback: string) => view.text[key] ?? fallback;

export interface EnergyLayout {
  /** The car on its track. */
  track: Rect;
  /** The energy diagram: U(x) and the energy E. */
  diagram: Rect;
  /** The energies as bars. */
  bars: Rect;
}

const GAP = 10;

/** Three panels stacked under the band for the clock: the track, the energy diagram, and the energies. */
export function layout(width: number, height: number): EnergyLayout {
  const body = insetRect({ x: 0, y: 0, width, height }, { top: 30, right: 12, bottom: 6, left: 12 });
  const { x, y, width: W, height: H } = body;
  const free = H - 2 * GAP;
  const hs = [0.4, 0.34].map((s) => Math.round(s * free));
  const track = { x, y, width: W, height: hs[0]! };
  const diagram = { x, y: y + hs[0]! + GAP, width: W, height: hs[1]! };
  const bars = { x, y: diagram.y + hs[1]! + GAP, width: W, height: free - hs[0]! - hs[1]! };
  return { track, diagram, bars };
}

/** The plots of the track and the diagram share their left and right edges, so that x lines up between them. */
const PLOT = { left: 40, right: 8, top: 16, bottom: 19 };

/** The window of the track panel: x from the wall to the track's end, heights from the lower of the ground and h_ref to the higher of the top and h_ref. */
export function trackWindow(run: EnergyRun): { x0: number; x1: number; y0: number; y1: number } {
  const p = run.config.params;
  const ys = run.scene.profile.ys;
  const lo = Math.min(0, p.href);
  const hi = Math.max(1, p.href, ...ys);
  const span = hi - lo;
  return { x0: X_MIN - 0.3, x1: X_MAX + 0.3, y0: lo - 0.08 * span, y1: hi + 0.28 * span };
}

/** The largest speed the run reaches, m/s, never below 0.5. */
export function speedMax(run: EnergyRun): number {
  const tl = run.timeline[0]!;
  let max = 0.5;
  for (let j = 0; j < run.frameCount; j++) max = Math.max(max, dmath.abs(tl[j * DIM + 2]!));
  return max;
}

/** The range of energies the diagram shows, J: U on the track from 0 to 12 m and E, with zero. */
export function energyWindow(run: EnergyRun): { lo: number; hi: number } {
  const p = run.config.params;
  const E = run.scene.start.E;
  let lo = Math.min(0, E);
  let hi = Math.max(0, E);
  for (const y of run.scene.profile.ys) {
    const U = p.m * G * (y - p.href);
    lo = Math.min(lo, U);
    hi = Math.max(hi, U);
  }
  if (hi - lo < 1) hi = lo + 1;
  return { lo, hi };
}

/** The largest energy, in size, the run's bars reach, J, never below 1. */
export function energyMax(run: EnergyRun): number {
  const tl = run.timeline[0]!;
  let max = 1;
  for (let j = 0; j < run.frameCount; j++) {
    const o = j * DIM;
    for (let i = 4; i < 8; i++) max = Math.max(max, dmath.abs(tl[o + i]!));
  }
  return max;
}

type Pt = [number, number];

/**
 * A label in the monospaced face with subscripts: parts of text, each with or without a subscript drawn smaller and
 * lower. The face's width is known without measuring, 0.6 em a character, so the label can end or center where asked.
 */
function rich(ctx: Ctx2D, parts: readonly (readonly [string, string])[], x: number, y: number, theme: Theme, opts: { align?: "left" | "right" | "center"; size?: number; halo?: boolean } = {}): void {
  const size = opts.size ?? 11;
  const subSize = Math.round(size * 0.78);
  const w = (t: string, sz: number) => [...t].length * 0.6 * sz;
  const total = parts.reduce((acc, [t, sub]) => acc + w(t, size) + w(sub, subSize) + (sub ? 0.5 : 0), 0);
  let cx = opts.align === "right" ? x - total : opts.align === "center" ? x - total / 2 : x;
  const style = { color: theme.ink, baseline: "middle" as const, ...(opts.halo ? { halo: theme.surface } : {}) };
  for (const [t, sub] of parts) {
    if (t) drawLabel(ctx, t, cx, y, { ...style, font: `${size}px ${theme.fontMono}` });
    cx += w(t, size);
    if (sub) {
      drawLabel(ctx, sub, cx + 0.5, y + size * 0.32, { ...style, font: `${subSize}px ${theme.fontMono}` });
      cx += w(sub, subSize) + 0.5;
    }
  }
}

/** A zigzag spring from a to b, with flat ends. */
function spring(ctx: Ctx2D, a: Pt, b: Pt, width: number, color: string): void {
  const turns = 8;
  const ends = 0.1;
  const len = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1]));
  if (len < 1) return;
  const n: Pt = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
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

/** A curve y = f(x) from x0 to x1 in n pieces; `join` carries on the current path instead of starting one. */
function curve(ctx: Ctx2D, vp: Viewport, x0: number, x1: number, f: (x: number) => number, n: number, join = false): void {
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    if (i === 0 && !join) ctx.moveTo(vp.x(x), vp.y(f(x)));
    else ctx.lineTo(vp.x(x), vp.y(f(x)));
  }
}

/**
 * The car on its track, seen from the side: the track's height h(x) against x, heights to their own scale, marked on
 * the left. The wall at x = −2 m and, when there is one, the spring from it to its free end at x = 0, or to the car while
 * it presses on it. The height h_ref where U_g is zero, dashed. The car sits on the track, its velocity along the track
 * an arrow. Layer `height`: the car's height above h_ref. Layer `turning`: where the energy turns the car back, U = E.
 */
function drawTrack(ctx: Ctx2D, r: Rect, run: EnergyRun, k: number, view: View, theme: Theme): void {
  const font = `11px ${theme.fontSans}`;
  const p = run.config.params;
  const s = run.scene;
  const pr = s.profile;
  const layers = view.layers ?? {};
  const tl = run.timeline[0]!;
  const kk = Math.max(0, Math.min(k, run.frameCount - 1));
  const o = kk * DIM;
  const x = tl[o + 1]!;
  const v = tl[o + 2]!;
  const h = tl[o + 3]!;
  const dec = view.number.decimal;
  drawLabel(ctx, text(view, "track", "the car on its track, heights h (m)"), r.x, r.y + 5, { color: theme.ink, font, baseline: "middle" });
  drawLabel(ctx, `m = ${formatFixed(p.m, 1, dec)} kg`, r.x + r.width, r.y + 5, { color: theme.ink, font, align: "right", baseline: "middle" });
  const plot = insetRect(r, PLOT);
  const vp = createViewport(trackWindow(run), plot);
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "x", xSpacing: 56, ySpacing: 26, fontSize: 11, edges: true });

  ctx.save();
  ctx.beginPath();
  ctx.rect(plot.x, plot.y, plot.width, plot.height);
  ctx.clip();
  const track = (X: number) => heightAt(pr, X);
  const bottom = plot.y + plot.height;
  // The ground under the track.
  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = theme.muted;
  ctx.beginPath();
  ctx.moveTo(vp.x(X_MIN), bottom);
  curve(ctx, vp, X_MIN, X_MAX, track, 280, true);
  ctx.lineTo(vp.x(X_MAX), bottom);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = theme.muted;
  ctx.lineWidth = 2;
  ctx.beginPath();
  curve(ctx, vp, X_MIN, X_MAX, track, 280);
  ctx.stroke();

  // Where U_g = 0.
  const yr = vp.y(p.href);
  ctx.save();
  ctx.strokeStyle = theme.series[1];
  ctx.lineWidth = 1.25;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(plot.x, yr);
  ctx.lineTo(plot.x + plot.width, yr);
  ctx.stroke();
  ctx.restore();
  rich(ctx, [["U", "g"], [" = 0", ""]], plot.x + plot.width - 4, yr - 8, theme, { align: "right", halo: true });

  // The wall behind the spring, and the spring.
  const h0 = pr.ys[0]!;
  const wallX = vp.x(X_MIN);
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(wallX, vp.y(h0));
  ctx.lineTo(wallX, vp.y(h0) - 22);
  ctx.stroke();
  if (p.k > 0) {
    const yS = vp.y(h0) - 7;
    const free = vp.x(Math.min(x, 0)) - 12;
    spring(ctx, [wallX + 1.5, yS], [Math.max(wallX + 8, free), yS], 4, theme.series[2]);
    ctx.strokeStyle = theme.series[2];
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(Math.max(wallX + 8, free), yS - 6);
    ctx.lineTo(Math.max(wallX + 8, free), yS + 4);
    ctx.stroke();
  }

  // Where the energy turns the car back.
  if (layers["turning"] !== false) {
    for (const [X, at] of [
      [s.region.left, !s.region.wall],
      [s.region.right, !s.region.escapes],
    ] as const) {
      if (!at || s.region.right - s.region.left < 1e-6) continue;
      drawMarker(ctx, vp.x(X), vp.y(track(X)), "hollow", { color: theme.ink, surface: theme.surface, r: 4, width: 1.5 });
    }
  }

  // The car's height above h_ref.
  const P: Pt = [vp.x(x), vp.y(h)];
  if (layers["height"] !== false && dmath.abs(P[1] - yr) > 12) {
    ctx.save();
    ctx.strokeStyle = theme.series[1];
    ctx.lineWidth = 1.25;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(P[0], yr);
    ctx.lineTo(P[0], P[1]);
    ctx.stroke();
    ctx.restore();
    const value = ` = ${formatFixed(h - p.href, 2, dec)} m`;
    const parts: [string, string][] = p.href === 0 ? [["h" + value, ""]] : [["h − h", "ref"], [value, ""]];
    const right = P[0] < plot.x + plot.width * 0.62;
    rich(ctx, parts, P[0] + (right ? 6 : -6), (P[1] + yr) / 2, theme, { align: right ? "left" : "right", halo: true });
  }

  // The car: a box resting on the track, tilted with it, and its velocity along the track.
  const sl = slopeAt(pr, x);
  const dx = vp.sx;
  const dy = -vp.sy * sl;
  const len = Math.sqrt(dx * dx + dy * dy);
  const u: Pt = [dx / len, dy / len];
  const n: Pt = [u[1], -u[0]];
  const at = (q: Pt, d: Pt, l: number): Pt => [q[0] + d[0] * l, q[1] + d[1] * l];
  const L = 12;
  const Hc = 11;
  const c0 = at(P, u, -L);
  const c1 = at(P, u, L);
  const c2 = at(c1, n, Hc);
  const c3 = at(c0, n, Hc);
  const box = () => {
    ctx.beginPath();
    ctx.moveTo(c0[0], c0[1]);
    ctx.lineTo(c1[0], c1[1]);
    ctx.lineTo(c2[0], c2[1]);
    ctx.lineTo(c3[0], c3[1]);
    ctx.closePath();
  };
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = theme.series[0];
  box();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = theme.series[0];
  ctx.lineWidth = 2;
  box();
  ctx.stroke();
  const C = at(P, n, Hc / 2);
  const vlen = (dmath.abs(v) / speedMax(run)) * 0.2 * plot.width;
  if (vlen > 3) {
    const dir = v > 0 ? u : ([-u[0], -u[1]] as Pt);
    const from = at(C, dir, L);
    const tip = at(from, dir, vlen);
    drawArrow(ctx, from[0], from[1], tip[0], tip[1], { color: theme.series[0], width: 2.25 });
    const lab = at(tip, n, 10);
    drawLabel(ctx, `v = ${formatFixed(dmath.abs(v), 2, dec)} m/s`, lab[0], lab[1], {
      color: theme.ink,
      font,
      align: dir[0] > 0.3 ? "right" : dir[0] < -0.3 ? "left" : "center",
      baseline: "middle",
      halo: theme.surface,
    });
  }
  ctx.restore();
}

/**
 * The energy diagram: the potential energy U against x on the same axis as the track, U_g = m g (h(x) − h_ref) and,
 * off the track's start, U_g + ½ k x² with the spring; the energy E, a level line; the car a dot on U, and the gap from
 * U up to E its kinetic energy K. Layer `turning`: the band where U ≤ E, which the car cannot leave, and its ends,
 * where it turns back.
 */
function drawDiagram(ctx: Ctx2D, r: Rect, run: EnergyRun, k: number, view: View, theme: Theme): void {
  const font = `11px ${theme.fontSans}`;
  const p = run.config.params;
  const s = run.scene;
  const pr = s.profile;
  const layers = view.layers ?? {};
  const tl = run.timeline[0]!;
  const kk = Math.max(0, Math.min(k, run.frameCount - 1));
  const o = kk * DIM;
  const x = tl[o + 1]!;
  const E = s.start.E;
  const dec = view.number.decimal;
  drawLabel(ctx, text(view, "diagram", "energy diagram: U(x) and E (J)"), r.x, r.y + 5, { color: theme.ink, font, baseline: "middle" });
  const plot = insetRect(r, PLOT);
  const { lo, hi } = energyWindow(run);
  const span = hi - lo;
  const vp = createViewport({ x0: X_MIN - 0.3, x1: X_MAX + 0.3, y0: lo - 0.1 * span, y1: hi + 0.2 * span }, plot);
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "x", xSpacing: 56, ySpacing: 26, fontSize: 11, edges: true });
  ctx.save();
  ctx.beginPath();
  ctx.rect(plot.x, plot.y, plot.width, plot.height);
  ctx.clip();
  const U = (X: number) => potential(p, pr, X);
  const Ug = (X: number) => p.m * G * (heightAt(pr, X) - p.href);
  // The kinetic energy's band: between U and E where U ≤ E.
  const a = s.region.left;
  const b = s.region.right;
  if (layers["turning"] !== false && b - a > 1e-6) {
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = theme.series[0];
    ctx.beginPath();
    ctx.moveTo(vp.x(a), vp.y(E));
    curve(ctx, vp, a, b, U, 240, true);
    ctx.lineTo(vp.x(b), vp.y(E));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.strokeStyle = theme.series[1];
  ctx.lineWidth = 2;
  ctx.beginPath();
  curve(ctx, vp, X_MIN, X_MAX, Ug, 280);
  ctx.stroke();
  if (p.k > 0) {
    ctx.strokeStyle = theme.series[2];
    ctx.lineWidth = 2;
    ctx.beginPath();
    curve(ctx, vp, X_MIN, 0, U, 80);
    ctx.stroke();
  }
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(plot.x, vp.y(E));
  ctx.lineTo(plot.x + plot.width, vp.y(E));
  ctx.stroke();
  drawLabel(ctx, `E = ${formatFixed(E, 2, dec)} J`, plot.x + 4, vp.y(E) - 8, { color: theme.ink, font, baseline: "middle", halo: theme.surface });
  if (layers["turning"] !== false && b - a > 1e-6) {
    if (!s.region.wall) drawMarker(ctx, vp.x(a), vp.y(E), "hollow", { color: theme.ink, surface: theme.surface, r: 4, width: 1.5 });
    if (!s.region.escapes) drawMarker(ctx, vp.x(b), vp.y(E), "hollow", { color: theme.ink, surface: theme.surface, r: 4, width: 1.5 });
  }
  // The car: a dot on U, and K from U up to E.
  const Ux = U(x);
  const X = vp.x(x);
  if (dmath.abs(vp.y(Ux) - vp.y(E)) > 1) {
    ctx.strokeStyle = theme.series[0];
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(X, vp.y(Ux));
    ctx.lineTo(X, vp.y(E));
    ctx.stroke();
    const mid = (vp.y(Ux) + vp.y(E)) / 2;
    const right = X < plot.x + plot.width * 0.7;
    drawLabel(ctx, "K", X + (right ? 6 : -6), mid, { color: theme.ink, font: `12px ${theme.fontMono}`, align: right ? "left" : "right", baseline: "middle", halo: theme.surface });
  }
  drawMarker(ctx, X, vp.y(Ux), "filled", { color: theme.series[0], surface: theme.surface, r: 4.5 });
  ctx.restore();
}

/** The energies at the present moment, as bars to one scale: K, U_g, U_e, and their sum E, which stays what it was at the start. */
function drawBars(ctx: Ctx2D, r: Rect, run: EnergyRun, k: number, view: View, theme: Theme): void {
  const font = `11px ${theme.fontSans}`;
  const tl = run.timeline[0]!;
  const kk = Math.max(0, Math.min(k, run.frameCount - 1));
  const o = kk * DIM;
  const K = tl[o + 4]!;
  const Ug = tl[o + 5]!;
  const Ue = tl[o + 6]!;
  const E = tl[o + 7]!;
  const dec = view.number.decimal;
  drawLabel(ctx, text(view, "bars", "energy (J)"), r.x, r.y + 5, { color: theme.ink, font, baseline: "middle" });
  rich(ctx, [["E = K + U", "g"], [" + U", "e"]], r.x + r.width - 6, r.y + 5, theme, { align: "right" });
  const rows: [string, string, string, number, string][] = [
    ["K", "", text(view, "kinetic", "kinetic"), K, theme.series[0]],
    ["U", "g", text(view, "gravity", "gravity"), Ug, theme.series[1]],
    ["U", "e", text(view, "spring", "spring"), Ue, theme.series[2]],
    ["E", "", text(view, "total", "total"), E, theme.ink],
  ];
  let negative = false;
  for (let j = 0; j < run.frameCount; j++) if (tl[j * DIM + 5]! < -1e-9 || tl[j * DIM + 7]! < -1e-9) negative = true;
  const M = energyMax(run) * 1.05;
  const plot = insetRect(r, { top: 18, left: 96, right: 12, bottom: 2 });
  const zero = negative ? plot.x + plot.width / 2 : plot.x;
  const full = (negative ? plot.width / 2 : plot.width) - 48;
  const step = plot.height / rows.length;
  const bar = Math.max(4, Math.min(10, step * 0.45));
  ctx.save();
  ctx.strokeStyle = theme.grid;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(zero, plot.y);
  ctx.lineTo(zero, plot.y + plot.height);
  ctx.stroke();
  rows.forEach(([sym, sub, name, value, color], i) => {
    const cy = plot.y + step * (i + 0.5);
    const mono = `12px ${theme.fontMono}`;
    drawLabel(ctx, sym, r.x, cy, { color: theme.ink, font: mono, baseline: "middle" });
    if (sub) drawLabel(ctx, sub, r.x + 7.7, cy + 4, { color: theme.ink, font: `9px ${theme.fontMono}`, baseline: "middle" });
    drawLabel(ctx, name, r.x + 22, cy, { color: theme.ink, font, baseline: "middle" });
    const w = (value / M) * full;
    if (dmath.abs(w) > 0.25) {
      ctx.fillStyle = color;
      ctx.fillRect(w > 0 ? zero : zero + w, cy - bar / 2, dmath.abs(w), bar);
    }
    drawLabel(ctx, formatFixed(value, 2, dec), w >= 0 ? zero + w + 5 : zero + w - 5, cy, {
      color: theme.ink,
      font: `11px ${theme.fontMono}`,
      align: w >= 0 ? "left" : "right",
      baseline: "middle",
    });
  });
  ctx.restore();
}

export function draw(ctx: Ctx2D, run: EnergyRun, k: number, view: View, theme: Theme): void {
  const lay = layout(view.width, view.height);
  ctx.save();
  ctx.fillStyle = theme.surface;
  ctx.fillRect(0, 0, view.width, view.height);
  drawTrack(ctx, lay.track, run, k, view, theme);
  drawDiagram(ctx, lay.diagram, run, k, view, theme);
  drawBars(ctx, lay.bars, run, k, view, theme);
  drawLabel(ctx, formatClock(clock(run, k, view)), lay.track.x + 4, 9, { color: theme.ink, font: `13px ${theme.fontMono}`, baseline: "top" });
  const tl = run.timeline[0]!;
  const kk = Math.max(0, Math.min(k, run.frameCount - 1));
  const dec = view.number.decimal;
  drawLabel(ctx, `x = ${formatFixed(tl[kk * DIM + 1]!, 2, dec)} m   v = ${formatFixed(tl[kk * DIM + 2]!, 2, dec)} m/s`, lay.track.x + lay.track.width, 14, {
    color: theme.ink,
    font: `12px ${theme.fontMono}`,
    align: "right",
    baseline: "middle",
  });
  ctx.restore();
}
