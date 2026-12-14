import { describe, expect, it } from "vitest";
import { parseRunConfig, RecordingCtx, RunConfigError, timelineDigest, type View } from "../src/index.js";
import { defaultConfig, oscillator, theme } from "./fixtures/oscillator.js";

const view: View = {
  width: 1080,
  height: 1920,
  aspect: "9:16",
  text: { time: "tiempo" },
  number: { decimal: ",", digits: 2 },
};

/**
 * Golden digests for the toy oscillator. If a change to sim-core alters them, every simulation's numbers or
 * draw calls changed too: bump the affected sim versions and regenerate their goldens (ADR-001, rule 6).
 */
const GOLDEN = {
  timeline: "1108992616a905f56f9ee7dc6098f8466cd8e9a5a8e69d7c72705b089b09770b",
  draw: "71431097ae2a279ae91096a86667f99c07149c4aa159d227a9c964f36749e71c",
};

function drawDigest(k: number, v: View = view): string {
  const ctx = new RecordingCtx();
  oscillator.draw(ctx, oscillator.simulate(defaultConfig()), k, v, theme);
  return ctx.digest();
}

describe("simulate", () => {
  it("is a pure function of its config: repeated runs are bit-identical", () => {
    const a = oscillator.simulate(defaultConfig());
    const b = oscillator.simulate(defaultConfig());
    expect(a.frameCount).toBe(501);
    expect(a.timeline).toHaveLength(2);
    expect(timelineDigest(a)).toBe(timelineDigest(b));
  });

  it("matches the pinned timeline digest", () => {
    expect(timelineDigest(oscillator.simulate(defaultConfig()))).toBe(GOLDEN.timeline);
  });

  it("changes its digest when any input bit changes", () => {
    const base = timelineDigest(oscillator.simulate(defaultConfig()));
    const c = defaultConfig();
    c.initial = [[1 + Number.EPSILON, 0], [0, 2]];
    expect(timelineDigest(oscillator.simulate(c))).not.toBe(base);
  });
});

describe("streaming runner", () => {
  it("ends with exactly the bytes of simulate, however it is sliced", () => {
    const expected = timelineDigest(oscillator.simulate(defaultConfig()));
    for (const slice of [1, 7, 64, 10_000]) {
      const runner = oscillator.createRunner!(defaultConfig());
      expect(runner.ready).toBe(1);
      while (runner.ready < runner.run.frameCount) runner.advance(slice);
      expect(timelineDigest(runner.run)).toBe(expected);
    }
  });
});

describe("draw", () => {
  it("emits the same call stream every time and leaves the run untouched", () => {
    const run = oscillator.simulate(defaultConfig());
    const before = timelineDigest(run);
    const a = new RecordingCtx();
    const b = new RecordingCtx();
    oscillator.draw(a, run, 250, view, theme);
    oscillator.draw(b, run, 250, view, theme);
    expect(a.calls.length).toBeGreaterThan(100);
    expect(a.digest()).toBe(b.digest());
    expect(timelineDigest(run)).toBe(before);
  });

  it("matches the pinned draw-call digest", () => {
    expect(drawDigest(250)).toBe(GOLDEN.draw);
  });

  it("depends only on its arguments: frame, view and theme all change the output", () => {
    const base = drawDigest(250);
    expect(drawDigest(251)).not.toBe(base);
    expect(drawDigest(250, { ...view, number: { decimal: ".", digits: 2 } })).not.toBe(base);
    const ctx = new RecordingCtx();
    oscillator.draw(ctx, oscillator.simulate(defaultConfig()), 250, view, { ...theme, surface: "#13100C" });
    expect(ctx.digest()).not.toBe(base);
  });

  it("formats numbers from the view, not the machine's locale", () => {
    const ctx = new RecordingCtx();
    oscillator.draw(ctx, oscillator.simulate(defaultConfig()), 250, view, theme);
    const text = ctx.calls.find(([op]) => op === "fillText");
    expect(text?.[1]).toBe("tiempo = 2,50");
  });
});

describe("RecordingCtx", () => {
  it("restores style state like a real canvas and rejects non-color styles", () => {
    const ctx = new RecordingCtx();
    ctx.lineWidth = 3;
    ctx.save();
    ctx.lineWidth = 7;
    ctx.restore();
    expect(ctx.lineWidth).toBe(3);
    expect(() => {
      ctx.fillStyle = {};
    }).toThrow(TypeError);
  });

  it("hashes numbers by their exact bits", () => {
    const a = new RecordingCtx();
    const b = new RecordingCtx();
    a.moveTo(0.1 + 0.2, 0);
    b.moveTo(0.3, 0);
    expect(a.digest()).not.toBe(b.digest());
  });
});

describe("parseRunConfig", () => {
  const valid = () => JSON.parse(JSON.stringify(defaultConfig())) as Record<string, unknown>;

  it("accepts a valid config, as JSON from a share link would carry it", () => {
    const parsed = parseRunConfig(oscillator, valid());
    expect(timelineDigest(oscillator.simulate(parsed))).toBe(timelineDigest(oscillator.simulate(defaultConfig())));
    expect("t0" in parsed).toBe(false);
    expect(parseRunConfig(oscillator, { ...valid(), t0: 1.5 }).t0).toBe(1.5);
  });

  const bad: Array<[string, (c: Record<string, unknown>) => unknown]> = [
    ["an unknown key", (c) => ({ ...c, extra: 1 })],
    ["an unknown parameter", (c) => ({ ...c, params: { omega: 2, zeta: 0.1, mass: 1 } })],
    ["a parameter out of range", (c) => ({ ...c, params: { omega: 200, zeta: 0.1 } })],
    ["another simulation's id", (c) => ({ ...c, simId: "lorenz" })],
    ["a different version", (c) => ({ ...c, simVersion: "9.9.9" })],
    ["a state of the wrong dimension", (c) => ({ ...c, initial: [[1, 0, 0]] })],
    ["too many trajectories", (c) => ({ ...c, initial: [[1, 0], [1, 0], [1, 0], [1, 0]] })],
    ["no trajectories", (c) => ({ ...c, initial: [] })],
    ["an infinite number", (c) => ({ ...c, initial: [[Infinity, 0]] })],
    ["a fractional seed", (c) => ({ ...c, seed: 1.5 })],
    ["a negative seed", (c) => ({ ...c, seed: -1 })],
    ["dt below the limit", (c) => ({ ...c, dt: 1e-9 })],
    ["dt above the limit", (c) => ({ ...c, dt: 1 })],
    ["zero substeps", (c) => ({ ...c, substeps: 0 })],
    ["too many frames", (c) => ({ ...c, frames: 1e9 })],
    ["too many total steps", (c) => ({ ...c, frames: 20000, substeps: 1000, initial: [[1, 0]] })],
    ["a string where a number belongs", (c) => ({ ...c, dt: "0.001" })],
    ["not an object", () => "lorenz"],
  ];

  it.each(bad)("rejects %s", (_name, mutate) => {
    expect(() => parseRunConfig(oscillator, mutate(valid()))).toThrow(RunConfigError);
  });
});
