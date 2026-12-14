import { formatFixed, formatScientific, type NumberFormat } from "./format";

export interface Ticks {
  /** Tick positions, each the double nearest to its decimal value (0.6, never 0.6000000000000001). */
  values: number[];
  /** step = mantissa × 10^exponent, mantissa ∈ {1, 2, 5}. */
  step: number;
  mantissa: 1 | 2 | 5;
  exponent: number;
  /** Decimals needed to print every tick exactly in fixed notation. */
  decimals: number;
}

/** 10^n for integer n ≥ 0, by repeated multiplication: exact up to 10^22 and identical in every engine. */
function pow10(n: number): number {
  let p = 1;
  for (let i = 0; i < n; i++) p *= 10;
  return p;
}

/** k·m·10^e as the double nearest to that decimal (a single correctly rounded operation when e < 0). */
function decimalValue(km: number, e: number): number {
  return e >= 0 ? km * pow10(e) : km / pow10(-e);
}

/**
 * "Nice" ticks (steps of 1, 2 or 5 × 10^n) covering [min, max] with about `target` intervals. Uses only
 * IEEE arithmetic and `toExponential` (exactly specified), so ticks are identical in every engine.
 */
export function niceTicks(min: number, max: number, target = 5): Ticks {
  if (!Number.isFinite(min) || !Number.isFinite(max) || !(max > min)) throw new RangeError(`invalid tick range [${min}, ${max}]`);
  if (!Number.isInteger(target) || target < 1 || target > 100) throw new RangeError(`target must be an integer in 1..100, got ${target}`);
  const raw = (max - min) / target;
  // The exponent of the shortest round-trip representation is floor(log10(raw)), exactly.
  let exponent = Number(raw.toExponential().split("e")[1]);
  const f = exponent >= 0 ? raw / pow10(exponent) : raw * pow10(-exponent); // in [1, 10)
  // Pick the nice mantissa closest to f on a log scale: thresholds √2, √10, √50.
  let mantissa: 1 | 2 | 5;
  const f2 = f * f;
  if (f2 >= 50) {
    mantissa = 1;
    exponent += 1;
  } else if (f2 >= 10) mantissa = 5;
  else if (f2 >= 2) mantissa = 2;
  else mantissa = 1;
  const step = decimalValue(mantissa, exponent);
  const k0 = Math.ceil(min / step - 1e-9);
  const k1 = Math.floor(max / step + 1e-9);
  const values: number[] = [];
  for (let k = k0; k <= k1; k++) values.push(decimalValue(k * mantissa, exponent) + 0); // + 0 turns −0 into 0
  return { values, step, mantissa, exponent, decimals: Math.max(0, -exponent) };
}

/** A tick label: fixed notation with just enough decimals, or scientific for very large or small steps. */
export function formatTick(value: number, ticks: Ticks, decimal: NumberFormat["decimal"]): string {
  if (value === 0) return "0";
  if (ticks.exponent >= 6 || ticks.exponent <= -6) return formatScientific(value, 1, decimal);
  return formatFixed(value, ticks.decimals, decimal);
}
