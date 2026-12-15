import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import es from "../messages/es.json";

function keys(obj: object, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v !== null && typeof v === "object" ? keys(v as object, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe("messages", () => {
  it("has the same keys in English and Spanish", () => {
    expect(keys(es).sort()).toEqual(keys(en).sort());
  });

  it("has no empty strings", () => {
    for (const messages of [en, es]) {
      for (const key of keys(messages)) {
        const value = key.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], messages);
        expect(typeof value === "string" && value.trim().length > 0, key).toBe(true);
      }
    }
  });

  it("separates Spanish lists of values with semicolons, because the comma is the decimal separator", () => {
    // "(1,0, 1,0, 20,0)" cannot be read; "(1,0; 1,0; 20,0)" can.
    for (const key of keys(es)) {
      const value = key.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], es) as string;
      expect(value, key).not.toMatch(/\}, \{/);
    }
  });
});

describe("texts sent to the browser", () => {
  it("cover every namespace a client component asks for", async () => {
    const { readFileSync, readdirSync, statSync } = await import("node:fs");
    const { join } = await import("node:path");
    const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)]));
    const src = new URL("../src", import.meta.url).pathname;
    // Sent everywhere by the layout, or by the page that renders the component.
    const sent = ["player", "sims", "learnUi", "pricing", "account.signIn"];
    const covered = (ns: string) => sent.some((s) => ns === s || ns.startsWith(`${s}.`));
    for (const file of files(src).filter((f) => f.endsWith(".tsx"))) {
      const code = readFileSync(file, "utf8");
      if (!code.startsWith('"use client"')) continue;
      for (const [, ns] of code.matchAll(/useTranslations\("([^"]+)"\)/g)) expect(covered(ns ?? ""), `${file}: ${ns}`).toBe(true);
      for (const [, key] of code.matchAll(/\bt\(["`]([a-zA-Z]+)\./g)) if (code.includes("useTranslations()")) expect(sent, `${file}: ${key}`).toContain(key);
    }
  });
});
