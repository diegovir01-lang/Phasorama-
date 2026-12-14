import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { registry } from "@phasorama/sims";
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
  keyToAction,
  MAX_TICK_SECONDS,
  playerReducer,
  themeFromCss,
  type PlayerState,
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

describe("simulation messages", () => {
  const all = { en, es } as const;
  for (const [locale, messages] of Object.entries(all)) {
    for (const mod of Object.values(registry)) {
      it(`${locale}: ${mod.id} has a title, a description for every equilibrium kind and a label per parameter`, () => {
        const m = (messages.sims as Record<string, { title: string; describe: string; params: Record<string, string> }>)[mod.id];
        expect(m, `messages.sims.${mod.id}`).toBeDefined();
        expect(m!.title).toBe(mod.meta.title[locale as "en" | "es"]);
        for (const c of controlsFromSchema(mod.schema)) expect(m!.params[c.key], c.key).toBeTruthy();
        const t = createTranslator({ locale, messages }) as unknown as (key: string, values: Record<string, string>) => string;
        for (const kind of ["center", "unstable_focus", "unstable_node", "none"]) {
          const text = t(`sims.${mod.id}.describe`, { mu: "1.50", kind });
          expect(text).toContain("1.50");
          expect(text).not.toMatch(/[{}]/);
        }
      });
    }
  }
});
