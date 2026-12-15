/**
 * What the learning pages share on the server (ADR-030): their language, metadata, and the plain data their
 * browser components receive (paths already in the reader's language).
 */
import "server-only";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import type { LessonLink } from "@/components/learn/nav";
import { routing } from "@/i18n/routing";
import { billingMode } from "@/lib/billing/mode";
import { robotsFor } from "@/lib/site";
import { alternates, lessonIsFree, lessonPath, type UnitPlace } from "./catalog";
import type { Locale } from "./model";

export function localeOf(raw: string): Locale | undefined {
  return hasLocale(routing.locales, raw) ? raw : undefined;
}

export const otherLocale = (l: Locale): Locale => (l === "es" ? "en" : "es");

/** Pro marks show only while billing is open to everyone (as on the home page). */
export const proMarks = (): boolean => billingMode(process.env) === "public";

export function pageMetadata(locale: Locale, title: string, description: string, path: (l: Locale) => string): Metadata {
  const a = alternates(path);
  return {
    title: `${title} · Phasorama`,
    description,
    alternates: { canonical: a.canonical(locale), languages: a.languages },
    robots: robotsFor(process.env.VERCEL_ENV),
  };
}

export function lessonLinks(locale: Locale, place: UnitPlace): LessonLink[] {
  const marks = proMarks();
  return place.unit.lessons.map((lesson) => ({
    id: lesson.id,
    title: lesson.title[locale],
    summary: lesson.summary[locale],
    href: lessonPath(locale, place, lesson),
    kind: lesson.kind,
    minutes: lesson.minutes,
    pro: marks && !lessonIsFree(place.unit, lesson),
  }));
}
