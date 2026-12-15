/**
 * The learning architecture's data model (ADR-030): Discipline → Course → Module → Unit → Lesson.
 *
 * - The taxonomy (disciplines, courses, modules and the units in them, with their status) lives in
 *   src/content/learn/catalog.ts.
 * - A unit's structure (slugs, access, objectives, prerequisites, lessons) lives in src/content/learn/units.ts.
 * - A lesson's prose is MDX, content/learn/<unit>/<nn>-<lesson>.<locale>.mdx, written with the block
 *   components of components/learn (Concept, Derivation, Example, Check, Lab, Graph, Summary...).
 * - A unit's questions are YAML, content/learn/<unit>/questions.yaml (schema below).
 *
 * Presentation never holds content, and content never holds layout: a new unit is data plus prose.
 */
import { z } from "zod";

export const LOCALES = ["en", "es"] as const;
export type Locale = (typeof LOCALES)[number];

/** A text in both languages. */
export const localized = z.strictObject({ en: z.string().min(1), es: z.string().min(1) });
export type Localized = z.infer<typeof localized>;

/** A URL segment in both languages: lowercase ASCII words joined by hyphens. */
export const slug = z.strictObject({
  en: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  es: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
});
export type Slug = z.infer<typeof slug>;

/**
 * Where a piece of the catalog stands. Only "available" content has pages; "soon" is being built now and
 * "planned" is on the map. The catalog shows the three apart, so nothing planned passes for finished.
 */
export type Status = "available" | "soon" | "planned";

/** Who can open a unit's lessons. A Pro unit's preview lessons are open to everyone. */
export type Access = "free" | "pro";

/** What a lesson is for; it picks the lesson's label and icon, nothing else. */
export type LessonKind = "concepts" | "derivation" | "analysis" | "lab" | "assessment";

export interface LessonDef {
  id: string;
  slug: Slug;
  title: Localized;
  /** One sentence: what the lesson leaves you able to do. */
  summary: Localized;
  kind: LessonKind;
  minutes: number;
  /** In a Pro unit, a lesson anyone can open. */
  preview?: boolean;
}

export interface UnitDef {
  id: string;
  slug: Slug;
  title: Localized;
  /** One sentence for lists and search results. */
  summary: Localized;
  /** The unit page's opening paragraph: the phenomenon, in plain words. */
  intro: Localized;
  access: Access;
  /** The simulation its laboratory runs, if any. */
  sim?: { id: string; preset: string; presets: readonly string[] };
  /** Where this knowledge shows up outside the classroom. */
  applications: readonly Localized[];
  objectives: readonly Localized[];
  prerequisites: {
    /** Units of the catalog to know first (they may still be planned). */
    units: readonly string[];
    /** What the unit assumes, recapped inside its lessons where it matters. */
    concepts: readonly Localized[];
  };
  lessons: readonly LessonDef[];
  /** What to study next, in order of recommendation (catalog unit ids). */
  next: readonly string[];
}

/** A unit as the catalog lists it: either a unit with pages (its id in UNITS), or one on the map. */
export type UnitEntry = { unit: string } | { id: string; title: Localized; status: Exclude<Status, "available"> };

export interface ModuleDef {
  id: string;
  title: Localized;
  summary?: Localized;
  units: readonly UnitEntry[];
}

export interface CourseDef {
  id: string;
  slug: Slug;
  title: Localized;
  summary: Localized;
  /** Course pages exist only for courses with at least one available unit. */
  intro?: Localized;
  objectives?: readonly Localized[];
  prerequisites?: readonly Localized[];
  modules: readonly ModuleDef[];
}

export interface DisciplineDef {
  id: string;
  slug: Slug;
  title: Localized;
  summary: Localized;
  courses: readonly CourseDef[];
}

// ---------------------------------------------------------------------------------------------------------
// Questions (content/learn/<unit>/questions.yaml)
// ---------------------------------------------------------------------------------------------------------

/**
 * What a question asks for. It only labels the question ("Predicción", "Análisis de gráfica"...); the type
 * decides how it is answered.
 */
export const questionKind = z.enum(["concept", "interpretation", "prediction", "problem", "graph"]);
export type QuestionKind = z.infer<typeof questionKind>;

const option = z.strictObject({
  text: localized,
  correct: z.boolean().optional(),
  /** Why this choice is right, or what it confuses and how to think instead. Required for every option. */
  feedback: localized,
});

const common = {
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  kind: questionKind,
  prompt: localized,
  /** A figure drawn above the prompt (an id of components/learn/figures). */
  figure: z.string().optional(),
  /**
   * Part of the unit's final assessment, which asks these in file order. Every other question is asked once,
   * inside a lesson (a test checks both).
   */
  final: z.boolean().optional(),
};

/** One right answer among several; true/false is a two-option choice with its own type. */
const choice = z.strictObject({
  ...common,
  type: z.literal("choice"),
  options: z.array(option).min(2).max(6),
});

const trueFalse = z.strictObject({
  ...common,
  type: z.literal("truefalse"),
  answer: z.boolean(),
  /** Shown for the right answer: why it is right. */
  correct: localized,
  /** Shown for the wrong one: the misconception behind it, and the right reasoning. */
  incorrect: localized,
});

/**
 * A number to compute. The right value is not typed here: `answer` names a number the unit computes
 * (src/content/learn/values.ts), so the text and the answer can never disagree.
 */
const numeric = z.strictObject({
  ...common,
  type: z.literal("numeric"),
  answer: z.string(),
  /** Relative tolerance; 1 % by default. */
  tolerance: z.number().positive().max(0.2).optional(),
  unit: z.string().optional(),
  /** Feedback for a right answer, with the reasoning. */
  correct: localized,
  /** Answers that come from a known mistake, each with what went wrong. */
  mistakes: z.array(z.strictObject({ answer: z.string(), feedback: localized })).optional(),
  /** Feedback for any other wrong answer: the method, without giving the number away. */
  hint: localized,
  /** The worked solution, shown on request after a wrong try. */
  solution: localized,
});

export const question = z.discriminatedUnion("type", [choice, trueFalse, numeric]);
export type Question = z.infer<typeof question>;
export const questionFile = z.array(question);
