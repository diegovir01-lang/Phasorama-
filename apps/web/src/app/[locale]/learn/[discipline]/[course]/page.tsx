import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Breadcrumbs, CourseIntroduction, LearningObjectives, ModuleList, Prerequisites } from "@/components/learn/course";
import { Shell } from "@/components/Shell";
import { courseBySlug, courseStatus, hrefs, learnPath, staticParams } from "@/lib/learn/catalog";
import type { Locale } from "@/lib/learn/model";
import { localeOf, otherLocale, pageMetadata } from "@/lib/learn/pages";

type Params = Promise<{ locale: string; discipline: string; course: string }>;
export const dynamicParams = false;
export const generateStaticParams = ({ params }: { params: { locale: string } }) => staticParams.courses(params.locale as Locale);

async function find(params: Params) {
  const p = await params;
  const locale = localeOf(p.locale);
  const found = locale && courseBySlug(locale, p.discipline, p.course);
  return locale && found && courseStatus(found.course) === "available" ? { locale, ...found } : undefined;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const found = await find(params);
  if (!found) return {};
  const { locale, discipline, course } = found;
  return pageMetadata(locale, course.title[locale], course.summary[locale], (l) => learnPath(l, { discipline, course }));
}

/** A course: what it is for, what it asks first, and its modules with their units. */
export default async function CoursePage({ params }: { params: Params }) {
  const found = await find(params);
  if (!found) notFound();
  const { locale, discipline, course } = found;
  setRequestLocale(locale);
  const t = await getTranslations();
  return (
    <Shell locale={locale} switchHref={hrefs.course(otherLocale(locale), discipline, course)} width="max-w-4xl">
      <Breadcrumbs
        label={t("learn.breadcrumb")}
        items={[{ label: t("learn.catalog.eyebrow"), href: hrefs.catalog() }, { label: discipline.title[locale], href: hrefs.discipline(locale, discipline) }, { label: course.title[locale] }]}
      />
      <CourseIntroduction eyebrow={discipline.title[locale]} title={course.title[locale]} intro={(course.intro ?? course.summary)[locale]} />
      <LearningObjectives items={course.objectives ?? []} locale={locale} t={t} />
      <Prerequisites concepts={course.prerequisites ?? []} locale={locale} t={t} />
      <ModuleList course={course} locale={locale} t={t} />
    </Shell>
  );
}
