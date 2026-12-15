/**
 * A learner's progress (ADR-030): which lessons were visited and completed, and how each question went.
 * Pure data and pure functions. Today it is kept in the browser (components/learn/progress-store.ts); the
 * same events can later be sent to the account's database without changing anything here.
 */
import type { UnitDef } from "./model";

export interface AnswerRecord {
  attempts: number;
  /** Answered right at some point. */
  correct: boolean;
  /** Answered right at the first attempt: what assessment scores count. */
  firstTry: boolean;
  at: number;
}

export interface Progress {
  v: 1;
  /** "unit/lesson" → when it was completed (ms since 1970). */
  completed: Record<string, number>;
  /** "unit/lesson" → when it was last opened. */
  visited: Record<string, number>;
  /** "unit/question" → how it went. */
  answers: Record<string, AnswerRecord>;
}

export type ProgressEvent =
  | { type: "visit"; unit: string; lesson: string; at: number }
  | { type: "complete"; unit: string; lesson: string; at: number }
  | { type: "answer"; unit: string; question: string; correct: boolean; at: number }
  | { type: "reset"; unit: string }
  /** Retaking an assessment: its questions start over, the rest of the unit stays. */
  | { type: "forget"; unit: string; questions: readonly string[] };

export const EMPTY_PROGRESS: Progress = Object.freeze({ v: 1, completed: {}, visited: {}, answers: {} }) as Progress;

export const lessonKey = (unit: string, lesson: string) => `${unit}/${lesson}`;
export const questionKey = (unit: string, question: string) => `${unit}/${question}`;

/** The progress after one event. Never mutates its input. */
export function apply(p: Progress, e: ProgressEvent): Progress {
  switch (e.type) {
    case "visit":
      return { ...p, visited: { ...p.visited, [lessonKey(e.unit, e.lesson)]: e.at } };
    case "complete": {
      const key = lessonKey(e.unit, e.lesson);
      if (p.completed[key] !== undefined) return p;
      return { ...p, completed: { ...p.completed, [key]: e.at } };
    }
    case "answer": {
      const key = questionKey(e.unit, e.question);
      const before = p.answers[key];
      const record: AnswerRecord = before
        ? { attempts: before.attempts + 1, correct: before.correct || e.correct, firstTry: before.firstTry, at: e.at }
        : { attempts: 1, correct: e.correct, firstTry: e.correct, at: e.at };
      return { ...p, answers: { ...p.answers, [key]: record } };
    }
    case "forget": {
      const drop = new Set(e.questions.map((q) => questionKey(e.unit, q)));
      if (![...drop].some((k) => k in p.answers)) return p;
      return { ...p, answers: Object.fromEntries(Object.entries(p.answers).filter(([k]) => !drop.has(k))) };
    }
    case "reset": {
      const keep = <T,>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith(`${e.unit}/`)));
      return { v: 1, completed: keep(p.completed), visited: keep(p.visited), answers: keep(p.answers) };
    }
  }
}

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const numbers = (x: unknown): Record<string, number> =>
  isRecord(x) ? Object.fromEntries(Object.entries(x).filter((e): e is [string, number] => typeof e[1] === "number" && Number.isFinite(e[1]))) : {};

/** Progress read back from storage; anything malformed is dropped, never trusted. */
export function parseProgress(raw: unknown): Progress {
  if (!isRecord(raw) || raw.v !== 1) return EMPTY_PROGRESS;
  const answers: Record<string, AnswerRecord> = {};
  if (isRecord(raw.answers))
    for (const [k, a] of Object.entries(raw.answers))
      if (isRecord(a) && typeof a.attempts === "number" && typeof a.correct === "boolean" && typeof a.firstTry === "boolean" && typeof a.at === "number")
        answers[k] = { attempts: a.attempts, correct: a.correct, firstTry: a.firstTry, at: a.at };
  return { v: 1, completed: numbers(raw.completed), visited: numbers(raw.visited), answers };
}

export interface UnitProgress {
  completed: number;
  total: number;
  started: boolean;
  /** The first lesson not completed yet, in order; undefined when all are done. */
  next: string | undefined;
}

export function unitProgress(p: Progress, unit: { id: string; lessons: readonly Pick<UnitDef["lessons"][number], "id">[] }): UnitProgress {
  const done = unit.lessons.filter((l) => p.completed[lessonKey(unit.id, l.id)] !== undefined);
  const started = unit.lessons.some((l) => p.visited[lessonKey(unit.id, l.id)] !== undefined) || done.length > 0;
  const next = unit.lessons.find((l) => p.completed[lessonKey(unit.id, l.id)] === undefined);
  return { completed: done.length, total: unit.lessons.length, started, next: next?.id };
}

/** An assessment's score: questions answered, and answered right at the first try. */
export function score(p: Progress, unit: string, questions: readonly string[]): { answered: number; firstTry: number; total: number } {
  const records = questions.map((q) => p.answers[questionKey(unit, q)]);
  return {
    answered: records.filter((r) => r !== undefined).length,
    firstTry: records.filter((r) => r?.firstTry).length,
    total: questions.length,
  };
}
