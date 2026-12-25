import {
  clockAxisLabel,
  createViewport,
  dmath,
  drawAxes,
  drawLabel,
  drawMarker,
  formatClock,
  frameTime,
  insetRect,
  timeClock,
  type Ctx2D,
  type Rect,
  type Run,
  type Theme,
  type View,
  type Viewport,
} from "@phasorama/sim-core";
import { response, type DrivenParams, type DrivenScene } from "./model";

type DrivenRun = Run<DrivenParams, DrivenScene>;

/** The clock: time in seconds, as the lessons measure it. */
export const clock = timeClock<DrivenParams, DrivenScene>(1, "s");

export interface DrivenLayout {
  /** x(t) of every trajectory, with the drive and the steady swing. */
  time: Rect;
  /** The resonance curve, amplitude above and phase lag below; null when the `response` layer is off. */
  response: Rect | null;
}

const GAP = 14;

/**
 * Landscape (the lesson players on a wide screen) puts x(t) on the left and the response curves on the right;
 * portrait (a phone) puts x(t) on top and the curves below. Without the curves, x(t) fills the canvas below the
 * readout strip.
 */
export function layout(width: number, height: number, curves: boolean): DrivenLayout {
  const body = insetRect({ x: 0, y: 0, width, height }, { top: 34, right: 12, bottom: 12, left: 12 });
  if (!curves) return { time: body, response: null };
  const { x, y, width: W, height: H } = body;
  if (width > 1.25 * height) {
    const timeW = Math.round(0.56 * W);
    return {
      time: { x, y, width: timeW, height: H },
      response: { x: x + timeW + GAP, y, width: W - timeW - GAP, height: H },
    };
  }
  const rowA = Math.round(0.5 * H);
  return {
    time: { x, y, width: W, height: rowA },
    response: { x, y: y + rowA + GAP, width: W, height: H - rowA - GAP },
  };
}

const text = (view: View, key: string, fallback: string) => view.text[key] ?? fallback;

function clipTo(ctx: Ctx2D, r: Rect): void {
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.width, r.height);
  ctx.clip();
}

/** A function of the horizontal coordinate, drawn across the viewport about every 1.5 drawing units. */
function curve(ctx: Ctx2D, vp: Viewport, g: (w: number) => number): void {
  const n = Math.max(40, Math.ceil(vp.rect.width / 1.5));
  const { x0, x1 } = vp.window;
  ctx.beginPath();
  let pen = false;
  for (let i = 0; i <= n; i++) {
    const w = x0 + ((x1 - x0) * i) / n;
    const v = g(w);
    if (!Number.isFinite(v)) {
      pen = false;
      continue;
    }
    const px = vp.x(w);
    const py = vp.y(v);
    if (pen) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
    pen = true;
  }
  ctx.stroke();
}

/** x(t): the drive (scaled to the steady swing), the steady swing dashed, and every trajectory up to frame k. */
function drawTime(ctx: Ctx2D, r: Rect, run: DrivenRun, k: number, view: View, theme: Theme): void {
  const p = run.config.params;
  const plot = insetRect(r, { left: 34, bottom: 19, right: 18 });
  const vp = createViewport(run.scene.timeWindow, plot);
  drawAxes(ctx, vp, theme, { number: view.number, xLabel: clockAxisLabel(clock(run, k, view)), yLabel: "x", xSpacing: 60, ySpacing: Math.min(40, plot.height / 3), fontSize: 11, edges: true });
  const steady = run.scene.steady;
  ctx.save();
  clipTo(ctx, plot);
  ctx.lineJoin = "round";
  if (view.layers?.["drive"] !== false) {
    // Scaled so its peaks match the steady swing's: the lag between the two can be read off directly.
    const scale = steady ? steady.amplitude : 0.5 * run.scene.timeWindow.y1;
    ctx.strokeStyle = theme.muted;
    ctx.lineWidth = 1;
    curve(ctx, vp, (t) => scale * dmath.cos(p.omega * t));
  }
  if (steady && view.layers?.["steady"] !== false) {
    ctx.strokeStyle = theme.ink;
    ctx.lineWidth = 1.25;
    ctx.setLineDash([5, 4]);
    curve(ctx, vp, (t) => steady.amplitude * dmath.cos(p.omega * t - steady.phase));
    ctx.setLineDash([]);
  }
  ctx.lineWidth = 1.75;
  for (let i = 0; i < run.timeline.length; i++) {
    const tl = run.timeline[i]!;
    ctx.strokeStyle = theme.series[i % 3]!;
    ctx.beginPath();
    let pen = false;
    for (let f = 0; f <= k; f++) {
      const v = tl[2 * f]!;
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
  ctx.restore();
  const tk = vp.x(frameTime(run.config, k));
  for (let i = 0; i < run.timeline.length; i++) {
    const v = run.timeline[i]![2 * k]!;
    if (!Number.isFinite(v)) continue;
    const py = vp.y(v);
    if (py >= plot.y && py <= plot.y + plot.height) drawMarker(ctx, tk, py, "filled", { color: theme.series[i % 3]!, surface: theme.surface, r: 4 });
  }
}

/**
 * The largest |x| of the first trajectory over the last drive period up to frame k: how big the swing is so far.
 * It climbs toward the steady amplitude as the transient dies.
 */
export function swingSoFar(run: DrivenRun, k: number): number {
  const tl = run.timeline[0];
  if (!tl) return NaN;
  const h = run.config.dt * run.config.substeps;
  const back = Math.ceil(dmath.TAU / run.config.params.omega / h);
  let m = 0;
  for (let f = Math.max(0, k - back); f <= k; f++) {
    const v = Math.abs(tl[2 * f]!);
    if (Number.isFinite(v)) m = Math.max(m, v);
  }
  return m;
}

/**
 * The resonance curve A(ω) with the drive's ω marked, the theory's point on it (hollow) and the swing so far (filled,
 * the first trajectory's colour), and below it the phase lag φ(ω) from 0° to 180°. A dotted line marks ω₀.
 */
function drawResponse(ctx: Ctx2D, r: Rect, run: DrivenRun, k: number, view: View, theme: Theme): void {
  const p = run.config.params;
  const win = run.scene.responseWindow;
  const inner = insetRect(r, { left: 34, right: 18 });
  const ampH = Math.round(0.62 * (inner.height - 24));
  const ampRect: Rect = { x: inner.x, y: inner.y, width: inner.width, height: ampH };
  const phaseRect: Rect = { x: inner.x, y: inner.y + ampH + 24, width: inner.width, height: inner.height - ampH - 24 - 19 };
  const amp = createViewport(win, ampRect);
  const phase = createViewport({ x0: win.x0, x1: win.x1, y0: 0, y1: dmath.PI }, phaseRect);
  const font = `11px ${theme.fontMono}`;
  const label = `12px ${theme.fontSans}`;

  drawAxes(ctx, amp, theme, { number: view.number, xLabel: "ω", yLabel: "A", xSpacing: 56, ySpacing: Math.min(40, ampH / 3), fontSize: 11, edges: true });
  drawLabel(ctx, text(view, "amplitude", "amplitude"), ampRect.x + ampRect.width, ampRect.y + 2, { color: theme.muted, font: label, align: "right", baseline: "top", halo: theme.surface });

  // Phase panel: guides at 0°, 90° and 180°, vertical grid lines at the amplitude panel's ticks.
  ctx.save();
  ctx.strokeStyle = theme.grid;
  ctx.lineWidth = 1;
  for (const deg of [0, 90, 180]) {
    const py = phase.y((deg * dmath.PI) / 180);
    ctx.beginPath();
    ctx.moveTo(phaseRect.x, py);
    ctx.lineTo(phaseRect.x + phaseRect.width, py);
    ctx.stroke();
    drawLabel(ctx, `${deg}°`, phaseRect.x - 5, py, { color: theme.muted, font, align: "right", baseline: "middle" });
  }
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(phaseRect.x, phaseRect.y);
  ctx.lineTo(phaseRect.x, phaseRect.y + phaseRect.height);
  ctx.stroke();
  ctx.restore();
  drawLabel(ctx, text(view, "phase", "phase lag"), phaseRect.x + phaseRect.width, phaseRect.y + phaseRect.height - 2, {
    color: theme.muted,
    font: label,
    align: "right",
    baseline: "bottom",
    halo: theme.surface,
  });

  // ω₀, dotted, through both panels.
  ctx.save();
  ctx.strokeStyle = theme.muted;
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 3]);
  const x0 = amp.x(p.omega0);
  ctx.beginPath();
  ctx.moveTo(x0, ampRect.y);
  ctx.lineTo(x0, phaseRect.y + phaseRect.height);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  drawLabel(ctx, "ω₀", x0 + 4, ampRect.y + 2, { color: theme.muted, font, baseline: "top", halo: theme.surface });

  // The curves.
  ctx.save();
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.save();
  clipTo(ctx, ampRect);
  curve(ctx, amp, (w) => response(p, w)?.amplitude ?? NaN);
  ctx.restore();
  ctx.save();
  clipTo(ctx, { ...phaseRect, y: phaseRect.y - 3, height: phaseRect.height + 6 });
  curve(ctx, phase, (w) => response(p, w)?.phase ?? NaN);
  ctx.restore();

  // The drive's ω, through both panels.
  const xw = amp.x(p.omega);
  ctx.strokeStyle = theme.series[0];
  ctx.lineWidth = 1.25;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(xw, ampRect.y);
  ctx.lineTo(xw, ampRect.y + ampRect.height);
  ctx.moveTo(xw, phaseRect.y);
  ctx.lineTo(xw, phaseRect.y + phaseRect.height);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  const steady = run.scene.steady;
  const top = ampRect.y;
  const bottom = ampRect.y + ampRect.height;
  const so = swingSoFar(run, k);
  if (Number.isFinite(so)) drawMarker(ctx, xw, Math.max(top, Math.min(bottom, amp.y(so))), "filled", { color: theme.series[0], surface: theme.surface, r: 4.5 });
  if (steady) {
    const ya = amp.y(steady.amplitude);
    if (ya >= top) drawMarker(ctx, xw, ya, "hollow", { color: theme.ink, surface: theme.surface, r: 5 });
    drawMarker(ctx, xw, phase.y(steady.phase), "hollow", { color: theme.ink, surface: theme.surface, r: 5 });
  }
}

/**
 * One frame: x(t) with the drive and the steady swing, the response curves with the drive's ω and the swing so far,
 * and a t readout. Layers: `drive`, `steady`, `response` (all default on).
 */
export function draw(ctx: Ctx2D, run: DrivenRun, k: number, view: View, theme: Theme): void {
  const lay = layout(view.width, view.height, view.layers?.["response"] !== false);
  ctx.save();
  ctx.fillStyle = theme.surface;
  ctx.fillRect(0, 0, view.width, view.height);
  drawTime(ctx, lay.time, run, k, view, theme);
  if (lay.response) drawResponse(ctx, lay.response, run, k, view, theme);
  const readout = formatClock(clock(run, k, view));
  drawLabel(ctx, readout, lay.time.x + 4, 11, { color: theme.ink, font: `13px ${theme.fontMono}`, baseline: "top" });
  ctx.restore();
}
