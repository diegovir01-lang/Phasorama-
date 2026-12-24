import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseRunConfig, RecordingCtx, RunConfigError, timelineDigest, type RunConfig } from "@phasorama/sim-core";
import { describe, expect, it } from "vitest";
import { linearMaps, type MapParams } from "../src/index";
import { eigenLabel, layout } from "../src/linear-maps/draw";
import { apply, areaAt, ARRIVE, between, ellipseArea, eigenOf, HOLD, measureVector, morphAt, sceneFor, stretches, windowFor } from "../src/linear-maps/model";
import { configFor, STANDARD_THEME, STANDARD_VIEW } from "./harness";

interface Case {
  label?: string;
  m: [number, number, number, number];
  det: number;
  trace: number;
  eig: [number, number][];
  sigma: [number, number];
  images: [number, number][];
  directions?: { lambda: number; v: [number, number] }[];
}
interface Fixture {
  vectors: [number, number][];
  frames: number;
  cases: Case[];
  morph: { label: string; v: [number, number]; rows: [number, number, number, number][] }[];
}
const fixture = JSON.parse(readFileSync(fileURLToPath(new URL("../../../science/fixtures/linear-maps.json", import.meta.url)), "utf8")) as Fixture;
const params = ([a, b, c, d]: readonly number[]): MapParams => ({ a: a!, b: b!, c: c!, d: d! });

const config = (over: Partial<RunConfig<MapParams>> = {}): RunConfig<MapParams> =>
  parseRunConfig(linearMaps, {
    simId: "linear-maps",
    simVersion: linearMaps.version,
    params: linearMaps.defaults,
    initial: [[2, 1]],
    seed: 0,
    dt: 0.02,
    substeps: 1,
    frames: 300,
    ...over,
  });

describe("linear-maps: what the theory says of A, against NumPy", () => {
  it(`determinant, trace, eigenvalues and stretches of ${fixture.cases.length} matrices`, () => {
    for (const c of fixture.cases) {
      // Some special cases (the saddle's 4) are outside the sliders' range: the scene is built without parsing.
      const s = sceneFor({ ...config(), params: params(c.m) });
      expect(s.det, c.label).toBeCloseTo(c.det, 12);
      expect(s.trace).toBeCloseTo(c.trace, 12);
      const scale = Math.max(1, ...c.m.map(Math.abs));
      s.eigenvalues.forEach((l, i) => {
        // A repeated eigenvalue is ill-conditioned (an error ε in A moves it by √ε), so it gets √ machine ε.
        const tol = c.eig[0]![0] === c.eig[1]![0] || Math.abs(c.eig[0]![0] - c.eig[1]![0]) < 1e-6 ? 1e-7 : 1e-12;
        expect(Math.abs(l.re - c.eig[i]![0]), `${c.m} λ${i}`).toBeLessThan(tol * scale);
        expect(Math.abs(l.im - c.eig[i]![1])).toBeLessThan(tol * scale);
      });
      const [s1, s2] = stretches(params(c.m));
      expect(s1).toBeCloseTo(c.sigma[0], 12);
      expect(s2).toBeCloseTo(c.sigma[1], 12);
    }
  });

  it("eigen-directions: the same unit vectors as numpy.linalg.eig, largest eigenvalue first", () => {
    let seen = 0;
    for (const c of fixture.cases) {
      if (!c.directions) continue;
      const e = eigenOf(params(c.m));
      expect(e.kind, String(c.m)).toBe("distinct");
      e.directions.forEach((d, i) => {
        expect(d.lambda).toBeCloseTo(c.directions![i]!.lambda, 11);
        expect(d.v[0]).toBeCloseTo(c.directions![i]!.v[0], 11);
        expect(d.v[1]).toBeCloseTo(c.directions![i]!.v[1], 11);
      });
      seen++;
    }
    expect(seen).toBeGreaterThan(100);
  });

  it("names each eigen-structure: distinct, repeated (a shear), scalar, complex", () => {
    expect(eigenOf(params([2, 1, 1, 2])).kind).toBe("distinct");
    expect(eigenOf(params([1, 1, 0, 1])).kind).toBe("repeated");
    expect(eigenOf(params([1, 1, 0, 1])).directions).toEqual([{ lambda: 1, v: [1, 0] }]);
    expect(eigenOf(params([2, 0, 0, 2])).kind).toBe("scalar");
    expect(eigenOf(params([1, -1, 1, 1])).kind).toBe("complex");
    expect(eigenOf(params([0, -1, 1, 0])).directions).toEqual([]);
  });

  it("images: A v = x (a, c) + y (b, d) for every vector, exactly as NumPy's A @ v", () => {
    for (const c of fixture.cases) {
      fixture.vectors.forEach(([x, y], i) => {
        const [px, py] = apply(c.m, x, y);
        expect(px).toBeCloseTo(c.images[i]![0], 13);
        expect(py).toBeCloseTo(c.images[i]![1], 13);
      });
    }
  });

  it("the ellipse the unit circle becomes has area π|det A| = πσ₁σ₂, measured on the 360-gon within 1e-4", () => {
    for (const c of fixture.cases.slice(0, 40)) {
      const area = ellipseArea(c.m);
      expect(Math.abs(area - Math.PI * Math.abs(c.det))).toBeLessThanOrEqual(1e-4 * Math.PI * Math.max(Math.abs(c.det), 1e-12) + 1e-15);
    }
  });
});

describe("linear-maps: the morph", () => {
  it("is held at I, eased, then held at A, with exact ends", () => {
    const F = 300;
    const k0 = Math.round(HOLD * F);
    const k1 = Math.round(ARRIVE * F);
    expect(morphAt(0, F)).toBe(0);
    expect(morphAt(k0, F)).toBe(0);
    expect(morphAt(k1, F)).toBe(1);
    expect(morphAt(F, F)).toBe(1);
    for (let k = 1; k <= F; k++) expect(morphAt(k, F)).toBeGreaterThanOrEqual(morphAt(k - 1, F));
    const p = params([2, -1, 1, 1]);
    expect(between(p, 0)).toEqual([1, 0, 0, 1]);
    expect(between(p, 1)).toEqual([2, -1, 1, 1]);
  });

  it("matches NumPy's (1 − s)I + sA at the fixture's frames, and ends exactly at A v", () => {
    for (const m of fixture.morph) {
      const run = linearMaps.simulate(configFor(linearMaps, m.label));
      const tl = run.timeline[0]!;
      expect([tl[0], tl[1]]).toEqual(run.config.initial[0]);
      for (const [k, s, x, y] of m.rows) {
        expect(morphAt(k, run.config.frames)).toBeCloseTo(s, 15);
        // Only the presets' v = (1, 1) are in the fixture: check the starts that are.
        if (run.config.initial[0]![0] === 1 && run.config.initial[0]![1] === 1) {
          expect(tl[2 * k]).toBeCloseTo(x, 14);
          expect(tl[2 * k + 1]).toBeCloseTo(y, 14);
        }
      }
      const [x0, y0] = run.config.initial[0]!;
      const p = run.config.params;
      expect(tl[2 * run.config.frames]).toBe(p.a * x0! + p.b * y0!);
      expect(tl[2 * run.config.frames + 1]).toBe(p.c * x0! + p.d * y0!);
    }
  });

  it("moves each point on a straight line, and keeps A's eigenvectors on their lines", () => {
    const run = linearMaps.simulate(configFor(linearMaps, "eigen"));
    const [on3, on1, off] = run.timeline as [Float64Array, Float64Array, Float64Array];
    for (let k = 0; k <= run.config.frames; k++) {
      expect(on3[2 * k]).toBeCloseTo(on3[2 * k + 1]!, 14); // (1, 1) stays on y = x
      expect(on1[2 * k]).toBeCloseTo(1, 14); // (1, −1): λ = 1, it does not move at all
      expect(on1[2 * k + 1]).toBeCloseTo(-1, 14);
      // (1, 0) → (2, 1) along the segment between them: y = x − 1.
      expect(off[2 * k + 1]).toBeCloseTo(off[2 * k]! - 1, 14);
    }
    expect(measureVector(off, run.config.frames).angle).toBeCloseTo((Math.atan2(1, 2) * 180) / Math.PI, 12);
    expect(measureVector(on3, run.config.frames).ratio).toBeCloseTo(3, 14);
  });

  it("det M(s) is the area of the moving square; a reflection passes through zero halfway", () => {
    const p = params([0, 1, 1, 0]);
    expect(areaAt(p, 0)).toBe(1);
    expect(areaAt(p, 0.5)).toBe(0);
    expect(areaAt(p, 1)).toBe(-1);
    const q = params([2, -1, 1, 1]);
    for (const s of [0.1, 0.4, 0.9]) expect(areaAt(q, s)).toBeCloseTo((1 - s) ** 2 + s * (1 - s) * 3 + s * s * 3, 14);
  });

  it("sizes the window to the farthest point either end of the morph", () => {
    expect(windowFor(params([1, 0, 0, 1]), [[0.5, 0.5]])).toBe(2.5);
    const R = windowFor(params([2, -1, 1, 1]), [[2, 1]]);
    expect(R).toBeGreaterThanOrEqual(1.15 * Math.hypot(3, 3));
    expect(windowFor(params([3, 3, 3, 3]), [[2, 2]])).toBe(12);
  });
});

describe("linear-maps: layout and drawing", () => {
  it("one plane under the strip", () => {
    expect(layout(360, 480).plane).toEqual({ x: 12, y: 34, width: 336, height: 434 });
  });

  it("names the eigenvalues as the strip shows them", () => {
    const s = (m: number[]) => sceneFor(config({ params: params(m) }));
    expect(eigenLabel(s([2, 1, 1, 2]), ".")).toBe("λ₁ = 3.00   λ₂ = 1.00");
    expect(eigenLabel(s([1, 1, 0, 1]), ",")).toBe("λ₁ = λ₂ = 1,00");
    expect(eigenLabel(s([1, -1, 1, 1]), ".")).toBe("λ = 1.00 ± 1.00i");
  });

  it("labels v, e₁ and e₂ until the morph arrives, then Av, Ae₁ and Ae₂; hides the circle and eigenlines on request", () => {
    const run = linearMaps.simulate(configFor(linearMaps, "eigen"));
    const texts = (k: number, layers?: Record<string, boolean>) => {
      const c = new RecordingCtx();
      linearMaps.draw(c, run, k, { ...STANDARD_VIEW, ...(layers ? { layers } : {}) }, STANDARD_THEME);
      return c.calls.filter((x) => x[0] === "fillText").map((x) => x[1]);
    };
    expect(texts(0)).toEqual(expect.arrayContaining(["e₁", "e₂", "v", "λ₁", "λ₂"]));
    expect(texts(300)).toEqual(expect.arrayContaining(["Ae₁", "Ae₂", "Av"]));
    expect(texts(300, { eigenvectors: false })).not.toContain("λ₁");
    const dashes = (layers?: Record<string, boolean>) => {
      const c = new RecordingCtx();
      linearMaps.draw(c, run, 300, { ...STANDARD_VIEW, ...(layers ? { layers } : {}) }, STANDARD_THEME);
      return c.calls.filter((x) => x[0] === "setLineDash" && Array.isArray(x[1]) && (x[1] as number[])[0] === 6).length;
    };
    expect(dashes()).toBe(1);
    expect(dashes({ eigenvectors: false })).toBe(0);
  });

  it("draws every frame of every preset with finite coordinates", () => {
    for (const preset of Object.keys(linearMaps.presets)) {
      const run = linearMaps.simulate(configFor(linearMaps, preset));
      for (const k of [0, 40, 112, 150, 300]) {
        const c = new RecordingCtx();
        linearMaps.draw(c, run, k, STANDARD_VIEW, STANDARD_THEME);
        for (const call of c.calls) for (const a of call.slice(1)) if (typeof a === "number") expect(Number.isFinite(a), `${preset} ${k} ${call[0]}`).toBe(true);
      }
    }
  });
});

describe("linear-maps: contract", () => {
  it("is deterministic", () => {
    const a = linearMaps.simulate(configFor(linearMaps, "rotation"));
    const b = linearMaps.simulate(configFor(linearMaps, "rotation"));
    expect(timelineDigest(a)).toBe(timelineDigest(b));
  });

  it("rejects entries outside −3 … 3 and more than four vectors", () => {
    expect(() => config({ params: { a: 4, b: 0, c: 0, d: 1 } })).toThrow(RunConfigError);
    expect(() => config({ initial: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]] })).toThrow(RunConfigError);
  });

  it("describes the map for the accessible text", () => {
    const run = linearMaps.simulate(configFor(linearMaps, "columns"));
    expect(linearMaps.describe!(run, { decimal: ",", digits: 2 })).toMatchObject({ a: "2,0", b: "−1,0", det: "3,00", ax: "3,00", ay: "3,00", kind: "complex", orientation: "kept" });
    const flat = linearMaps.simulate(configFor(linearMaps, "singular"));
    expect(linearMaps.describe!(flat, { decimal: ".", digits: 2 })).toMatchObject({ orientation: "flat", kind: "distinct", l1: "2.00", l2: "0.00" });
  });
});
