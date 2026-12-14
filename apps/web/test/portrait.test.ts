import { describe, expect, it } from "vitest";
import { vanDerPolPortrait } from "../src/lib/portrait";

describe("Van der Pol portrait", () => {
  it("is deterministic and stays inside the drawing", () => {
    const a = vanDerPolPortrait();
    const b = vanDerPolPortrait();
    expect(a).toEqual(b);
    expect(a.paths).toHaveLength(3);
    for (const d of a.paths) {
      const nums = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
      expect(nums.length).toBe(2 * 401);
      for (let i = 0; i < nums.length; i += 2) {
        expect(nums[i]).toBeGreaterThanOrEqual(0);
        expect(nums[i]).toBeLessThanOrEqual(a.width);
        expect(nums[i + 1]).toBeGreaterThanOrEqual(0);
        expect(nums[i + 1]).toBeLessThanOrEqual(a.height);
      }
    }
  });

  it("ends every trajectory on the same limit cycle", () => {
    // After t = 20 all three starts are on the cycle, whose amplitude in x is close to 2 for mu = 1.5.
    const { paths, width } = vanDerPolPortrait();
    const xs = paths.map((d) => {
      const nums = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
      const last = nums.slice(-2 * 120).filter((_, i) => i % 2 === 0);
      const toX = (px: number) => -3.6 + (px / width) * 7.2;
      return Math.max(...last.map(toX));
    });
    for (const x of xs) expect(x).toBeGreaterThan(1.9);
    for (const x of xs) expect(x).toBeLessThan(2.1);
  });
});
