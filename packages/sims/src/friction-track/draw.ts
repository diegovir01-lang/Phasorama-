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
import { DIM, G, heightAt, potential, region, slopeAt, X_MAX, X_MIN, type FrictionParams, type FrictionScene } from "./model";

type FrictionRun = Run<FrictionParams, FrictionScene>;

/** The clock: the time each frame holds, in seconds to the hundredth. */
export function clock(run: FrictionRun, k: number, view: Pick<View, "number" | "text">): ClockReading {
  const kk = Math.max(0, Math.min(k, run.frameCount - 1));
  return { symbol: "t", value: formatFixed(run.timeline[0]![kk * DIM]!, 2, view.number.decimal), unit: "s" };
}

const text = (view: View, key: string, fallback: string) => view.text[key] ?? fallback;

export interface FrictionLayout {
  /** The car on its track. */
  track: Rect;
  /** The energy diagram: U(x), the energy E and the energy E₀ it started with. */
  diagram: Rect;
  /** The energies against time, stacked. */
  energies: Rect;
}

const GAP = 10;

/** Three panels stacked under the band for the clock: the track, the energy diagram, and the energies against time. */
export function layout(width: number, height: number): FrictionLayout {
  const body = insetRect({ x: 0, y: 0, width, height }, { top: 30, right: 12, bottom: 6, left: 12 });
  const { x, y, width: W, height: H } = body;
  const free = H - 2 * GAP;
  const hs = [0.38, 0.32].map((s) => Math.round(s * free));
  const track = { x, y, width: W, height: hs[0]! };
  const diagram = { x, y: y + hs[0]! + GAP, width: W, height: hs[1]! };
  const energies = { x, y: diagram.y + hs[1]! + GAP, width: W, height: free - hs[0]! - hs[1]! };
  return { track, diagram, energies };
}

/** The plots of the track and the diagram share their left and right edges, so that x lines up between them. */
const PLOT = { left: 40, right: 8, top: 16, bottom: 19 };

/** The window of the track panel: x from the wall to the track's end, heights from the ground to above the top. */
export function trackWindow(run: FrictionRun): { x0: number; x1: number; y0: number; y1: number } {
  const hi = Math.max(1, ...run.scene.profile.ys);
  return { x0: X_MIN - 0.3, x1: X_MAX + 0.3, y0: -0.08 * hi, y1: 1.28 * hi };
}

/** The largest speed the run reaches, m/s, never below 0.5. */
export function speedMax(run: FrictionRun): number {
  const tl = run.timeline[0]!;
  let max = 0.5;
  for (let j = 0; j < run.frameCount; j++) max = Math.max(max, dmath.abs(tl[j * DIM + 2]!));
  return max;
}

/** The range of energies the diagram shows, J: U on the track from 0 to 12 m and the energy at the start, with zero. */
export function energyWindow(run: FrictionRun): { lo: number; hi: number } {
  const p = run.config.params;
  let hi = Math.max(0, run.scene.start.E);
  for (const y of run.scene.profile.ys) hi = Math.max(hi, p.m * G * y);
  return { lo: 0, hi: Math.max(hi, 1) };
}

/** The run's last moment, s: where the time axis of the energies ends. */
export function timeSpan(run: FrictionRun): number {
  return Math.max(run.scene.end, run.timeline[0]![(run.frameCount - 1) * DIM]!, 0.5);
}

type Pt = [number, number];

/**
 * A label in the monospaced face with subscripts: parts of text, each with or without a subscript drawn smaller and
 * lower. The face's width is known without measuring, 0.6 em a character, so the label can end or center where asked.
 */
function rich(ctx: Ctx2D, parts: readonly (readonly [string, string])[], x: number, y: number, theme: Theme, opts: { align?: "left" | "right" | "center"; size?: number; halo?: boolean } = {}): number {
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
  return total;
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

/** The frame's values: [t, x, v, h, K, U_g, U_e, Q, E]. */
function frame(run: FrictionRun, k: number): number[] {
  const kk = Math.max(0, Math.min(k, run.frameCount - 1));
  return Array.from(run.timeline[0]!.subarray(kk * DIM, (kk + 1) * DIM));
}

/**
 * The car on its track, seen from the side: the track's height h(x) against x, heights to their own scale, marked on
 * the left. The rough stretch in magenta under the track, with its μ. The wall at x = −2 m and, when there is one, the
 * spring from it to its free end at x = 0, or to the car while it presses on it. The car sits on the track, its velocity
 * along the track an arrow. Layer `height`: the car's height above the ground. Layer `turning`: how far its energy can
 * still take it, U = E.
 */
function drawTrack(ctx: Ctx2D, r: Rect, run: FrictionRun, k: number, view: View, theme: Theme): void {
  const font = `11px ${theme.fontSans}`;
  const p = run.config.params;
  const s = run.scene;
  const pr = s.profile;
  const layers = view.layers ?? {};
  const [, x, v, h, , , , , E] = frame(run, k) as [number, number, number, number, number, number, number, number, number];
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
  // The rough stretch: a magenta band along the track, under it.
  if (s.rough) {
    const { lo, hi } = s.rough;
    ctx.save();
    ctx.strokeStyle = theme.series[2];
    ctx.lineWidth = 7;
    ctx.lineCap = "butt";
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    curve(ctx, vp, lo, hi, (X) => track(X), Math.max(8, Math.round((hi - lo) * 24)));
    ctx.stroke();
    ctx.restore();
  }
  ctx.strokeStyle = theme.muted;
  ctx.lineWidth = 2;
  ctx.beginPath();
  curve(ctx, vp, X_MIN, X_MAX, track, 280);
  ctx.stroke();
  // Over the rough stretch, at the top of the plot: a magenta bracket from end to end, and μ under it.
  if (s.rough) {
    const xl = vp.x(Math.max(s.rough.lo, X_MIN));
    const xr = vp.x(Math.min(s.rough.hi, X_MAX));
    const yb = plot.y + 6;
    ctx.strokeStyle = theme.series[2];
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(xl, yb + 5);
    ctx.lineTo(xl, yb);
    ctx.lineTo(xr, yb);
    ctx.lineTo(xr, yb + 5);
    ctx.stroke();
    drawLabel(ctx, `μ = ${formatFixed(p.mu, 2, dec)}`, (xl + xr) / 2, yb + 11, {
      color: theme.ink,
      font: `11px ${theme.fontMono}`,
      align: "center",
      baseline: "middle",
      halo: theme.surface,
    });
  }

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
    spring(ctx, [wallX + 1.5, yS], [Math.max(wallX + 8, free), yS], 4, theme.ink);
    ctx.strokeStyle = theme.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(Math.max(wallX + 8, free), yS - 6);
    ctx.lineTo(Math.max(wallX + 8, free), yS + 4);
    ctx.stroke();
  }

  // How far the energy can still take the car.
  if (layers["turning"] !== false && dmath.abs(v) > 1e-9) {
    const reach = region(p, pr, x, E);
    for (const [X, at] of [
      [reach.left, !reach.wall],
      [reach.right, !reach.escapes],
    ] as const) {
      if (!at || reach.right - reach.left < 1e-6) continue;
      drawMarker(ctx, vp.x(X), vp.y(track(X)), "hollow", { color: theme.ink, surface: theme.surface, r: 4, width: 1.5 });
    }
  }

  // The car's height above the ground.
  const P: Pt = [vp.x(x), vp.y(h)];
  const y0 = vp.y(0);
  if (layers["height"] !== false && dmath.abs(P[1] - y0) > 12) {
    ctx.save();
    ctx.strokeStyle = theme.series[1];
    ctx.lineWidth = 1.25;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(P[0], y0);
    ctx.lineTo(P[0], P[1]);
    ctx.stroke();
    ctx.restore();
    const right = P[0] < plot.x + plot.width * 0.62;
    rich(ctx, [[`h = ${formatFixed(h, 2, dec)} m`, ""]], P[0] + (right ? 6 : -6), (P[1] + y0) / 2, theme, { align: right ? "left" : "right", halo: true });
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
    const ly = Math.max(plot.y + 8, Math.min(lab[1], plot.y + plot.height - 8));
    drawLabel(ctx, `v = ${formatFixed(dmath.abs(v), 2, dec)} m/s`, lab[0], ly, {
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
 * The energy diagram: the potential energy U against x on the same axis as the track, U_g = m g h(x) and, off the
 * track's start, U_g + ½ k x² with the spring; the energy E₀ the car started with, dashed, and its mechanical energy E
 * now, a level line that friction lowers; the car a dot on U, the gap from U up to E its kinetic energy K, and the gap
 * from E up to E₀ the thermal energy Q. Layer `turning`: the band where U ≤ E, which the car can no longer leave.
 */
function drawDiagram(ctx: Ctx2D, r: Rect, run: FrictionRun, k: number, view: View, theme: Theme): void {
  const font = `11px ${theme.fontSans}`;
  const p = run.config.params;
  const s = run.scene;
  const pr = s.profile;
  const layers = view.layers ?? {};
  const [, x, v, , , , , , E] = frame(run, k) as [number, number, number, number, number, number, number, number, number];
  const E0 = s.start.E;
  const dec = view.number.decimal;
  drawLabel(ctx, text(view, "diagram", "energy diagram: U(x), E and E₀ (J)"), r.x, r.y + 5, { color: theme.ink, font, baseline: "middle" });
  const plot = insetRect(r, PLOT);
  const { lo, hi } = energyWindow(run);
  const span = hi - lo;
  const vp = createViewport({ x0: X_MIN - 0.3, x1: X_MAX + 0.3, y0: lo - 0.1 * span, y1: hi + 0.22 * span }, plot);
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "x", xSpacing: 56, ySpacing: 26, fontSize: 11, edges: true });
  ctx.save();
  ctx.beginPath();
  ctx.rect(plot.x, plot.y, plot.width, plot.height);
  ctx.clip();
  const U = (X: number) => potential(p, pr, X);
  const Ug = (X: number) => p.m * G * heightAt(pr, X);
  if (layers["turning"] !== false && dmath.abs(v) > 1e-9) {
    const reach = region(p, pr, x, E);
    if (reach.right - reach.left > 1e-6) {
      ctx.save();
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = theme.series[0];
      ctx.beginPath();
      ctx.moveTo(vp.x(reach.left), vp.y(E));
      curve(ctx, vp, reach.left, reach.right, U, 240, true);
      ctx.lineTo(vp.x(reach.right), vp.y(E));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      if (!reach.wall) drawMarker(ctx, vp.x(reach.left), vp.y(E), "hollow", { color: theme.ink, surface: theme.surface, r: 4, width: 1.5 });
      if (!reach.escapes) drawMarker(ctx, vp.x(reach.right), vp.y(E), "hollow", { color: theme.ink, surface: theme.surface, r: 4, width: 1.5 });
    }
  }
  ctx.strokeStyle = theme.series[1];
  ctx.lineWidth = 2;
  ctx.beginPath();
  curve(ctx, vp, X_MIN, X_MAX, Ug, 280);
  ctx.stroke();
  if (p.k > 0) {
    ctx.strokeStyle = theme.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    curve(ctx, vp, X_MIN, 0, U, 80);
    ctx.stroke();
  }
  // E₀, dashed, and E now.
  ctx.save();
  ctx.strokeStyle = theme.muted;
  ctx.lineWidth = 1.25;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(plot.x, vp.y(E0));
  ctx.lineTo(plot.x + plot.width, vp.y(E0));
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(plot.x, vp.y(E));
  ctx.lineTo(plot.x + plot.width, vp.y(E));
  ctx.stroke();
  const close = dmath.abs(vp.y(E0) - vp.y(E)) < 14;
  rich(ctx, [["E", "0"], [` = ${formatFixed(E0, 2, dec)} J`, ""]], plot.x + plot.width - 4, vp.y(E0) - 8, theme, { align: "right", halo: true });
  if (!close) drawLabel(ctx, `E = ${formatFixed(E, 2, dec)} J`, plot.x + plot.width - 4, vp.y(E) - 8, { color: theme.ink, font, align: "right", baseline: "middle", halo: theme.surface });
  // The car: a dot on U, K from U up to E, and Q from E up to E₀.
  const Ux = U(x);
  const X = vp.x(x);
  const right = X < plot.x + plot.width * 0.6;
  const mark = (y1: number, y2: number, color: string, label: string) => {
    if (dmath.abs(vp.y(y1) - vp.y(y2)) <= 1) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(X, vp.y(y1));
    ctx.lineTo(X, vp.y(y2));
    ctx.stroke();
    if (dmath.abs(vp.y(y1) - vp.y(y2)) > 9) {
      drawLabel(ctx, label, X + (right ? 6 : -6), (vp.y(y1) + vp.y(y2)) / 2, { color: theme.ink, font: `12px ${theme.fontMono}`, align: right ? "left" : "right", baseline: "middle", halo: theme.surface });
    }
  };
  mark(Ux, E, theme.series[0], "K");
  mark(E, E0, theme.series[2], "Q");
  drawMarker(ctx, X, vp.y(Ux), "filled", { color: theme.series[0], surface: theme.surface, r: 4.5 });
  ctx.restore();
}

/**
 * The energies against time, stacked from the ground up: U_g, U_e, K and the thermal energy Q, up to the present
 * moment; their sum stays on the dashed line E₀. Above the plot, each one's value now.
 */
function drawEnergies(ctx: Ctx2D, r: Rect, run: FrictionRun, k: number, view: View, theme: Theme): void {
  const font = `11px ${theme.fontSans}`;
  const tl = run.timeline[0]!;
  const kk = Math.max(0, Math.min(k, run.frameCount - 1));
  const now = frame(run, k);
  const E0 = run.scene.start.E;
  const dec = view.number.decimal;
  drawLabel(ctx, text(view, "energies", "energies against time (J)"), r.x, r.y + 5, { color: theme.ink, font, baseline: "middle" });
  rich(ctx, [["E + Q = E", "0"]], r.x + r.width, r.y + 5, theme, { align: "right" });
  // Each one's value now, in a row above the plot.
  const items: [string, string, number, string][] = [
    ["K", "", now[4]!, theme.series[0]],
    ["U", "g", now[5]!, theme.series[1]],
    ["U", "e", now[6]!, theme.ink],
    ["Q", "", now[7]!, theme.series[2]],
  ];
  const rowY = r.y + 21;
  const cell = r.width / 4;
  items.forEach(([sym, sub, value, color], i) => {
    const x0 = r.x + i * cell;
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.6;
    ctx.fillRect(x0, rowY - 4, 9, 8);
    ctx.globalAlpha = 1;
    rich(ctx, [[sym, sub], [` ${formatFixed(value, 2, dec)}`, ""]], x0 + 13, rowY, theme);
  });
  const plot = insetRect(r, { left: PLOT.left, right: PLOT.right, top: 34, bottom: 17 });
  const T = timeSpan(run);
  const top = Math.max(E0, 1);
  const vp = createViewport({ x0: 0, x1: T, y0: 0, y1: top * 1.12 }, plot);
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: "t", xSpacing: 56, ySpacing: 22, fontSize: 11, edges: true });
  ctx.save();
  ctx.beginPath();
  ctx.rect(plot.x, plot.y, plot.width, plot.height);
  ctx.clip();
  // Bands: [lower, upper] sums of the frame's energies, from the ground up.
  const layersOf: [number[], string][] = [
    [[5], theme.series[1]],
    [[6], theme.ink],
    [[4], theme.series[0]],
    [[7], theme.series[2]],
  ];
  let below = (j: number) => 0 * j;
  for (const [idx, color] of layersOf) {
    const base = below;
    const upper = (j: number) => base(j) + idx.reduce((acc, i) => acc + tl[j * DIM + i]!, 0);
    ctx.save();
    ctx.globalAlpha = color === theme.ink ? 0.25 : 0.45;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let j = 0; j <= kk; j++) {
      const X = vp.x(tl[j * DIM]!);
      if (j === 0) ctx.moveTo(X, vp.y(upper(j)));
      else ctx.lineTo(X, vp.y(upper(j)));
    }
    for (let j = kk; j >= 0; j--) ctx.lineTo(vp.x(tl[j * DIM]!), vp.y(base(j)));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    below = upper;
  }
  ctx.save();
  ctx.strokeStyle = theme.muted;
  ctx.lineWidth = 1.25;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(plot.x, vp.y(E0));
  ctx.lineTo(plot.x + plot.width, vp.y(E0));
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 1;
  const Xn = vp.x(now[0]!);
  ctx.beginPath();
  ctx.moveTo(Xn, plot.y);
  ctx.lineTo(Xn, plot.y + plot.height);
  ctx.stroke();
  ctx.restore();
}

export function draw(ctx: Ctx2D, run: FrictionRun, k: number, view: View, theme: Theme): void {
  const lay = layout(view.width, view.height);
  ctx.save();
  ctx.fillStyle = theme.surface;
  ctx.fillRect(0, 0, view.width, view.height);
  drawTrack(ctx, lay.track, run, k, view, theme);
  drawDiagram(ctx, lay.diagram, run, k, view, theme);
  drawEnergies(ctx, lay.energies, run, k, view, theme);
  drawLabel(ctx, formatClock(clock(run, k, view)), lay.track.x + 4, 9, { color: theme.ink, font: `13px ${theme.fontMono}`, baseline: "top" });
  const now = frame(run, k);
  const dec = view.number.decimal;
  drawLabel(ctx, `x = ${formatFixed(now[1]!, 2, dec)} m   v = ${formatFixed(now[2]!, 2, dec)} m/s`, lay.track.x + lay.track.width, 14, {
    color: theme.ink,
    font: `12px ${theme.fontMono}`,
    align: "right",
    baseline: "middle",
  });
  ctx.restore();
}
