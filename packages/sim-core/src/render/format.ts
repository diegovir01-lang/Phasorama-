import type { View } from "../contract";

export type NumberFormat = View["number"];

const MINUS = "−";
const SUPERSCRIPT: Record<string, string> = {
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
  "-": "⁻",
};

function checkDigits(digits: number): void {
  if (!Number.isInteger(digits) || digits < 0 || digits > 20) throw new RangeError(`digits must be an integer in 0..20, got ${digits}`);
}

function special(x: number): string | null {
  if (Number.isNaN(x)) return "NaN";
  if (x === Infinity) return "∞";
  if (x === -Infinity) return `${MINUS}∞`;
  return null;
}

/**
 * Scientific notation as students write it: "1.50×10⁻³" (or "1,50×10⁻³"). Built on `toExponential`, which
 * ECMAScript specifies digit for digit, so every engine prints the same string.
 */
export function formatScientific(x: number, digits: number, decimal: NumberFormat["decimal"]): string {
  checkDigits(digits);
  const s = special(x);
  if (s !== null) return s;
  if (x === 0) return formatFixed(0, digits, decimal);
  const [mantissa, exponent] = Math.abs(x).toExponential(digits).split("e") as [string, string];
  const sup = [...exponent.replace("+", "")].map((ch) => SUPERSCRIPT[ch]!).join("");
  const m = decimal === "," ? mantissa.replace(".", ",") : mantissa;
  return `${x < 0 ? MINUS : ""}${m}×10${sup}`;
}

/**
 * Fixed-point formatting without Intl. `toFixed` is specified exactly, so the string is the same in every
 * engine. Uses the true minus sign, never prints "−0.00", and swaps the decimal separator.
 */
export function formatFixed(x: number, digits: number, decimal: NumberFormat["decimal"]): string {
  checkDigits(digits);
  const s = special(x);
  if (s !== null) return s;
  const a = Math.abs(x);
  if (a >= 1e21) return formatScientific(x, digits, decimal); // toFixed switches to exponent form here
  let out = a.toFixed(digits);
  const negative = x < 0 && /[1-9]/.test(out);
  if (decimal === ",") out = out.replace(".", ",");
  return negative ? MINUS + out : out;
}

/**
 * The default for readouts: fixed with `number.digits` decimals, switching to scientific notation for
 * |x| ≥ 10⁶ and for nonzero values that would otherwise print as zero. An eigenvalue of 3×10⁻⁵ must not read
 * "0.00": the sign is what decides stability.
 */
export function formatNumber(x: number, number: NumberFormat): string {
  const fixed = formatFixed(x, number.digits, number.decimal);
  if (!Number.isFinite(x) || x === 0) return fixed;
  const a = Math.abs(x);
  if (a >= 1e6 || !/[1-9]/.test(fixed)) return formatScientific(x, Math.max(1, number.digits), number.decimal);
  return fixed;
}
