import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseRunConfig, RecordingCtx, RunConfigError, type RunConfig } from "@phasorama/sim-core";
import { describe, expect, it } from "vitest";
import { riemann, type RiemannParams } from "../src/index";
import { layout, powerOfTen, shownStage } from "../src/riemann/draw";
import {
  DEFS,
  evaluations,
  FRAMES,
  FUNCTIONS,
  isRounding,
  leadingError,
  measuredOrder,
  node,
  ORDER,
  ruleSum,
  RULES,
  sceneFor,
  stageAt,
  stagesFor,
  TABLE_N,
  type RiemannFunction,
  type Rule,
} from "../src/riemann/model";
import { configFor, STANDARD_THEME, STANDARD_VIEW } from "./harness";

interface Fixture {
  functions: Record<RiemannFunction, { a: number; b: number; exact: number; jumps: { f: number | null; f1: number | null; f3: number | null } }>;
  sums: { fn: RiemannFunction; rule: Rule; n: number; sum: number; error: number; leading: number | null }[];
}
const fixture = JSON.parse(readFileSync(fileURLToPath(new URL("../../../science/fixtures/riemann.json", import.meta.url)), "utf8")) as Fixture;

const config = (params: Partial<RiemannParams> = {}, over: Partial<RunConfig<RiemannParams>> = {}): RunConfig<RiemannParams> =>
  parseRunConfig(riemann, {
    simId: "riemann",
    simVersion: riemann.version,
    params: { ...riemann.defaults, ...params },
    initial: [[]],
    seed: 0,
    dt: 0.02,
    substeps: 1,
    frames: FRAMES,
    ...over,
  });

describe("riemann: the sums against 40-digit references", () => {
  it("intervals and exact integrals are SymPy's", () => {
    for (const fn of FUNCTIONS) {
      const ref = fixture.functions[fn];
      expect(DEFS[fn].a).toBe(ref.a);
      expect(DEFS[fn].b).toBe(ref.b);
      expect(DEFS[fn].exact, fn).toBe(ref.exact);
    }
  });

  it(`all ${fixture.sums.length} sums agree to rounding`, () => {
    for (const s of fixture.sums) {
      const mine = ruleSum(s.fn, s.rule, s.n);
      // Adding up to 256 terms in doubles: a few units in the last place of the sum.
      expect(Math.abs(mine - s.sum), `${s.fn} ${s.rule} ${s.n}`).toBeLessThan(1e-14 * Math.max(1, Math.abs(s.sum)));
    }
  });

  it("the leading terms of the errors are SymPy's", () => {
    for (const s of fixture.sums) {
      const mine = leadingError(s.fn, s.rule, s.n);
      if (s.leading === null) {
        expect(Number.isNaN(mine), `${s.fn} ${s.rule}`).toBe(true);
        continue;
      }
      // sin π is 1.2e-16 in doubles, not 0, so the left sum's zero term comes out near 1e-16.
      expect(Math.abs(mine - s.leading), `${s.fn} ${s.rule} ${s.n}`).toBeLessThan(1e-13 * Math.abs(s.leading) + 1e-15);
    }
  });

  it("nodes start at a and end at b exactly", () => {
    for (const fn of FUNCTIONS) {
      for (const n of [1, 3, 7, 64]) {
        expect(node(fn, n, 0)).toBe(DEFS[fn].a);
        expect(node(fn, n, n)).toBe(DEFS[fn].b);
      }
    }
  });

  it("the sums of x² are the lesson's closed forms", () => {
    for (const n of [1, 2, 4, 8, 10, 16, 64]) {
      expect(ruleSum("square", "left", n)).toBeCloseTo(8 / 3 - 4 / n + 4 / (3 * n * n), 14);
      expect(ruleSum("square", "right", n)).toBeCloseTo(8 / 3 + 4 / n + 4 / (3 * n * n), 14);
      expect(ruleSum("square", "midpoint", n)).toBeCloseTo(8 / 3 - 2 / (3 * n * n), 14);
      expect(ruleSum("square", "trapezoid", n)).toBeCloseTo(8 / 3 + 4 / (3 * n * n), 14);
      expect(isRounding(8 / 3 - ruleSum("square", "simpson", n), 8 / 3)).toBe(true);
    }
    expect(ruleSum("square", "left", 4)).toBe(1.75);
    expect(ruleSum("square", "right", 4)).toBe(3.75);
    expect(ruleSum("square", "midpoint", 4)).toBe(2.625);
  });

  it("orders 1, 2, 2 and 4 for a smooth f, measured from n and 2n", () => {
    for (const fn of ["gauss", "force"] as const) {
      for (const rule of RULES) expect(measuredOrder(fn, rule, 64), `${fn} ${rule}`).toBeCloseTo(ORDER[rule], 1);
    }
    // Equal ends: the left sum of sin on [0, π] is second order; √x slows the midpoint rule to 1.5.
    expect(measuredOrder("sine", "left", 64)).toBeCloseTo(2, 2);
    expect(measuredOrder("sqrt", "midpoint", 64)).toBeCloseTo(1.5, 1);
    // An exact rule has no order to measure.
    expect(Number.isNaN(measuredOrder("cubic", "simpson", 4))).toBe(true);
  });

  it("counts evaluations of f as the lessons do", () => {
    expect(evaluations("left", 10)).toBe(10);
    expect(evaluations("midpoint", 10)).toBe(10);
    expect(evaluations("trapezoid", 10)).toBe(11);
    expect(evaluations("simpson", 10)).toBe(21);
  });
});

describe("riemann: the run", () => {
  it("doubles n up to the chosen value", () => {
    expect(stagesFor(1)).toEqual([1]);
    expect(stagesFor(16)).toEqual([1, 2, 4, 8, 16]);
    expect(stagesFor(10)).toEqual([1, 2, 4, 8, 10]);
    expect(stagesFor(64)).toEqual([1, 2, 4, 8, 16, 32, 64]);
  });

  it("shows every stage, in order, and ends on the chosen n whatever the run's length", () => {
    for (const n of [1, 2, 5, 16, 64]) {
      for (const frames of [FRAMES, 150, 37]) {
        const count = stagesFor(n).length;
        const seen = Array.from({ length: frames + 1 }, (_, k) => stageAt(k, count, frames));
        expect(seen[0]).toBe(0);
        expect(seen[frames]).toBe(count - 1);
        for (let k = 1; k <= frames; k++) expect(seen[k]! - seen[k - 1]!).toBeGreaterThanOrEqual(0);
        if (frames >= 2 * count) expect(new Set(seen).size).toBe(count);
      }
    }
  });

  it("the timeline holds the strip count and its sum, ending at the chosen n", () => {
    const c = config({ fn: "force", rule: "trapezoid", n: 10 });
    const r = riemann.simulate(c);
    const tl = r.timeline[0]!;
    expect(r.dim).toBe(2);
    expect(tl[2 * c.frames]).toBe(10);
    expect(tl[2 * c.frames + 1]).toBe(ruleSum("force", "trapezoid", 10));
    expect(tl[0]).toBe(1);
    expect(tl[1]).toBe(ruleSum("force", "trapezoid", 1));
    expect(shownStage(r, c.frames)).toBe(r.scene.stages.length - 1);
  });

  it("the scene's error table is every rule's I − S_n", () => {
    const s = sceneFor({ fn: "gauss", rule: "simpson", n: 8 });
    for (const rule of RULES) {
      TABLE_N.forEach((m, j) => expect(s.errors[rule][j]).toBe(s.exact - ruleSum("gauss", rule, m)));
    }
    expect(s.negative).toBe(false);
    expect(sceneFor({ fn: "cubic", rule: "left", n: 4 }).negative).toBe(true);
  });

  it("the window holds the curve and the axis", () => {
    for (const fn of FUNCTIONS) {
      const s = sceneFor({ fn, rule: "left", n: 4 });
      expect(s.window.x0).toBeLessThan(s.a);
      expect(s.window.x1).toBeGreaterThan(s.b);
      expect(s.window.y0).toBeLessThan(Math.min(0, ...s.fx));
      expect(s.window.y1).toBeGreaterThan(Math.max(0, ...s.fx));
    }
  });

  it("rejects n outside 1 … 64 and unknown rules", () => {
    expect(() => config({ n: 0 })).toThrow(RunConfigError);
    expect(() => config({ n: 65 })).toThrow(RunConfigError);
    expect(() => config({ n: 2.5 })).toThrow(RunConfigError);
    expect(() => config({ rule: "gauss" as Rule })).toThrow(RunConfigError);
  });
});

describe("riemann: presets", () => {
  it("each preset is the lesson's setup", () => {
    const p = (name: string) => configFor(riemann, name).params;
    expect(p("left")).toEqual({ fn: "square", rule: "left", n: 16 });
    expect(p("signed")).toEqual({ fn: "cubic", rule: "left", n: 16 });
    expect(p("midpoint")).toEqual({ fn: "square", rule: "midpoint", n: 16 });
    expect(p("trapezoid")).toEqual({ fn: "gauss", rule: "trapezoid", n: 8 });
    expect(p("work")).toEqual({ fn: "force", rule: "left", n: 64 });
    expect(p("simpson")).toEqual({ fn: "gauss", rule: "simpson", n: 8 });
    expect(p("cubic")).toEqual({ fn: "cubic", rule: "simpson", n: 2 });
    expect(p("sine")).toEqual({ fn: "sine", rule: "left", n: 16 });
    expect(p("sqrt")).toEqual({ fn: "sqrt", rule: "simpson", n: 64 });
  });

  it("describe reports the sum, the error's sign and the order", () => {
    const d = (name: string, decimal: "." | "," = ".") => {
      const c = configFor(riemann, name);
      return riemann.describe!(riemann.simulate(c), { decimal, digits: 2 });
    };
    expect(d("left")).toMatchObject({ fn: "square", rule: "left", n: "16", sign: "under", exact: "2.66667" });
    expect(d("left", ",").exact).toBe("2,66667");
    expect(d("work").sign).toBe("over");
    expect(d("cubic")).toMatchObject({ sign: "exact", error: "0", measured: "no", order: "" });
    expect(d("work")).toMatchObject({ error: "−0.0893", measured: "yes", order: "1.01" });
    expect(Number(d("simpson").order)).toBeCloseTo(4, 1);
  });
});

describe("riemann: drawing", () => {
  it("portrait puts the error plot under the strips; landscape beside them", () => {
    const p = layout(360, 480);
    expect(p.landscape).toBe(false);
    expect(p.error.y).toBeGreaterThan(p.main.y + p.main.height);
    const l = layout(1280, 720);
    expect(l.landscape).toBe(true);
    expect(l.error.x).toBeGreaterThan(l.main.x + l.main.width);
  });

  it("draws every preset at every stage without non-finite coordinates", () => {
    for (const name of Object.keys(riemann.presets)) {
      const c = configFor(riemann, name);
      const r = riemann.simulate(c);
      for (const k of [0, Math.floor(c.frames / 3), c.frames]) {
        const ctx = new RecordingCtx();
        riemann.draw(ctx, r, k, STANDARD_VIEW, STANDARD_THEME);
        expect(ctx.digest()).toMatch(/^[0-9a-f]{64}$/);
        expect(JSON.stringify(ctx.calls)).not.toMatch(/NaN|Infinity|null/);
      }
    }
  });

  it("labels decades with superscripts", () => {
    expect(powerOfTen(0)).toBe("10⁰");
    expect(powerOfTen(-12)).toBe("10⁻¹²");
  });
});
