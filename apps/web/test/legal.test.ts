import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CONSENT_VERSION, CONTROLLER, controllerComplete, LEGAL_APPROVED, legalLive } from "../src/lib/legal";

describe("legal gate", () => {
  it("keeps the privacy page out of production until approved and filled in", () => {
    const filled = { name: "x", city: "x", address: "x", email: "x@y.co", phone: "1" };
    expect(legalLive("production", false, filled)).toBe(false);
    expect(legalLive("production", true, null)).toBe(false);
    expect(legalLive("production", true, filled)).toBe(true);
    expect(legalLive("production", true, { ...filled, address: " " })).toBe(false);
    expect(legalLive("preview", false, null)).toBe(true);
    expect(legalLive(undefined, false, null)).toBe(true);
    // As committed today: not approved, so production shows neither.
    expect(legalLive("production")).toBe(LEGAL_APPROVED && controllerComplete(CONTROLLER));
  });

  it("has the same sections and fields in both languages of the notice", () => {
    const read = (l: string) => readFileSync(fileURLToPath(new URL(`../../../content/legal/privacy/${l}.mdx`, import.meta.url)), "utf8");
    const shape = (s: string) => ({
      sections: s.match(/^## /gm)?.length,
      items: s.match(/^- /gm)?.length,
      fields: [...s.matchAll(/<Controller field="(\w+)" \/>/g)].map((m) => m[1]),
      version: s.includes("<ConsentVersion />"),
    });
    expect(shape(read("es"))).toEqual(shape(read("en")));
    expect(shape(read("en")).fields).toEqual(["name", "city", "address", "email", "phone"]);
  });

  it("says the waitlist is closed and that the notice covers accounts, in both languages", () => {
    const read = (l: string) => readFileSync(fileURLToPath(new URL(`../../../content/legal/privacy/${l}.mdx`, import.meta.url)), "utf8");
    expect(read("es")).toContain("cerrada el 15 de diciembre de 2026");
    expect(read("en")).toContain("closed on 15 December 2026");
    expect(CONSENT_VERSION).toBe("2026-12-15.3");
  });
});
