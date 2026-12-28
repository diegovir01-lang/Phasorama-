import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseRunConfig, RecordingCtx, type Run, type RunConfig } from "@phasorama/sim-core";
import { describe, expect, it } from "vitest";
import { frictionTrack as friction, type FrictionParams, type FrictionScene } from "../src/index";
import { bendAt, DIM, G, heightAt, layout, normalPerMass, onRough, profile, region, roughStretch, slopeAt, smoothBend, X_MAX } from "../src/friction-track";
import { smoothRate } from "../src/energy-track";
import { configFor, STANDARD_THEME, STANDARD_VIEW } from "./harness";

const fixture = (name: string) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../../../science/fixtures/${name}.json`, import.meta.url)), "utf8")) as unknown;

interface Event {
  kind: string;
  time: number;
  x: number;
  v: number;
  Q: number;
}
interface Measured {
  end: number;
  final: number[];
  E0: number;
  E: number;
  events: Event[];
  exit: { time: number; x: number; v: number; Q: number; side: "left" | "right" } | null;
  stop: Event | null;
  compression: number;
  samples: number[][];
}
interface Structure {
  symbolic: Record<string, boolean>;
  presets: { preset: string; params: FrictionParams; dop853: Measured }[];
  grid: { params: FrictionParams; dop853: Measured }[];
}
const ref = fixture("friction-track-structure") as Structure;

type FRun = Run<FrictionParams, FrictionScene>;
const run = (name: string): FRun => friction.simulate(configFor(friction, name));
const config = (params: Partial<FrictionParams>, extra: Partial<RunConfig<FrictionParams>> = {}): RunConfig<FrictionParams> =>
  parseRunConfig(friction, { simId: "friction-track", simVersion: friction.version, seed: 0, ...friction.presets["valley"], ...extra, params: { ...friction.defaults, ...params } });
const runWith = (params: Partial<FrictionParams>) => friction.simulate(config(params));
const state = (r: FRun, k: number) => Array.from(r.timeline[0]!.subarray(k * DIM, (k + 1) * DIM));
const lastState = (r: FRun) => state(r, r.frameCount - 1);
const events = (r: FRun, kind: string) => r.scene.events.filter((e) => e.kind === kind);

/** Relative error, or absolute below 1. */
const close = (a: number, b: number, tol: number) => expect(Math.abs(a - b), `${a} vs ${b}`).toBeLessThanOrEqual(tol * Math.max(1, Math.abs(b)));

/** Every number the run and SciPy's DOP853 both give: the end, the last state, every event, the exit and the samples every 0.5 s. */
function agrees(r: FRun, m: Measured, tol: number): void {
  const s = r.scene;
  close(s.end, m.end, tol);
  const last = lastState(r);
  close(last[0]!, m.final[0]!, tol);
  close(last[1]!, m.final[1]!, tol);
  close(last[2]!, m.final[2]!, tol);
  close(last[7]!, m.final[3]!, tol);
  close(s.start.E, m.E0, 1e-13);
  close(s.compression, m.compression, tol);
  expect(s.events.map((e) => e.kind)).toEqual(m.events.map((e) => e.kind));
  s.events.forEach((e, i) => {
    const o = m.events[i]!;
    for (const key of ["time", "x", "v", "Q"] as const) close(e[key], o[key], tol);
  });
  expect(s.exit === null).toBe(m.exit === null);
  if (s.exit && m.exit) {
    expect(s.exit.side).toBe(m.exit.side);
    close(s.exit.time, m.exit.time, tol);
    close(s.exit.v, m.exit.v, tol);
    close(s.exit.Q, m.exit.Q, tol);
  }
  expect(s.stop === null).toBe(m.stop === null);
  for (const [t, x, v, Q] of m.samples) {
    const k = Math.round(t! / 0.02);
    if (k >= r.frameCount) continue;
    const ours = state(r, k);
    close(ours[0]!, t!, 1e-12);
    close(ours[1]!, x!, tol);
    close(ours[2]!, v!, tol);
    close(ours[7]!, Q!, tol);
  }
}

describe("friction track: the track and the forces", () => {
  it("bends as the smooth step's second derivative S″ = 420u²(1 − u)²(1 − 2u), zero at the nodes", () => {
    for (const u of [0, 1]) expect(Math.abs(smoothBend(u))).toBe(0);
    for (const u of [0.1, 0.3, 0.5, 0.8]) close((smoothRate(u + 1e-6) - smoothRate(u - 1e-6)) / 2e-6, smoothBend(u), 1e-7);
    const pr = profile({ track: "coaster", H: 10 });
    for (const x of [1.2, 4.4, 7.9]) close((slopeAt(pr, x + 1e-6) - slopeAt(pr, x - 1e-6)) / 2e-6, bendAt(pr, x), 1e-6);
    for (const x of pr.xs) expect(Math.abs(bendAt(pr, x))).toBe(0);
  });

  it("presses with N/m = g cos α + κv²: g on level ground, more in a valley's bottom, less over a hill's top", () => {
    const level = profile({ track: "level", H: 1 });
    expect(normalPerMass(level, 5, 7)).toBe(G);
    const valley = profile({ track: "valley", H: 10 });
    const hill = profile({ track: "hill", H: 4 });
    expect(normalPerMass(valley, 5.5, 8)).toBeGreaterThan(G);
    expect(normalPerMass(hill, 5.5, 5)).toBeLessThan(G);
    const s = slopeAt(valley, 2);
    close(normalPerMass(valley, 2, 0), G / Math.sqrt(1 + s * s), 1e-15);
  });

  it("is rough between x_a and x_b, whichever order they come in, and nowhere with μ = 0", () => {
    expect(roughStretch({ mu: 0.2, xa: 8, xb: 4 })).toEqual({ lo: 4, hi: 8 });
    expect(roughStretch({ mu: 0, xa: 4, xb: 8 })).toBeNull();
    expect(roughStretch({ mu: 0.2, xa: 5, xb: 5 })).toBeNull();
    const p = { mu: 0.2, xa: 4, xb: 8 };
    expect([onRough(p, 4, 1), onRough(p, 4, -1), onRough(p, 6, -1), onRough(p, 8, 1), onRough(p, 8, -1)]).toEqual([true, false, true, false, true]);
  });
});

describe("friction track: the run", () => {
  it("passes the SymPy derivations", () => {
    expect(Object.values(ref.symbolic).every(Boolean)).toBe(true);
    expect(Object.keys(ref.symbolic).length).toBeGreaterThanOrEqual(8);
  });

  it("follows every preset as SciPy's DOP853 does, to 1e-8", () => {
    for (const p of ref.presets) agrees(run(p.preset), p.dop853, 1e-8);
  });

  it("follows 60 random runs across the controls as DOP853 does: stops, springs, exits at both ends", () => {
    for (const g of ref.grid) agrees(runWith(g.params), g.dop853, 1e-8);
    const exits = ref.grid.map((g) => g.dop853.exit?.side);
    expect(exits).toContain("left");
    expect(exits).toContain("right");
    const kinds = new Set(ref.grid.flatMap((g) => g.dop853.events.map((e) => e.kind)));
    for (const kind of ["turn", "pass", "touch", "leave", "rough", "smooth", "stop"]) expect(kinds.has(kind), kind).toBe(true);
  });

  it("keeps E + Q = E₀ at every frame, to 1e-9 of E₀; Q never falls, and stays 0 without friction", () => {
    for (const name of Object.keys(friction.presets)) {
      const r = run(name);
      const E0 = r.scene.start.E;
      let Q = 0;
      for (let k = 0; k < r.frameCount; k++) {
        const [, , , , K, Ug, Ue, Qk, E] = state(r, k);
        expect(E).toBe(K! + Ug! + Ue!);
        expect(Math.abs(E! + Qk! - E0) / Math.max(1, E0), name).toBeLessThan(1e-9);
        expect(Qk!).toBeGreaterThanOrEqual(Q - 1e-12);
        Q = Qk!;
      }
    }
    const smooth = run("smooth");
    for (let k = 0; k < smooth.frameCount; k++) expect(state(smooth, k)[7]).toBe(0);
  });

  it("frames are 0.02 s apart up to the duration, the last one where the car reaches an end of the track", () => {
    const r = run("valley");
    expect(r.frameCount).toBe(601);
    for (let k = 0; k < r.frameCount; k++) close(state(r, k)[0]!, k * 0.02, 1e-12);
    const p = run("patch");
    expect(p.scene.exit).toMatchObject({ side: "right", x: X_MAX });
    expect(lastState(p)[1]).toBe(X_MAX);
    expect(friction.simulate(config({ duration: 10 }, { frames: 100 })).frameCount).toBe(101);
  });

  it("stays put at rest where friction holds it or the track is level, and says so only on the rough stretch", () => {
    const stick = run("stick");
    expect(lastState(stick)[1]).toBe(0.6);
    expect(stick.scene.events.map((e) => e.kind)).toEqual(["stop"]);
    const level = runWith({ track: "level", x0: 5, mu: 0 });
    expect(lastState(level)[1]).toBe(5);
    expect(level.scene.events).toEqual([]);
  });
});

describe("friction track: what the lessons state", () => {
  const g = G;
  it("through a rough patch 4 m long with μ = 0.2: 1 kg loses μmgL = 7.85 J, all of it as heat, and leaves at 4.51 m/s", () => {
    const r = run("patch");
    const [enter, leave] = [events(r, "rough")[0]!, events(r, "smooth")[0]!];
    close(enter.x, 4, 1e-12);
    close(leave.x, 8, 1e-9);
    close(leave.Q, 0.2 * 1 * g * 4, 1e-9);
    close(leave.v, Math.sqrt(36 - 2 * 0.2 * g * 4), 1e-9);
    close(r.scene.exit!.v, leave.v, 1e-9);
    // Twice as long, twice the heat.
    close(events(runWith({ track: "level", x0: 0, v0: 6, mu: 0.2, xa: 4, xb: 12, duration: 3 }), "smooth")[0]!.Q, 2 * 0.2 * g * 4, 1e-9);
  });

  it("at 6 m/s on rough level ground with μ = 0.3: stops after v₀²/(2μg) = 6.12 m and v₀/(μg) = 2.04 s, whatever the mass; at 3 m/s, a quarter of it", () => {
    const r = run("stop");
    close(r.scene.stop!.x, 36 / (2 * 0.3 * g), 1e-9);
    close(r.scene.stop!.time, 6 / (0.3 * g), 1e-9);
    close(lastState(r)[7]!, 18, 1e-9);
    const heavy = runWith({ track: "level", x0: 0, v0: 6, mu: 0.3, m: 4, duration: 3 });
    close(heavy.scene.stop!.x, r.scene.stop!.x, 1e-9);
    close(lastState(heavy)[7]!, 72, 1e-9);
    close(runWith({ track: "level", x0: 0, v0: 3, mu: 0.3, duration: 3 }).scene.stop!.x, 36 / (2 * 0.3 * g) / 4, 1e-9);
  });

  it("let go 2 m up a smooth slide onto a floor with μ = 0.4: it slides h/μ = 5 m, to 11 m; with μ = 0.8 half as far", () => {
    const r = run("slide");
    close(r.scene.h0, 2, 1e-12);
    close(r.scene.stop!.x, 6 + 2 / 0.4, 1e-9);
    close(events(r, "rough")[0]!.v, Math.sqrt(2 * g * 2), 1e-9);
    close(runWith({ track: "slide", H: 4, mu: 0.8, xa: 6, xb: 12, duration: 4 }).scene.stop!.x, 6 + 2 / 0.8, 1e-9);
    // Twice as high: 10 m of floor, more than the 6 m there is.
    expect(runWith({ track: "slide", H: 8, mu: 0.4, xa: 6, xb: 12, duration: 4 }).scene.exit).toMatchObject({ side: "right" });
  });

  it("the spring's 20 J onto a floor with μ = 0.25: ½kx²/(μmg) = 8.15 m; half the compression, a quarter of the distance", () => {
    const r = run("launch");
    close(r.scene.start.spring, 20, 1e-12);
    close(r.scene.stop!.x, 20 / (0.25 * 1 * g), 1e-9);
    close(runWith({ track: "level", k: 1000, x0: -0.1, mu: 0.25, duration: 4 }).scene.stop!.x, 5 / (0.25 * g), 1e-9);
  });

  it("down a slide rough all along with μ = 0.1: at the bottom at 8.53 m/s, not 9.90, and the curve at the bottom does most of the heating", () => {
    const r = run("rough");
    const bottom = events(r, "pass")[0]!;
    close(bottom.v, 8.5313, 1e-4);
    expect(bottom.v).toBeLessThan(Math.sqrt(2 * g * 5));
    close(bottom.Q, 1 * g * 5 - 0.5 * bottom.v * bottom.v, 1e-9);
    // μ m g × the 3 m across would be 2.94 J: the track presses harder than the weight where it curves up.
    expect(bottom.Q).toBeGreaterThan(3 * 0.1 * g);
  });

  it("at rest where tan α = 0.17: μ = 0.3 holds it, μ = 0.1 does not", () => {
    const pr = profile({ track: "slide", H: 10 });
    close(-slopeAt(pr, 0.6), 0.1706, 1e-3);
    expect(run("stick").scene.stop).toMatchObject({ x: 0.6, time: 0 });
    const slip = run("slip");
    expect(slip.scene.stop).toBeNull();
    expect(slip.scene.exit).toMatchObject({ side: "right" });
  });

  it("at 9 m/s towards a hill 4 m high with μ = 0.1: without friction it would cross (8.86 m/s is enough); with it, it turns back at 3.12 m", () => {
    expect(Math.sqrt(2 * g * 4)).toBeLessThan(9);
    const free = runWith({ track: "hill", H: 4, x0: 0, v0: 9, mu: 0, duration: 5 });
    expect(free.scene.exit).toMatchObject({ side: "right" });
    const r = run("hill");
    const turn = events(r, "turn")[0]!;
    close(heightAt(r.scene.profile, turn.x), 3.1196, 1e-4);
    close(turn.Q, 40.5 - 1 * g * heightAt(r.scene.profile, turn.x), 1e-9);
    expect(r.scene.exit).toMatchObject({ side: "left" });
  });

  it("in the rough valley each swing climbs less, until friction holds the car near the bottom with almost all 49.05 J turned into heat", () => {
    const r = run("valley");
    const heights = events(r, "turn").map((e) => heightAt(r.scene.profile, e.x));
    for (let i = 1; i < heights.length; i++) expect(heights[i]!).toBeLessThan(heights[i - 1]!);
    expect(r.scene.stop).not.toBeNull();
    expect(Math.abs(r.scene.stop!.x - 6)).toBeLessThan(0.5);
    close(lastState(r)[7]!, 49.05, 1e-3);
    const free = run("smooth");
    close(heightAt(free.scene.profile, events(free, "turn")[0]!.x), 5, 1e-9);
  });

  it("on the coaster with μ = 0.03 it crosses the 6 m hill and comes back over it, then stays in the first valley", () => {
    const r = run("coaster");
    const over = events(r, "pass").filter((e) => e.x === 6);
    expect(over.length).toBe(2);
    expect(over[0]!.v).toBeGreaterThan(0);
    expect(over[1]!.v).toBeLessThan(0);
    const later = r.scene.events.filter((e) => e.time > over[1]!.time && e.kind === "turn");
    expect(later.every((e) => e.x < 6)).toBe(true);
  });

  it("the interval where U ≤ E only shrinks: the car turns back inside it", () => {
    const r = run("valley");
    const p = r.config.params;
    let last = region(p, r.scene.profile, p.x0, r.scene.start.E);
    for (const e of events(r, "turn")) {
      const reg = region(p, r.scene.profile, e.x, state(r, Math.round(e.time / 0.02))[8]!);
      expect(e.x).toBeGreaterThanOrEqual(last.left - 1e-6);
      expect(e.x).toBeLessThanOrEqual(last.right + 1e-6);
      expect(reg.right - reg.left).toBeLessThanOrEqual(last.right - last.left + 1e-6);
      last = reg;
    }
  });
});

describe("friction track: drawing", () => {
  it("stacks the track, the energy diagram and the energies against time", () => {
    const l = layout(360, 520);
    expect(l.diagram.y).toBeGreaterThan(l.track.y + l.track.height);
    expect(l.energies.y).toBeGreaterThan(l.diagram.y + l.diagram.height);
    expect(l.energies.y + l.energies.height).toBeLessThanOrEqual(520);
  });

  it("draws every preset in three sizes with finite coordinates, and each layer adds strokes", () => {
    for (const name of Object.keys(friction.presets)) {
      const r = run(name);
      for (const [width, height] of [
        [360, 520],
        [800, 500],
        [350, 262],
      ] as const) {
        for (const k of [0, r.frameCount >> 1, r.frameCount - 1, r.config.frames]) {
          const ctx = new RecordingCtx();
          friction.draw(ctx, r, k, { ...STANDARD_VIEW, width, height }, STANDARD_THEME);
          for (const [, ...args] of ctx.calls) for (const a of args) if (typeof a === "number") expect(Number.isFinite(a)).toBe(true);
        }
      }
    }
    const r = run("valley");
    const count = (layers: Record<string, boolean>) => {
      const ctx = new RecordingCtx();
      friction.draw(ctx, r, 40, { ...STANDARD_VIEW, layers }, STANDARD_THEME);
      return ctx.calls.length;
    };
    const all = count({});
    for (const layer of friction.layers!) expect(count({ [layer]: false }), layer).toBeLessThan(all);
  });

  it("labels the panels and the energies in the page's language", () => {
    const ctx = new RecordingCtx();
    const text = { track: "el carrito en su pista, alturas h (m)", diagram: "diagrama de energía: U(x), E y E₀ (J)", energies: "energías en el tiempo (J)" };
    friction.draw(ctx, run("patch"), 50, { ...STANDARD_VIEW, number: { decimal: ",", digits: 2 }, text }, STANDARD_THEME);
    const labels = ctx.calls.filter(([op]) => op === "fillText").map(([, t]) => t);
    expect(labels).toEqual(expect.arrayContaining([...Object.values(text), "μ = 0,20", "t = 1,00 s", "K", "Q", "U", "g"]));
  });

  it("describes the run: the start's energy, the rough stretch, where it turns back or stops, and the heat", () => {
    expect(friction.describe!(run("stop"), STANDARD_VIEW.number)).toMatchObject({ E0: "18.00", rough: "yes", stops: "yes", stopX: "6.12", stopTime: "2.04", Q: "18.00", E: "0.00" });
    expect(friction.describe!(run("patch"), { decimal: ",", digits: 2 })).toMatchObject({ xa: "4,0", xb: "8,0", exits: "yes", exitV: "4,51", Q: "7,85", K: "10,15" });
    expect(friction.describe!(run("smooth"), STANDARD_VIEW.number)).toMatchObject({ rough: "no", Q: "0.00", E: "49.05", stops: "no" });
  });

  it("rejects values outside the controls' ranges", () => {
    expect(() => config({ mu: 1.5 })).toThrow();
    expect(() => config({ xa: -1 })).toThrow();
    expect(() => config({ xb: 13 })).toThrow();
    expect(() => config({ duration: 40 })).toThrow();
    expect(() => config({ track: "loop" as never })).toThrow();
  });
});
