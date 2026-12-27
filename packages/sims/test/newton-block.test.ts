import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseRunConfig, RecordingCtx, type Run, type RunConfig } from "@phasorama/sim-core";
import { describe, expect, it } from "vitest";
import { newtonBlock as block, type BlockParams, type BlockScene } from "../src/index";
import { DIM, forces, G, layout, pieces, sceneFor, stretch } from "../src/newton-block";
import { configFor, STANDARD_THEME, STANDARD_VIEW } from "./harness";

const fixture = (name: string) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../../../science/fixtures/${name}.json`, import.meta.url)), "utf8")) as unknown;

interface Measured {
  end: number;
  final: number[];
  weight: number;
  along: number;
  normal: number;
  stops: { time: number; x: number }[];
  turns: { time: number; x: number }[];
  samples: number[][];
}
interface Structure {
  symbolic: Record<string, boolean>;
  presets: { preset: string; params: BlockParams; dop853: Measured }[];
  grid: { params: BlockParams; dop853: Measured }[];
}
const ref = fixture("newton-block-structure") as Structure;

type BRun = Run<BlockParams, BlockScene>;
const run = (name: string): BRun => block.simulate(configFor(block, name));
const config = (params: Partial<BlockParams>, extra: Partial<RunConfig<BlockParams>> = {}): RunConfig<BlockParams> =>
  parseRunConfig(block, { simId: "newton-block", simVersion: block.version, seed: 0, ...block.presets["push"], ...extra, params: { ...block.defaults, ...params } });
const runWith = (params: Partial<BlockParams>) => block.simulate(config(params));
const state = (r: BRun, k: number) => Array.from(r.timeline[0]!.subarray(k * DIM, (k + 1) * DIM));
const lastState = (r: BRun) => state(r, r.frameCount - 1);
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Relative error, or absolute below 1. */
const close = (a: number, b: number, tol: number) => expect(Math.abs(a - b), `${a} vs ${b}`).toBeLessThanOrEqual(tol * Math.max(1, Math.abs(b)));

/** Every number the run and SciPy's DOP853 both give: the end, the last state, the forces, the stops, the turns and the samples every 0.5 s. */
function agrees(r: BRun, m: Measured, tol: number): void {
  const s = r.scene;
  close(s.end, m.end, tol);
  lastState(r).forEach((v, i) => close(v, m.final[i]!, tol));
  close(s.weight, m.weight, 1e-14);
  close(s.along, m.along, 1e-13);
  close(s.normal, m.normal, 1e-13);
  // A stop or turn at the run's very end is in the integration but not in the scene's stretches.
  const inside = (e: { time: number }) => e.time < s.end - 1e-9;
  expect(s.stops.map((e) => [e.time, e.x]).length).toBe(m.stops.filter(inside).length);
  s.stops.forEach((e, i) => {
    close(e.time, m.stops[i]!.time, tol);
    close(e.x, m.stops[i]!.x, tol);
  });
  expect(s.turns.length).toBe(m.turns.filter(inside).length);
  s.turns.forEach((e, i) => {
    close(e.time, m.turns[i]!.time, tol);
    close(e.x, m.turns[i]!.x, tol);
  });
  for (const [t, x, v] of m.samples) {
    const k = Math.round(t! / 0.02);
    const u = state(r, k);
    close(u[0]!, t!, 1e-12);
    close(u[1]!, x!, tol);
    close(u[2]!, v!, tol);
  }
}

describe("newton block: the run", () => {
  it("follows every preset as SciPy's DOP853 does, to 1e-9", () => {
    for (const p of ref.presets) agrees(run(p.preset), p.dop853, 1e-9);
  });

  it("follows 60 random runs across the controls as DOP853 does: holding, sliding, stopping, turning back", () => {
    for (const g of ref.grid) agrees(runWith(g.params), g.dop853, 1e-8);
  });

  it("m a is the sum of the forces along the surface at every frame: F − mg sin θ + f", () => {
    for (const name of Object.keys(block.presets)) {
      const r = run(name);
      const p = r.config.params;
      for (let k = 0; k < r.frameCount; k++) {
        const [, , , a, F, f] = state(r, k);
        close(p.m * a!, F! - r.scene.along + f!, 1e-12);
      }
    }
  });

  it("frames are 0.02 s apart up to the duration, and the frames' limit cuts a run short", () => {
    const r = run("push");
    expect(r.frameCount).toBe(201);
    for (let k = 0; k < r.frameCount; k++) expect(state(r, k)[0]).toBe(k * 0.02);
    expect(block.simulate(config({ duration: 10 }, { frames: 100 })).frameCount).toBe(101);
  });

  it("friction is never −0, so a frictionless run shows 0.0, not −0.0", () => {
    for (const name of ["push", "coast", "nudge"]) for (let k = 0; k < run(name).frameCount; k += 50) expect(Object.is(state(run(name), k)[5], -0)).toBe(false);
  });
});

describe("newton block: what the lessons state", () => {
  it("first law: with no net force the velocity stays as it is, whether it is zero or not", () => {
    const coast = run("coast");
    for (let k = 0; k < coast.frameCount; k++) expect(state(coast, k)[2]).toBe(3);
    close(lastState(coast)[1]!, 18, 1e-12);
    const rest = runWith({ F: 0, push: 0 });
    expect(lastState(rest).slice(1, 4)).toEqual([0, 0, 0]);
    // After a push of 8 N on 2 kg for 1 s, the block keeps the 4 m/s it was given.
    const nudge = run("nudge");
    close(state(nudge, 50)[2]!, 4, 1e-12);
    for (let k = 51; k < nudge.frameCount; k++) close(state(nudge, k)[2]!, 4, 1e-12);
    close(lastState(nudge)[1]!, 22, 1e-12);
  });

  it("second law: a = F/m; twice the mass, half the acceleration; twice the force, twice", () => {
    const a = (params: Partial<BlockParams>) => sceneFor({ ...block.defaults, ...params }).pieces[0]!.a;
    expect(a({})).toBe(5);
    expect(a({ m: 4 })).toBe(2.5);
    expect(a({ F: 20 })).toBe(10);
    expect(lastState(run("push")).slice(1, 4)).toEqual([40, 20, 5]);
  });

  it("third law and the normal force: N = mg on a level floor, mg cos θ on a slope, the weight's parts adding back to mg", () => {
    const level = forces({ ...block.defaults, m: 5 });
    close(level.normal, 5 * G, 1e-15);
    expect(level.along).toBe(0);
    const slope = forces({ ...block.defaults, theta: 30 });
    close(slope.normal, 2 * G * Math.cos(rad(30)), 1e-14);
    close(slope.along, 2 * G * 0.5, 1e-14);
    close(Math.sqrt(slope.normal ** 2 + slope.along ** 2), 2 * G, 1e-14);
  });

  it("static friction matches the push up to μ_s N, then kinetic friction μ_k N takes over", () => {
    const hold = run("hold");
    expect(hold.scene.holdMax).toBeCloseTo(0.4 * 5 * G, 12);
    for (let k = 0; k < hold.frameCount; k += 20) expect(state(hold, k).slice(1, 6)).toEqual([0, 0, 0, 15, -15]);
    const slide = run("slide");
    const a = (25 - 0.3 * 5 * G) / 5;
    close(slide.scene.pieces[0]!.a, a, 1e-14);
    close(slide.scene.pieces[0]!.friction, -0.3 * 5 * G, 1e-14);
    // Just under and just over the most static friction can hold.
    expect(stretch({ ...slide.config.params, F: 19.6 }, 0, 0, 0, 19.6).motion).toBe(0);
    expect(stretch({ ...slide.config.params, F: 19.7 }, 0, 0, 0, 19.7).motion).toBe(1);
  });

  it("sliding to rest: v₀/(μ_k g) and v₀²/(2μ_k g), whatever the mass, and it stays there", () => {
    for (const m of [0.5, 2, 20]) {
      const r = runWith({ m, F: 0, push: 0, muS: 0.2, muK: 0.15, v0: 3 });
      close(r.scene.stops[0]!.time, 3 / (0.15 * G), 1e-14);
      close(r.scene.stops[0]!.x, 9 / (2 * 0.15 * G), 1e-14);
      expect(lastState(r).slice(2, 4)).toEqual([0, 0]);
    }
    const release = run("release");
    const v = (2 * (25 - 0.3 * 5 * G)) / 5;
    close(release.scene.stops[0]!.time, 2 + v / (0.3 * G), 1e-13);
  });

  it("on a slope: held while tan θ ≤ μ_s, else sliding at g(sin θ − μ_k cos θ); sent up, slowed by g(sin θ + μ_k cos θ), then back", () => {
    const perch = run("perch");
    expect(perch.scene.pieces).toHaveLength(1);
    close(lastState(perch)[5]!, 2 * G * Math.sin(rad(20)), 1e-14);
    const slope = run("slope");
    close(slope.scene.pieces[0]!.a, -G * (Math.sin(rad(30)) - 0.4 * Math.cos(rad(30))), 1e-14);
    // The angle at which it starts on its own: tan θ = μ_s, 26.57° for 0.5.
    const at = (theta: number) => sceneFor({ ...slope.config.params, theta }).pieces[0]!.motion;
    expect([at(26), at(27)]).toEqual([0, -1]);
    const up = run("upslope");
    const b = G * (Math.sin(rad(30)) + 0.4 * Math.cos(rad(30)));
    close(up.scene.turns[0]!.time, 6 / b, 1e-14);
    close(up.scene.turns[0]!.x, 36 / (2 * b), 1e-14);
    expect(up.scene.pieces.map((q) => q.motion)).toEqual([1, -1]);
  });

  it("a push that holds a block on a slope friction alone cannot hold: when the push stops, the block starts down", () => {
    const ps = pieces({ ...block.defaults, F: 9, push: 2, theta: 30, muS: 0.5, muK: 0.4 }, 6);
    expect(ps.map((q) => q.motion)).toEqual([0, -1]);
    expect(ps[1]!.t).toBe(2);
  });

  it("the SymPy derivations hold", () => {
    expect(Object.values(ref.symbolic).every(Boolean)).toBe(true);
    expect(Object.keys(ref.symbolic)).toEqual(expect.arrayContaining(["inertia", "secondLaw", "impulse", "massCancels", "stopping", "repose", "slideDown", "slideUp"]));
  });
});

describe("newton block: drawing", () => {
  it("stacks the scene, the bars and the velocity", () => {
    const l = layout(360, 480);
    expect(l.bars.y).toBeGreaterThan(l.scene.y + l.scene.height);
    expect(l.velocity.y).toBeGreaterThan(l.bars.y + l.bars.height);
    expect(l.velocity.y + l.velocity.height).toBeLessThanOrEqual(480);
  });

  it("draws every preset in three sizes with finite coordinates, and each layer adds strokes", () => {
    for (const name of Object.keys(block.presets)) {
      const r = run(name);
      for (const [width, height] of [
        [360, 480],
        [800, 500],
        [350, 262],
      ] as const) {
        for (const k of [0, r.frameCount >> 1, r.frameCount - 1, r.config.frames]) {
          const ctx = new RecordingCtx();
          block.draw(ctx, r, k, { ...STANDARD_VIEW, width, height }, STANDARD_THEME);
          for (const [, ...args] of ctx.calls) for (const a of args) if (typeof a === "number") expect(Number.isFinite(a)).toBe(true);
        }
      }
    }
    const r = run("upslope");
    const count = (layers: Record<string, boolean>) => {
      const ctx = new RecordingCtx();
      block.draw(ctx, r, 20, { ...STANDARD_VIEW, layers }, STANDARD_THEME);
      return ctx.calls.length;
    };
    const all = count({});
    for (const layer of block.layers!) expect(count({ [layer]: false }), layer).toBeLessThan(all);
  });

  it("labels the forces and the panels in the page's language", () => {
    const ctx = new RecordingCtx();
    const text = { scene: "el bloque y las fuerzas sobre él", bars: "fuerzas a lo largo de la superficie (N)", velocity: "velocidad v (m/s)", fStatic: "f, estático" };
    block.draw(ctx, run("hold"), 100, { ...STANDARD_VIEW, number: { decimal: ",", digits: 2 }, text }, STANDARD_THEME);
    const labels = ctx.calls.filter(([op]) => op === "fillText").map(([, t]) => t);
    expect(labels).toEqual(expect.arrayContaining([...Object.values(text), "mg = 49,1 N", "N = 49,1 N", "F = 15,0 N", "f = 15,0 N", "t = 2,00 s", "x = 0,00 m"]));
    // At rest the net force is zero: no ΣF arrow is drawn, and its bar reads 0.
    expect(labels).not.toContain("ΣF = 0,0 N");
    expect(labels).toContain("0,0");
  });

  it("describes the run: the forces, whether it moves and where it stops or turns", () => {
    expect(block.describe!(run("hold"), STANDARD_VIEW.number)).toMatchObject({ m: "5.0", F: "15.0", normal: "49.05", holdMax: "19.62", moves: "no", friction0: "−15.00", net0: "0.00" });
    expect(block.describe!(run("rough"), { decimal: ",", digits: 2 })).toMatchObject({ moves: "yes", stops: "yes", stopTime: "2,04", stopX: "3,06" });
    expect(block.describe!(run("upslope"), STANDARD_VIEW.number)).toMatchObject({ theta: "30", turns: "yes", turnTime: "0.72", turnX: "2.17" });
  });

  it("rejects values outside the controls' ranges", () => {
    expect(() => config({ m: 0 })).toThrow();
    expect(() => config({ theta: 70 })).toThrow();
    expect(() => config({ muS: 1.5 })).toThrow();
  });
});
