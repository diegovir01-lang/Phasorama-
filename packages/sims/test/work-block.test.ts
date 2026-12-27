import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseRunConfig, RecordingCtx, type Run, type RunConfig } from "@phasorama/sim-core";
import { describe, expect, it } from "vitest";
import { workBlock as work, type WorkParams, type WorkScene } from "../src/index";
import { DIM, forces, G, layout, pieces, sceneFor, stretch } from "../src/work-block";
import { configFor, STANDARD_THEME, STANDARD_VIEW } from "./harness";

const fixture = (name: string) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../../../science/fixtures/${name}.json`, import.meta.url)), "utf8")) as unknown;

interface Measured {
  end: number;
  final: number[];
  weight: number;
  along: number;
  across: number;
  stops: { time: number; x: number }[];
  turns: { time: number; x: number }[];
  releases: { time: number; v: number }[];
  contacts: { time: number; v: number; enter: boolean }[];
  compression: number;
  samples: number[][];
}
interface Structure {
  symbolic: Record<string, boolean>;
  presets: { preset: string; params: WorkParams; dop853: Measured }[];
  grid: { params: WorkParams; dop853: Measured }[];
}
const ref = fixture("work-block-structure") as Structure;

type WRun = Run<WorkParams, WorkScene>;
const run = (name: string): WRun => work.simulate(configFor(work, name));
const config = (params: Partial<WorkParams>, extra: Partial<RunConfig<WorkParams>> = {}): RunConfig<WorkParams> =>
  parseRunConfig(work, { simId: "work-block", simVersion: work.version, seed: 0, ...work.presets["pull"], ...extra, params: { ...work.defaults, ...params } });
const runWith = (params: Partial<WorkParams>) => work.simulate(config(params));
const state = (r: WRun, k: number) => Array.from(r.timeline[0]!.subarray(k * DIM, (k + 1) * DIM));
const lastState = (r: WRun) => state(r, r.frameCount - 1);
const rad = (deg: number) => (deg * Math.PI) / 180;
/** The works of the rope, gravity, friction and the spring at a frame, and the kinetic energy. */
const worksAt = (r: WRun, k: number) => state(r, k).slice(8, 13) as [number, number, number, number, number];

/** Relative error, or absolute below 1. */
const close = (a: number, b: number, tol: number) => expect(Math.abs(a - b), `${a} vs ${b}`).toBeLessThanOrEqual(tol * Math.max(1, Math.abs(b)));

/** Every number the run and SciPy's DOP853 both give: the end, the last state with the works, the events and the samples every 0.5 s. */
function agrees(r: WRun, m: Measured, tol: number): void {
  const s = r.scene;
  close(s.end, m.end, tol);
  lastState(r).forEach((v, i) => close(v, m.final[i]!, tol));
  close(s.weight, m.weight, 1e-14);
  close(s.along, m.along, 1e-13);
  close(s.across, m.across, 1e-13);
  close(s.compression, m.compression, tol);
  // An event at the run's very end is in the integration but not in the scene's stretches.
  const inside = (e: { time: number }) => e.time < s.end - 1e-9;
  const same = <E extends { time: number }>(ours: E[], theirs: E[], keys: (keyof E)[]) => {
    expect(ours.length).toBe(theirs.filter(inside).length);
    ours.forEach((e, i) => {
      for (const key of keys) close(e[key] as number, theirs[i]![key] as number, tol);
    });
  };
  same(s.stops, m.stops, ["time", "x"]);
  same(s.turns, m.turns, ["time", "x"]);
  same(s.releases, m.releases, ["time", "v"]);
  same(s.contacts, m.contacts, ["time", "v"]);
  s.contacts.forEach((e, i) => expect(e.enter).toBe(m.contacts[i]!.enter));
  for (const [t, ...u] of m.samples) {
    const k = Math.round(t! / 0.02);
    const ours = state(r, k);
    close(ours[0]!, t!, 1e-12);
    close(ours[1]!, u[0]!, tol);
    close(ours[2]!, u[1]!, tol);
    for (let i = 0; i < 4; i++) close(ours[8 + i]!, u[2 + i]!, tol);
  }
}

describe("work block: the run", () => {
  it("follows every preset as SciPy's DOP853 does, works included, to 1e-9", () => {
    for (const p of ref.presets) agrees(run(p.preset), p.dop853, 1e-9);
  });

  it("follows 60 random runs across the controls as DOP853 does: ropes, slopes, springs, holding, stopping, turning back", () => {
    for (const g of ref.grid) agrees(runWith(g.params), g.dop853, 1e-8);
  });

  it("the work–energy theorem holds at every frame: the four works add up to ½mv² − ½mv₀²", () => {
    for (const name of Object.keys(work.presets)) {
      const r = run(name);
      for (let k = 0; k < r.frameCount; k++) {
        const [wF, wg, wf, ws, K] = worksAt(r, k);
        close(wF + wg + wf + ws, K - r.scene.K0, 1e-12);
      }
    }
  });

  it("m a is the sum of the forces along the surface at every frame: F cos φ − mg sin θ − kx + f", () => {
    for (const name of Object.keys(work.presets)) {
      const r = run(name);
      const p = r.config.params;
      for (let k = 0; k < r.frameCount; k++) {
        const [, , , a, P, , f, S] = state(r, k);
        close(p.m * a!, P! - r.scene.along + f! + S!, 1e-12);
      }
    }
  });

  it("frames are 0.02 s apart up to the duration, and the frames' limit cuts a run short", () => {
    const r = run("pull");
    expect(r.frameCount).toBe(151);
    for (let k = 0; k < r.frameCount; k++) expect(state(r, k)[0]).toBe(k * 0.02);
    expect(work.simulate(config({ duration: 10 }, { frames: 100 })).frameCount).toBe(101);
  });

  it("friction is never −0, so a frictionless run shows 0.0, not −0.0", () => {
    for (const name of ["pull", "angle", "launch", "catch"]) for (let k = 0; k < run(name).frameCount; k += 25) expect(Object.is(state(run(name), k)[6], -0)).toBe(false);
  });
});

describe("work block: what the lessons state", () => {
  it("a constant force does F d cos φ: 50 J along the floor, 25 J at 60°, none from a rope that does not move the block", () => {
    close(lastState(run("pull"))[8]!, 50, 1e-14);
    close(run("pull").scene.releases[0]!.v, Math.sqrt(50), 1e-14);
    close(lastState(run("angle"))[8]!, 25, 1e-13);
    close(run("angle").scene.releases[0]!.v, 5, 1e-14);
    const hold = run("hold");
    expect(hold.scene.pieces).toHaveLength(1);
    expect(worksAt(hold, hold.frameCount - 1)).toEqual([0, 0, 0, 0, 0]);
  });

  it("on a level floor the weight does no work: it is perpendicular to the motion, as the normal force always is", () => {
    for (const name of ["pull", "drag", "letgo", "brake", "launch"]) for (let k = 0; k < run(name).frameCount; k += 10) expect(worksAt(run(name), k)[1]).toBe(-0 + 0);
  });

  it("friction's work is −μ_k N times the distance slid, and the rope at an angle lifts some weight off the floor", () => {
    const drag = run("drag");
    const [, x, , , , N] = lastState(drag);
    close(N!, 5 * G, 1e-14);
    close(worksAt(drag, drag.frameCount - 1)[2], -0.3 * 5 * G * x!, 1e-13);
    const tilt = run("tilt");
    close(tilt.scene.pieces[0]!.normal, 5 * G - 25 * Math.sin(rad(30)), 1e-13);
    // Tilting the rope by 30° gains more than the cos 30° it loses: more kinetic energy after 4 s.
    expect(lastState(tilt)[12]!).toBeGreaterThan(lastState(drag)[12]!);
  });

  it("pulled over 4 m and let go: friction takes back the rope's 100 J, at rest 100/(μ_k m g) from the start", () => {
    const r = run("letgo");
    close(r.scene.stops[0]!.x, 100 / (0.3 * 5 * G), 1e-13);
    const [wF, , wf, , K] = worksAt(r, r.frameCount - 1);
    close(wF, 100, 1e-14);
    close(wf, -100, 1e-12);
    expect(K).toBe(0);
  });

  it("braking: friction takes ½mv₀² over v₀²/(2μ_k g), whatever the mass", () => {
    for (const m of [0.5, 2, 10]) {
      const r = runWith({ m, F: 0, reach: 0, muS: 0.5, muK: 0.4, v0: 4 });
      close(r.scene.stops[0]!.x, 16 / (2 * 0.4 * G), 1e-14);
      close(worksAt(r, r.frameCount - 1)[2], -0.5 * m * 16, 1e-13);
    }
  });

  it("gravity's work is −mg Δh whatever the path: zero when the block passes back through its start, while friction's keeps growing", () => {
    const r = run("updown");
    const up = G * (Math.sin(rad(30)) + 0.1 * Math.cos(rad(30)));
    close(r.scene.turns[0]!.x, 25 / (2 * up), 1e-14);
    const back = r.scene.returns[0]!;
    const down = G * (Math.sin(rad(30)) - 0.1 * Math.cos(rad(30)));
    close(back.v, -Math.sqrt((2 * down * 25) / (2 * up)), 1e-12);
    // At that moment ½mv² is ½mv₀² less friction's work over the whole trip, 2 × 2.17 m.
    close(0.5 * back.v * back.v, 12.5 - 0.1 * G * Math.cos(rad(30)) * 2 * (25 / (2 * up)), 1e-12);
  });

  it("the spring's work is ½k x₀²: a launch at x₀√(k/m), a catch that compresses it v₀√(m/k), a bounce back to the start", () => {
    const launch = run("launch");
    close(launch.scene.contacts[0]!.v, 2, 1e-14);
    close(worksAt(launch, launch.frameCount - 1)[3], 1, 1e-14);
    const c = run("catch");
    close(c.scene.compression, 3 * Math.sqrt(2 / 200), 1e-14);
    expect(c.scene.contacts.map((e) => e.enter)).toEqual([true, false]);
    close(c.scene.contacts[1]!.v, 3, 1e-13);
    const b = run("bounce");
    close(b.scene.turns[1]!.x, 2, 1e-13);
    // ½kc² = mg sin θ (2 + c) at the deepest point.
    const cc = b.scene.compression;
    close(0.5 * 100 * cc * cc, G * 0.5 * (2 + cc), 1e-12);
  });

  it("static friction holds the rope up to μ_s N; a hair more and the block slides", () => {
    const p = run("hold").config.params;
    expect(stretch({ ...p, F: 19.6 }, 0, 0, 0, 0).motion).toBe(0);
    expect(stretch({ ...p, F: 19.7 }, 0, 0, 0, 0).motion).toBe(1);
    expect(forces({ ...p, phi: 30 }).lift).toBeCloseTo(7.5, 12);
  });

  it("the rope pulls only over its stretch, a function of where the block is, not of when", () => {
    const params = { ...work.defaults, F: 5, reach: 3, theta: 30, v0: 6, duration: 6 };
    const ps = pieces(params, 6);
    // Up 3 m pulled, on up and back down unpulled, then pulled again over the same stretch on the way down.
    expect(ps.map((q) => [q.motion, q.pulled])).toEqual([
      [1, true],
      [1, false],
      [-1, false],
      [-1, true],
      [-1, false],
    ]);
    // Back at the start it moves at 6 m/s again: the rope did +15 J going up and −15 J coming down, gravity nothing.
    close(sceneFor(params).returns[0]!.v, -6, 1e-12);
  });

  it("the SymPy derivations hold", () => {
    expect(Object.values(ref.symbolic).every(Boolean)).toBe(true);
    expect(Object.keys(ref.symbolic)).toEqual(expect.arrayContaining(["alongOnly", "theorem", "braking", "gravity", "springArea", "launch", "compression", "letGo", "power", "leastForce"]));
  });
});

describe("work block: drawing", () => {
  it("stacks the scene, the forces against position and the works", () => {
    const l = layout(360, 480);
    expect(l.force.y).toBeGreaterThan(l.scene.y + l.scene.height);
    expect(l.bars.y).toBeGreaterThan(l.force.y + l.force.height);
    expect(l.bars.y + l.bars.height).toBeLessThanOrEqual(480);
  });

  it("draws every preset in three sizes with finite coordinates, and each layer adds strokes", () => {
    for (const name of Object.keys(work.presets)) {
      const r = run(name);
      for (const [width, height] of [
        [360, 480],
        [800, 500],
        [350, 262],
      ] as const) {
        for (const k of [0, r.frameCount >> 1, r.frameCount - 1, r.config.frames]) {
          const ctx = new RecordingCtx();
          work.draw(ctx, r, k, { ...STANDARD_VIEW, width, height }, STANDARD_THEME);
          for (const [, ...args] of ctx.calls) for (const a of args) if (typeof a === "number") expect(Number.isFinite(a)).toBe(true);
        }
      }
    }
    const r = run("angle");
    const count = (layers: Record<string, boolean>) => {
      const ctx = new RecordingCtx();
      work.draw(ctx, r, 40, { ...STANDARD_VIEW, layers }, STANDARD_THEME);
      return ctx.calls.length;
    };
    const all = count({});
    for (const layer of work.layers!) expect(count({ [layer]: false }), layer).toBeLessThan(all);
  });

  it("labels the forces, the works and the panels in the page's language", () => {
    const ctx = new RecordingCtx();
    const text = { scene: "el bloque y las fuerzas sobre él", force: "fuerzas a lo largo de la superficie F(x) (N)", bars: "trabajo hecho desde el inicio (J)", wRope: "cuerda" };
    work.draw(ctx, run("letgo"), 249, { ...STANDARD_VIEW, number: { decimal: ",", digits: 2 }, text }, STANDARD_THEME);
    const labels = ctx.calls.filter(([op]) => op === "fillText").map(([, t]) => t);
    expect(labels).toEqual(expect.arrayContaining([...Object.values(text), "mg = 49,1 N", "N = 49,1 N", "100,0", "−100,0", "t = 4,98 s", "d = 6,80 m", "W", "F", "ΔK"]));
  });

  it("describes the run: the works, the kinetic energy, where it stops, leaves the rope or the spring", () => {
    expect(work.describe!(run("drag"), STANDARD_VIEW.number)).toMatchObject({ m: "5.0", F: "25.0", wF: "411.4", wf: "−242.2", net: "169.2", K: "169.2", x: "16.46", v: "8.23" });
    expect(work.describe!(run("letgo"), { decimal: ",", digits: 2 })).toMatchObject({ released: "yes", releaseV: "4,06", stops: "yes", stopX: "6,80" });
    expect(work.describe!(run("catch"), STANDARD_VIEW.number)).toMatchObject({ spring: "yes", compression: "0.30", leaves: "yes", leaveV: "3.00" });
  });

  it("rejects values outside the controls' ranges", () => {
    expect(() => config({ m: 0 })).toThrow();
    expect(() => config({ phi: 80 })).toThrow();
    expect(() => config({ k: -10 })).toThrow();
  });
});
