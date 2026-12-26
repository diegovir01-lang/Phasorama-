import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseRunConfig, RecordingCtx, type Run, type RunConfig } from "@phasorama/sim-core";
import { describe, expect, it } from "vitest";
import { projectile, type ProjectileParams, type ProjectileScene } from "../src/index";
import {
  bestAngle,
  CURVE_ANGLES,
  DT,
  energy,
  exact,
  fly,
  lambertW0,
  launch,
  layout,
  linearShot,
  rangeAt,
  SUBSTEPS,
  theory,
  vacuum,
  vacuumBest,
  vertical,
  type Shot,
} from "../src/projectile";
import { configFor, STANDARD_THEME, STANDARD_VIEW } from "./harness";

const fixture = (name: string) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../../../science/fixtures/${name}.json`, import.meta.url)), "utf8")) as unknown;

type Measured = Omit<Shot, never>;

interface Structure {
  curveAngles: number[];
  symbolic: Record<string, boolean | string[]>;
  presets: { preset: string; params: ProjectileParams; dop853: Measured; theory: Measured | null; vacuum: Measured & { bestAngle: number; bestRange: number }; best?: { angle: number; range: number }; curve?: number[] }[];
  linearGrid: { params: ProjectileParams; lambert: Measured & { asymptote: number }; dop853: Measured }[];
  verticalGrid: { params: ProjectileParams; exact: Measured & { down: number }; dop853: Measured }[];
}
const ref = fixture("projectile-structure") as Structure;
const KEYS = ["time", "range", "apexTime", "apexX", "apexHeight", "impactSpeed", "impactAngle"] as const;

type PRun = Run<ProjectileParams, ProjectileScene>;
const run = (name: string): PRun => projectile.simulate(configFor(projectile, name));
const config = (params: Partial<ProjectileParams>, extra: Partial<RunConfig<ProjectileParams>> = {}): RunConfig<ProjectileParams> =>
  parseRunConfig(projectile, { simId: "projectile", simVersion: projectile.version, seed: 0, ...projectile.presets["basic"], ...extra, params: { ...projectile.defaults, ...params } });
const runWith = (params: Partial<ProjectileParams>, extra: Partial<RunConfig<ProjectileParams>> = {}) => projectile.simulate(config(params, extra));
const params = (over: Partial<ProjectileParams> = {}): ProjectileParams => ({ ...projectile.defaults, ...over });

/** Relative error, or absolute below 1. */
const close = (a: number, b: number, tol: number) => expect(Math.abs(a - b), `${a} vs ${b}`).toBeLessThanOrEqual(tol * Math.max(1, Math.abs(b)));
const shotsAgree = (a: Shot, b: Measured, tol: number) => {
  for (const key of KEYS) close(a[key], b[key], tol);
};

describe("projectile: the run", () => {
  it("follows every preset as SciPy's DOP853 does, to 1e-9", () => {
    for (const p of ref.presets) {
      const r = run(p.preset);
      expect(r.config.params).toEqual(p.params);
      shotsAgree(r.scene.flight, p.dop853, 1e-9);
    }
  });

  it("lands where the closed forms say: the parabola, Lambert's W, and quadratic drag straight up", () => {
    for (const p of ref.presets) {
      const th = theory(p.params);
      if (!p.theory) {
        expect(th).toBeNull();
        continue;
      }
      shotsAgree(th!, p.theory, 1e-12);
      shotsAgree(run(p.preset).scene.flight, p.theory, 1e-10);
    }
  });

  it("matches Lambert's W across a grid of launches with linear drag, and the mpmath values", () => {
    for (const g of ref.linearGrid) {
      shotsAgree(linearShot(g.params), g.lambert, 1e-12);
      shotsAgree(fly(g.params, DT), g.dop853, 1e-9);
      expect(linearShot(g.params).range).toBeLessThan(g.lambert.asymptote);
    }
  });

  it("matches the vertical closed form across a grid of shots straight up with quadratic drag", () => {
    for (const g of ref.verticalGrid) {
      shotsAgree(vertical(g.params), g.exact, 1e-12);
      // To 1e-8: the grid's hardest shot, v₀ = 50 m/s against v_T = 5 m/s, slows on a scale of 0.02 s, twenty steps.
      shotsAgree(fly(g.params, DT), g.dop853, 1e-8);
    }
  });

  it("its states are the exact solution at every frame, without air and with linear drag", () => {
    for (const name of ["basic", "cliff", "moon", "linear"]) {
      const r = run(name);
      const tl = r.timeline[0]!;
      for (let k = 0; k < r.frameCount - 1; k++) {
        const u = exact(r.config.params, k * DT * SUBSTEPS);
        for (let i = 0; i < 4; i++) close(tl[k * 4 + i]!, u[i]!, 1e-10);
      }
    }
  });

  it("converges at order 4 to the landing of quadratic drag", () => {
    const p = ref.presets.find((q) => q.preset === "light")!;
    const errors = [0.02, 0.01, 0.005].map((h) => Math.abs(fly(p.params, h).range - p.dop853.range));
    expect(Math.log2(errors[0]! / errors[1]!)).toBeGreaterThan(3.6);
    expect(Math.log2(errors[1]! / errors[2]!)).toBeGreaterThan(3.6);
  });

  it("keeps its energy without air and loses it at every frame with drag", () => {
    const vac = run("moon");
    const E0 = energy(vac.config.params, vac.timeline[0]!.subarray(0, 4));
    for (let k = 0; k < vac.frameCount; k++) close(energy(vac.config.params, vac.timeline[0]!.subarray(4 * k, 4 * k + 4)), E0, 1e-12);
    for (const name of ["linear", "fast", "light", "vertical"]) {
      const r = run(name);
      let prev = Infinity;
      for (let k = 0; k < r.frameCount; k++) {
        const E = energy(r.config.params, r.timeline[0]!.subarray(4 * k, 4 * k + 4));
        expect(E).toBeLessThan(prev);
        prev = E;
      }
    }
  });

  it("ends one frame after the landing, with the ball on the ground there", () => {
    for (const name of Object.keys(projectile.presets)) {
      const r = run(name);
      const f = r.scene.flight;
      expect(f.landed).toBe(true);
      const frame = DT * SUBSTEPS;
      expect(r.frameCount).toBe(Math.ceil(f.time / frame - 1e-9) + 1);
      const tl = r.timeline[0]!;
      for (let k = 0; k < r.frameCount - 1; k++) expect(tl[4 * k + 1]!).toBeGreaterThanOrEqual(0);
      expect(Array.from(tl.subarray(4 * (r.frameCount - 1)))).toEqual(f.landing);
      expect(f.landing[1]).toBe(0);
    }
  });

  it("stops in the air when its frames run out, and at once when thrown level from the ground", () => {
    const short = runWith({}, { frames: 50 });
    expect(short.scene.flight.landed).toBe(false);
    expect(short.frameCount).toBe(51);
    const flat = runWith({ angle: 0 });
    expect(flat.frameCount).toBe(1);
    expect(flat.scene.flight).toMatchObject({ landed: true, time: 0, range: 0 });
  });
});

describe("projectile: what the lessons state", () => {
  it("without air: 2v₀ sin θ/g in the air, v₀² sin² θ/2g high and v₀² sin 2θ/g away", () => {
    const f = run("basic").scene.flight;
    close(f.time, (2 * 20 * Math.SQRT1_2) / 9.81, 1e-12);
    close(f.apexHeight, 100 / 9.81, 1e-12);
    close(f.range, 400 / 9.81, 1e-12);
    close(f.apexTime, f.time / 2, 1e-12);
    close(f.impactSpeed, 20, 1e-12);
  });

  it("complementary angles land at the same place, and 45° throws farthest from the ground", () => {
    for (const a of [10, 25, 30, 40]) {
      close(rangeAt(params({ angle: a }), a), rangeAt(params(), 90 - a), 1e-12);
      close(runWith({ angle: a }).scene.flight.range, runWith({ angle: 90 - a }).scene.flight.range, 1e-10);
      expect(rangeAt(params(), a)).toBeLessThan(rangeAt(params(), 45));
    }
    expect(vacuumBest(params())).toEqual({ angle: 45, range: 400 / 9.81 });
  });

  it("thrown level, it lands with a ball dropped from the same height, whatever its speed", () => {
    for (const speed of [2, 10, 30]) close(runWith({ angle: 0, height: 20, speed }).scene.flight.time, Math.sqrt(40 / 9.81), 1e-12);
  });

  it("from a height the best angle is below 45°, where tan θ* = v₀/√(v₀² + 2gh₀)", () => {
    const p = params({ height: 20, speed: 10 });
    const best = vacuumBest(p);
    close(best.angle, (Math.atan(10 / Math.sqrt(100 + 40 * 9.81)) * 180) / Math.PI, 1e-14);
    expect(best.angle).toBeLessThan(45);
    for (const d of [-1, 1]) expect(rangeAt(p, best.angle + d)).toBeLessThan(best.range);
    const cliff = ref.presets.find((q) => q.preset === "cliff")!;
    close(best.angle, cliff.vacuum.bestAngle, 1e-12);
    close(best.range, cliff.vacuum.bestRange, 1e-12);
  });

  it("on the Moon, g six times smaller gives six times the time, height and range", () => {
    const earth = run("basic").scene.flight;
    const moon = run("moon").scene.flight;
    for (const key of ["time", "apexHeight", "range"] as const) close(moon[key] / earth[key], 9.81 / 1.62, 1e-10);
  });

  it("with drag it flies shorter and lower, comes down steeper and slower, and takes longer coming down", () => {
    for (const name of ["linear", "fast", "light"]) {
      const s = run(name).scene;
      const f = s.flight;
      expect(f.range).toBeLessThan(s.vacuum.range);
      expect(f.apexHeight).toBeLessThan(s.vacuum.apexHeight);
      expect(f.impactAngle).toBeGreaterThan(s.vacuum.impactAngle);
      expect(f.impactSpeed).toBeLessThan(s.vacuum.impactSpeed);
      expect(f.time - f.apexTime).toBeGreaterThan(f.apexTime);
      expect(f.apexX).toBeGreaterThan(f.range / 2);
    }
  });

  it("with linear drag the path never passes x = v₀ cos θ / k, however long it falls", () => {
    const p = params({ law: "linear", terminal: 10, speed: 30, angle: 30, height: 50 });
    const k = 9.81 / 10;
    expect(fly(p, DT).range).toBeLessThan(launch(p)[0] / k);
    expect(exact(p, 200)[0]).toBeCloseTo(launch(p)[0] / k, 9);
  });

  it("the best angle with drag is below 45°, as SciPy finds it, and the range curve is DOP853's", () => {
    for (const p of ref.presets.filter((q) => q.best)) {
      const s = run(p.preset).scene;
      expect(s.best.angle).toBeLessThan(45);
      close(s.best.angle, p.best!.angle, 2e-4);
      close(s.best.range, p.best!.range, 1e-7);
      expect(ref.curveAngles).toEqual([...CURVE_ANGLES]);
      s.curve.ranges.forEach((r, i) => close(r, p.curve![i]!, 1e-6));
    }
    expect(bestAngle(params()).angle).toBe(45);
  });

  it("straight up with quadratic drag: up in 2.00 s, down in 2.44 s, landing at 16.6 m/s", () => {
    const f = run("vertical").scene.flight;
    expect(f.apexTime.toFixed(2)).toBe("2.00");
    expect((f.time - f.apexTime).toFixed(2)).toBe("2.44");
    expect(f.impactSpeed.toFixed(1)).toBe("16.6");
    expect(f.range).toBe(0);
  });

  it("Lambert's W: w eʷ = z on the principal branch, −1 at −1/e", () => {
    for (const z of [-1 / Math.E, -0.3, -0.1, -1e-3, -1e-9]) {
      const w = lambertW0(z);
      expect(w).toBeGreaterThanOrEqual(-1);
      close(w * Math.exp(w), z, 1e-14);
    }
    expect(lambertW0(0)).toBe(0);
  });

  it("the SymPy derivations hold", () => {
    for (const [key, value] of Object.entries(ref.symbolic)) if (key !== "best45") expect(value, key).toBe(true);
  });
});

describe("projectile: drawing", () => {
  it("puts the flight on top and the range against angle below it when that layer is on", () => {
    const on = layout(360, 480, true);
    expect(on.range!.y).toBeGreaterThan(on.flight.y + on.flight.height);
    expect(layout(360, 480, false).range).toBeNull();
  });

  it("draws every preset in three sizes with finite coordinates, and each layer adds strokes", () => {
    for (const name of Object.keys(projectile.presets)) {
      const r = run(name);
      for (const [width, height] of [
        [360, 480],
        [800, 500],
        [350, 262],
      ] as const) {
        for (const k of [0, r.frameCount >> 1, r.frameCount - 1, r.config.frames]) {
          const ctx = new RecordingCtx();
          projectile.draw(ctx, r, k, { ...STANDARD_VIEW, width, height }, STANDARD_THEME);
          for (const [, ...args] of ctx.calls) for (const a of args) if (typeof a === "number") expect(Number.isFinite(a)).toBe(true);
        }
      }
    }
    const r = run("fast");
    const count = (layers: Record<string, boolean>) => {
      const ctx = new RecordingCtx();
      projectile.draw(ctx, r, 150, { ...STANDARD_VIEW, layers }, STANDARD_THEME);
      return ctx.calls.length;
    };
    const all = count({});
    for (const layer of projectile.layers!) expect(count({ [layer]: false }), layer).toBeLessThan(all);
  });

  it("labels the law, the flight without air, the best angle and the range, in the page's language", () => {
    const labels = (name: string, k: number) => {
      const ctx = new RecordingCtx();
      projectile.draw(ctx, run(name), k, { ...STANDARD_VIEW, number: { decimal: ",", digits: 2 }, text: { quadraticDrag: "arrastre ∝ v²", noAir: "sin aire", vacuum: "sin aire (parábola)" } }, STANDARD_THEME);
      return ctx.calls.filter(([op]) => op === "fillText").map(([, t]) => t);
    };
    expect(labels("fast", 1000)).toEqual(expect.arrayContaining(["arrastre ∝ v²", "sin aire (parábola)", "θ* = 40,2°", "R = 87,23 m"]));
    expect(labels("basic", 10)).toContain("sin aire");
    expect(labels("basic", 10)).not.toContain("sin aire (parábola)");
    expect(labels("basic", 10).some((t) => typeof t === "string" && t.startsWith("R = "))).toBe(false);
  });

  it("prints the clock in seconds, to the hundredth, and stops it at the landing", () => {
    const ctx = new RecordingCtx();
    projectile.draw(ctx, run("basic"), 50, STANDARD_VIEW, STANDARD_THEME);
    expect(ctx.calls.some(([op, text]) => op === "fillText" && text === "t = 1.00 s")).toBe(true);
    const end = new RecordingCtx();
    projectile.draw(end, run("basic"), 3000, STANDARD_VIEW, STANDARD_THEME);
    expect(end.calls.some(([op, text]) => op === "fillText" && text === "t = 2.90 s")).toBe(true);
  });

  it("describes the run: the launch, the air and the flight", () => {
    expect(projectile.describe!(run("basic"), STANDARD_VIEW.number)).toMatchObject({ speed: "20.0", angle: "45", height: "0.0", gravity: "9.81", law: "none", time: "2.88", range: "40.77", top: "10.19", best: "45.0", landed: "yes" });
    expect(projectile.describe!(run("light"), { decimal: ",", digits: 2 })).toMatchObject({ law: "quadratic", terminal: "10,0", best: "34,4" });
    expect(Object.keys(projectile.describe!(run("basic"), STANDARD_VIEW.number))[0]).toBe("speed");
  });

  it("rejects launches outside the controls' ranges", () => {
    expect(() => config({ angle: 95 })).toThrow();
    expect(() => config({ speed: 0 })).toThrow();
    expect(() => config({ terminal: 2 })).toThrow();
    expect(vacuum(params()).range).toBeCloseTo(40.775, 3);
  });
});
