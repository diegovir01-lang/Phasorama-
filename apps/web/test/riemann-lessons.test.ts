import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DEFS, measuredOrder, riemann, ruleSum, type RiemannFunction, type Rule } from "@phasorama/sims/riemann";
import { describe, expect, it } from "vitest";
import { UNIT_VALUES } from "../src/content/learn/values";
import { LOCALES } from "../src/lib/learn/model";

/**
 * The integration unit says what each of its simulations loads (ADR-041): "the left sums of $x^2$ on $[0, 2]$
 * run up to 16 strips" next to a preset must load that function, that rule and that n. Its comparisons in words
 * ("more than forty times smaller", "about the same size the other way") are checked against the module.
 */

const dir = fileURLToPath(new URL("../../../content/learn/riemann-sums/", import.meta.url));
const lessons = (locale: string) =>
  readdirSync(dir)
    .filter((f) => f.endsWith(`.${locale}.mdx`))
    .sort()
    .map((f) => ({ file: f, src: readFileSync(dir + f, "utf8") }));

/** How a lesson writes each function, in TeX. */
const FN_TEX: Record<RiemannFunction, readonly string[]> = {
  square: ["$x^2$"],
  sine: ["$\\sin x$", "$\\operatorname{sen} x$"],
  cubic: ["$x^3 - 3x$"],
  gauss: ["$e^{-x^2}$"],
  force: ["$4/x^2$"],
  sqrt: ["$\\sqrt{x}$"],
};
/** How a lesson names each rule. */
const RULE_WORDS: Record<Rule, RegExp> = {
  left: /left sum|por la izquierda/i,
  right: /right sum|por la derecha/i,
  midpoint: /midpoint|punto medio/i,
  trapezoid: /trapezoid|trapecio/i,
  simpson: /Simpson/,
};

/** The setup a lesson describes for a preset: the paragraph after a <Simulation>, or an experiment's setup. */
function setups(src: string) {
  const out: { preset: string; text: string }[] = [];
  for (const m of src.matchAll(/<Simulation preset="(\w+)" \/>\n\n([^\n]+)/g)) out.push({ preset: m[1]!, text: m[2]! });
  for (const m of src.matchAll(/<Experiment n=\{\d+\} title="[^"]*" preset="(\w+)">\n\n([\s\S]*?)\n\n<KnowledgeCheck/g)) out.push({ preset: m[1]!, text: m[2]! });
  return out;
}

describe("the integration lessons describe what their presets load", () => {
  for (const locale of LOCALES) {
    it(`${locale}: every simulation and experiment names its function, its rule and its n`, () => {
      let checked = 0;
      for (const { file, src } of lessons(locale)) {
        for (const { preset, text } of setups(src)) {
          const p = riemann.presets[preset]!.params!;
          const where = `${file} ${preset}`;
          const fn = p.fn as RiemannFunction;
          expect(FN_TEX[fn].some((tex) => text.includes(tex)), `${where}: names ${fn}`).toBe(true);
          for (const other of Object.keys(FN_TEX) as RiemannFunction[]) {
            if (other !== fn && other !== "square") expect(FN_TEX[other].some((tex) => text.includes(tex)), `${where}: names ${other} too`).toBe(false);
          }
          expect(text, `${where}: names the rule ${p.rule}`).toMatch(RULE_WORDS[p.rule as Rule]);
          const n = /(?:up to|hasta) (?:\$n = )?(\d+)/.exec(text);
          if (n) expect(Number(n[1]), `${where}: n`).toBe(p.n);
          checked++;
        }
      }
      expect(checked).toBe(12);
    });
  }
});

describe("the integration lessons' comparisons hold", () => {
  const E = (fn: RiemannFunction, rule: Rule, n: number) => DEFS[fn].exact - ruleSum(fn, rule, n);
  const n = UNIT_VALUES["riemann-sums"]!(".").numbers;

  it("lessons 2 to 4: how much better each rule does", () => {
    // Lesson 2: the midpoint rule's error with four strips is "more than twenty times" the left sum's.
    expect(E("square", "left", 4) / E("square", "midpoint", 4)).toBeGreaterThan(20);
    // Lesson 2: the trapezoid's error is "twice as large as the midpoint's, and the other way".
    expect(E("square", "trapezoid", 4) / E("square", "midpoint", 4)).toBeCloseTo(-2, 12);
    // Lesson 3: with 30 strips the midpoint rule is "about sixty times closer", its prediction "right to two digits".
    const ratio = Math.abs(E("force", "left", 30) / E("force", "midpoint", 30));
    expect(ratio).toBeGreaterThan(55);
    expect(ratio).toBeLessThan(65);
    expect(n.workMidLead30!.toPrecision(2)).toBe(n.workMidError30!.toPrecision(2));
    // Lesson 3: the right sum's line runs "just below" the left sum's for the force.
    for (const m of [1, 2, 4, 8, 16, 32, 64]) expect(Math.abs(E("force", "right", m))).toBeLessThan(Math.abs(E("force", "left", m)));
    // Lesson 4: Simpson's error with four strips is "more than forty times smaller" than the midpoint's.
    const simpson = Math.abs(E("gauss", "midpoint", 4) / E("gauss", "simpson", 4));
    expect(simpson).toBeGreaterThan(40);
    expect(simpson).toBeLessThan(50);
    // Lesson 4: with 17 evaluations each, Simpson's rule is the closest, and 8 strips bring it below 10⁻⁶.
    expect(Math.abs(E("gauss", "simpson", 8))).toBeLessThan(Math.min(Math.abs(E("gauss", "midpoint", 17)), Math.abs(E("gauss", "trapezoid", 16))));
    expect(Math.abs(E("gauss", "simpson", 8))).toBeLessThan(1e-6);
    expect(Math.abs(E("gauss", "simpson", 7))).toBeGreaterThan(1e-6);
  });

  it("the laboratory: what each experiment says to look for", () => {
    // 1: the right sum errs by "about the same size the other way".
    const lr = E("square", "right", 16) / E("square", "left", 16);
    expect(lr).toBeLessThan(-0.9);
    expect(lr).toBeGreaterThan(-1.1);
    // 2: the trapezoid's error is about −2 times the midpoint's.
    expect(E("gauss", "trapezoid", 8) / E("gauss", "midpoint", 8)).toBeCloseTo(-2, 1);
    // 4: Simpson's rule is exact for the cubic at every stage up to 64 strips.
    for (const m of [1, 2, 4, 8, 16, 32, 64]) expect(Math.abs(E("cubic", "simpson", m))).toBeLessThan(1e-13);
    // 5: with equal ends, the left, right and trapezoid sums of sin x are the same.
    for (const m of [1, 2, 4, 8, 16]) {
      expect(ruleSum("sine", "right", m)).toBeCloseTo(ruleSum("sine", "left", m), 14);
      expect(ruleSum("sine", "trapezoid", m)).toBeCloseTo(ruleSum("sine", "left", m), 14);
    }
    // 6: on √x the midpoint and trapezoid rules measure order 1.5 too, and the left sum its usual 1.
    expect(measuredOrder("sqrt", "midpoint", 32)).toBeCloseTo(1.5, 1);
    expect(measuredOrder("sqrt", "trapezoid", 32)).toBeCloseTo(1.5, 1);
    expect(measuredOrder("sqrt", "left", 32)).toBeCloseTo(1, 1);
  });
});
