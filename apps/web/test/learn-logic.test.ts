import { describe, expect, it } from "vitest";
import { close, gradeNumeric, parseNumber } from "../src/lib/learn/grading";
import { apply, EMPTY_PROGRESS, lessonKey, parseProgress, questionKey, score, unitProgress, type Progress, type ProgressEvent } from "../src/lib/learn/progress";
import { renderBlock, renderInline } from "../src/lib/learn/render";

/**
 * The pure logic behind the lessons (ADR-030): reading and grading a typed number, the progress kept for a
 * learner, and the HTML built from the questions' texts.
 */

describe("reading a typed number", () => {
  it("accepts either decimal mark, signs, exponents, spaces and a trailing unit", () => {
    const cases: [string, number][] = [
      ["2.006", 2.006],
      ["2,006", 2.006],
      ["−0,5", -0.5],
      ["-0.5", -0.5],
      ["+3", 3],
      [".5", 0.5],
      ["1e-3", 1e-3],
      ["2.5E4", 25000],
      ["6 400", 6400],
      ["6\u202f400", 6400],
      ["6\u00a0400", 6400],
      ["1,234.5", 1234.5],
      ["1.234,5", 1234.5],
      ["2.006 s", 2.006],
      ["33,45 s⁻¹", 33.45],
      ["5 %", 5],
      ["12°", 12],
      ["  7  ", 7],
    ];
    for (const [input, value] of cases) expect(parseNumber(input), input).toBeCloseTo(value, 12);
  });

  it("refuses what is not one number", () => {
    for (const input of ["", "   ", "abc", "1/24", "1,2,3", "1.2.3", "--1", "e5", "s", "1 2 3 x 4"]) expect(parseNumber(input), input).toBeNull();
  });
});

describe("grading a numeric answer", () => {
  it("uses a relative tolerance, absolute only at zero", () => {
    expect(close(1.0099, 1)).toBe(true);
    expect(close(1.0101, 1)).toBe(false);
    expect(close(-1.0099, -1)).toBe(true);
    expect(close(1.004, 1, 0.005)).toBe(true);
    expect(close(1.006, 1, 0.005)).toBe(false);
    expect(close(0, 0)).toBe(true);
    expect(close(1e-9, 0)).toBe(false);
  });

  it("tells right, a known mistake, wrong and unreadable apart", () => {
    const mistakes = [1.1, 1.11];
    expect(gradeNumeric("1,105", 1.105, mistakes, 0.001)).toEqual({ verdict: "correct" });
    expect(gradeNumeric("1.1", 1.105, mistakes, 0.001)).toEqual({ verdict: "mistake", index: 0 });
    expect(gradeNumeric("1.11", 1.105, mistakes, 0.001)).toEqual({ verdict: "mistake", index: 1 });
    expect(gradeNumeric("1.2", 1.105, mistakes, 0.001)).toEqual({ verdict: "wrong" });
    expect(gradeNumeric("one", 1.105, mistakes, 0.001)).toEqual({ verdict: "unreadable" });
  });

  it("prefers the right answer when a mistake would also match", () => {
    expect(gradeNumeric("2", 2, [2.01])).toEqual({ verdict: "correct" });
  });
});

describe("progress", () => {
  const unit = { id: "u", lessons: [{ id: "a" }, { id: "b" }, { id: "c" }] };
  const run = (events: ProgressEvent[], from: Progress = EMPTY_PROGRESS) => events.reduce(apply, from);

  it("never changes the progress it is given", () => {
    const frozen = JSON.stringify(EMPTY_PROGRESS);
    run([
      { type: "visit", unit: "u", lesson: "a", at: 1 },
      { type: "complete", unit: "u", lesson: "a", at: 2 },
      { type: "answer", unit: "u", question: "q", correct: true, at: 3 },
    ]);
    expect(JSON.stringify(EMPTY_PROGRESS)).toBe(frozen);
  });

  it("keeps the first completion time and the latest visit", () => {
    const p = run([
      { type: "visit", unit: "u", lesson: "a", at: 1 },
      { type: "complete", unit: "u", lesson: "a", at: 2 },
      { type: "visit", unit: "u", lesson: "a", at: 5 },
      { type: "complete", unit: "u", lesson: "a", at: 6 },
    ]);
    expect(p.completed[lessonKey("u", "a")]).toBe(2);
    expect(p.visited[lessonKey("u", "a")]).toBe(5);
  });

  it("counts attempts, and only a right first attempt counts for the score", () => {
    const p = run([
      { type: "answer", unit: "u", question: "q1", correct: false, at: 1 },
      { type: "answer", unit: "u", question: "q1", correct: true, at: 2 },
      { type: "answer", unit: "u", question: "q2", correct: true, at: 3 },
      { type: "answer", unit: "u", question: "q2", correct: false, at: 4 },
    ]);
    expect(p.answers[questionKey("u", "q1")]).toEqual({ attempts: 2, correct: true, firstTry: false, at: 2 });
    expect(p.answers[questionKey("u", "q2")]).toEqual({ attempts: 2, correct: true, firstTry: true, at: 4 });
    expect(score(p, "u", ["q1", "q2", "q3"])).toEqual({ answered: 2, firstTry: 1, total: 3 });
  });

  it("forgets only the questions of a retaken assessment, and returns the same object when there is nothing to forget", () => {
    const p = run([
      { type: "complete", unit: "u", lesson: "a", at: 1 },
      { type: "answer", unit: "u", question: "f1", correct: false, at: 2 },
      { type: "answer", unit: "u", question: "f2", correct: true, at: 3 },
      { type: "answer", unit: "u", question: "inline", correct: true, at: 4 },
      { type: "answer", unit: "v", question: "f1", correct: true, at: 5 },
    ]);
    const after = apply(p, { type: "forget", unit: "u", questions: ["f1", "f2"] });
    expect(Object.keys(after.answers).sort()).toEqual([questionKey("u", "inline"), questionKey("v", "f1")]);
    expect(after.completed).toEqual(p.completed);
    expect(apply(after, { type: "forget", unit: "u", questions: ["f1", "f2"] })).toBe(after);
    // Retaken, the first attempt counts again.
    const retaken = apply(after, { type: "answer", unit: "u", question: "f1", correct: true, at: 6 });
    expect(retaken.answers[questionKey("u", "f1")]?.firstTry).toBe(true);
  });

  it("resets one unit and leaves the others", () => {
    const p = run([
      { type: "complete", unit: "u", lesson: "a", at: 1 },
      { type: "visit", unit: "u", lesson: "b", at: 2 },
      { type: "answer", unit: "u", question: "q", correct: true, at: 3 },
      { type: "complete", unit: "uv", lesson: "a", at: 4 },
    ]);
    const after = apply(p, { type: "reset", unit: "u" });
    expect(after).toEqual({ v: 1, completed: { [lessonKey("uv", "a")]: 4 }, visited: {}, answers: {} });
  });

  it("summarizes a unit: lessons done, whether it was started, and the first lesson still to do", () => {
    expect(unitProgress(EMPTY_PROGRESS, unit)).toEqual({ completed: 0, total: 3, started: false, next: "a" });
    const visited = apply(EMPTY_PROGRESS, { type: "visit", unit: "u", lesson: "b", at: 1 });
    expect(unitProgress(visited, unit)).toMatchObject({ started: true, next: "a" });
    const done = run([
      { type: "complete", unit: "u", lesson: "a", at: 1 },
      { type: "complete", unit: "u", lesson: "c", at: 2 },
    ]);
    expect(unitProgress(done, unit)).toEqual({ completed: 2, total: 3, started: true, next: "b" });
    const all = apply(done, { type: "complete", unit: "u", lesson: "b", at: 3 });
    expect(unitProgress(all, unit).next).toBeUndefined();
  });

  it("reads back stored progress, dropping anything malformed", () => {
    expect(parseProgress(null)).toBe(EMPTY_PROGRESS);
    expect(parseProgress("text")).toBe(EMPTY_PROGRESS);
    expect(parseProgress({ v: 2, completed: { "u/a": 1 } })).toBe(EMPTY_PROGRESS);
    const stored = {
      v: 1,
      completed: { "u/a": 1, "u/b": "yesterday", "u/c": Number.NaN },
      visited: [1, 2],
      answers: {
        "u/q1": { attempts: 1, correct: true, firstTry: true, at: 3 },
        "u/q2": { attempts: "1", correct: true, firstTry: true, at: 3 },
        "u/q3": null,
      },
    };
    expect(parseProgress(JSON.parse(JSON.stringify(stored)))).toEqual({
      v: 1,
      completed: { "u/a": 1 },
      visited: {},
      answers: { "u/q1": { attempts: 1, correct: true, firstTry: true, at: 3 } },
    });
    const round = run([
      { type: "complete", unit: "u", lesson: "a", at: 1 },
      { type: "answer", unit: "u", question: "q", correct: false, at: 2 },
    ]);
    expect(parseProgress(JSON.parse(JSON.stringify(round)))).toEqual(round);
  });
});

describe("rendering the questions' texts", () => {
  it("escapes the prose, keeps math as KaTeX, and prints named values", () => {
    const html = renderInline("If <b>x</b> & $x^2 = 4$, then {{root}} **or** *minus* it.", { root: "2" });
    expect(html).toContain("If &lt;b&gt;x&lt;/b&gt; &amp; ");
    expect(html).toContain('class="katex"');
    expect(html).toContain("<math");
    expect(html).toContain('<span class="whitespace-nowrap tabular-nums">2</span>');
    expect(html).toContain("<strong>or</strong>");
    expect(html).toContain("<em>minus</em>");
    expect(html).not.toContain("<b>");
  });

  it("splits blocks into paragraphs at blank lines, and joins wrapped lines", () => {
    expect(renderBlock("One line\nwrapped.\n\nTwo.")).toBe("<p>One line wrapped.</p><p>Two.</p>");
  });

  it("renders display math, and does not touch a value name inside math", () => {
    const html = renderBlock("$$\\frac{1}{2}$$");
    expect(html).toContain('class="katex-display"');
    expect(() => renderInline("$x$ {{x}}", {})).toThrow(/no value named "x"/);
    expect(renderInline("$a$", { a: "unused" })).not.toContain("unused");
  });

  it("fails on invalid TeX instead of printing it", () => {
    expect(() => renderInline("$\\frac{1}$")).toThrow();
    expect(() => renderInline("$\\notacommand$")).toThrow();
  });
});
