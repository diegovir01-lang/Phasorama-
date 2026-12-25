import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseRunConfig } from "@phasorama/sim-core";
import { catalogue, pendulum, registry } from "@phasorama/sims";
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import en from "../messages/en.json";
import es from "../messages/es.json";
import {
  advanceFrame,
  controlsFromSchema,
  FONT_MONO,
  FONT_SANS,
  initialControlsFor,
  initialValues,
  keyToAction,
  MAX_TICK_SECONDS,
  playerReducer,
  stepDecimals,
  themeFromCss,
  type PlayerState,
  withInitial,
} from "../src/lib/player";

describe("clock → frame", () => {
  it("advances speed × seconds / frameDuration frames and clamps to the run", () => {
    // 2 simulated seconds per second, frames 0.02 s apart: 1/60 s of wall clock = 1.6667 frames.
    expect(advanceFrame(10, 1 / 60, 2, 0.02, 1000)).toBeCloseTo(10 + 100 / 60, 12);
    expect(advanceFrame(999.5, 0.05, 2, 0.02, 1000)).toBe(1000);
    expect(advanceFrame(0, -1, 2, 0.02, 1000)).toBe(0);
  });

  it("keeps fractional progress, so slow speeds still move", () => {
    let pos = 0;
    for (let i = 0; i < 60; i++) pos = advanceFrame(pos, 1 / 60, 0.1, 0.02, 1000); // 0.083 frames per tick
    expect(pos).toBeCloseTo(5, 9); // 60 ticks × 0.0833 frames
  });

  it("never jumps more than one capped tick after the tab was in the background", () => {
    expect(advanceFrame(0, 30, 2, 0.02, 1e6)).toBeCloseTo((MAX_TICK_SECONDS * 2) / 0.02, 12);
  });
});

describe("transport", () => {
  const r = (s: PlayerState, ...a: Parameters<typeof playerReducer>[1][]) => a.reduce((x, y) => playerReducer(x, y, 100), s);

  it("toggles, and playing from the end starts over", () => {
    expect(r({ k: 40, playing: false }, { type: "toggle" })).toEqual({ k: 40, playing: true });
    expect(r({ k: 40, playing: true }, { type: "toggle" })).toEqual({ k: 40, playing: false });
    expect(r({ k: 100, playing: false }, { type: "toggle" })).toEqual({ k: 0, playing: true });
  });

  it("steps pause playback and stay inside the run", () => {
    expect(r({ k: 40, playing: true }, { type: "step", by: 1 })).toEqual({ k: 41, playing: false });
    expect(r({ k: 2, playing: false }, { type: "step", by: -10 })).toEqual({ k: 0, playing: false });
    expect(r({ k: 95, playing: false }, { type: "step", by: 10 })).toEqual({ k: 100, playing: false });
    expect(r({ k: 50, playing: true }, { type: "seek", k: 120 })).toEqual({ k: 100, playing: true });
    expect(r({ k: 50, playing: true }, { type: "first" })).toEqual({ k: 0, playing: false });
    expect(r({ k: 50, playing: false }, { type: "last" })).toEqual({ k: 100, playing: false });
  });

  it("maps the documented keys", () => {
    expect(keyToAction(" ", false)).toEqual({ type: "toggle" });
    expect(keyToAction("k", false)).toEqual({ type: "toggle" });
    expect(keyToAction("ArrowLeft", false)).toEqual({ type: "step", by: -1 });
    expect(keyToAction("ArrowRight", true)).toEqual({ type: "step", by: 10 });
    expect(keyToAction("Home", false)).toEqual({ type: "first" });
    expect(keyToAction("End", false)).toEqual({ type: "last" });
    expect(keyToAction("a", false)).toBeNull();
  });
});

describe("parameter panel", () => {
  it("builds sliders, toggles and menus from a zod schema", () => {
    const schema = z.strictObject({
      a: z.number().min(0).max(5).meta({ step: 0.05 }),
      b: z.number().min(-1).max(1),
      n: z.number().int().min(1).max(9),
      on: z.boolean(),
      mode: z.enum(["x", "y"]),
      free: z.number(), // unbounded: not editable from a slider
    });
    expect(controlsFromSchema(schema)).toEqual([
      { key: "a", kind: "range", min: 0, max: 5, step: 0.05 },
      { key: "b", kind: "range", min: -1, max: 1, step: 0.02 },
      { key: "n", kind: "range", min: 1, max: 9, step: 1 },
      { key: "on", kind: "toggle" },
      { key: "mode", kind: "select", options: ["x", "y"] },
    ]);
  });

  it("gives Van der Pol a μ slider from 0 to 5 in steps of 0.05", () => {
    expect(controlsFromSchema(registry["van-der-pol"].schema)).toEqual([{ key: "mu", kind: "range", min: 0, max: 5, step: 0.05 }]);
  });
});

describe("theme", () => {
  it("reads the canvas theme from the CSS tokens", () => {
    const css: Record<string, string> = {
      "--surface": " #fff",
      "--ink": "#111",
      "--muted": "#666",
      "--border": "#eee",
      "--field": "#999",
      "--series-1": "#00f",
      "--series-2": "#f80",
      "--series-3": "#c3c",
    };
    expect(themeFromCss((n) => css[n] ?? "")).toEqual({
      surface: "#fff",
      ink: "#111",
      muted: "#666",
      grid: "#eee",
      field: "#999",
      series: ["#00f", "#f80", "#c3c"],
      fontSans: FONT_SANS,
      fontMono: FONT_MONO,
    });
  });

  it("uses the same font stacks as globals.css", () => {
    const css = readFileSync(fileURLToPath(new URL("../src/app/globals.css", import.meta.url)), "utf8");
    expect(css).toContain(`--font-sans: ${FONT_SANS};`);
    expect(css).toContain(`--font-mono: ${FONT_MONO};`);
  });
});

interface SimMessages {
  title: string;
  describe: string;
  params: Record<string, string>;
  initial?: Record<string, string>;
  options?: Record<string, Record<string, string>>;
  canvas?: Record<string, string>;
}

describe("simulation messages", () => {
  const all = { en, es } as const;
  for (const [locale, messages] of Object.entries(all)) {
    const t = createTranslator({ locale, messages }) as unknown as (key: string, values: Record<string, string>) => string;
    const number = { decimal: locale === "es" ? "," : ".", digits: 2 } as const;

    for (const mod of catalogue) {
      it(`${locale}: ${mod.id} has a title, labels for every control and a description of every preset`, () => {
        const m = (messages.sims as Record<string, SimMessages>)[mod.id];
        expect(m, `messages.sims.${mod.id}`).toBeDefined();
        expect(m!.title).toBe(mod.meta.title[locale as "en" | "es"]);
        for (const c of controlsFromSchema(mod.schema)) {
          expect(m!.params[c.key], c.key).toBeTruthy();
          // A menu's options have their own labels, apart from the menu's name.
          if (c.kind === "select") for (const o of c.options) expect(m!.options?.[c.key]?.[o], `options.${c.key}.${o}`).toBeTruthy();
        }
        for (const c of mod.initialControls ?? []) expect(m!.initial?.[c.key], `initial.${c.key}`).toBeTruthy();
        expect(mod.describe, `${mod.id}.describe`).toBeDefined();
        for (const [name, preset] of Object.entries(mod.presets)) {
          const run = mod.simulate(
            parseRunConfig(mod, { simId: mod.id, simVersion: mod.version, seed: 0, ...preset, params: { ...mod.defaults, ...preset.params } }),
          );
          const values = mod.describe!(run, number);
          const text = t(`sims.${mod.id}.describe`, values);
          expect(text, name).not.toMatch(/[{}]|undefined|NaN/);
          // Every formatted number the module offers that the message uses shows up as given.
          expect(text, name).toContain(Object.values(values)[0]!);
        }
      });
    }

    it(`${locale}: a clock that does not count time is named for the slider, starting with its symbol (ADR-042)`, () => {
      for (const mod of catalogue) {
        const preset = Object.values(mod.presets)[0]!;
        const run = mod.simulate(
          parseRunConfig(mod, { simId: mod.id, simVersion: mod.version, seed: 0, ...preset, params: { ...mod.defaults, ...preset.params } }),
        );
        const canvas = ((messages.sims as Record<string, SimMessages & { canvas?: Record<string, string> }>)[mod.id]!.canvas ?? {}) as Record<string, string>;
        const reading = mod.clock!(run, 0, { number, text: canvas });
        const label = (messages.sims as Record<string, { clock?: string }>)[mod.id]!.clock;
        if (reading.symbol === "t") expect(label, `${mod.id}: the player's "time" label fits`).toBeUndefined();
        else expect(label, `${mod.id}.clock`).toMatch(new RegExp(`^${reading.symbol}, `));
        // A unit is a word of the reader's language or a symbol, never a missing translation.
        if (reading.unit) expect(["s", "d", locale === "es" ? "años" : "years"]).toContain(reading.unit);
      }
    });

    it(`${locale}: the pendulum describes every motion, with the locale's decimal separator`, () => {
      const run = pendulum.simulate(
        parseRunConfig(pendulum, { simId: "pendulum", simVersion: pendulum.version, seed: 0, ...pendulum.presets["large"], params: pendulum.defaults }),
      );
      const values = pendulum.describe!(run, number);
      expect(values["period"]).toBe(locale === "es" ? "4,89" : "4.89");
      const texts = ["swing", "spin", "separatrix", "damped", "rest"].map((motion) => t("sims.pendulum.describe", { ...values, motion }));
      expect(new Set(texts).size).toBe(5);
      for (const text of texts) expect(text).not.toMatch(/[{}]|undefined/);
      expect(texts[0]).toContain(values["ratio"]!);
      expect(t("sims.pendulum.describe", { ...values, moving: "yes", omega0: "6.10" })).toContain("6.10");
    });
  }
});

describe("starting-state controls", () => {
  const [theta, omega] = pendulum.initialControls!;

  it("reads units from the schema and the module", () => {
    expect(controlsFromSchema(pendulum.schema).map((c) => (c.kind === "range" ? c.unit : undefined))).toEqual(["m/s²", "m", "s⁻¹"]);
    expect(initialControlsFor(pendulum.initialControls, [[0, 0]])).toEqual([
      { key: "theta0", kind: "range", min: -179, max: 179, step: 1, unit: "°" },
      { key: "omega0", kind: "range", min: -30, max: 30, step: 0.1, unit: "rad/s" },
    ]);
  });

  it("offers controls only for trajectories the run has", () => {
    const second = { ...theta!, key: "theta1", traj: 1 };
    expect(initialControlsFor([theta!, second], [[0, 0]]).map((c) => c.key)).toEqual(["theta0"]);
    expect(initialControlsFor([theta!, second], [[0, 0], [1, 0]]).map((c) => c.key)).toEqual(["theta0", "theta1"]);
    expect(initialControlsFor(undefined, [[0, 0]])).toEqual([]);
  });

  it("counts a step's decimals", () => {
    expect([1, 0.1, 0.05, 0.25, 2.5, 1e-7, 1.5e-7, 100].map(stepDecimals)).toEqual([0, 1, 2, 2, 1, 7, 8, 0]);
  });

  it("shows the state in display units, rounded to the step, without -0", () => {
    const values = initialValues(pendulum.initialControls, [[(170 * Math.PI) / 180, -1e-12]]);
    expect(values).toEqual({ theta0: 170, omega0: 0 });
    expect(Object.is(values.omega0, -0)).toBe(false);
    expect(initialValues(pendulum.initialControls, [[0.1, 6.149]])).toEqual({ theta0: 6, omega0: 6.1 });
    expect(initialValues(pendulum.initialControls, [])).toEqual({});
  });

  it("sets one component from its display value and leaves the rest untouched", () => {
    const start = [[1, 2], [3, 4]];
    const next = withInitial(start, theta!, 90);
    expect(next[0]![0]).toBeCloseTo(Math.PI / 2, 15);
    expect(next[0]![1]).toBe(2);
    expect(next[1]).toEqual([3, 4]);
    expect(next[1]).not.toBe(start[1]);
    expect(start).toEqual([[1, 2], [3, 4]]);
    expect(withInitial(start, omega!, -2.5)).toEqual([[1, -2.5], [3, 4]]);
  });

  it("round-trips every preset: display values set back give the same state to within a step", () => {
    for (const preset of Object.values(pendulum.presets)) {
      const initial = preset.initial!;
      const values = initialValues(pendulum.initialControls, initial);
      let back = initial.map((s) => [...s]);
      for (const c of initialControlsFor(pendulum.initialControls, initial)) back = withInitial(back, pendulum.initialControls!.find((x) => x.key === c.key)!, values[c.key]!);
      back.forEach((s, i) => s.forEach((v, j) => expect(Math.abs(v - initial[i]![j]!)).toBeLessThan(1e-12)));
    }
  });
});
