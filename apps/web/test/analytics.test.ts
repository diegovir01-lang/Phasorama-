import { afterEach, describe, expect, it, vi } from "vitest";
import { analyticsWebsiteId, track } from "../src/lib/analytics";

const ID = "08a794a4-91ce-4749-9cf0-76b2814d1b96";

describe("analytics", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reports only from production builds that have a well-formed website ID", () => {
    expect(analyticsWebsiteId({ NEXT_PUBLIC_ANALYTICS_WEBSITE_ID: ID, VERCEL_ENV: "production" })).toBe(ID);
    expect(analyticsWebsiteId({ NEXT_PUBLIC_ANALYTICS_WEBSITE_ID: ` ${ID}\n`, VERCEL_ENV: "production" })).toBe(ID);
    expect(analyticsWebsiteId({ NEXT_PUBLIC_ANALYTICS_WEBSITE_ID: ID, VERCEL_ENV: "preview" })).toBeNull();
    expect(analyticsWebsiteId({ NEXT_PUBLIC_ANALYTICS_WEBSITE_ID: ID })).toBeNull();
    expect(analyticsWebsiteId({ VERCEL_ENV: "production" })).toBeNull();
    expect(analyticsWebsiteId({ NEXT_PUBLIC_ANALYTICS_WEBSITE_ID: "<script>", VERCEL_ENV: "production" })).toBeNull();
  });

  it("sends events through the script when it is there, and does nothing when it is not", () => {
    expect(() => track("play", { sim: "taylor" })).not.toThrow();
    vi.stubGlobal("window", {});
    expect(() => track("play", { sim: "taylor" })).not.toThrow();
    const calls: unknown[][] = [];
    vi.stubGlobal("window", { umami: { track: (...a: unknown[]) => calls.push(a) } });
    track("preset", { sim: "lorenz", preset: "butterfly" });
    expect(calls).toEqual([["preset", { sim: "lorenz", preset: "butterfly" }]]);
  });
});
