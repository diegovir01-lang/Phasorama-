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
