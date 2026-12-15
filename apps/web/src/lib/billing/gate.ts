/**
 * Which URLs are Pro content (ADR-027, ADR-030), and where the old simulation pages went. The proxy asks
 * this for every page request. Both languages' path prefixes and slugs are accepted in any combination, so
 * no spelling of a Pro lesson's address gets past the gate.
 */
import { lessonIsFree, lessonPath, placeOf, UNITS } from "../learn/catalog";
import type { Locale } from "../learn/model";

const LESSON_PATH = /^\/(en|es)\/(?:learn|aprender)\/[^/]+\/[^/]+\/([^/]+)\/([^/]+)\/?$/;

const decode = (s: string): string | null => {
  try {
    return decodeURIComponent(s);
  } catch {
    return null;
  }
};

/** The Pro unit whose lesson this path is, unless the lesson is open to everyone. */
export function proLessonAt(pathname: string): { locale: Locale; unitId: string } | null {
  const m = LESSON_PATH.exec(pathname);
  if (!m) return null;
  const unitSlug = decode(m[2]!);
  const lessonSlug = decode(m[3]!);
  if (unitSlug === null || lessonSlug === null) return null;
  const unit = UNITS.find((u) => Object.values(u.slug).includes(unitSlug));
  const lesson = unit?.lessons.find((l) => Object.values(l.slug).includes(lessonSlug));
  if (!unit || !lesson || lessonIsFree(unit, lesson)) return null;
  return { locale: m[1] as Locale, unitId: unit.id };
}

/** The page shown in place of a Pro lesson to someone without Pro. Not linked anywhere; never indexed. */
export const lockedPath = (locale: Locale, unitId: string) => `/${locale}/locked/${unitId}`;

/**
 * The simulation pages before the courses (2026-12-14 to 2026-12-15), by their slugs in both languages,
 * and the unit whose laboratory replaced each. A test checks the slugs against the simulations' own.
 */
export const LEGACY_SIM_PAGES: readonly { slugs: readonly string[]; unit: string }[] = [
  { slugs: ["pendulum", "pendulo"], unit: "simple-pendulum" },
  { slugs: ["lorenz-attractor", "atractor-de-lorenz"], unit: "lorenz-attractor" },
  { slugs: ["taylor-polynomials", "polinomios-de-taylor"], unit: "taylor-polynomials" },
];

const LEGACY_PATH = /^\/(en|es)\/(?:simulations|simulaciones)\/([^/]+)\/?$/;

/** Where an old simulation page's address now leads: its unit's laboratory, in the same language. */
export function legacyRedirect(pathname: string): string | null {
  const m = LEGACY_PATH.exec(pathname);
  if (!m) return null;
  const slug = decode(m[2]!);
  const entry = slug === null ? undefined : LEGACY_SIM_PAGES.find((p) => p.slugs.includes(slug));
  const place = entry && placeOf(entry.unit);
  const lab = place?.unit.lessons.find((l) => l.kind === "lab");
  return place && lab ? lessonPath(m[1] as Locale, place, lab) : null;
}
