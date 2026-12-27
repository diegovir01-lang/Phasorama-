import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseRunConfig, RecordingCtx, type Run, type RunConfig } from "@phasorama/sim-core";
import { describe, expect, it } from "vitest";
import { energyTrack as energy, type EnergyParams, type EnergyScene } from "../src/index";
import { DIM, G, heightAt, layout, potential, profile, region, slopeAt, smooth, smoothRate, X_MAX, X_MIN } from "../src/energy-track";
import { configFor, STANDARD_THEME, STANDARD_VIEW } from "./harness";

const fixture = (name: string) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../../../science/fixtures/${name}.json`, import.meta.url)), "utf8")) as unknown;

interface Measured {
  end: number;
  final: number[];
  E0: number;
  E: number;
  turns: { time: number; x: number }[];
  passes: { time: number; x: number; v: number }[];
  touches: { time: number; v: number }[];
  leaves: { time: number; v: number }[];
  exit: { time: number; x: number; v: number; side: "left" | "right" } | null;
  compression: number;
  samples: number[][];
}
interface Structure {
  symbolic: Record<string, boolean>;
  presets: { preset: string; params: EnergyParams; dop853: Measured }[];
  grid: { params: EnergyParams; dop853: Measured }[];
}
const ref = fixture("energy-track-structure") as Structure;

type ERun = Run<EnergyParams, EnergyScene>;
const run = (name: string): ERun => energy.simulate(configFor(energy, name));
const config = (params: Partial<EnergyParams>, extra: Partial<RunConfig<EnergyParams>> = {}): RunConfig<EnergyParams> =>
  parseRunConfig(energy, { simId: "energy-track", simVersion: energy.version, seed: 0, ...energy.presets["valley"], ...extra, params: { ...energy.defaults, ...params } });
const runWith = (params: Partial<EnergyParams>) => energy.simulate(config(params));
const state = (r: ERun, k: number) => Array.from(r.timeline[0]!.subarray(k * DIM, (k + 1) * DIM));
const lastState = (r: ERun) => state(r, r.frameCount - 1);
const events = (r: ERun, kind: string) => r.scene.events.filter((e) => e.kind === kind);

/** Relative error, or absolute below 1. */
const close = (a: number, b: number, tol: number) => expect(Math.abs(a - b), `${a} vs ${b}`).toBeLessThanOrEqual(tol * Math.max(1, Math.abs(b)));

/** Every number the run and SciPy's DOP853 both give: the end, the last state, the turns, passes, touches and leaves, the exit and the samples every 0.5 s. */
function agrees(r: ERun, m: Measured, tol: number): void {
  const s = r.scene;
  close(s.end, m.end, tol);
  const last = lastState(r);
  close(last[0]!, m.final[0]!, tol);
  close(last[1]!, m.final[1]!, tol);
  close(last[2]!, m.final[2]!, tol);
  close(s.start.E, m.E0, 1e-13);
  close(s.compression, m.compression, tol);
  const same = <E extends object>(ours: E[], theirs: E[], keys: (keyof E)[]) => {
    expect(ours.length).toBe(theirs.length);
    ours.forEach((e, i) => {
      for (const key of keys) close(e[key] as number, theirs[i]![key] as number, tol);
    });
  };
  same(events(r, "turn"), m.turns, ["time", "x"]);
  same(events(r, "pass"), m.passes, ["time", "x", "v"]);
  same(events(r, "touch"), m.touches, ["time", "v"]);
  same(events(r, "leave"), m.leaves, ["time", "v"]);
  expect(s.exit === null).toBe(m.exit === null);
  if (s.exit && m.exit) {
    expect(s.exit.side).toBe(m.exit.side);
    close(s.exit.time, m.exit.time, tol);
    close(s.exit.v, m.exit.v, tol);
  }
  for (const [t, x, v] of m.samples) {
    const k = Math.round(t! / 0.02);
    if (k >= r.frameCount) continue;
    const ours = state(r, k);
    close(ours[0]!, t!, 1e-12);
    close(ours[1]!, x!, tol);
    close(ours[2]!, v!, tol);
  }
}

describe("energy track: the track", () => {
  it("is level at every node, with slope, curvature and the curvature's rate continuous: the smooth step of degree seven", () => {
    expect(smooth(0)).toBe(0);
    expect(smooth(1)).toBe(1);
    expect(smooth(0.5)).toBe(0.5);
    for (const u of [0, 1]) expect(smoothRate(u)).toBe(0);
    for (const u of [0.1, 0.3, 0.5, 0.8]) close((smooth(u + 1e-6) - smooth(u - 1e-6)) / 2e-6, smoothRate(u), 1e-8);
    for (const track of ["valley", "coaster", "step"] as const) {
      const pr = profile({ track, H: 10 });
      pr.xs.forEach((x, i) => {
        expect(heightAt(pr, x)).toBe(pr.ys[i]);
        expect(Math.abs(slopeAt(pr, x))).toBe(0);
      });
    }
  });

  it("is level past its ends, at the spring and beyond the track's end", () => {
    const pr = profile({ track: "valley", H: 10 });
    expect(heightAt(pr, -1)).toBe(10);
    expect(slopeAt(pr, -1)).toBe(0);
    expect(heightAt(pr, 13)).toBe(10);
  });
});

describe("energy track: the run", () => {
  it("passes the SymPy derivations", () => {
    expect(Object.values(ref.symbolic).every(Boolean)).toBe(true);
    expect(Object.keys(ref.symbolic).length).toBeGreaterThanOrEqual(9);
  });

  it("follows every preset as SciPy's DOP853 does, to 1e-8", () => {
    for (const p of ref.presets) agrees(run(p.preset), p.dop853, 1e-8);
  });

  it("follows 60 random runs across the controls as DOP853 does: every track, springs, starts on the spring, exits at both ends", () => {
    for (const g of ref.grid) agrees(runWith(g.params), g.dop853, 1e-8);
    const exits = ref.grid.map((g) => g.dop853.exit?.side);
    expect(exits).toContain("left");
    expect(exits).toContain("right");
    expect(ref.grid.some((g) => g.dop853.touches.length > 0)).toBe(true);
    expect(ref.grid.some((g) => g.params.x0 < 0 && g.params.k > 0)).toBe(true);
  });

  it("keeps E = K + U_g + U_e at every frame, to 1e-9 of the run's largest energy", () => {
    for (const name of Object.keys(energy.presets)) {
      const r = run(name);
      const E0 = r.scene.start.E;
      let scale = 1;
      for (let k = 0; k < r.frameCount; k++) for (let i = 4; i < 8; i++) scale = Math.max(scale, Math.abs(state(r, k)[i]!));
      for (let k = 0; k < r.frameCount; k++) {
        const [, , , , K, Ug, Ue, E] = state(r, k);
        expect(E).toBe(K! + Ug! + Ue!);
        expect(Math.abs(E! - E0) / scale, name).toBeLessThan(1e-9);
      }
    }
  });

  it("frames are 0.02 s apart up to the duration, the last one where the car reaches an end of the track", () => {
    const r = run("valley");
    expect(r.frameCount).toBe(301);
    for (let k = 0; k < r.frameCount; k++) close(state(r, k)[0]!, k * 0.02, 1e-12);
    const c = run("cruise");
    expect(c.scene.exit).toMatchObject({ side: "right", x: X_MAX });
    close(c.scene.exit!.time, 3, 1e-12);
    expect(lastState(c)[1]).toBe(X_MAX);
    expect(energy.simulate(config({ duration: 10 }, { frames: 100 })).frameCount).toBe(101);
  });

  it("stays put at rest where the track is level: a valley's bottom, a hill's top, the spring's free end", () => {
    for (const params of [{ track: "valley", x0: 6 }, { track: "coaster", x0: 6 }, { track: "level", k: 500, x0: 0 }] as Partial<EnergyParams>[]) {
      const r = runWith(params);
      expect(lastState(r)[1]).toBe(params.x0);
      expect(lastState(r)[2]).toBe(0);
      expect(r.scene.events).toEqual([]);
    }
  });
});

describe("energy track: what the lessons state", () => {
  const g = G;
  it("let go 5 m up: through the bottom at √(2g·5) = 9.90 m/s on the slide, the drop and the valley, sooner down the steeper drop", () => {
    const v = Math.sqrt(2 * g * 5);
    for (const name of ["slide", "drop", "valley"]) close(Math.abs(events(run(name), "pass")[0]!.v), v, 1e-9);
    expect(events(run("drop"), "pass")[0]!.time).toBeLessThan(events(run("slide"), "pass")[0]!.time);
    close(run("slide").scene.exit!.v, v, 1e-9);
    // Twice the mass, the same speed.
    close(Math.abs(events(runWith({ track: "slide", m: 2, duration: 3 }), "pass")[0]!.v), v, 1e-9);
  });

  it("the valley sends it up to the same 5 m on the other side, at x = 9 m, and back", () => {
    const r = run("valley");
    const turns = events(r, "turn");
    close(turns[0]!.x, 9, 1e-9);
    close(heightAt(r.scene.profile, turns[0]!.x), 5, 1e-9);
    close(turns[1]!.x, 3, 1e-9);
    expect(r.scene.region).toMatchObject({ wall: false, escapes: false });
    close(r.scene.region.left, 3, 1e-12);
    close(r.scene.region.right, 9, 1e-9);
  });

  it("moving the zero of U_g to 5 m moves U_g and E by −49.05 J and changes nothing in the motion", () => {
    const a = run("valley");
    const b = run("zero");
    expect(b.frameCount).toBe(a.frameCount);
    for (let k = 0; k < a.frameCount; k += 7) {
      const [, x, v, , K, Ug] = state(a, k);
      const [, x2, v2, , K2, Ug2, , E2] = state(b, k);
      expect([x2, v2, K2]).toEqual([x, v, K]);
      close(Ug2!, Ug! - 1 * g * 5, 1e-12);
      close(E2!, 0, 1e-9);
    }
  });

  it("on a level track K = ½mv² = 16 J throughout; climbing, K turns into U_g up to v₀²/(2g) = 1.83 m, and comes back", () => {
    const c = run("cruise");
    for (let k = 0; k < c.frameCount; k++) close(state(c, k)[4]!, 16, 1e-12);
    const r = run("climb");
    const turn = events(r, "turn")[0]!;
    close(heightAt(r.scene.profile, turn.x), 36 / (2 * g), 1e-9);
    close(Math.abs(events(r, "pass")[1]!.v), 6, 1e-9);
    expect(r.scene.exit).toMatchObject({ side: "left" });
    close(Math.abs(r.scene.exit!.v), 6, 1e-9);
    // Twice the speed, four times the height.
    const fast = runWith({ track: "step", m: 2, v0: 12, x0: 0, duration: 4 });
    close(heightAt(fast.scene.profile, events(fast, "turn")[0]!.x), 4 * (36 / (2 * g)), 1e-9);
  });

  it("the spring of 1000 N/m compressed 0.2 m stores 20 J and sends 1 kg off at 6.32 m/s after a quarter period; up a rise, to 2.04 m", () => {
    const r = run("launch");
    close(r.scene.start.spring, 20, 1e-12);
    const leave = events(r, "leave")[0]!;
    close(leave.v, Math.sqrt(40), 1e-12);
    close(leave.time, (Math.PI / 2) * Math.sqrt(1 / 1000), 1e-12);
    const up = run("launchup");
    close(heightAt(up.scene.profile, events(up, "turn")[0]!.x), 20 / g, 1e-9);
    close(up.scene.compression, 0.2, 1e-9);
    // Twice the compression, four times the energy and twice the speed.
    close(events(runWith({ track: "level", k: 1000, x0: -0.4, duration: 3 }), "leave")[0]!.v, 2 * Math.sqrt(40), 1e-12);
  });

  it("from 2 m up the hill into a spring of 200 N/m: compressed √(2mgh/k) = 0.44 m, and back up to 2 m at x = 3 m", () => {
    const r = run("bounce");
    close(r.scene.compression, Math.sqrt((2 * 1 * g * 2) / 200), 1e-9);
    const turns = events(r, "turn");
    close(turns[1]!.x, 3, 1e-9);
    close(r.scene.region.left, -Math.sqrt((2 * 1 * g * 2) / 200), 1e-9);
  });

  it("on the coaster: at 10 m/s it is trapped below the 6 m hill, turning at 5.10 m; at 12 m/s it crosses at √(144 − 2g·6) m/s", () => {
    const t = run("trapped");
    for (const e of events(t, "turn")) close(heightAt(t.scene.profile, e.x), 100 / (2 * g), 1e-9);
    expect(events(t, "turn").every((e) => e.x < 6)).toBe(true);
    expect(t.scene.region.right).toBeLessThan(6);
    const o = run("over");
    const hill = events(o, "pass").find((e) => e.x === 6)!;
    close(hill.v, Math.sqrt(144 - 2 * g * 6), 1e-9);
    close(heightAt(o.scene.profile, events(o, "turn")[0]!.x), 144 / (2 * g), 1e-9);
    expect(run("perch").scene.events).toEqual([]);
    expect(run("perch").scene.equilibria).toEqual([
      { x: 3, h: 0, kind: "stable" },
      { x: 6, h: 6, kind: "unstable" },
      { x: 9, h: 2, kind: "stable" },
    ]);
  });

  it("the interval where U ≤ E ends where the car turns back, at the wall, or past the track's end", () => {
    for (const name of Object.keys(energy.presets)) {
      const r = run(name);
      const p = r.config.params;
      const reg = r.scene.region;
      if (!reg.wall) close(potential(p, r.scene.profile, reg.left), r.scene.start.E, 1e-9);
      if (!reg.escapes) close(potential(p, r.scene.profile, reg.right), r.scene.start.E, 1e-9);
      for (const e of events(r, "turn")) {
        expect(e.x).toBeGreaterThanOrEqual(reg.left - 1e-8);
        expect(e.x).toBeLessThanOrEqual(reg.right + 1e-8);
      }
    }
    expect(region({ ...energy.defaults, track: "level", x0: 1, v0: -2 })).toMatchObject({ left: X_MIN, wall: true, escapes: true });
  });
});

describe("energy track: drawing", () => {
  it("stacks the track, the energy diagram and the bars", () => {
    const l = layout(360, 480);
    expect(l.diagram.y).toBeGreaterThan(l.track.y + l.track.height);
    expect(l.bars.y).toBeGreaterThan(l.diagram.y + l.diagram.height);
    expect(l.bars.y + l.bars.height).toBeLessThanOrEqual(480);
  });

  it("draws every preset in three sizes with finite coordinates, and each layer adds strokes", () => {
    for (const name of Object.keys(energy.presets)) {
      const r = run(name);
      for (const [width, height] of [
        [360, 480],
        [800, 500],
        [350, 262],
      ] as const) {
        for (const k of [0, r.frameCount >> 1, r.frameCount - 1, r.config.frames]) {
          const ctx = new RecordingCtx();
          energy.draw(ctx, r, k, { ...STANDARD_VIEW, width, height }, STANDARD_THEME);
          for (const [, ...args] of ctx.calls) for (const a of args) if (typeof a === "number") expect(Number.isFinite(a)).toBe(true);
        }
      }
    }
    const r = run("valley");
    const count = (layers: Record<string, boolean>) => {
      const ctx = new RecordingCtx();
      energy.draw(ctx, r, 40, { ...STANDARD_VIEW, layers }, STANDARD_THEME);
      return ctx.calls.length;
    };
    const all = count({});
    for (const layer of energy.layers!) expect(count({ [layer]: false }), layer).toBeLessThan(all);
  });

  it("labels the panels and the energies in the page's language", () => {
    const ctx = new RecordingCtx();
    const text = { track: "el carrito en su pista, alturas h (m)", diagram: "diagrama de energía: U(x) y E (J)", bars: "energía (J)", kinetic: "cinética" };
    energy.draw(ctx, run("valley"), 0, { ...STANDARD_VIEW, number: { decimal: ",", digits: 2 }, text }, STANDARD_THEME);
    const labels = ctx.calls.filter(([op]) => op === "fillText").map(([, t]) => t);
    expect(labels).toEqual(expect.arrayContaining([...Object.values(text), "E = 49,05 J", "49,05", "t = 0,00 s", "h = 5,00 m", "K", "U", "g"]));
  });

  it("describes the run: the start's energies, where it turns back, what it passes, the spring and the track's ends", () => {
    expect(energy.describe!(run("valley"), STANDARD_VIEW.number)).toMatchObject({ h0: "5.00", E0: "49.05", turns: "yes", turnX: "9.00", turnH: "5.00", passV: "9.90", exits: "no" });
    expect(energy.describe!(run("launch"), { decimal: ",", digits: 2 })).toMatchObject({ spring: "yes", Ue0: "20,00", leaves: "yes", leaveV: "6,32", exits: "yes" });
    expect(energy.describe!(run("bounce"), STANDARD_VIEW.number)).toMatchObject({ compression: "0.44", left: "−0.44", right: "3.00" });
  });

  it("rejects values outside the controls' ranges", () => {
    expect(() => config({ m: 0 })).toThrow();
    expect(() => config({ H: 20 })).toThrow();
    expect(() => config({ x0: -2 })).toThrow();
    expect(() => config({ track: "loop" as never })).toThrow();
  });
});
