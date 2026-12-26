import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseRunConfig, RecordingCtx, type Run, type RunConfig } from "@phasorama/sim-core";
import { describe, expect, it } from "vitest";
import { acceleratedMotion as motion, type MotionParams, type MotionScene } from "../src/index";
import { DIM, exact, groundTime, layout, pieces, roots, sceneFor, strobeEvery } from "../src/accelerated-motion";
import { configFor, STANDARD_THEME, STANDARD_VIEW } from "./harness";

const fixture = (name: string) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../../../science/fixtures/${name}.json`, import.meta.url)), "utf8")) as unknown;

interface Measured {
  end: number;
  endReason: "time" | "ground";
  final: number[];
  samples: number[][];
  stopA: { time: number; x: number } | null;
  turnA: { time: number; x: number } | null;
  stopB: { time: number; x: number } | null;
  turnB: { time: number; x: number } | null;
  meetings: { time: number; x: number }[];
  equalSpeeds: { time: number; gap: number }[];
}
interface Structure {
  symbolic: Record<string, boolean>;
  presets: { preset: string; params: MotionParams; dop853: Measured }[];
  grid: { params: MotionParams; dop853: Measured }[];
}
const ref = fixture("accelerated-motion-structure") as Structure;

type MRun = Run<MotionParams, MotionScene>;
const run = (name: string): MRun => motion.simulate(configFor(motion, name));
const config = (params: Partial<MotionParams>, extra: Partial<RunConfig<MotionParams>> = {}): RunConfig<MotionParams> =>
  parseRunConfig(motion, { simId: "accelerated-motion", simVersion: motion.version, seed: 0, ...motion.presets["start"], ...extra, params: { ...motion.defaults, ...params } });
const runWith = (params: Partial<MotionParams>) => motion.simulate(config(params));
const state = (r: MRun, k: number) => Array.from(r.timeline[0]!.subarray(k * DIM, (k + 1) * DIM));
const lastState = (r: MRun) => state(r, r.frameCount - 1);

/** Relative error, or absolute below 1. */
const close = (a: number, b: number, tol: number) => expect(Math.abs(a - b), `${a} vs ${b}`).toBeLessThanOrEqual(tol * Math.max(1, Math.abs(b)));

/** Every number the run and SciPy's DOP853 both give: the end, the last state, stops, turns, meetings, equal speeds and the samples every 0.5 s. */
function agrees(r: MRun, m: Measured, tol: number): void {
  const s = r.scene;
  close(s.end, m.end, tol);
  expect(s.endReason === "frames" ? "time" : s.endReason).toBe(m.endReason);
  lastState(r).forEach((v, i) => close(v, m.final[i]!, tol));
  for (const key of ["stopA", "turnA", "stopB", "turnB"] as const) {
    const ours = s[key];
    const theirs = m[key];
    // A stop or turn after the run's end is in the scene but not in the integration.
    if (ours && ours.time > s.end + 1e-9) continue;
    expect(ours === null, key).toBe(theirs === null);
    if (ours && theirs) {
      close(ours.time, theirs.time, tol);
      close(ours.x, theirs.x, tol);
    }
  }
  expect(s.meetings.length).toBe(m.meetings.length);
  s.meetings.forEach((e, i) => {
    close(e.time, m.meetings[i]!.time, tol);
    close(e.x, m.meetings[i]!.x, 1e3 * tol);
  });
  expect(s.equalSpeeds.length).toBe(m.equalSpeeds.length);
  s.equalSpeeds.forEach((e, i) => {
    close(e.time, m.equalSpeeds[i]!.time, tol);
    close(e.gap, m.equalSpeeds[i]!.gap, 1e3 * tol);
  });
  for (const [t, xa, va, xb, vb] of m.samples) {
    const k = Math.round(t! / 0.02);
    const u = state(r, k);
    close(u[0]!, t!, 1e-12);
    close(u[1]!, xa!, tol);
    close(u[2]!, va!, tol);
    close(u[4]!, xb!, tol);
    close(u[5]!, vb!, tol);
  }
}

describe("accelerated motion: the run", () => {
  it("follows every preset as SciPy's DOP853 does, to 1e-9", () => {
    for (const p of ref.presets) agrees(run(p.preset), p.dop853, 1e-9);
  });

  it("follows 60 random runs across the controls as DOP853 does: delays, stops, turns, the ground and two movers", () => {
    for (const g of ref.grid) agrees(runWith(g.params), g.dop853, 1e-8);
  });

  it("its states are x₀ + v₀t + ½at² and v₀ + at at every frame, 0.02 s apart", () => {
    const r = run("moving");
    for (let k = 0; k < r.frameCount; k++) {
      const [t, x, v, a] = state(r, k);
      expect(t).toBe(k * 0.02);
      close(x!, 10 * t! + 0.75 * t! * t!, 1e-14);
      close(v!, 10 + 1.5 * t!, 1e-14);
      expect(a).toBe(1.5);
    }
  });

  it("ends at the ground with a last frame at the landing itself, where the clock reads √(2h/g)", () => {
    const r = run("drop");
    const T = Math.sqrt((2 * 45) / 9.81);
    expect(r.scene.endReason).toBe("ground");
    close(r.scene.end, T, 1e-14);
    const last = lastState(r);
    expect(last[0]).toBe(r.scene.end);
    expect(last[1]).toBe(0);
    close(last[2]!, -9.81 * T, 1e-12);
    expect(state(r, r.frameCount - 2)[0]).toBe(151 * 0.02);
    expect(motion.clock!(r, r.frameCount - 1, STANDARD_VIEW)).toEqual({ symbol: "t", value: "3.03", unit: "s" });
  });

  it("stops at once when a mover starts at x = 0 heading back, and never ends for one resting there", () => {
    expect(runWith({ v0: -5 }).frameCount).toBe(1);
    expect(runWith({ v0: 0, a: -1 }).frameCount).toBe(1);
    const r = runWith({ v0: 0, a: 0, duration: 3 });
    expect(r.scene.endReason).toBe("time");
    expect(r.frameCount).toBe(151);
  });

  it("ends at its duration, and at the frames' limit when that comes first", () => {
    expect(run("start").scene.end).toBe(10);
    const r = motion.simulate(config({ duration: 20 }, { frames: 100 }));
    expect(r.scene.endReason).toBe("frames");
    expect(r.frameCount).toBe(101);
  });
});

describe("accelerated motion: what the lessons state", () => {
  it("from rest, the distances in successive seconds are 1, 3, 5, 7 … times ½a", () => {
    const r = run("start");
    const x = (t: number) => state(r, Math.round(t / 0.02))[1]!;
    const steps = Array.from({ length: 10 }, (_, n) => x(n + 1) - x(n));
    steps.forEach((d, n) => close(d, 2 * n + 1, 1e-12));
  });

  it("v² = v₀² + 2a(x − x₀), and the average velocity is (v₀ + v)/2", () => {
    for (const name of ["start", "moving", "throw"]) {
      const r = run(name);
      const p = r.config.params;
      const [t, x, v] = lastState(r);
      close(v! * v!, p.v0 * p.v0 + 2 * p.a * (x! - p.x0), 1e-12);
      close((x! - p.x0) / t!, (p.v0 + v!) / 2, 1e-12);
    }
  });

  it("braking: at rest after v₀/|a| and v₀²/2|a|, staying there; without stopping it turns back instead", () => {
    const brake = run("brake");
    expect(brake.scene.stopA).toEqual({ time: 4, x: 40 });
    expect(lastState(brake).slice(1, 4)).toEqual([40, 0, 0]);
    const back = runWith({ v0: 20, a: -5, stops: false, duration: 6 });
    expect(back.scene.turnA).toEqual({ time: 4, x: 40 });
    close(lastState(back)[1]!, 30, 1e-12);
    close(lastState(back)[2]!, -10, 1e-12);
  });

  it("a reaction time adds v₀t_r at the start speed: 25 m + 62.5 m from 25 m/s", () => {
    const r = run("reaction");
    for (let k = 0; k <= 50; k++) close(state(r, k)[2]!, 25, 1e-14);
    expect(state(r, 25)[3]).toBe(0);
    expect(r.scene.stopA).toEqual({ time: 6, x: 87.5 });
    // Twice the speed: four times the braking distance.
    close(sceneFor({ ...r.config.params, v0: 30, reaction: 0 }).stopA!.x / sceneFor({ ...r.config.params, v0: 15, reaction: 0 }).stopA!.x, 4, 1e-12);
  });

  it("thrown against its acceleration: it turns at v₀/|a|, v₀²/2|a| up, and is back after twice that at the speed it left with", () => {
    for (const name of ["ramp", "throw"]) {
      const r = run(name);
      const p = r.config.params;
      close(r.scene.turnA!.time, -p.v0 / p.a, 1e-14);
      close(r.scene.turnA!.x, -(p.v0 * p.v0) / (2 * p.a), 1e-14);
      close(r.scene.end, (-2 * p.v0) / p.a, 1e-14);
      close(lastState(r)[2]!, -p.v0, 1e-12);
    }
  });

  it("the chase: farthest apart when the speeds are equal, together at 2u/a moving at 2u", () => {
    const r = run("chase");
    expect(r.scene.equalSpeeds).toEqual([{ time: 8, gap: 96 }]);
    expect(r.scene.meetings).toEqual([{ time: 16, x: 384 }]);
    let widest = 0;
    for (let k = 0; k < r.frameCount; k++) widest = Math.max(widest, state(r, k)[4]! - state(r, k)[1]!);
    close(widest, 96, 1e-12);
    close(state(r, 800)[2]!, 48, 1e-12);
  });

  it("the SymPy derivations hold", () => {
    expect(Object.values(ref.symbolic).every(Boolean)).toBe(true);
    expect(Object.keys(ref.symbolic)).toEqual(expect.arrayContaining(["position", "timeless", "average", "oddNumbers", "braking", "reaction", "chase", "fall"]));
  });

  it("roots: the positive roots of x + vτ + ½aτ², accurate for a tiny one", () => {
    expect(roots(0, 10, -2)).toEqual([10]);
    expect(roots(9, 0, -2)).toEqual([3]);
    expect(roots(1, 1, 0)).toEqual([]);
    const [small] = roots(1e-6, -1e4, 0.5);
    close(small!, 1e-10, 1e-9);
    expect(groundTime(pieces({ x0: 10, v0: 0, a: 0, delay: 0, stops: false }))).toBeNull();
    expect(exact(pieces({ x0: 0, v0: 4, a: -2, delay: 1, stops: true }), 10)).toEqual([8, 0, 0]);
  });
});

describe("accelerated motion: drawing", () => {
  it("stacks position, velocity and, with its layer, acceleration", () => {
    const on = layout(360, 480, true);
    expect(on.velocity.y).toBeGreaterThan(on.position.y + on.position.height);
    expect(on.acceleration!.y).toBeGreaterThan(on.velocity.y + on.velocity.height);
    expect(layout(360, 480, false).acceleration).toBeNull();
    expect([strobeEvery(10), strobeEvery(6), strobeEvery(3)]).toEqual([1, 0.5, 0.25]);
  });

  it("draws every preset in three sizes with finite coordinates, and each layer adds strokes", () => {
    for (const name of Object.keys(motion.presets)) {
      const r = run(name);
      for (const [width, height] of [
        [360, 480],
        [800, 500],
        [350, 262],
      ] as const) {
        for (const k of [0, r.frameCount >> 1, r.frameCount - 1, r.config.frames]) {
          const ctx = new RecordingCtx();
          motion.draw(ctx, r, k, { ...STANDARD_VIEW, width, height }, STANDARD_THEME);
          for (const [, ...args] of ctx.calls) for (const a of args) if (typeof a === "number") expect(Number.isFinite(a)).toBe(true);
        }
      }
    }
    const r = run("chase");
    const count = (layers: Record<string, boolean>) => {
      const ctx = new RecordingCtx();
      motion.draw(ctx, r, 700, { ...STANDARD_VIEW, layers }, STANDARD_THEME);
      return ctx.calls.length;
    };
    const all = count({});
    for (const layer of motion.layers!) expect(count({ [layer]: false }), layer).toBeLessThan(all);
  });

  it("labels the panels, the slope and the area in the page's language", () => {
    const ctx = new RecordingCtx();
    const text = { position: "posición x (m) frente al tiempo t (s)", velocity: "velocidad v (m/s)", acceleration: "aceleración a (m/s²)", area: "área" };
    motion.draw(ctx, run("start"), 250, { ...STANDARD_VIEW, number: { decimal: ",", digits: 2 }, text }, STANDARD_THEME);
    const labels = ctx.calls.filter(([op]) => op === "fillText").map(([, t]) => t);
    expect(labels).toEqual(expect.arrayContaining([...Object.values(text).slice(0, 3), "v = 10,0 m/s", "área = x − x₀ = 25,00 m", "t = 5,00 s", "A"]));
    expect(labels).not.toContain("B");
  });

  it("describes the run: the movers, how it ends and where", () => {
    expect(motion.describe!(run("brake"), STANDARD_VIEW.number)).toMatchObject({ v0: "20.0", a: "−5.00", stops: "yes", second: "no", time: "6.00", end: "time", x: "40.00", v: "0.00" });
    expect(motion.describe!(run("drop"), { decimal: ",", digits: 2 })).toMatchObject({ x0: "45,0", end: "ground", time: "3,03", x: "0,00" });
    expect(motion.describe!(run("chase"), STANDARD_VIEW.number)).toMatchObject({ second: "yes", vB: "24.0", meet: "16.00", meetX: "384.00" });
  });

  it("rejects values outside the controls' ranges", () => {
    expect(() => config({ a: 12 })).toThrow();
    expect(() => config({ x0: -1 })).toThrow();
    expect(() => config({ duration: 40 })).toThrow();
  });
});
