import { describe, expect, it } from "vitest";
import {
  arrowHeadPath,
  classifyEquilibrium,
  clockAxisLabel,
  createProjection,
  createRng,
  createViewport,
  drawArrow,
  drawAxes,
  drawField,
  drawLabel,
  drawTrail,
  formatClock,
  formatFixed,
  formatNumber,
  formatScientific,
  formatTick,
  insetRect,
  markerFor,
  niceTicks,
  RecordingCtx,
  sampleField,
  timeClock,
  type Call,
} from "../src/index";
import { drawScene, THEME } from "./fixtures/scene";

const ops = (calls: readonly Call[], op: string) => calls.filter((c) => c[0] === op);

describe("number formatting (no Intl)", () => {
  it("prints fixed notation with the true minus sign and either decimal separator", () => {
    expect(formatFixed(-1.5, 2, ",")).toBe("−1,50");
    expect(formatFixed(3.14159, 3, ".")).toBe("3.142");
    expect(formatFixed(-0.001, 2, ".")).toBe("0.00"); // never "−0.00"
    expect(formatFixed(-0, 1, ".")).toBe("0.0");
    expect(formatFixed(NaN, 2, ".")).toBe("NaN");
    expect(formatFixed(-Infinity, 2, ".")).toBe("−∞");
    expect(formatFixed(1e21, 2, ".")).toBe("1.00×10²¹");
  });

  it("rounds exactly as ECMAScript specifies (identical in every engine)", () => {
    expect(formatFixed(0.25, 1, ".")).toBe("0.3"); // exact tie: the larger n
    expect(formatFixed(1.005, 2, ".")).toBe("1.00"); // 1.005 is stored as 1.00499999999999989…
  });

  it("prints scientific notation as students write it", () => {
    expect(formatScientific(-0.00123, 2, ",")).toBe("−1,23×10⁻³");
    expect(formatScientific(6.02214076e23, 2, ".")).toBe("6.02×10²³");
  });

  it("never shows a nonzero value as zero", () => {
    const f = { decimal: "." as const, digits: 2 };
    expect(formatNumber(0.75, f)).toBe("0.75");
    expect(formatNumber(3e-5, f)).toBe("3.00×10⁻⁵");
    expect(formatNumber(-3e-5, f)).toBe("−3.00×10⁻⁵");
    expect(formatNumber(1234567, f)).toBe("1.23×10⁶");
    expect(formatNumber(0, f)).toBe("0.00");
    expect(() => formatFixed(1, 21, ".")).toThrow(RangeError);
  });
});

describe("clock", () => {
  it("reads t = frameTime with the unit, or the bare symbol for a dimensionless quantity", () => {
    const run = { config: { dt: 0.001, substeps: 20, t0: 0 } } as never;
    const view = { number: { decimal: ",", digits: 2 }, text: {} } as const;
    expect(formatClock(timeClock(2, "s")(run, 500, view))).toBe("t = 10,00 s");
    expect(formatClock(timeClock(1)(run, 25, view))).toBe("t = 0,5");
    expect(formatClock({ symbol: "n", value: "16" })).toBe("n = 16");
    expect(clockAxisLabel({ symbol: "t", value: "1", unit: "años" })).toBe("t (años)");
    expect(clockAxisLabel({ symbol: "t", value: "1" })).toBe("t");
  });
});

describe("ticks", () => {
  it("are exact decimals, not accumulated sums", () => {
    expect(niceTicks(0, 1, 5).values).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
    expect(niceTicks(0, 0.3, 3).values).toEqual([0, 0.1, 0.2, 0.3]);
    expect(niceTicks(1e-7, 5e-7, 4).values).toEqual([1e-7, 2e-7, 3e-7, 4e-7, 5e-7]);
  });

  it("use steps of 1, 2 or 5 and never contain −0", () => {
    const t = niceTicks(-3.6, 3.6, 7);
    expect(t.values).toEqual([-3, -2, -1, 0, 1, 2, 3]);
    expect(Object.is(t.values[3], 0)).toBe(true);
    expect(niceTicks(-1, 9, 5)).toMatchObject({ step: 2, mantissa: 2, exponent: 0, decimals: 0 });
    expect(niceTicks(0, 5e7, 5).values).toEqual([0, 1e7, 2e7, 3e7, 4e7, 5e7]);
  });

  it("hold their invariants on 2000 random ranges", () => {
    const rng = createRng(3);
    for (let n = 0; n < 2000; n++) {
      const scale = 10 ** rng.int(13) / 1e6;
      const a = rng.range(-10, 10) * scale;
      const b = a + rng.range(0.01, 10) * scale;
      const target = 2 + rng.int(9);
      const t = niceTicks(a, b, target);
      expect([1, 2, 5]).toContain(t.mantissa);
      expect(t.values.length).toBeGreaterThanOrEqual(Math.max(1, Math.floor(target / 2.5)));
      expect(t.values.length).toBeLessThanOrEqual(Math.ceil(target * 2.5) + 1);
      for (let i = 0; i < t.values.length; i++) {
        const v = t.values[i]!;
        expect(v).toBeGreaterThanOrEqual(a - 1e-9 * t.step);
        expect(v).toBeLessThanOrEqual(b + 1e-9 * t.step);
        if (i > 0) expect(v).toBeGreaterThan(t.values[i - 1]!);
        if (t.exponent > -20) expect(Number(v.toFixed(t.decimals))).toBe(v); // printable exactly
      }
    }
  });

  it("label with just enough decimals, switching to scientific for extreme steps", () => {
    const t = niceTicks(0, 1, 4);
    expect(t.values.map((v) => formatTick(v, t, ","))).toEqual(["0", "0,2", "0,4", "0,6", "0,8", "1,0"]);
    const big = niceTicks(0, 5e7, 5);
    expect(formatTick(2e7, big, ".")).toBe("2.0×10⁷");
  });

  it("reject empty or non-finite ranges", () => {
    expect(() => niceTicks(1, 1)).toThrow(RangeError);
    expect(() => niceTicks(2, 1)).toThrow(RangeError);
    expect(() => niceTicks(0, Infinity)).toThrow(RangeError);
  });
});

describe("viewport", () => {
  const rect = { x: 10, y: 20, width: 300, height: 200 };

  it("maps the window's corners to the rectangle's, with y up", () => {
    const vp = createViewport({ x0: -1, x1: 2, y0: 0, y1: 4 }, rect);
    expect([vp.x(-1), vp.x(2), vp.y(0), vp.y(4)]).toEqual([10, 310, 220, 20]);
    expect(vp.worldX(vp.x(0.3))).toBeCloseTo(0.3, 14);
    expect(vp.worldY(vp.y(-2.7))).toBeCloseTo(-2.7, 14);
  });

  it("with fit 'equal' gives both axes one scale and keeps the center", () => {
    const vp = createViewport({ x0: -1, x1: 1, y0: -5, y1: 5 }, rect, "equal");
    expect(vp.sx).toBeCloseTo(vp.sy, 12);
    expect(vp.window.y0).toBe(-5);
    expect(vp.window.x0).toBeLessThan(-1);
    expect((vp.window.x0 + vp.window.x1) / 2).toBeCloseTo(0, 14);
    expect(insetRect(rect, { left: 5, bottom: 7 })).toEqual({ x: 15, y: 20, width: 295, height: 193 });
    expect(() => createViewport({ x0: 1, x1: 1, y0: 0, y1: 1 }, rect)).toThrow(RangeError);
  });
});

describe("3D projection", () => {
  const out = new Float64Array(3);

  it("looks along +y with z up at yaw 0, pitch 0 (right-handed)", () => {
    const p = createProjection({ yaw: 0, pitch: 0, zoom: 2 }, { center: [0, 0, 0], scale: 10, origin: [100, 50] });
    p.project(1, 0, 0, out);
    expect(Array.from(out)).toEqual([120, 50, 0]); // x to the right
    p.project(0, 0, 1, out);
    expect(Array.from(out)).toEqual([100, 30, 0]); // z up
    p.project(0, 1, 0, out);
    expect(Array.from(out)).toEqual([100, 50, 1]); // y away from the viewer
  });

  it("is a rotation: lengths are preserved for any camera", () => {
    const rng = createRng(4);
    for (let n = 0; n < 200; n++) {
      const cam = { yaw: rng.range(-4, 4), pitch: rng.range(-1.5, 1.5), zoom: rng.range(0.5, 3) };
      const p = createProjection(cam, { center: [1, 2, 3], scale: 7, origin: [0, 0] });
      const [x, y, z] = [rng.range(-9, 9), rng.range(-9, 9), rng.range(-9, 9)];
      p.project(x, y, z, out);
      const k = 7 * cam.zoom;
      const len2 = (out[0]! / k) ** 2 + (out[1]! / k) ** 2 + out[2]! ** 2;
      expect(len2).toBeCloseTo((x - 1) ** 2 + (y - 2) ** 2 + (z - 3) ** 2, 9);
    }
    expect(() => createProjection({ yaw: 0, pitch: 0, zoom: 0 }, { center: [0, 0, 0], scale: 1, origin: [0, 0] })).toThrow();
  });
});

describe("shapes", () => {
  it("encode stability in the marker shape, not the color", () => {
    const shape = (re: number[], im: number[] = re.map(() => 0)) =>
      markerFor(classifyEquilibrium(re.map((r, i) => ({ re: r, im: im[i]! }))));
    expect(shape([-1, -2])).toBe("filled");
    expect(shape([-1, -1], [2, -2])).toBe("filled");
    expect(shape([1, 2])).toBe("hollow");
    expect(shape([0.75, 0.75], [0.66, -0.66])).toBe("hollow");
    expect(shape([1, -1])).toBe("half");
    expect(shape([0.09, 0.09, -13.8], [10.2, -10.2, 0])).toBe("half");
    expect(shape([0, 0], [1, -1])).toBe("hollow"); // center: neither stable nor unstable
  });

  it("build an arrow head symmetric about the shaft, with no trigonometry", () => {
    const ctx = new RecordingCtx();
    const end = arrowHeadPath(ctx, 0, 0, 30, 40, 10)!; // length 50, direction (0.6, 0.8)
    const [tip, w1, w2] = [ops(ctx.calls, "moveTo")[0]!, ...ops(ctx.calls, "lineTo")] as Call[];
    expect(tip).toEqual(["moveTo", 30, 40]);
    const mid = [((w1![1] as number) + (w2![1] as number)) / 2, ((w1![2] as number) + (w2![2] as number)) / 2];
    expect(mid[0]).toBeCloseTo(30 - 6, 12); // base 10 units back along the shaft
    expect(mid[1]).toBeCloseTo(40 - 8, 12);
    expect(end[0]).toBeCloseTo(30 - 3.6, 12);
    expect(arrowHeadPath(ctx, 5, 5, 5, 5, 10)).toBeNull();
  });

  it("draw nothing for a zero-length arrow and keep save/restore balanced", () => {
    const ctx = new RecordingCtx();
    drawArrow(ctx, 1, 1, 1, 1, { color: "#000" });
    expect(ops(ctx.calls, "fill")).toHaveLength(0);
    expect(ops(ctx.calls, "save")).toHaveLength(ops(ctx.calls, "restore").length);
  });

  it("put the halo under the text", () => {
    const ctx = new RecordingCtx();
    drawLabel(ctx, "x", 3, 4, { color: "#000", font: "12px m", halo: "#fff" });
    const text = ctx.calls.filter((c) => c[0] === "strokeText" || c[0] === "fillText");
    expect(text).toEqual([
      ["strokeText", "x", 3, 4],
      ["fillText", "x", 3, 4],
    ]);
    const plain = new RecordingCtx();
    drawLabel(plain, "x", 3, 4, { color: "#000", font: "12px m" });
    expect(ops(plain.calls, "strokeText")).toHaveLength(0);
  });
});

describe("trails", () => {
  // Frame f is the state (f, 10 f); the identity map keeps coordinates readable.
  const frames = 10;
  const run = { dim: 2, frameCount: frames + 1, timeline: [Float64Array.from({ length: 22 }, (_, i) => (i % 2 ? 10 : 1) * Math.floor(i / 2))] };
  const identity = (s: Float64Array, out: Float64Array) => {
    out[0] = s[0]!;
    out[1] = s[1]!;
  };

  it("draw exactly frames k − length … k", () => {
    const ctx = new RecordingCtx();
    drawTrail(ctx, run, 0, 7, identity, { color: "#000", length: 3 });
    const pts = ctx.calls.filter((c) => c[0] === "moveTo" || c[0] === "lineTo").map((c) => c[1]);
    expect(pts).toEqual([4, 5, 6, 7]);
  });

  it("fade in chunks that share their joints and brighten towards the head", () => {
    const ctx = new RecordingCtx();
    drawTrail(ctx, run, 0, 10, identity, { color: "#000", fade: 3 });
    const alphas = ops(ctx.calls, "set:globalAlpha").map((c) => c[1] as number);
    expect(alphas).toEqual([1 / 3, 2 / 3, 1]);
    const chunks: number[][] = [];
    for (const c of ctx.calls) {
      if (c[0] === "beginPath") chunks.push([]);
      if (c[0] === "moveTo" || c[0] === "lineTo") chunks.at(-1)!.push(c[1] as number);
    }
    expect(chunks).toEqual([
      [0, 1, 2, 3],
      [3, 4, 5, 6],
      [6, 7, 8, 9, 10],
    ]);
  });

  it("break the line at non-finite states instead of drawing a spike", () => {
    const blowUp = { ...run, timeline: [Float64Array.from(run.timeline[0]!)] };
    blowUp.timeline[0]![2 * 4] = NaN;
    const ctx = new RecordingCtx();
    drawTrail(ctx, blowUp, 0, 6, identity, { color: "#000" });
    const seq = ctx.calls.filter((c) => c[0] === "moveTo" || c[0] === "lineTo").map((c) => `${c[0]}:${c[1]}`);
    expect(seq).toEqual(["moveTo:0", "lineTo:1", "lineTo:2", "lineTo:3", "moveTo:5", "lineTo:6"]);
    expect(() => drawTrail(ctx, run, 0, 11, identity, { color: "#000" })).toThrow(RangeError);
    expect(() => drawTrail(ctx, run, 1, 0, identity, { color: "#000" })).toThrow(RangeError);
  });
});

describe("vector field", () => {
  it("samples at cell centers", () => {
    const s = sampleField((y, o) => o.set([y[0]!, -y[1]!]), { x0: 0, x1: 4, y0: 0, y1: 2 }, 4, 2);
    expect(Array.from(s.x)).toEqual([0.5, 1.5, 2.5, 3.5, 0.5, 1.5, 2.5, 3.5]);
    expect(Array.from(s.y)).toEqual([0.5, 0.5, 0.5, 0.5, 1.5, 1.5, 1.5, 1.5]);
    expect(Array.from(s.v)).toEqual([-0.5, -0.5, -0.5, -0.5, -1.5, -1.5, -1.5, -1.5]);
  });

  it("draws equal on-screen lengths in direction mode, even on stretched axes", () => {
    // A field whose world directions vary; the axes are stretched 10:1.
    const vp = createViewport({ x0: -1, x1: 1, y0: -10, y1: 10 }, { x: 0, y: 0, width: 200, height: 200 });
    const s = sampleField((y, o) => o.set([y[1]!, -y[0]!]), vp.window, 5, 5);
    const ctx = new RecordingCtx();
    drawField(ctx, vp, s, { color: "#000" });
    // One path of heads (moveTo = tip), then one path of shafts (moveTo = tail), in the same order.
    const moves = ops(ctx.calls, "moveTo");
    expect(moves).toHaveLength(48); // 24 arrows: the center sample (0, 0) is an equilibrium and has none
    const centers = new Set(Array.from(s.x, (x, i) => `${vp.x(x).toFixed(6)},${vp.y(s.y[i]!).toFixed(6)}`));
    for (let i = 0; i < 24; i++) {
      const [tx, ty] = [moves[i]![1] as number, moves[i]![2] as number];
      const [sx, sy] = [moves[24 + i]![1] as number, moves[24 + i]![2] as number];
      expect(Math.hypot(tx - sx, ty - sy)).toBeCloseTo(28, 9); // 0.7 × the 40-unit cell
      expect(centers.has(`${((tx + sx) / 2).toFixed(6)},${((ty + sy) / 2).toFixed(6)}`)).toBe(true);
    }
  });

  it("skips zero and non-finite samples and draws nothing for a null field", () => {
    const vp = createViewport({ x0: -1, x1: 1, y0: -1, y1: 1 }, { x: 0, y: 0, width: 100, height: 100 });
    const ctx = new RecordingCtx();
    drawField(ctx, vp, sampleField((_y, o) => o.fill(0), vp.window, 4, 4), { color: "#000" });
    expect(ctx.calls).toHaveLength(0);
    const nan = new RecordingCtx();
    drawField(nan, vp, sampleField((y, o) => o.set([y[0]! > 0 ? NaN : 1, 0]), vp.window, 4, 4), { color: "#000" });
    expect(ops(nan.calls, "closePath")).toHaveLength(8);
  });
});

describe("axes", () => {
  it("label ticks once, with one shared 0 where the axes cross", () => {
    const vp = createViewport({ x0: -2, x1: 2, y0: -1, y1: 1 }, { x: 0, y: 0, width: 400, height: 200 });
    const ctx = new RecordingCtx();
    const t = drawAxes(ctx, vp, THEME, { number: { decimal: ",", digits: 2 }, xLabel: "x", yLabel: "y", xSpacing: 45 });
    const labels = ops(ctx.calls, "fillText").map((c) => c[1]);
    expect(t.x.values).toEqual([-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2]);
    expect(labels.filter((l) => l === "0")).toHaveLength(1);
    expect(labels).toContain("−1,5");
    expect(labels).toContain("0,5");
    expect(labels.slice(-2)).toEqual(["x", "y"]);
  });

  it("skip tick labels that would be cut off at the plot edges", () => {
    // x ticks −4…4 (step 2) and y ticks −3…3 (step 1): the extreme ones sit on the plot edges.
    const vp = createViewport({ x0: -4, x1: 4, y0: -3, y1: 3 }, { x: 0, y: 0, width: 320, height: 400 });
    const ctx = new RecordingCtx();
    const t = drawAxes(ctx, vp, THEME, { number: { decimal: ".", digits: 2 } });
    const labels = ops(ctx.calls, "fillText").map((c) => c[1]);
    expect(t.x.values).toEqual([-4, -2, 0, 2, 4]);
    expect(t.y.values).toEqual([-3, -2, -1, 0, 1, 2, 3]);
    for (const gone of ["4", "\u22124", "3", "\u22123"]) expect(labels).not.toContain(gone);
    for (const kept of ["2", "\u22122", "1", "\u22121"]) expect(labels).toContain(kept);
  });

  it("move to the edges when the origin is outside the window", () => {
    const vp = createViewport({ x0: 1, x1: 5, y0: 2, y1: 6 }, { x: 10, y: 10, width: 200, height: 200 });
    const ctx = new RecordingCtx();
    drawAxes(ctx, vp, THEME, { number: { decimal: ".", digits: 2 } });
    let axisPath = -1;
    ctx.calls.forEach((c, i) => {
      if (c[0] === "set:lineWidth" && c[1] === 1.25) axisPath = i;
    });
    const moves = ctx.calls.slice(axisPath).filter((c) => c[0] === "moveTo").slice(0, 2);
    expect(moves).toEqual([
      ["moveTo", 10, 210], // horizontal axis along the bottom edge
      ["moveTo", 10, 10], // vertical axis along the left edge
    ]);
  });

  it("stay on the edges when asked, even with the origin inside the window, and label 0 on both", () => {
    const vp = createViewport({ x0: 0, x1: 40, y0: -10, y1: 2 }, { x: 10, y: 10, width: 400, height: 240 });
    const ctx = new RecordingCtx();
    drawAxes(ctx, vp, THEME, { number: { decimal: ".", digits: 2 }, edges: true, xSpacing: 70, ySpacing: 30 });
    let axisPath = -1;
    ctx.calls.forEach((c, i) => {
      if (c[0] === "set:lineWidth" && c[1] === 1.25) axisPath = i;
    });
    const moves = ctx.calls.slice(axisPath).filter((c) => c[0] === "moveTo").slice(0, 2);
    expect(moves).toEqual([
      ["moveTo", 10, 250],
      ["moveTo", 10, 10],
    ]);
    const texts = ops(ctx.calls, "fillText");
    // The y tick 0 is labeled at the left edge, at the height of y = 0; time labels sit under the bottom edge.
    expect(texts.find((c) => c[1] === "0" && c[2] === 5)?.[3]).toBeCloseTo(vp.y(0), 9);
    for (const c of texts.filter((c) => ["10", "20", "30"].includes(c[1] as string))) expect(c[3]).toBe(254);
    // The x-axis name goes under the axis at its right end; a tick label it would cover is skipped.
    const narrow = createViewport({ x0: 0, x1: 40, y0: -10, y1: 2 }, { x: 10, y: 10, width: 160, height: 240 });
    const named = new RecordingCtx();
    const t = drawAxes(named, narrow, THEME, { number: { decimal: ".", digits: 2 }, edges: true, xLabel: "t (s)", xSpacing: 40 });
    expect(t.x.values).toEqual([0, 10, 20, 30, 40]);
    const namedTexts = ops(named.calls, "fillText");
    expect(namedTexts.find((c) => c[1] === "t (s)")?.slice(2)).toEqual([170, 254]);
    expect(namedTexts.map((c) => c[1])).not.toContain("30");
    const bare = new RecordingCtx();
    drawAxes(bare, narrow, THEME, { number: { decimal: ".", digits: 2 }, edges: true, xSpacing: 40 });
    expect(ops(bare.calls, "fillText").map((c) => c[1])).toContain("30");
    // A y tick 7.7 units above the bottom edge is labeled on the edges (half the 12-unit font fits) but not
    // with centered axes, where corner text may sit there.
    const low = createViewport({ x0: 0, x1: 40, y0: -10.4, y1: 2 }, { x: 10, y: 10, width: 400, height: 240 });
    const yLabels = (edges: boolean) => {
      const c = new RecordingCtx();
      drawAxes(c, low, THEME, { number: { decimal: ".", digits: 2 }, edges, ySpacing: 30 });
      return ops(c.calls, "fillText").map((x) => x[1]);
    };
    expect(yLabels(true)).toContain("\u221210");
    expect(yLabels(false)).not.toContain("\u221210");
    // Without the option the same window puts the horizontal axis through y = 0.
    const origin = new RecordingCtx();
    drawAxes(origin, vp, THEME, { number: { decimal: ".", digits: 2 }, xSpacing: 70, ySpacing: 30 });
    expect(origin.digest()).not.toBe(ctx.digest());
  });
});

describe("a full frame", () => {
  it("is deterministic and pinned", () => {
    const a = new RecordingCtx();
    const b = new RecordingCtx();
    drawScene(a, 150, ".");
    drawScene(b, 150, ".");
    expect(a.digest()).toBe(b.digest());
    expect(ops(a.calls, "save")).toHaveLength(ops(a.calls, "restore").length);
    const es = new RecordingCtx();
    drawScene(es, 150, ",");
    expect(es.digest()).not.toBe(a.digest());
    expect(ops(es.calls, "fillText").map((c) => c[1])).toContain("Re λ = 0,75");
    expect(a.digest()).toBe("0f9a28413903d33ae076f82adaecbf65959c2e33eb60bd1859bcc46ba25bf4a3");
  });
});
