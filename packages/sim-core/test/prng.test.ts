import { describe, expect, it } from "vitest";
import { createRng } from "../src/index.js";

/**
 * Expected output of the reference C library's check program (pcg32_srandom_r(&rng, 42u, 54u)),
 * file test-high/expected/check-pcg32.out in github.com/imneme/pcg-c. Each round prints 6 values,
 * rewinds 6 and prints them again, tosses 65 coins, rolls 33 dice and shuffles 52 cards.
 */
const ROUND_1 = {
  values: [0xa15c02b7, 0x7b47f409, 0xba1d3330, 0x83d2f293, 0xbfa4784b, 0xcbed606e],
  coins: "HHTTTHTHHHTHTTTHHHHHTTTHHHTHTHTHTTHTTTHHHHHHTTTTHHTTTTTHTTTTTTTHT",
  rolls: "3 4 1 1 2 2 3 2 4 3 2 4 3 3 5 2 3 1 3 1 5 1 4 1 5 6 4 6 6 2 6 3 3",
  cards:
    "Qd Ks 6d 3s 3d 4c 3h Td Kc 5c Jh Kd Jd As 4s 4h Ad Th Ac Jc 7s Qs 2s 7h Kh 2d 6c Ah 4d Qh 9h 6s 5s 2c 9c Ts 8d 9s 3c 8c Js 5d 2h 6h 7d 8s 9d 5h 8h Qc 7c Tc",
};
const ROUND_2_VALUES = [0x74ab93ad, 0x1c1da000, 0x494ff896, 0x34462f2f, 0xd308a3e5, 0x0fa83bab];

function playRound(rng: ReturnType<typeof createRng>) {
  const values = Array.from({ length: 6 }, () => rng.uint32());
  // The check program rewinds and replays the same 6 values, so the state continues from here.
  let coins = "";
  for (let i = 0; i < 65; i++) coins += rng.int(2) ? "H" : "T";
  const rolls = Array.from({ length: 33 }, () => rng.int(6) + 1).join(" ");
  const cards = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 52; i > 1; i--) {
    const chosen = rng.int(i);
    const card = cards[chosen]!;
    cards[chosen] = cards[i - 1]!;
    cards[i - 1] = card;
  }
  const number = "A23456789TJQK";
  const suit = "hcds";
  const dealt = cards.map((c) => number[Math.floor(c / 4)]! + suit[c % 4]!).join(" ");
  return { values, coins, rolls, cards: dealt };
}

describe("PCG32", () => {
  it("reproduces the reference library's published output", () => {
    const rng = createRng(42, 54);
    expect(playRound(rng)).toEqual(ROUND_1);
    expect(Array.from({ length: 6 }, () => rng.uint32())).toEqual(ROUND_2_VALUES);
  });

  it("is reproducible and separates seeds and streams", () => {
    const take = (seed: number, stream = 0) => {
      const r = createRng(seed, stream);
      return Array.from({ length: 100 }, () => r.uint32());
    };
    expect(take(7)).toEqual(take(7));
    expect(take(7)).not.toEqual(take(8));
    expect(take(7, 1)).not.toEqual(take(7, 2));
    expect(take(0xffffffff, 0xffffffff)).toEqual(take(0xffffffff, 0xffffffff));
  });

  it("produces floats in [0, 1) with plausible moments", () => {
    const rng = createRng(2026);
    const n = 200_000;
    let sum = 0;
    let sumSq = 0;
    for (let i = 0; i < n; i++) {
      const u = rng.float();
      expect(u >= 0 && u < 1).toBe(true);
      sum += u;
      sumSq += u * u;
    }
    const mean = sum / n;
    // Mean 1/2, variance 1/12; tolerances are about 6 standard errors.
    expect(Math.abs(mean - 0.5)).toBeLessThan(0.004);
    expect(Math.abs(sumSq / n - mean * mean - 1 / 12)).toBeLessThan(0.002);
  });

  it("produces normal deviates with mean 0 and variance 1", () => {
    const rng = createRng(11);
    const n = 200_000;
    let sum = 0;
    let sumSq = 0;
    for (let i = 0; i < n; i++) {
      const z = rng.normal();
      sum += z;
      sumSq += z * z;
    }
    expect(Math.abs(sum / n)).toBeLessThan(0.015);
    expect(Math.abs(sumSq / n - 1)).toBeLessThan(0.02);
  });

  it("keeps integers within bounds, including the full 2^32 range", () => {
    const rng = createRng(3);
    for (let i = 0; i < 10_000; i++) {
      const v = rng.int(10);
      expect(Number.isInteger(v) && v >= 0 && v < 10).toBe(true);
    }
    expect(rng.int(1)).toBe(0);
    const full = rng.int(0x100000000);
    expect(full >= 0 && full <= 0xffffffff).toBe(true);
  });

  it("rejects invalid seeds and bounds", () => {
    expect(() => createRng(-1)).toThrow(RangeError);
    expect(() => createRng(1.5)).toThrow(RangeError);
    expect(() => createRng(2 ** 32)).toThrow(RangeError);
    expect(() => createRng(1, -1)).toThrow(RangeError);
    expect(() => createRng(1).int(0)).toThrow(RangeError);
    expect(() => createRng(1).int(2 ** 32 + 1)).toThrow(RangeError);
  });
});
