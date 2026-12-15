/**
 * Grading a numeric answer (ADR-030). Pure: the knowledge checks run it in the browser, the tests run it here.
 */

/**
 * Reads a number the way people type it in either language: "2,006", "2.006", "2.006 s", "−0,5", "1e-3",
 * "6 400". A lone comma is a decimal comma; with both marks, the last one is the decimal mark.
 */
export function parseNumber(input: string): number | null {
  let s = input.trim().replace(/[−‒–]/g, "-").replace(/[\s\u00a0\u202f]/g, "");
  // Drop a trailing unit (letters, %, /, ², ³, °).
  s = s.replace(/[a-zA-Z%°/²³⁻¹µ]+$/u, (unit) => (/^e[-+]?\d/i.test(unit) ? unit : ""));
  if (s === "" || !/^[-+]?[\d.,]*\d[\d.,]*(?:e[-+]?\d+)?$/i.test(s)) return null;
  const comma = s.lastIndexOf(",");
  const dot = s.lastIndexOf(".");
  if (comma >= 0 && dot >= 0) {
    const decimal = comma > dot ? "," : ".";
    const thousands = decimal === "," ? "." : ",";
    s = s.split(thousands).join("").replace(decimal, ".");
  } else if (comma >= 0) {
    if (s.indexOf(",") !== comma) return null; // two commas and no dot: ambiguous
    s = s.replace(",", ".");
  } else if (dot >= 0 && s.indexOf(".") !== dot) {
    return null;
  }
  const value = Number(s);
  return Number.isFinite(value) ? value : null;
}

export const DEFAULT_TOLERANCE = 0.01;

/** Whether `value` is within a relative tolerance of `target` (absolute near zero). */
export function close(value: number, target: number, tolerance = DEFAULT_TOLERANCE): boolean {
  const scale = Math.max(Math.abs(target), 1e-12);
  return Math.abs(value - target) <= tolerance * scale;
}

export type NumericVerdict = { verdict: "correct" } | { verdict: "mistake"; index: number } | { verdict: "wrong" } | { verdict: "unreadable" };

/** Right, a known mistake (which one), wrong, or not a number at all. */
export function gradeNumeric(input: string, answer: number, mistakes: readonly number[] = [], tolerance = DEFAULT_TOLERANCE): NumericVerdict {
  const value = parseNumber(input);
  if (value === null) return { verdict: "unreadable" };
  if (close(value, answer, tolerance)) return { verdict: "correct" };
  const index = mistakes.findIndex((m) => close(value, m, tolerance));
  return index >= 0 ? { verdict: "mistake", index } : { verdict: "wrong" };
}
