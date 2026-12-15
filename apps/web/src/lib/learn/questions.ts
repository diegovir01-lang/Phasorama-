/**
 * A unit's questions (content/learn/<unit>/questions.yaml), read and checked at build time, and rendered to
 * what the knowledge-check component needs in the browser: HTML for every text, numbers for every answer.
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parse } from "yaml";
import { questionFile, type Locale, type Question, type QuestionKind } from "./model";
import { renderBlock, renderInline } from "./render";

/** The repository's content folder, from the web app's folder (build, tests) or the repository root. */
export function contentRoot(): string {
  for (const candidate of [resolve(process.cwd(), "../../content"), resolve(process.cwd(), "content")])
    if (existsSync(join(candidate, "learn"))) return candidate;
  throw new Error(`content/learn not found from ${process.cwd()}`);
}

const cache = new Map<string, readonly Question[]>();

/** Every question of a unit, validated. A unit without a questions file has none. */
export function loadQuestions(unitId: string): readonly Question[] {
  const hit = cache.get(unitId);
  if (hit) return hit;
  const file = join(contentRoot(), "learn", unitId, "questions.yaml");
  const questions = existsSync(file) ? questionFile.parse(parse(readFileSync(file, "utf8"))) : [];
  const ids = new Set<string>();
  for (const q of questions) {
    if (ids.has(q.id)) throw new Error(`${unitId}: question "${q.id}" is defined twice`);
    ids.add(q.id);
    if (q.type === "choice" && q.options.filter((o) => o.correct).length !== 1) throw new Error(`${unitId}/${q.id}: a choice needs exactly one correct option`);
  }
  cache.set(unitId, questions);
  return questions;
}

/** The ids of the unit's final assessment, in order. */
export const finalQuestions = (unitId: string): string[] => loadQuestions(unitId).filter((q) => q.final).map((q) => q.id);

/** What the browser gets: no YAML, no translations it does not need, every text already HTML. */
export type RenderedQuestion = {
  unit: string;
  id: string;
  kind: QuestionKind;
  promptHtml: string;
  figure?: string;
} & (
  | { type: "choice"; options: { html: string; correct: boolean; feedbackHtml: string }[] }
  | { type: "truefalse"; answer: boolean; correctHtml: string; incorrectHtml: string }
  | {
      type: "numeric";
      answer: number;
      tolerance?: number;
      /**
       * The answer's unit of measurement, printed after the input ("s", "m/s"). Not `unit`: that is the
       * learning unit the question belongs to, which keys the learner's progress.
       */
      measure?: string;
      correctHtml: string;
      mistakes: { answer: number; feedbackHtml: string }[];
      hintHtml: string;
      solutionHtml: string;
    }
);

export interface UnitNumbers {
  /** Formatted for the reader's language: what {{name}} prints. */
  text: Readonly<Record<string, string>>;
  /** Raw values: what numeric answers are graded against. */
  numbers: Readonly<Record<string, number>>;
}

export function renderQuestion(unit: string, q: Question, locale: Locale, values: UnitNumbers): RenderedQuestion {
  const block = (t: { en: string; es: string }) => renderBlock(t[locale], values.text);
  const base = { unit, id: q.id, kind: q.kind, promptHtml: block(q.prompt), ...(q.figure ? { figure: q.figure } : {}) };
  const number = (name: string) => {
    const v = values.numbers[name];
    if (v === undefined || !Number.isFinite(v)) throw new Error(`${unit}/${q.id}: no number named "${name}"`);
    return v;
  };
  switch (q.type) {
    case "choice":
      return { ...base, type: "choice", options: q.options.map((o) => ({ html: renderInline(o.text[locale], values.text), correct: o.correct === true, feedbackHtml: block(o.feedback) })) };
    case "truefalse":
      return { ...base, type: "truefalse", answer: q.answer, correctHtml: block(q.correct), incorrectHtml: block(q.incorrect) };
    case "numeric":
      return {
        ...base,
        type: "numeric",
        answer: number(q.answer),
        ...(q.tolerance !== undefined ? { tolerance: q.tolerance } : {}),
        ...(q.unit !== undefined ? { measure: q.unit } : {}),
        correctHtml: block(q.correct),
        mistakes: (q.mistakes ?? []).map((m) => ({ answer: number(m.answer), feedbackHtml: block(m.feedback) })),
        hintHtml: block(q.hint),
        solutionHtml: block(q.solution),
      };
  }
}
