import { describe, expect, it } from "vitest";
import { DigestWriter, dmath } from "../src/index.js";

/** Distance in units in the last place between two doubles of the same sign. */
function ulpDistance(a: number, b: number): number {
  if (Object.is(a, b)) return 0;
  const buf = new DataView(new ArrayBuffer(16));
  buf.setFloat64(0, a);
  buf.setFloat64(8, b);
  const ia = buf.getBigInt64(0);
  const ib = buf.getBigInt64(8);
  if ((ia < 0n) !== (ib < 0n)) return Number.POSITIVE_INFINITY;
  const d = ia - ib;
  return Number(d < 0n ? -d : d);
}

function grid(lo: number, hi: number, n: number): number[] {
  return Array.from({ length: n }, (_, i) => lo + ((hi - lo) * i) / (n - 1));
}

const UNARY: Array<[keyof typeof dmath, (x: number) => number, number[]]> = [
  ["sin", Math.sin, grid(-50, 50, 4001)],
  ["cos", Math.cos, grid(-50, 50, 4001)],
  ["tan", Math.tan, grid(-1.5, 1.5, 2001)],
  ["exp", Math.exp, grid(-700, 700, 4001)],
  ["expm1", Math.expm1, grid(-5, 5, 2001)],
  ["ln", Math.log, grid(1e-6, 1e6, 4001)],
  ["log1p", Math.log1p, grid(-0.99, 10, 2001)],
  ["log10", Math.log10, grid(1e-3, 1e6, 2001)],
  ["atan", Math.atan, grid(-100, 100, 2001)],
  ["asin", Math.asin, grid(-1, 1, 2001)],
  ["acos", Math.acos, grid(-1, 1, 2001)],
  ["sinh", Math.sinh, grid(-20, 20, 2001)],
  ["cosh", Math.cosh, grid(-20, 20, 2001)],
  ["tanh", Math.tanh, grid(-20, 20, 2001)],
  ["cbrt", Math.cbrt, grid(-1000, 1000, 2001)],
];

describe("dmath", () => {
  it.each(UNARY)("%s agrees with the engine's Math within 2 ulp", (name, ref, xs) => {
    const f = dmath[name] as (x: number) => number;
    let worst = 0;
    for (const x of xs) {
      const a = f(x);
      const b = ref(x);
      if (Math.abs(b) < 1e-300) {
        expect(Math.abs(a - b)).toBeLessThan(1e-15);
        continue;
      }
      worst = Math.max(worst, ulpDistance(a, b));
    }
    expect(worst).toBeLessThanOrEqual(2);
  });

  it("pow, atan2 and hypot agree with Math within 2 ulp", () => {
    let worst = 0;
    for (const x of grid(0.01, 20, 151)) {
      for (const y of grid(-8, 8, 151)) {
        worst = Math.max(worst, ulpDistance(dmath.pow(x, y), Math.pow(x, y)));
        worst = Math.max(worst, ulpDistance(dmath.hypot(x, y), Math.hypot(x, y)));
        if (y !== 0) worst = Math.max(worst, ulpDistance(dmath.atan2(y, x), Math.atan2(y, x)));
      }
    }
    expect(worst).toBeLessThanOrEqual(2);
  });

  it("handles special values like IEEE-754 libm", () => {
    expect(dmath.sin(0)).toBe(0);
    expect(Object.is(dmath.sin(-0), -0)).toBe(true);
    expect(dmath.cos(0)).toBe(1);
    expect(dmath.exp(0)).toBe(1);
    expect(dmath.exp(-Infinity)).toBe(0);
    expect(dmath.exp(Infinity)).toBe(Infinity);
    expect(dmath.ln(1)).toBe(0);
    expect(dmath.ln(0)).toBe(-Infinity);
    expect(dmath.ln(-1)).toBeNaN();
    expect(dmath.sin(Infinity)).toBeNaN();
    expect(dmath.pow(2, 10)).toBe(1024);
    expect(dmath.pow(0, 0)).toBe(1);
    expect(dmath.atan2(0, -1)).toBe(Math.PI);
    expect(dmath.hypot(3, 4)).toBe(5);
  });

  it("produces the pinned bits (regression guard: a dependency change that alters results needs a sim version bump)", () => {
    const w = new DigestWriter().str("dmath/v1");
    const xs = grid(-10, 10, 1001);
    for (const x of xs) {
      w.f64(dmath.sin(x)).f64(dmath.cos(x)).f64(dmath.exp(x)).f64(dmath.atan(x)).f64(dmath.tanh(x));
      w.f64(dmath.ln(Math.abs(x) + 1e-3)).f64(dmath.pow(Math.abs(x) + 0.5, 1.7)).f64(dmath.atan2(x, 1.3));
    }
    expect(w.hex()).toBe(DMATH_GOLDEN);
  });
});

const DMATH_GOLDEN = "29f46ba2424d6fc9c0d087e97f37a83af6b11d2107677dd0019a05be05c9e2e7";
