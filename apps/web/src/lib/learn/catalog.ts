/**
 * Questions the pages ask of the catalog (ADR-030): where a unit sits, what is available, the paths of
 * every page, and the lesson before and after. Pure functions over src/content/learn; no React, no Next.
 */
import { CATALOG } from "../../content/learn/catalog";
import { UNITS } from "../../content/learn/units";
import { LEARN_PATHNAMES } from "./paths";
import type { CourseDef, DisciplineDef, LessonDef, Locale, Localized, ModuleDef, Status, UnitDef, UnitEntry } from "./model";

export { CATALOG, UNITS };

/** A unit's place in the catalog. */
export interface UnitPlace {
  discipline: DisciplineDef;
  course: CourseDef;
  module: ModuleDef;
  unit: UnitDef;
}

/** A unit of the catalog as lists show it: with pages or not. */
export interface UnitListing {
  id: string;
  title: Localized;
  status: Status;
  /** Set when the unit has pages. */
  def?: UnitDef;
}

const unitIndex = new Map(UNITS.map((u) => [u.id, u]));

export function listing(entry: UnitEntry): UnitListing {
  if ("unit" in entry) {
    const def = unitIndex.get(entry.unit);
    if (!def) throw new Error(`catalog: unit "${entry.unit}" has no definition in units.ts`);
    return { id: def.id, title: def.title, status: "available", def };
  }
  return { id: entry.id, title: entry.title, status: entry.status };
}

const RANK: Record<Status, number> = { available: 0, soon: 1, planned: 2 };
const best = (statuses: Status[]): Status => statuses.reduce<Status>((a, b) => (RANK[b] < RANK[a] ? b : a), "planned");

export const moduleStatus = (m: ModuleDef): Status => best(m.units.map((u) => listing(u).status));
export const courseStatus = (c: CourseDef): Status => best(c.modules.map(moduleStatus));
export const disciplineStatus = (d: DisciplineDef): Status => best(d.courses.map(courseStatus));

/** Every unit listed anywhere in the catalog, with its place. */
export function allListings(): { discipline: DisciplineDef; course: CourseDef; module: ModuleDef; listing: UnitListing }[] {
  return CATALOG.flatMap((discipline) =>
    discipline.courses.flatMap((course) => course.modules.flatMap((mod) => mod.units.map((u) => ({ discipline, course, module: mod, listing: listing(u) })))),
  );
}

/** Where each unit with pages sits. Each must appear exactly once in the catalog (a test checks it). */
export function placeOf(unitId: string): UnitPlace | undefined {
  for (const discipline of CATALOG)
    for (const course of discipline.courses)
      for (const mod of course.modules)
        for (const entry of mod.units)
          if ("unit" in entry && entry.unit === unitId) return { discipline, course, module: mod, unit: unitIndex.get(unitId)! };
  return undefined;
}

export const findListing = (id: string): UnitListing | undefined => allListings().find((l) => l.listing.id === id)?.listing;

// ----- slugs to definitions ------------------------------------------------------------------------------

export const disciplineBySlug = (locale: Locale, s: string) => CATALOG.find((d) => d.slug[locale] === s);

export function courseBySlug(locale: Locale, disciplineSlug: string, courseSlug: string): { discipline: DisciplineDef; course: CourseDef } | undefined {
  const discipline = disciplineBySlug(locale, disciplineSlug);
  const course = discipline?.courses.find((c) => c.slug[locale] === courseSlug);
  return discipline && course ? { discipline, course } : undefined;
}

export function unitBySlug(locale: Locale, d: string, c: string, u: string): UnitPlace | undefined {
  const found = courseBySlug(locale, d, c);
  const unit = UNITS.find((x) => x.slug[locale] === u);
  const place = unit && placeOf(unit.id);
  return place && found && place.course.id === found.course.id ? place : undefined;
}

export function lessonBySlug(locale: Locale, d: string, c: string, u: string, l: string): (UnitPlace & { lesson: LessonDef; index: number }) | undefined {
  const place = unitBySlug(locale, d, c, u);
  const index = place ? place.unit.lessons.findIndex((x) => x.slug[locale] === l) : -1;
  return place && index >= 0 ? { ...place, lesson: place.unit.lessons[index]!, index } : undefined;
}

// ----- paths ------------------------------------------------------------------------------------------------

export { LEARN_PATHNAMES };

/** next-intl hrefs (pathname + params) for each learning page, in one language. */
export const hrefs = {
  catalog: () => ({ pathname: "/learn" as const }),
  discipline: (locale: Locale, d: DisciplineDef) => ({ pathname: "/learn/[discipline]" as const, params: { discipline: d.slug[locale] } }),
  course: (locale: Locale, d: DisciplineDef, c: CourseDef) => ({
    pathname: "/learn/[discipline]/[course]" as const,
    params: { discipline: d.slug[locale], course: c.slug[locale] },
  }),
  unit: (locale: Locale, p: UnitPlace) => ({
    pathname: "/learn/[discipline]/[course]/[unit]" as const,
    params: { discipline: p.discipline.slug[locale], course: p.course.slug[locale], unit: p.unit.slug[locale] },
  }),
  lesson: (locale: Locale, p: UnitPlace, lesson: LessonDef) => ({
    pathname: "/learn/[discipline]/[course]/[unit]/[lesson]" as const,
    params: { discipline: p.discipline.slug[locale], course: p.course.slug[locale], unit: p.unit.slug[locale], lesson: lesson.slug[locale] },
  }),
};

/** The plain path of a learning page, with its language prefix (for the sitemap, redirects and the gate). */
export function learnPath(locale: Locale, parts: { discipline?: DisciplineDef; course?: CourseDef; unit?: UnitDef; lesson?: LessonDef }): string {
  const root = LEARN_PATHNAMES["/learn"][locale];
  const segments = [parts.discipline, parts.course, parts.unit, parts.lesson].filter((x) => x !== undefined).map((x) => encodeURIComponent(x.slug[locale]));
  return `/${locale}${root}${segments.length ? "/" + segments.join("/") : ""}`;
}

export const unitPath = (locale: Locale, p: UnitPlace) => learnPath(locale, p);
export const lessonPath = (locale: Locale, p: UnitPlace, lesson: LessonDef) => learnPath(locale, { ...p, lesson });

/** The lesson a unit's laboratory is in, if it has one. */
export const labLesson = (unit: UnitDef): LessonDef | undefined => unit.lessons.find((l) => l.kind === "lab");

/** The lessons on either side of one, within its unit. */
export function neighbors(unit: UnitDef, lessonId: string): { previous: LessonDef | undefined; next: LessonDef | undefined } {
  const i = unit.lessons.findIndex((l) => l.id === lessonId);
  return { previous: i > 0 ? unit.lessons[i - 1] : undefined, next: i >= 0 ? unit.lessons[i + 1] : undefined };
}

/** Whether a lesson is open to everyone (a free unit, or a Pro unit's preview). */
export const lessonIsFree = (unit: UnitDef, lesson: LessonDef): boolean => unit.access === "free" || lesson.preview === true;

/** Every page of the learning area that exists, once per language: for static generation and the sitemap. */
export function learnPages(): { kind: "catalog" | "discipline" | "course" | "unit" | "lesson"; path: (locale: Locale) => string; free: boolean }[] {
  const pages: ReturnType<typeof learnPages> = [{ kind: "catalog", path: (l) => learnPath(l, {}), free: true }];
  for (const discipline of CATALOG) {
    pages.push({ kind: "discipline", path: (l) => learnPath(l, { discipline }), free: true });
    for (const course of discipline.courses) {
      if (courseStatus(course) !== "available") continue;
      pages.push({ kind: "course", path: (l) => learnPath(l, { discipline, course }), free: true });
      for (const mod of course.modules)
        for (const entry of mod.units) {
          if (!("unit" in entry)) continue;
          const unit = unitIndex.get(entry.unit)!;
          pages.push({ kind: "unit", path: (l) => learnPath(l, { discipline, course, unit }), free: true });
          for (const lesson of unit.lessons) pages.push({ kind: "lesson", path: (l) => learnPath(l, { discipline, course, unit, lesson }), free: lessonIsFree(unit, lesson) });
        }
    }
  }
  return pages;
}

/** Static parameters of each learning route, in one language (slugs as the URLs spell them). */
export const staticParams = {
  disciplines: (l: Locale) => CATALOG.map((d) => ({ discipline: d.slug[l] })),
  courses: (l: Locale) =>
    CATALOG.flatMap((d) => d.courses.filter((c) => courseStatus(c) === "available").map((c) => ({ discipline: d.slug[l], course: c.slug[l] }))),
  units: (l: Locale) =>
    UNITS.map((u) => placeOf(u.id)!).map((p) => ({ discipline: p.discipline.slug[l], course: p.course.slug[l], unit: p.unit.slug[l] })),
  lessons: (l: Locale) =>
    UNITS.flatMap((u) => {
      const p = placeOf(u.id)!;
      return u.lessons.map((lesson) => ({ discipline: p.discipline.slug[l], course: p.course.slug[l], unit: p.unit.slug[l], lesson: lesson.slug[l] }));
    }),
};

/** The other language's version of a path built by learnPath, for hreflang alternates. */
export function alternates(path: (l: Locale) => string) {
  return { canonical: path, languages: { en: path("en"), es: path("es"), "x-default": path("en") } };
}
