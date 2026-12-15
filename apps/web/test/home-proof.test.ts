import { describe, expect, it } from "vitest";
import { homeProof } from "../src/content/home-proof";
import { UNIT_VALUES } from "../src/content/learn/values";

describe("the home page's proof", () => {
  const p = homeProof();
  const lesson = UNIT_VALUES["simple-pendulum"]!(".").numbers;

  it("is the lessons' 170° pendulum, and its theory is the lessons' theory", () => {
    expect(p.amplitude).toBeCloseTo(170, 12);
    expect(p.exact).toBe(lesson.T170);
    expect(p.smallAngle).toBeCloseTo(lesson.T0!, 14);
  });

  it("shows a simulation that agrees with the exact theory, and not with the small-angle formula", () => {
    // ADR-031: the laboratory's period matches 4√(L/g)K(m) to 1e-9 at L = 1 m on Earth.
    expect(p.relative).toBeLessThan(1e-9);
    expect(Math.abs(p.measured - p.smallAngle) / p.exact).toBeGreaterThan(0.3);
  });

  it("plots the run itself: released from rest at 170°, back at the top after one exact period", () => {
    expect(p.curve[0]).toEqual([0, expect.closeTo(170, 10)]);
    const peak = p.curve.filter(([t]) => t > 0.5 * p.exact).reduce((a, b) => (b[1] > a[1] ? b : a));
    expect(Math.abs(peak[0] - p.exact)).toBeLessThan(0.02); // one frame
    expect(p.curve.at(-1)![0]).toBeLessThanOrEqual(p.span);
  });
});
