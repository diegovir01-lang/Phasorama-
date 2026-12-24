import "katex/dist/katex.min.css";
import "@/lib/learn/katex-fonts.css";

import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { preload } from "react-dom";
import { Breadcrumbs, NextUnits } from "@/components/learn/course";
import { lessonComponents } from "@/components/learn/mdx";
import { LessonNav, UnitLessons } from "@/components/learn/nav";
import { Shell } from "@/components/Shell";
import { LESSONS } from "@/content/learn/lessons";
import { UNIT_VALUES } from "@/content/learn/values";
import { hrefs, lessonBySlug, lessonPath, neighbors, staticParams, unitPath } from "@/lib/learn/catalog";
import { FONT_HOLD_SCRIPT } from "@/lib/learn/font-hold";
import { KATEX_FONT_DIR, KATEX_PRELOAD_FONTS } from "@/lib/learn/katex-fonts";
import type { Locale } from "@/lib/learn/model";
import { lessonLinks, localeOf, otherLocale, pageMetadata } from "@/lib/learn/pages";
import { finalQuestions, loadQuestions, renderQuestion } from "@/lib/learn/questions";

type Params = Promise<{ locale: string; discipline: string; course: string; unit: string; lesson: string }>;
export const dynamicParams = false;
export const generateStaticParams = ({ params }: { params: { locale: string } }) => staticParams.lessons(params.locale as Locale);

async function find(params: Params) {
  const p = await params;
  const locale = localeOf(p.locale);
  const found = locale && lessonBySlug(locale, p.discipline, p.course, p.unit, p.lesson);
  return locale && found ? { locale, found } : undefined;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const f = await find(params);
  if (!f) return {};
  const { locale, found } = f;
  return pageMetadata(locale, `${found.lesson.title[locale]} · ${found.unit.title[locale]}`, found.lesson.summary[locale], (l) => lessonPath(l, found, found.lesson));
}

/**
 * One lesson: its MDX prose (content/learn/<unit>/), with the unit's numbers, questions, graphs and laboratory
 * supplied as components, the unit's lessons beside it, and the way to the next one.
 */
export default async function LessonPage({ params }: { params: Params }) {
  const f = await find(params);
  if (!f) notFound();
  const { locale, found } = f;
  const { discipline, course, unit, lesson, index } = found;
  setRequestLocale(locale);
  // The math's fonts arrive with the page instead of after it, so the equations never move (katex-fonts.ts).
  for (const font of KATEX_PRELOAD_FONTS) preload(`${KATEX_FONT_DIR}/${font}`, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  const load = LESSONS[unit.id]?.[lesson.id]?.[locale];
  if (!load) throw new Error(`${unit.id}/${lesson.id}: no ${locale} lesson file`);
  const { default: Content } = await load();

  const t = await getTranslations();
  const decimal = locale === "es" ? "," : ".";
  const values = UNIT_VALUES[unit.id]?.(decimal) ?? { text: {}, numbers: {} };
  const questions = new Map(loadQuestions(unit.id).map((q) => [q.id, renderQuestion(unit.id, q, locale, values)]));
  const components = lessonComponents({
    locale,
    unit,
    values,
    questions,
    finalIds: finalQuestions(unit.id),
    t,
    nextUnits: <NextUnits ids={unit.next} locale={locale} t={t} />,
  });

  const lessons = lessonLinks(locale, found);
  const { previous, next } = neighbors(unit, lesson.id);
  const link = (l: typeof lesson | undefined) => l && { href: lessonPath(locale, found, l), title: l.title[locale] };
  return (
    <Shell locale={locale} switchHref={hrefs.lesson(otherLocale(locale), found, lesson)} width="max-w-6xl">
      <Breadcrumbs
        label={t("learn.breadcrumb")}
        items={[
          { label: t("learn.catalog.eyebrow"), href: hrefs.catalog() },
          { label: discipline.title[locale], href: hrefs.discipline(locale, discipline) },
          { label: course.title[locale], href: hrefs.course(locale, discipline, course) },
          { label: unit.title[locale], href: hrefs.unit(locale, found) },
          { label: t("learn.lessonNumber", { n: index + 1 }) },
        ]}
      />
      <div className="mt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-12">
        <article className="min-w-0 max-w-3xl">
          <details className="mb-6 rounded-2xl border border-border bg-surface px-4 py-3 lg:hidden">
            <summary className="cursor-pointer text-sm font-bold">{t("learn.unitContents", { unit: unit.title[locale] })}</summary>
            <div className="mt-3">
              <UnitLessons unit={unit.id} lessons={lessons} current={lesson.id} />
            </div>
          </details>
          <header>
            <p className="font-mono text-xs tracking-wider text-muted uppercase">
              {t("learn.lessonHeader", { n: index + 1, total: unit.lessons.length, kind: t(`learnUi.nav.kind.${lesson.kind}`), minutes: lesson.minutes })}
            </p>
            <h1 className="mt-2 font-display text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">{lesson.title[locale]}</h1>
            <p className="mt-4 text-lg leading-relaxed">{lesson.summary[locale]}</p>
          </header>
          {/* Keeps the body hidden while its fonts are still loading, at most 2 s, so that it never rewraps (font-hold.ts). */}
          <script dangerouslySetInnerHTML={{ __html: FONT_HOLD_SCRIPT }} />
          <div className="lesson" data-font-hold="">
            <Content components={components} />
          </div>
          <LessonNav unit={unit.id} lesson={lesson.id} previous={link(previous)} next={link(next)} unitHref={unitPath(locale, found)} unitTitle={unit.title[locale]} />
        </article>
        <aside className="hidden lg:block">
          <div className="sticky top-6">
            <p className="mb-3 font-mono text-xs tracking-wider text-muted uppercase">{unit.title[locale]}</p>
            <UnitLessons unit={unit.id} lessons={lessons} current={lesson.id} />
          </div>
        </aside>
      </div>
    </Shell>
  );
}
