import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { ProgressDashboard, type ProgressDiscipline } from "@/components/learn/ProgressDashboard";
import { Shell } from "@/components/Shell";
import { CATALOG, labLesson, learnPath, lessonPath, placeOf, UNITS, unitPath } from "@/lib/learn/catalog";
import type { Locale } from "@/lib/learn/model";
import { localeOf } from "@/lib/learn/pages";
import { finalQuestions } from "@/lib/learn/questions";

type Params = Promise<{ locale: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const locale = localeOf((await params).locale);
  if (!locale) return {};
  const t = await getTranslations({ locale });
  // Personal and empty without the reader's browser data: never indexed.
  return { title: `${t("learn.progressPage.title")} · Phasorama`, robots: { index: false, follow: false } };
}

function dashboardData(locale: Locale): ProgressDiscipline[] {
  return CATALOG.map((d) => ({
    id: d.id,
    title: d.title[locale],
    units: UNITS.map((u) => placeOf(u.id)!)
      .filter((p) => p.discipline.id === d.id)
      .map((p) => ({
        id: p.unit.id,
        title: p.unit.title[locale],
        course: p.course.title[locale],
        href: unitPath(locale, p),
        lessons: p.unit.lessons.map((l) => ({ id: l.id, title: l.title[locale], href: lessonPath(locale, p, l) })),
        finalIds: finalQuestions(p.unit.id),
        ...(labLesson(p.unit) ? { lab: labLesson(p.unit)!.id } : {}),
      })),
  })).filter((d) => d.units.length > 0);
}

/** The learner's progress, from this browser: by discipline and unit. */
export default async function ProgressPage({ params }: { params: Params }) {
  const locale = localeOf((await params).locale);
  if (!locale) notFound();
  setRequestLocale(locale);
  const t = await getTranslations();
  return (
    <Shell locale={locale} switchHref="/progress" width="max-w-4xl">
      <p className="font-mono text-xs tracking-wider text-muted uppercase">{t("learn.catalog.eyebrow")}</p>
      <h1 className="mt-2 font-display text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">{t("learn.progressPage.title")}</h1>
      <p className="mt-4 max-w-3xl text-lg leading-relaxed">{t("learn.progressPage.lead")}</p>
      <ProgressDashboard disciplines={dashboardData(locale)} catalogHref={learnPath(locale, {})} />
    </Shell>
  );
}
