import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { numericJacobian, parseRunConfig, RecordingCtx, type RunConfig } from "@phasorama/sim-core";
import { describe, expect, it } from "vitest";
import { doubleWell, type WellParams } from "../src/index";
import { CRITICAL_FORCE, energy, equilibria, fate, jacobian, layout, measurePeriod, potential, roots, vectorField } from "../src/double-well";
import { configFor, STANDARD_THEME, STANDARD_VIEW } from "./harness";

const fixture = (name: string) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../../../science/fixtures/${name}.json`, import.meta.url)), "utf8")) as unknown;

interface Trajectory {
  params: WellParams;
  initial: number[];
  dt: number;
  substeps: number;
  frames: number;
  tolerance: number;
  states: number[][];
}

interface Structure {
  offset: number;
  sample: number;
  symbolic: { criticalForce: number; nodeFriction: number; valleyEigenvaluesAt3: number[]; foldX: number[]; smallPeriod: number };
  equilibria: { gamma: number; force: number; equilibria: { x: number; eigenvalues: [number, number][]; energy: number }[] }[];
  manifolds: { gamma: number; force: number; saddle: number; stable: number[][][]; unstable: number[][][] }[];
  fates: { gamma: number; force: number; start: [number, number]; fate: "left" | "right"; trappedAt: number }[];
  dissipation: { gamma: number; force: number; start: [number, number]; duration: number; E0: number; E1: number; integralY2: number }[];
}
const structure = fixture("double-well-structure") as Structure;

const config = (over: Partial<RunConfig<WellParams>> = {}): RunConfig<WellParams> =>
  parseRunConfig(doubleWell, {
    simId: "double-well",
    simVersion: doubleWell.version,
    params: { gamma: 0.3, force: 0 },
    initial: [[-1.7, 1]],
    seed: 0,
    dt: 0.005,
    substeps: 10,
    frames: 800,
    ...over,
  });

const P = (gamma: number, force = 0): WellParams => ({ gamma, force });
const run = (preset: string) => doubleWell.simulate(configFor(doubleWell, preset));
const at = (tl: Float64Array, k: number): [number, number] => [tl[2 * k]!, tl[2 * k + 1]!];

describe("double-well: physics", () => {
  it.each(["double-well", "double-well-snap"])("matches SciPy DOP853 (rtol = atol = 1e-12): %s", (name) => {
    const fx = fixture(name) as Trajectory;
    const r = doubleWell.simulate(config({ params: fx.params, initial: [fx.initial], dt: fx.dt, substeps: fx.substeps, frames: fx.frames }));
    let err = 0;
    let ref = 0;
    fx.states.forEach((row, k) =>
      row.forEach((v, j) => {
        err = Math.max(err, Math.abs(r.timeline[0]![k * 2 + j]! - v));
        ref = Math.max(ref, Math.abs(v));
      }),
    );
    expect(err / ref).toBeLessThan(fx.tolerance);
  });

  it("finds NumPy's equilibria and eigenvalues on the whole grid of friction and push", () => {
    const out = new Float64Array(2);
    for (const c of structure.equilibria) {
      const p = P(c.gamma, c.force);
      const eqs = equilibria(p);
      expect(eqs.length).toBe(c.equilibria.length);
      eqs.forEach((e, i) => {
        const ref = c.equilibria[i]!;
        expect(Math.abs(e.x - ref.x)).toBeLessThan(1e-14);
        expect(Math.abs(e.energy - ref.energy)).toBeLessThan(1e-14);
        e.eigenvalues.forEach((z, j) => {
          expect(Math.abs(z.re - ref.eigenvalues[j]![0])).toBeLessThan(1e-12);
          expect(Math.abs(z.im - ref.eigenvalues[j]![1])).toBeLessThan(1e-12);
        });
        vectorField(p)(Float64Array.of(e.x, 0), out);
        expect(Math.hypot(out[0]!, out[1]!)).toBeLessThan(1e-14);
      });
    }
  });

  it("its Jacobian matches a finite-difference one, and has trace −γ and determinant 3x² − 1", () => {
    for (const p of [P(0.3), P(1.7, 0.25), P(-0.1, -0.4)]) {
      for (const [x, y] of [
        [-1.2, 0.4],
        [0.3, -0.8],
        [1.6, 1.1],
      ] as const) {
        const out = numericJacobian(vectorField(p), [x, y], 2);
        jacobian(p, x).forEach((v, i) => expect(v).toBeCloseTo(out[i]!, 6));
        const [a, b, c, d] = jacobian(p, x);
        expect(a + d).toBe(-p.gamma);
        expect(a * d - b * c).toBeCloseTo(3 * x * x - 1, 14);
      }
    }
  });

  it("classifies: valleys stable spirals below 2√2, stable nodes above; the hump a saddle; centers at γ = 0; unstable at γ < 0", () => {
    const kinds = (p: WellParams) => equilibria(p).map((e) => e.classification.kind);
    expect(kinds(P(0.3))).toEqual(["stable-focus", "saddle", "stable-focus"]);
    expect(kinds(P(2.82))).toEqual(["stable-focus", "saddle", "stable-focus"]);
    expect(kinds(P(2.83))).toEqual(["stable-node", "saddle", "stable-node"]);
    expect(kinds(P(0))).toEqual(["center", "saddle", "center"]);
    expect(kinds(P(-0.1))).toEqual(["unstable-focus", "saddle", "unstable-focus"]);
    expect(structure.symbolic.nodeFriction).toBeCloseTo(2 * Math.SQRT2, 15);
    expect(equilibria(P(0))[2]!.nodeAbove).toBeCloseTo(structure.symbolic.nodeFriction, 14);
    // γ = 3: eigenvalues −1 and −2 in both valleys, and real eigen-directions (1, λ)/|·|.
    for (const e of [equilibria(P(3))[0]!, equilibria(P(3))[2]!]) {
      expect(e.eigenvalues.map((z) => z.re)).toEqual(structure.symbolic.valleyEigenvaluesAt3.slice().reverse());
      expect(e.directions.map((d) => d.lambda)).toEqual([-1, -2]);
      e.directions.forEach(({ lambda, v }) => expect(v[1] / v[0]).toBeCloseTo(lambda, 14));
    }
    // A spiral has no real direction; the saddle has one of each sign.
    expect(equilibria(P(0.3))[0]!.directions).toEqual([]);
    expect(equilibria(P(0.3))[1]!.directions.map((d) => Math.sign(d.lambda))).toEqual([1, -1]);
  });

  it("three equilibria while |F| < 2/(3√3), one beyond: a saddle-node at x = ∓1/√3", () => {
    expect(CRITICAL_FORCE).toBeCloseTo(structure.symbolic.criticalForce, 15);
    for (const F of [0.38, -0.38]) expect(roots(F)).toHaveLength(3);
    for (const F of [0.39, -0.39, 0.5]) expect(roots(F)).toHaveLength(1);
    // Close to the critical push the left valley and the hump almost meet, near −1/√3, with a determinant near 0.
    const [left, hump] = equilibria(P(0.3, CRITICAL_FORCE - 1e-9));
    expect(Math.abs(left!.x - structure.symbolic.foldX[0]!)).toBeLessThan(1e-4);
    expect(Math.abs(hump!.x - structure.symbolic.foldX[0]!)).toBeLessThan(1e-4);
    expect(Math.abs(left!.det)).toBeLessThan(1e-3);
    // Pushed right, the right valley deepens and the left one rises toward the hump.
    const tilted = equilibria(P(0.3, 0.3));
    expect(tilted.map((e) => e.role)).toEqual(["left", "hump", "right"]);
    expect(tilted[2]!.energy).toBeLessThan(tilted[0]!.energy);
    expect(tilted[1]!.energy - tilted[0]!.energy).toBeLessThan(0.03);
    expect(equilibria(P(0.3, 0.4)).map((e) => e.role)).toEqual(["right"]);
    expect(equilibria(P(0.3, -0.4)).map((e) => e.role)).toEqual(["left"]);
  });

  it("follows the separatrices as SciPy does: each branch within 1e-6 of its DOP853 samples while it is in view", () => {
    for (const m of structure.manifolds) {
      const scene = doubleWell.simulate(config({ params: P(m.gamma, m.force), frames: 1 })).scene;
      expect(scene.saddle!.x).toBeCloseTo(m.saddle, 14);
      for (const name of ["stable", "unstable"] as const) {
        scene[name].forEach((ours, b) => {
          const ref = m[name][b]!;
          // Our polyline keeps the saddle, then the point 1e-6 off it, then one point every 0.05 time units.
          expect(ours[0]).toBe(m.saddle);
          expect(Math.hypot(ours[2]! - ref[0]![0]!, ours[3]! - ref[0]![1]!)).toBeLessThan(1e-15);
          let compared = 0;
          for (let i = 1; i < ref.length && 2 * (i + 1) + 1 < ours.length - 2; i++) {
            const dx = ours[2 * (i + 1)]! - ref[i]![0]!;
            const dy = ours[2 * (i + 1) + 1]! - ref[i]![1]!;
            expect(Math.hypot(dx, dy)).toBeLessThan(1e-6);
            compared++;
          }
          expect(compared).toBeGreaterThan(20);
        });
      }
    }
  });

  it("the energy falls at the rate γ y²: SciPy's balance E(T) − E(0) = −γ ∫ y² dt, and the run's energy never rises", () => {
    for (const d of structure.dissipation) {
      const frames = Math.round(d.duration / 0.05);
      const r = doubleWell.simulate(config({ params: P(d.gamma, d.force), initial: [d.start], frames }));
      const tl = r.timeline[0]!;
      const p = P(d.gamma, d.force);
      expect(Math.abs(energy(p, ...at(tl, frames)) - d.E1)).toBeLessThan(1e-8);
      for (let k = 1; k <= frames; k++) {
        const e1 = energy(p, ...at(tl, k));
        const e0 = energy(p, ...at(tl, k - 1));
        if (d.gamma > 0) expect(e1).toBeLessThanOrEqual(e0 + 1e-12);
        else expect(Math.abs(e1 - d.E0)).toBeLessThan(1e-8);
      }
    }
  });

  it("sends every start to SciPy's valley, and calls it only once the energy is below the hump's", () => {
    for (const f of structure.fates) {
      if (f.trappedAt > 90) continue;
      const p = P(f.gamma, f.force);
      const r = doubleWell.simulate(config({ params: p, initial: [f.start], frames: 2000 }));
      const tl = r.timeline[0]!;
      expect(fate(p, ...at(tl, 2000))).toBe(f.fate);
      // Before SciPy's trapping time (less one frame of slack) the energy is above the hump's: undecided.
      const k = Math.floor(f.trappedAt / 0.05) - 1;
      if (k >= 0) expect(fate(p, ...at(tl, k))).toBe("undecided");
    }
    // Without friction a ball below the hump's energy is trapped too, circling its valley for ever; with negative
    // friction its energy grows, so nothing is decided.
    expect(fate(P(0), 1.2, 0)).toBe("right");
    expect(fate(P(0), 1.6, 0)).toBe("undecided");
    expect(fate(P(-0.1), 1.2, 0)).toBe("undecided");
    expect(fate(P(0.3, 0.45), -1, 0)).toBe("right");
  });

  it("times the turns: small orbits at γ = 0 take 2π/√2, larger ones longer, and a damped turn 2π/ω_d", () => {
    const turn = (gamma: number, x0: number, frames = 1000) => {
      const c = config({ params: P(gamma), initial: [[x0, 0]], frames });
      return measurePeriod(c.params, doubleWell.simulate(c).timeline[0]!, c).period;
    };
    expect(Math.abs(turn(0, 1.02) / structure.symbolic.smallPeriod - 1)).toBeLessThan(1e-3);
    expect(turn(0, 1.2)).toBeGreaterThan(turn(0, 1.1));
    expect(turn(0, 1.1)).toBeGreaterThan(structure.symbolic.smallPeriod);
    // With friction 0.3 the last turns are small: 2π/√(2 − γ²/4) within 0.1 %.
    expect(Math.abs(turn(0.3, 1.3, 1400) / ((2 * Math.PI) / Math.sqrt(2 - 0.0225)) - 1)).toBeLessThan(1e-3);
    expect(turn(3, 1.3)).toBeNaN();
  });
});

describe("double-well: the presets do what their comments say", () => {
  const ends = (preset: string) => {
    const r = run(preset);
    return r.timeline.map((tl) => fate(r.config.params, ...at(tl, r.config.frames)));
  };
  const crossings = (tl: Float64Array, frames: number, x: number) => {
    let n = 0;
    for (let k = 1; k <= frames; k++) if (Math.sign(tl[2 * k]! - x) !== Math.sign(tl[2 * k - 2]! - x)) n++;
    return n;
  };

  it("wells: the followed ball crosses the hump and settles right; the others settle left", () => {
    expect(ends("wells")).toEqual(["right", "left", "left"]);
  });

  it("spiral overshoots the bottom of the right valley many times; node never does", () => {
    for (const [preset, few] of [
      ["spiral", false],
      ["node", true],
    ] as const) {
      const r = run(preset);
      expect(ends(preset)).toEqual(["right", "right"]);
      for (const tl of r.timeline) {
        const n = crossings(tl, r.config.frames, 1);
        if (few) expect(n).toBe(0);
        else expect(n).toBeGreaterThanOrEqual(4);
      }
    }
  });

  it("saddle: the two starts come within 0.1 of the hump, then end in different valleys", () => {
    const r = run("saddle");
    for (const tl of r.timeline) {
      let close = Infinity;
      for (let k = 0; k <= r.config.frames; k++) close = Math.min(close, Math.hypot(...at(tl, k)));
      expect(close).toBeLessThan(0.1);
    }
    expect(ends("saddle")).toEqual(["left", "right"]);
  });

  it("center: every orbit keeps its energy; two stay in their valleys, the third goes around both", () => {
    const r = run("center");
    r.timeline.forEach((tl, i) => {
      const e0 = energy(r.config.params, tl[0]!, tl[1]!);
      for (let k = 0; k <= r.config.frames; k++) expect(Math.abs(energy(r.config.params, ...at(tl, k)) - e0)).toBeLessThan(1e-8);
      expect(crossings(tl, r.config.frames, 0) > 0).toBe(i === 2);
    });
  });

  it("basins: three starts 0.1 apart end right, left, right", () => {
    expect(ends("basins")).toEqual(["right", "left", "right"]);
  });

  it("tilt: the ball from −1.3 leaves the shallow left valley, the one from −0.75 stays", () => {
    expect(ends("tilt")).toEqual(["right", "left", "right"]);
  });

  it("snap: past the critical push, a ball from rest at x = −1 ends in the only valley", () => {
    const r = run("snap");
    const tl = r.timeline[0]!;
    expect(r.scene.equilibria).toHaveLength(1);
    expect(Math.abs(tl[2 * r.config.frames]! - r.scene.equilibria[0]!.x)).toBeLessThan(0.02);
  });

  it("pumped: negative friction raises the energy until the ball leaves its valley", () => {
    const r = run("pumped");
    const tl = r.timeline[0]!;
    const p = r.config.params;
    expect(energy(p, ...at(tl, r.config.frames))).toBeGreaterThan(0);
    expect(energy(p, tl[0]!, tl[1]!)).toBeLessThan(0);
    expect(crossings(tl, r.config.frames, 0)).toBeGreaterThan(0);
  });
});

describe("double-well: drawing", () => {
  it("lays the plane beside the landscape when wide, above it when tall, alone when the landscape is off", () => {
    const wide = layout(800, 500, true);
    expect(wide.landscape!.x).toBeGreaterThan(wide.phase.x + wide.phase.width);
    const tall = layout(360, 480, true);
    expect(tall.landscape!.y).toBeGreaterThan(tall.phase.y + tall.phase.height);
    expect(layout(360, 480, false).landscape).toBeNull();
  });

  it("draws every preset in both layouts with finite coordinates, and each layer adds strokes", () => {
    for (const name of Object.keys(doubleWell.presets)) {
      const r = run(name);
      for (const [width, height] of [
        [360, 480],
        [800, 500],
      ] as const) {
        for (const k of [0, r.config.frames >> 1, r.config.frames]) {
          const ctx = new RecordingCtx();
          doubleWell.draw(ctx, r, k, { ...STANDARD_VIEW, width, height }, STANDARD_THEME);
          for (const [, ...args] of ctx.calls) for (const a of args) if (typeof a === "number") expect(Number.isFinite(a)).toBe(true);
        }
      }
    }
    const r = run("wells");
    const count = (layers: Record<string, boolean>) => {
      const ctx = new RecordingCtx();
      doubleWell.draw(ctx, r, 100, { ...STANDARD_VIEW, layers }, STANDARD_THEME);
      return ctx.calls.length;
    };
    const all = count({});
    // Without the landscape the plane grows and gets more field arrows, so that layer is checked by its label.
    for (const layer of doubleWell.layers!.filter((l) => l !== "landscape")) expect(count({ [layer]: false })).toBeLessThan(all);
    const labels = (layers: Record<string, boolean>) => {
      const ctx = new RecordingCtx();
      doubleWell.draw(ctx, r, 100, { ...STANDARD_VIEW, layers }, STANDARD_THEME);
      return ctx.calls.filter(([op]) => op === "fillText").map(([, t]) => t);
    };
    expect(labels({})).toContain("V");
    expect(labels({ landscape: false })).not.toContain("V");
  });

  it("prints the clock, and the landscape's curve is V(x)", () => {
    const r = run("wells");
    const ctx = new RecordingCtx();
    doubleWell.draw(ctx, r, 40, STANDARD_VIEW, STANDARD_THEME);
    expect(ctx.calls.some(([op, text]) => op === "fillText" && text === "t = 2.00")).toBe(true);
    expect(potential(0, 1)).toBe(-0.25);
    expect(potential(0.3, 0)).toBe(0);
  });

  it("describes the run: how many equilibria, the kind of the valley and where the followed ball ends", () => {
    const d = doubleWell.describe!(run("wells"), STANDARD_VIEW.number);
    expect(d).toEqual({ gamma: "0.30", force: "0.00", count: "3", valley: "stable_focus", fate: "right" });
    expect(doubleWell.describe!(run("snap"), STANDARD_VIEW.number)).toMatchObject({ count: "1", valley: "stable_focus", fate: "right" });
    expect(doubleWell.describe!(run("node"), STANDARD_VIEW.number)).toMatchObject({ valley: "stable_node" });
    expect(doubleWell.describe!(run("center"), { decimal: ",", digits: 2 })).toMatchObject({ gamma: "0,00", valley: "center", fate: "right" });
    expect(doubleWell.describe!(run("pumped"), STANDARD_VIEW.number)).toMatchObject({ valley: "unstable_focus", fate: "undecided" });
  });
});
