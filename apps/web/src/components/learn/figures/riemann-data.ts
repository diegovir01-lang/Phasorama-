import { DEFS, evaluate, ruleSum, TABLE_N, type RiemannFunction, type Rule } from "@phasorama/sims/riemann";

/**
 * The numbers behind the integration unit's figures (ADR-033): the strips of the lessons' examples and the
 * errors of the log-log figure, from the module that runs the laboratory. A test checks them against the lessons.
 */

export interface Strip {
  x0: number;
  x1: number;
  /** The height the rule gives the strip. */
  height: number;
  /** Where the rule reads f, for the dots. */
  at: number;
}

/** The strips of a level-topped rule (left, right or midpoint) for one of the laboratory's functions. */
export function levelStrips(fn: RiemannFunction, rule: "left" | "right" | "midpoint", n: number): Strip[] {
  const { a, b } = DEFS[fn];
  const h = (b - a) / n;
  return Array.from({ length: n }, (_, i) => {
    const x0 = a + i * h;
    const x1 = a + (i + 1) * h;
    const at = rule === "left" ? x0 : rule === "right" ? x1 : (x0 + x1) / 2;
    return { x0, x1, at, height: evaluate(fn, at) };
  });
}

/** Lesson 1: x³ − 3x on [0, 2], below the axis up to √3 and above it after. */
export const SIGNED_ROOT = Math.sqrt(3);
export const SIGNED_BELOW = -9 / 4;
export const SIGNED_ABOVE = 1 / 4;

/** Lesson 2: one strip of a curve that bends upward, f(x) = 0.3 + x², from 0.5 to 1.5. */
export const BEND = { f: (x: number) => 0.3 + x * x, slope: (x: number) => 2 * x, x0: 0.5, x1: 1.5 } as const;

/** Lesson 3: the errors |I − Sₙ| of three rules for the force 4/x² from 1 to 4, at n = 1, 2, 4, …, 256. */
export const LOGLOG_RULES = ["left", "midpoint", "simpson"] as const satisfies readonly Rule[];
export function loglogErrors(rule: Rule): { n: number; error: number }[] {
  return TABLE_N.map((n) => ({ n, error: Math.abs(DEFS.force.exact - ruleSum("force", rule, n)) }));
}
/** The slope between the last two points of a rule's errors on log-log scales. */
export function loglogSlope(rule: Rule): number {
  const e = loglogErrors(rule);
  const [p, q] = [e.at(-2)!, e.at(-1)!];
  return Math.log(q.error / p.error) / Math.log(q.n / p.n);
}

/** The cover: x³ − 3x on [0, 2] with 16 midpoint strips. */
export const COVER_STRIPS = levelStrips("cubic", "midpoint", 16);
