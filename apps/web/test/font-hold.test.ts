import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FONT_HOLD_ATTRIBUTE, FONT_HOLD_FONTS, FONT_HOLD_LIMIT_MS, FONT_HOLD_SCRIPT } from "../src/lib/learn/font-hold";
import { KATEX_PRELOAD_FONTS } from "../src/lib/learn/katex-fonts";
import { SITE_FONTS } from "../src/lib/site-fonts";

/**
 * The script that keeps a lesson's body hidden while its fonts load (font-hold.ts, ADR-037). It must wait only
 * for fonts the page preloads, hide only while one is missing, always show the body again, and never touch what
 * React renders.
 */

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");
const faces = (css: string) => [...css.matchAll(/@font-face\s*{([^}]*)}/g)].map((m) => m[1]!);
const descriptor = (face: string, name: string) => face.match(new RegExp(`${name}:\\s*([^;]+)`))?.[1]!.trim().replace(/['"]/g, "");

/** Runs the script against a stand-in for the browser and reports what it did. */
function run(options: { loaded?: (font: string) => boolean; load?: (font: string) => Promise<unknown>; now?: number; fonts?: boolean } = {}) {
  const head: { children: unknown[]; appendChild: (n: unknown) => void } = { children: [], appendChild: (n) => head.children.push(n) };
  const timers: { delay: number; fn: () => void }[] = [];
  const loads: string[] = [];
  const style = { textContent: "", parentNode: null as null | { removeChild: (n: unknown) => void } };
  head.appendChild = (n) => {
    head.children.push(n);
    style.parentNode = { removeChild: (c) => (head.children = head.children.filter((x) => x !== c)) };
  };
  const fonts = {
    check: (font: string) => (options.loaded ?? (() => false))(font),
    load: (font: string) => {
      loads.push(font);
      return (options.load ?? (() => new Promise(() => {})))(font);
    },
  };
  const document = { fonts: options.fonts === false ? undefined : fonts, head, createElement: () => style };
  const performance = { now: () => options.now ?? 300 };
  const window = { Promise, performance };
  const setTimeout = (fn: () => void, delay: number) => timers.push({ fn, delay });
  new Function("document", "window", "performance", "setTimeout", FONT_HOLD_SCRIPT)(document, window, performance, setTimeout);
  return { head, style, timers, loads };
}

describe("the lesson's font hold", () => {
  it("waits only for faces the pages preload, as the stylesheets declare them", () => {
    const katex = faces(read("../src/lib/learn/katex-fonts.css")).filter((f) => f.includes("url("));
    const site = faces(read("../src/app/site-fonts.css"));
    const preloadedSite: string[] = SITE_FONTS.filter((f) => f.preload).map((f) => f.file);
    for (const font of FONT_HOLD_FONTS) {
      const [, style = "normal", weight = "400", family] = font.match(/^(?:(italic) )?(?:(\d{3}) )?1em '?([^']+)'?$/)!;
      const declared = [...katex, ...site].filter(
        (f) => descriptor(f, "font-family") === family && descriptor(f, "font-style") === style && descriptor(f, "font-weight") === weight,
      );
      expect(declared.length, font).toBeGreaterThan(0);
      // The face that `load` fetches is one the page already asked for, so the hold adds no download.
      const files = declared.map((f) => f.match(/url\("[^"]*\/([^"/]+)"\)/)![1]!);
      expect(files.some((file) => (KATEX_PRELOAD_FONTS as readonly string[]).includes(file) || preloadedSite.includes(file)), font).toBe(true);
    }
  });

  it("hides the body while a font loads, and shows it once they all have", async () => {
    let finish!: () => void;
    const done = new Promise<void>((resolve) => (finish = resolve));
    const { head, style, loads } = run({ loaded: (f) => f.includes("Atkinson"), load: () => done });
    expect(head.children).toEqual([style]);
    expect(style.textContent).toBe(`[${FONT_HOLD_ATTRIBUTE}]{visibility:hidden}`);
    expect(loads).toEqual(FONT_HOLD_FONTS.filter((f) => !f.includes("Atkinson")));
    finish();
    await done;
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(head.children).toEqual([]);
  });

  it("shows the body at the limit, counted from the request, even if a font never comes", () => {
    const { head, timers } = run({ now: 450 });
    expect(head.children).toHaveLength(1);
    expect(timers).toHaveLength(1);
    expect(timers[0]!.delay).toBe(FONT_HOLD_LIMIT_MS - 450);
    timers[0]!.fn();
    expect(head.children).toEqual([]);
  });

  it("shows the body if a font fails to load", async () => {
    const { head } = run({ load: () => Promise.reject(new Error("network")) });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(head.children).toEqual([]);
  });

  it("hides nothing when the fonts are already there, past the limit, or without the Font Loading API", () => {
    expect(run({ loaded: () => true }).head.children).toEqual([]);
    expect(run({ now: FONT_HOLD_LIMIT_MS + 1 }).head.children).toEqual([]);
    expect(run({ fonts: false }).head.children).toEqual([]);
  });

  it("runs on the lesson page right before the body it holds", () => {
    const page = read("../src/app/[locale]/learn/[discipline]/[course]/[unit]/[lesson]/page.tsx");
    const script = page.indexOf("__html: FONT_HOLD_SCRIPT");
    const held = page.indexOf(`<div className="lesson" ${FONT_HOLD_ATTRIBUTE}="">`);
    expect(script).toBeGreaterThan(0);
    expect(held).toBeGreaterThan(script);
    // Nothing between the script and the body: the body is the next thing the browser parses.
    expect(page.slice(script, held)).toMatch(/^__html: FONT_HOLD_SCRIPT }} \/>\s*$/);
    expect(page.match(new RegExp(FONT_HOLD_ATTRIBUTE, "g"))).toHaveLength(1);
  });
});
