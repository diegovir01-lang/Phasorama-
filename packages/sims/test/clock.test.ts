import { formatClock, RecordingCtx, type AnySimModule } from "@phasorama/sim-core";
import { describe, expect, it } from "vitest";
import { catalogue, registry } from "../src/registry";
import { configFor, STANDARD_THEME, STANDARD_VIEW } from "./harness";

/**
 * Each simulation's clock speaks the notation of its lessons (ADR-042): the player shows it beside the timeline,
 * and a canvas that prints what advances prints the same reading, so the two can never disagree.
 */

const drawnText = (calls: RecordingCtx["calls"]) => calls.filter(([op]) => op === "fillText").map(([, text]) => String(text));

describe("every simulation has a clock in its lessons' notation", () => {
  // The symbol and unit each unit's lessons use for what advances as the run plays.
  const EXPECTED: Record<string, { symbol: string; unit?: string }> = {
    pendulum: { symbol: "t", unit: "s" },
    lorenz: { symbol: "t" },
    taylor: { symbol: "n" },
    "linear-plane": { symbol: "t" },
    "van-der-pol": { symbol: "t" },
    "lotka-volterra": { symbol: "t", unit: "years" },
    "driven-oscillator": { symbol: "t", unit: "s" },
    sir: { symbol: "t", unit: "d" },
    "linear-maps": { symbol: "s" },
    riemann: { symbol: "n" },
    "logistic-map": { symbol: "n" },
    "double-well": { symbol: "t" },
    orbits: { symbol: "t", unit: "years" },
    "coupled-oscillators": { symbol: "t", unit: "s" },
    "vibrating-string": { symbol: "t", unit: "s" },
    projectile: { symbol: "t", unit: "s" },
    "accelerated-motion": { symbol: "t", unit: "s" },
    "newton-block": { symbol: "t", unit: "s" },
  "work-block": { symbol: "t", unit: "s" },
    "energy-track": { symbol: "t", unit: "s" },
    "friction-track": { symbol: "t", unit: "s" },
  };

  it("covers the whole catalogue", () => {
    expect(Object.keys(EXPECTED).sort()).toEqual(catalogue.map((m) => m.id).sort());
  });

  for (const mod of catalogue) {
    it(`${mod.id}: ${EXPECTED[mod.id]?.symbol}, and the canvas prints the same reading`, () => {
      expect(mod.clock, `${mod.id} has a clock`).toBeDefined();
      for (const name of Object.keys(mod.presets)) {
        const config = configFor(mod, name);
        const run = mod.simulate(config);
        for (const k of [0, Math.floor(config.frames / 2), config.frames]) {
          const reading = mod.clock!(run, k, STANDARD_VIEW);
          expect(reading.symbol).toBe(EXPECTED[mod.id]!.symbol);
          expect(reading.unit).toBe(EXPECTED[mod.id]!.unit);
          expect(reading.value).toMatch(/^-?\d+(\.\d+)?$/);
          const ctx = new RecordingCtx();
          mod.draw(ctx, run, k, STANDARD_VIEW, STANDARD_THEME);
          const text = drawnText(ctx.calls);
          // The Van der Pol canvas prints no clock; every other canvas prints exactly the player's reading.
          if (mod.id !== "van-der-pol") expect(text, `${mod.id} ${name} frame ${k}`).toContain(formatClock(reading));
        }
      }
    });
  }
});

describe("the clocks read what the lessons count", () => {
  const read = (id: keyof typeof registry, preset: string, k: number, decimal: "." | "," = ".", text: Record<string, string> = {}) => {
    const mod: AnySimModule = registry[id];
    const config = configFor(mod, preset);
    const run = mod.simulate(config);
    return formatClock(mod.clock!(run, k === -1 ? config.frames : k, { number: { decimal, digits: 2 }, text }));
  };

  it("riemann: n doubles from 1 to the largest n the slider sets", () => {
    expect(read("riemann", "left", 0)).toBe("n = 1");
    expect(read("riemann", "left", -1)).toBe("n = 16");
    expect(read("riemann", "work", -1)).toBe("n = 64");
  });

  it("linear maps: s goes from 0 to 1", () => {
    expect(read("linear-maps", "shear", 0)).toBe("s = 0.00");
    expect(read("linear-maps", "shear", -1, ",")).toBe("s = 1,00");
  });

  it("taylor: the order n climbs to the chosen order", () => {
    expect(read("taylor", Object.keys(registry.taylor.presets)[0]!, 0)).toBe("n = 0");
    const preset = Object.keys(registry.taylor.presets)[0]!;
    expect(read("taylor", preset, -1)).toBe(`n = ${configFor(registry.taylor as AnySimModule, preset).params.order}`);
  });

  it("time with the unit of each unit's lessons, in the reader's language", () => {
    expect(read("pendulum", "small", -1)).toBe("t = 10.00 s");
    expect(read("sir", Object.keys(registry.sir.presets)[0]!, 0, ",")).toBe("t = 0,0 d");
    expect(read("lotka-volterra", Object.keys(registry["lotka-volterra"].presets)[0]!, 0, ",", { years: "años" })).toBe("t = 0,0 años");
    expect(read("orbits", "planets", -1, ",", { years: "años" })).toBe("t = 4,00 años");
    expect(read("orbits", "heavy", -1)).toBe("t = 1.00 years");
  });
});
