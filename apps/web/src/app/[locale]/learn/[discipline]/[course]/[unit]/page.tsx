import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { AccessTag, Breadcrumbs, CourseIntroduction, LearningObjectives, NextUnits, Prerequisites } from "@/components/learn/course";
import { COVER_UNITS, UnitCover } from "@/components/learn/figures/covers";
import { UnitLessons, UnitStart } from "@/components/learn/nav";
import { Shell } from "@/components/Shell";
import { hrefs, staticParams, unitBySlug, unitPath } from "@/lib/learn/catalog";
import type { Locale } from "@/lib/learn/model";
import { lessonLinks, localeOf, otherLocale, pageMetadata, proMarks } from "@/lib/learn/pages";

type Params = Promise<{ locale: string; discipline: string; course: string; unit: string }>;
export const dynamicParams = false;
export const generateStaticParams = ({ params }: { params: { locale: string } }) => staticParams.units(params.locale as Locale);

async function find(params: Params) {
  const p = await params;
  const locale = localeOf(p.locale);
  const place = locale && unitBySlug(locale, p.discipline, p.course, p.unit);
  return locale && place ? { locale, place } : undefined;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const found = await find(params);
  if (!found) return {};
  const { locale, place } = found;
  return pageMetadata(locale, place.unit.title[locale], place.unit.summary[locale], (l) => unitPath(l, place));
}

/**
 * A unit's front page (section A of every unit): the phenomenon, where it shows up, the objectives, what to
 * know first, the lessons with the reader's progress, and where to go next.
 */
export default async function UnitPage({ params }: { params: Params }) {
  const found = await find(params);
  if (!found) notFound();
  const { locale, place } = found;
  const { discipline, course, module, unit } = place;
  setRequestLocale(locale);
  const t = await getTranslations();
  const lessons = lessonLinks(locale, place);
  return (
    <Shell locale={locale} switchHref={hrefs.unit(otherLocale(locale), place)} width="max-w-4xl">
      <Breadcrumbs
        label={t("learn.breadcrumb")}
        items={[
          { label: t("learn.catalog.eyebrow"), href: hrefs.catalog() },
          { label: discipline.title[locale], href: hrefs.discipline(locale, discipline) },
          { label: course.title[locale], href: hrefs.course(locale, discipline, course) },
          { label: unit.title[locale] },
        ]}
      />
      <CourseIntroduction
        eyebrow={`${course.title[locale]} · ${module.title[locale]}`}
        title={unit.title[locale]}
        intro={unit.intro[locale]}
        aside={COVER_UNITS.includes(unit.id) ? <UnitCover unit={unit.id} locale={locale} /> : undefined}
      >
        <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-xs tracking-wider text-muted uppercase">
          <AccessTag access={unit.access} t={t} />
          <span>{t("learn.unitMeta", { lessons: unit.lessons.length, minutes: unit.lessons.reduce((a, l) => a + l.minutes, 0) })}</span>
        </p>
        {unit.access === "pro" && proMarks() && <p className="mt-3 max-w-3xl leading-relaxed text-muted">{t("learn.proUnit")}</p>}
        <div className="mt-6">
          <UnitStart unit={unit.id} lessons={lessons} />
        </div>
      </CourseIntroduction>

      <section className="mt-12">
        <h2 className="font-display text-xl font-semibold tracking-tight">{t("learn.applications")}</h2>
        <ul className="mt-3 grid gap-2">
          {unit.applications.map((a, i) => (
            <li key={i} className="flex gap-3 leading-relaxed">
              <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
              {a[locale]}
            </li>
          ))}
        </ul>
      </section>
      <LearningObjectives items={unit.objectives} locale={locale} t={t} />
      <Prerequisites units={unit.prerequisites.units} concepts={unit.prerequisites.concepts} locale={locale} t={t} />

      <section className="mt-12">
        <h2 className="font-display text-2xl font-semibold tracking-tight">{t("learn.lessons")}</h2>
        <div className="mt-5">
          <UnitLessons unit={unit.id} lessons={lessons} full />
        </div>
      </section>
      <NextUnits ids={unit.next} locale={locale} t={t} />
    </Shell>
  );
}
