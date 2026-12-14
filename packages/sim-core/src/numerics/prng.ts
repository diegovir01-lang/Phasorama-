/**
 * Seeded pseudo-random numbers: PCG32 (XSH-RR 64/32, M. E. O'Neill), period 2^64, 2^63 streams.
 * Bit-compatible with pcg32_srandom_r / pcg32_random_r / pcg32_boundedrand_r of the reference C library,
 * checked against its published test vectors. The 64-bit state is kept as two uint32 halves, so only exact
 * integer arithmetic is used and every engine produces the same sequence.
 */
import { dmath } from "./dmath.js";

const MUL_HI = 0x5851f42d;
const MUL_LO = 0x4c957f2d;

export interface Rng {
  /** Next uint32. */
  uint32(): number;
  /** Uniform integer in [0, bound), without modulo bias. bound is an integer in [1, 2^32]. */
  int(bound: number): number;
  /** Uniform double in [0, 1) with 53 random bits. */
  float(): number;
  /** Uniform double in [min, max). */
  range(min: number, max: number): number;
  /** Standard normal deviate (Marsaglia polar method, deterministic via dmath). */
  normal(): number;
}

function assertUint32(name: string, v: number): void {
  if (!Number.isInteger(v) || v < 0 || v > 0xffffffff) {
    throw new RangeError(`${name} must be an integer in [0, 2^32 - 1], got ${v}`);
  }
}

/**
 * Creates a generator. `seed` sets the initial state and `stream` selects one of 2^32 (of the 2^63)
 * independent sequences; both are uint32. createRng(42, 54) reproduces the reference library's demo output.
 */
export function createRng(seed: number, stream = 0): Rng {
  assertUint32("seed", seed);
  assertUint32("stream", stream);

  let hi = 0;
  let lo = 0;
  // inc = (stream << 1) | 1, as a 64-bit value.
  const incHi = stream >>> 31;
  const incLo = ((stream << 1) | 1) >>> 0;
  let spare = 0;
  let hasSpare = false;

  /** state = state * MUL + inc (mod 2^64). */
  function stepState(): void {
    const a0 = lo & 0xffff;
    const a1 = lo >>> 16;
    const b0 = MUL_LO & 0xffff;
    const b1 = MUL_LO >>> 16;
    const p00 = a0 * b0;
    const p01 = a0 * b1;
    const p10 = a1 * b0;
    const p11 = a1 * b1;
    const mid = (p00 >>> 16) + (p01 & 0xffff) + (p10 & 0xffff);
    const prodLo = (((mid & 0xffff) << 16) | (p00 & 0xffff)) >>> 0;
    const carryHi = (mid >>> 16) + Math.floor(p01 / 65536) + Math.floor(p10 / 65536) + p11;
    const prodHi = (carryHi + Math.imul(lo, MUL_HI) + Math.imul(hi, MUL_LO)) >>> 0;

    const sumLo = prodLo + incLo;
    lo = sumLo >>> 0;
    hi = (prodHi + incHi + (sumLo > 0xffffffff ? 1 : 0)) >>> 0;
  }

  function uint32(): number {
    const oldHi = hi;
    const oldLo = lo;
    stepState();
    // xorshifted = (uint32)(((old >> 18) ^ old) >> 27); rot = old >> 59
    const xHi = (oldHi >>> 18) ^ oldHi;
    const xLo = ((oldLo >>> 18) | (oldHi << 14)) ^ oldLo;
    const xorshifted = ((xLo >>> 27) | (xHi << 5)) >>> 0;
    const rot = oldHi >>> 27;
    return ((xorshifted >>> rot) | (xorshifted << ((32 - rot) & 31))) >>> 0;
  }

  // pcg32_srandom_r: state = 0; step; state += initstate; step.
  stepState();
  const s = lo + seed;
  lo = s >>> 0;
  hi = (hi + (s > 0xffffffff ? 1 : 0)) >>> 0;
  stepState();

  function int(bound: number): number {
    if (!Number.isInteger(bound) || bound < 1 || bound > 0x100000000) {
      throw new RangeError(`bound must be an integer in [1, 2^32], got ${bound}`);
    }
    if (bound === 0x100000000) return uint32();
    // threshold = (2^32 - bound) mod bound: values below it would bias the result.
    const threshold = (0x100000000 - bound) % bound;
    for (;;) {
      const r = uint32();
      if (r >= threshold) return r % bound;
    }
  }

  function float(): number {
    const a = uint32() >>> 5;
    const b = uint32() >>> 6;
    return (a * 67108864 + b) / 9007199254740992;
  }

  function normal(): number {
    if (hasSpare) {
      hasSpare = false;
      return spare;
    }
    for (;;) {
      const u = 2 * float() - 1;
      const v = 2 * float() - 1;
      const s2 = u * u + v * v;
      if (s2 > 0 && s2 < 1) {
        const m = dmath.sqrt((-2 * dmath.ln(s2)) / s2);
        spare = v * m;
        hasSpare = true;
        return u * m;
      }
    }
  }

  return {
    uint32,
    int,
    float,
    range: (min, max) => min + (max - min) * float(),
    normal,
  };
}
