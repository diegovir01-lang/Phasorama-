import {
  createViewport,
  dmath,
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
import { evaluate, isRounding, middle, node, RULES, stageAt, TABLE_N, type RiemannParams, type RiemannScene, type Rule } from "./model";

type RiemannRun = Run<RiemannParams, RiemannScene>;

/** The number of strips n of the stage on show. */
const stripsReading = (run: RiemannRun, stage: number): ClockReading => ({ symbol: "n", value: String(run.scene.stages[stage]) });

/** The clock: the number of strips n on show, which doubles as the run plays, as the lessons write Sₙ. */
export const clock = (run: RiemannRun, k: number): ClockReading => stripsReading(run, shownStage(run, k));

export interface RiemannLayout {
  landscape: boolean;
  /** f and the strips of the rule. */
  main: Rect;
  /** One row under the main plot. */
  legend: Rect;
  /** |I − S_n| against n, both on logarithmic scales. */
  error: Rect;
}

const STRIP = 34;
const GAP = 14;
const LEGEND = 16;
/** log₁₀ of |error|: from far below the smallest error the table holds to above the largest. */
const ERROR_WINDOW = { y0: -13.5, y1: 1.5 };
/** Strips are filled lightly, so the curve stays visible through them. */
const FILL = 0.2;
/** The points where a rule takes its heights are marked while the strips are wide enough to tell them apart. */
const MARK_UP_TO = 16;

/**
 * Portrait (the page player, 9:16 videos): f and the strips on top, the error plot under them. Landscape
 * (16:9): f and the strips on the left, the error plot on the right.
 */
export function layout(width: number, height: number): RiemannLayout {
  const body = insetRect({ x: 0, y: 0, width, height }, { top: STRIP, right: 12, bottom: 12, left: 12 });
  const { x, y, width: W, height: H } = body;
  if (width > 1.25 * height) {
    const leftW = Math.round(0.58 * W);
    return {
      landscape: true,
      main: { x, y, width: leftW, height: H - LEGEND - 8 },
      legend: { x, y: y + H - LEGEND, width: leftW, height: LEGEND },
      error: { x: x + leftW + GAP, y, width: W - leftW - GAP, height: H },
    };
  }
  const mainH = Math.round(0.5 * H);
  const legendY = y + mainH + 6;
  const errorY = legendY + LEGEND + GAP;
  return {
    landscape: false,
    main: { x, y, width: W, height: mainH },
    legend: { x, y: legendY, width: W, height: LEGEND },
    error: { x, y: errorY, width: W, height: y + H - errorY },
  };
}

const DEFAULT_TEXT: Record<string, string> = {
  fn_square: "x²",
  fn_sine: "sin x",
  fn_cubic: "x³ − 3x",
  fn_gauss: "e^(−x²)",
  fn_force: "4/x²",
  fn_sqrt: "√x",
  rule_left: "left sum",
  rule_right: "right sum",
  rule_midpoint: "midpoint rule",
  rule_trapezoid: "trapezoid rule",
  rule_simpson: "Simpson's rule",
  adds: "adds",
  subtracts: "subtracts",
  error: "|error|",
  exact: "exact",
  slope: "slope",
};
const text = (view: View, key: string) => view.text[key] ?? DEFAULT_TEXT[key] ?? key;

function clipTo(ctx: Ctx2D, r: Rect): void {
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.width, r.height);
  ctx.clip();
}

/** The strip count shown at frame k. */
export function shownStage(run: RiemannRun, k: number): number {
  return stageAt(k, run.scene.stages.length, run.config.frames);
}

/**
 * The top of strip i as the rule draws it, sampled at `count` + 1 points: a level line for the three sums,
 * the chord for the trapezoid, the parabola through the ends and the middle for Simpson.
 */
function stripTop(scene: RiemannScene, n: number, i: number): [number, number][] {
  const { fn, rule } = scene;
  const x0 = node(fn, n, i);
  const x1 = node(fn, n, i + 1);
  const f0 = evaluate(fn, x0);
  const f1 = evaluate(fn, x1);
  switch (rule) {
    case "left":
      return [
        [x0, f0],
        [x1, f0],
      ];
    case "right":
      return [
        [x0, f1],
        [x1, f1],
      ];
    case "midpoint": {
      const fm = evaluate(fn, middle(fn, n, i));
      return [
        [x0, fm],
        [x1, fm],
      ];
    }
    case "trapezoid":
      return [
        [x0, f0],
        [x1, f1],
      ];
    case "simpson": {
      // Lagrange's form of the parabola through (x0, f0), (xm, fm), (x1, f1), with u from 0 to 1 across the strip.
      const fm = evaluate(fn, middle(fn, n, i));
      const count = 16;
      const pts: [number, number][] = [];
      for (let j = 0; j <= count; j++) {
        const u = j / count;
        pts.push([x0 + u * (x1 - x0), f0 * (1 - u) * (1 - 2 * u) + 4 * fm * u * (1 - u) + f1 * u * (2 * u - 1)]);
      }
      return pts;
    }
  }
}

/** Where the rule evaluates f on strip i. */
function samplePoints(scene: RiemannScene, n: number, i: number): number[] {
  const { fn } = scene;
  switch (scene.rule) {
    case "left":
      return [node(fn, n, i)];
    case "right":
      return [node(fn, n, i + 1)];
    case "midpoint":
      return [middle(fn, n, i)];
    case "trapezoid":
      return [node(fn, n, i), node(fn, n, i + 1)];
    case "simpson":
      return [node(fn, n, i), middle(fn, n, i), node(fn, n, i + 1)];
  }
}

function stripPath(ctx: Ctx2D, vp: Viewport, scene: RiemannScene, n: number): void {
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const top = stripTop(scene, n, i);
    ctx.moveTo(vp.x(top[0]![0]), vp.y(0));
    for (const [x, y] of top) ctx.lineTo(vp.x(x), vp.y(y));
    ctx.lineTo(vp.x(top[top.length - 1]![0]), vp.y(0));
    ctx.closePath();
  }
}

function strokeCurve(ctx: Ctx2D, vp: Viewport, scene: RiemannScene): void {
  ctx.beginPath();
  for (let i = 0; i < scene.xs.length; i++) {
    const px = vp.x(scene.xs[i]!);
    const py = vp.y(scene.fx[i]!);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

function drawMain(ctx: Ctx2D, rect: Rect, run: RiemannRun, stage: number, view: View, theme: Theme): void {
  const scene = run.scene;
  const n = scene.stages[stage]!;
  // When x = 0 is outside the window the y-axis runs along the left edge, with its numbers to its left.
  const plot = scene.window.x0 > 0 ? insetRect(rect, { left: 26 }) : rect;
  const vp = createViewport(scene.window, plot);
  const axes = { number: view.number, xLabel: "x", yLabel: "y", xSpacing: 60, ySpacing: 50, fontSize: 11 };
  drawAxes(ctx, vp, theme, axes);
  const r = plot;
  const zero = Math.max(r.y, Math.min(r.y + r.height, vp.y(0)));
  const above: Rect = { x: r.x, y: r.y, width: r.width, height: zero - r.y };
  const below: Rect = { x: r.x, y: zero, width: r.width, height: r.y + r.height - zero };
  // Each strip is drawn twice: in blue where it lies above the axis and adds to the sum, in orange where it
  // lies below and subtracts.
  for (const [part, color] of [
    [above, theme.series[0]],
    [below, theme.series[1]],
  ] as const) {
    if (part.height <= 0) continue;
    ctx.save();
    clipTo(ctx, part);
    stripPath(ctx, vp, scene, n);
    ctx.globalAlpha = FILL;
    ctx.fillStyle = color;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = n > 32 ? 0.75 : 1.25;
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.restore();
  }
  // The axes again, without the grid, so the strips never cover their numbers.
  drawAxes(ctx, vp, theme, { ...axes, grid: false });
  ctx.save();
  clipTo(ctx, r);
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 1.75;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  strokeCurve(ctx, vp, scene);
  ctx.restore();
  if (n <= MARK_UP_TO) {
    const seen = new Set<number>();
    for (let i = 0; i < n; i++) {
      for (const x of samplePoints(scene, n, i)) {
        if (seen.has(x)) continue;
        seen.add(x);
        drawMarker(ctx, vp.x(x), vp.y(evaluate(scene.fn, x)), "filled", { color: theme.ink, surface: theme.surface, r: n > 8 ? 2.5 : 3.5 });
      }
    }
  }
}

function drawLegend(ctx: Ctx2D, r: Rect, run: RiemannRun, view: View, theme: Theme): void {
  const scene = run.scene;
  const col = r.width / 3;
  const mid = r.y + r.height / 2;
  const font = `12px ${theme.fontSans}`;
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 1.75;
  ctx.beginPath();
  ctx.moveTo(r.x, mid);
  ctx.lineTo(r.x + 20, mid);
  ctx.stroke();
  drawLabel(ctx, `f(x) = ${text(view, `fn_${scene.fn}`)}`, r.x + 26, mid, { color: theme.ink, font, baseline: "middle" });
  const swatch = (x: number, color: string, label: string) => {
    ctx.globalAlpha = 2 * FILL;
    ctx.fillStyle = color;
    ctx.fillRect(x, mid - 6, 18, 12);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(x, mid - 6, 18, 12);
    drawLabel(ctx, label, x + 24, mid, { color: theme.ink, font, baseline: "middle" });
  };
  swatch(r.x + 1.3 * col, theme.series[0], text(view, "adds"));
  if (scene.negative) swatch(r.x + 2.2 * col, theme.series[1], text(view, "subtracts"));
  ctx.restore();
}

const SUPERSCRIPT: Record<string, string> = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
/** 10⁻⁶ and the like, for the error axis. */
export const powerOfTen = (k: number) => `10${[...String(k)].map((c) => SUPERSCRIPT[c] ?? c).join("")}`;

/** log₁₀|e|, or the floor of the plot when e is rounding. */
const errorY = (e: number, exact: number) => (isRounding(e, exact) ? ERROR_WINDOW.y0 : Math.max(ERROR_WINDOW.y0, dmath.log10(Math.abs(e))));

function drawError(ctx: Ctx2D, r: Rect, run: RiemannRun, stage: number, view: View, theme: Theme): void {
  const scene = run.scene;
  const plot = insetRect(r, { left: 38, bottom: 20, top: 18 });
  const last = TABLE_N[TABLE_N.length - 1]!;
  const vp = createViewport({ x0: -0.12, x1: dmath.log10(last) + 0.12, y0: ERROR_WINDOW.y0, y1: ERROR_WINDOW.y1 }, plot);
  const font = `11px ${theme.fontMono}`;
  const tick = { color: theme.muted, font, halo: theme.surface, haloWidth: 3 };
  ctx.save();
  ctx.strokeStyle = theme.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const m of TABLE_N) {
    ctx.moveTo(vp.x(dmath.log10(m)), plot.y);
    ctx.lineTo(vp.x(dmath.log10(m)), plot.y + plot.height);
  }
  for (let k = 0; k >= -12; k -= 3) {
    ctx.moveTo(plot.x, vp.y(k));
    ctx.lineTo(plot.x + plot.width, vp.y(k));
  }
  ctx.stroke();
  ctx.strokeStyle = theme.muted;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(plot.x, plot.y);
  ctx.lineTo(plot.x, plot.y + plot.height);
  ctx.lineTo(plot.x + plot.width, plot.y + plot.height);
  ctx.stroke();
  ctx.restore();
  // n on a doubling scale, labeled every other step; |error| in decades, labeled every third.
  TABLE_N.forEach((m, j) => {
    if (j % 2 === 0) drawLabel(ctx, String(m), vp.x(dmath.log10(m)), plot.y + plot.height + 4, { ...tick, align: "center", baseline: "top" });
  });
  for (let k = 0; k >= -12; k -= 3) drawLabel(ctx, powerOfTen(k), plot.x - 5, vp.y(k), { ...tick, align: "right", baseline: "middle" });
  const name = { color: theme.ink, font: `italic 13px ${theme.fontSans}`, halo: theme.surface, haloWidth: 4 };
  drawLabel(ctx, "n", plot.x + plot.width, plot.y + plot.height - 6, { ...name, align: "right", baseline: "bottom" });
  drawLabel(ctx, text(view, "error"), plot.x + 6, r.y + 2, { ...name, align: "left", baseline: "top" });

  const px = (m: number) => vp.x(dmath.log10(m));
  ctx.save();
  clipTo(ctx, plot);
  ctx.lineJoin = "round";
  // The other rules, thin and gray, for comparison; the chosen one on top, in blue.
  for (const rule of RULES) {
    if (rule === scene.rule) continue;
    ctx.strokeStyle = theme.field;
    ctx.lineWidth = 1;
    ctx.beginPath();
    scene.errors[rule].forEach((e, j) => {
      const y = vp.y(errorY(e, scene.exact));
      if (j === 0) ctx.moveTo(px(TABLE_N[j]!), y);
      else ctx.lineTo(px(TABLE_N[j]!), y);
    });
    ctx.stroke();
  }
  const errors = scene.errors[scene.rule];
  ctx.strokeStyle = theme.series[0];
  ctx.lineWidth = 2;
  ctx.beginPath();
  errors.forEach((e, j) => {
    const y = vp.y(errorY(e, scene.exact));
    if (j === 0) ctx.moveTo(px(TABLE_N[j]!), y);
    else ctx.lineTo(px(TABLE_N[j]!), y);
  });
  ctx.stroke();
  ctx.restore();
  const shown = scene.stages[stage]!;
  errors.forEach((e, j) => {
    const m = TABLE_N[j]!;
    const reached = m <= shown;
    drawMarker(ctx, px(m), vp.y(errorY(e, scene.exact)), reached ? "filled" : "hollow", { color: theme.series[0], surface: theme.surface, r: 3 });
  });
  // The stage on show, ringed: on the table's line when n is a power of 2, between two of its points otherwise.
  const current = scene.exact - scene.sums[stage]!;
  const cx = px(shown);
  const cy = vp.y(errorY(current, scene.exact));
  ctx.save();
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 6.5, 0, dmath.TAU);
  ctx.stroke();
  ctx.restore();
  drawMarker(ctx, cx, cy, "filled", { color: theme.series[0], surface: theme.surface, r: 3.5 });

  // The slope between the last two points above rounding: the order the table measures. It sits below the line,
  // to the left of its last point, where a falling line leaves room (above, the line climbs into the text).
  const label = { color: theme.ink, font: `12px ${theme.fontSans}`, halo: theme.surface, haloWidth: 3 };
  let j = errors.length - 1;
  while (j > 0 && (isRounding(errors[j]!, scene.exact) || isRounding(errors[j - 1]!, scene.exact))) j--;
  if (j > 0) {
    const slope = (dmath.log10(Math.abs(errors[j]!)) - dmath.log10(Math.abs(errors[j - 1]!))) / (dmath.log10(TABLE_N[j]!) - dmath.log10(TABLE_N[j - 1]!));
    const y = vp.y(errorY(errors[j]!, scene.exact));
    drawLabel(ctx, `${text(view, "slope")} ${formatFixed(slope, 2, view.number.decimal)}`, px(TABLE_N[j]!) - 6, Math.min(y + 9, plot.y + plot.height - 16), {
      ...label,
      align: "right",
      baseline: "top",
    });
  } else {
    drawLabel(ctx, text(view, "exact"), plot.x + plot.width - 22, vp.y(ERROR_WINDOW.y0) - 12, { ...label, align: "right", baseline: "bottom" });
  }
}

function drawStripNumbers(ctx: Ctx2D, run: RiemannRun, stage: number, view: View, theme: Theme): void {
  const scene = run.scene;
  const d = view.number.decimal;
  const mono = { color: theme.ink, font: `12px ${theme.fontMono}`, baseline: "top" as const };
  const muted = { ...mono, color: theme.muted };
  drawLabel(ctx, formatClock(stripsReading(run, stage)), 16, 4, mono);
  drawLabel(ctx, text(view, `rule_${scene.rule}`), 16, 18, { ...muted, font: `12px ${theme.fontSans}` });
  const right = view.width - 16;
  drawLabel(ctx, `Sₙ = ${formatFixed(scene.sums[stage]!, 5, d)}`, right, 4, { ...mono, align: "right" });
  drawLabel(ctx, `∫ = ${formatFixed(scene.exact, 5, d)}`, right, 18, { ...muted, align: "right" });
}

export function draw(ctx: Ctx2D, run: RiemannRun, k: number, view: View, theme: Theme): void {
  const lay = layout(view.width, view.height);
  const stage = shownStage(run, k);
  ctx.save();
  ctx.fillStyle = theme.surface;
  ctx.fillRect(0, 0, view.width, view.height);
  drawStripNumbers(ctx, run, stage, view, theme);
  drawMain(ctx, lay.main, run, stage, view, theme);
  drawLegend(ctx, lay.legend, run, view, theme);
  drawError(ctx, lay.error, run, stage, view, theme);
  ctx.restore();
}

/** For tests and the readout: the rules in the order the canvas and the table list them. */
export const RULE_ORDER: readonly Rule[] = RULES;
