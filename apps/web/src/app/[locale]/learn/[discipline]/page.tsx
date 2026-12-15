import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Breadcrumbs, StatusBadge } from "@/components/learn/course";
import { Shell } from "@/components/Shell";
import { Link } from "@/i18n/navigation";
import { courseStatus, disciplineBySlug, hrefs, learnPath, listing, staticParams } from "@/lib/learn/catalog";
import type { Locale } from "@/lib/learn/model";
import { localeOf, otherLocale, pageMetadata } from "@/lib/learn/pages";

type Params = Promise<{ locale: string; discipline: string }>;
export const dynamicParams = false;
export const generateStaticParams = ({ params }: { params: { locale: string } }) => staticParams.disciplines(params.locale as Locale);

async function find(params: Params) {
  const p = await params;
  const locale = localeOf(p.locale);
  const discipline = locale && disciplineBySlug(locale, p.discipline);
  return locale && discipline ? { locale, discipline } : undefined;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const found = await find(params);
  if (!found) return {};
  const { locale, discipline } = found;
  return pageMetadata(locale, discipline.title[locale], discipline.summary[locale], (l) => learnPath(l, { discipline }));
}

/** A discipline's courses, with what each one already has. */
export default async function DisciplinePage({ params }: { params: Params }) {
  const found = await find(params);
  if (!found) notFound();
  const { locale, discipline } = found;
  setRequestLocale(locale);
  const t = await getTranslations();
  return (
    <Shell locale={locale} switchHref={hrefs.discipline(otherLocale(locale), discipline)} width="max-w-6xl">
      <Breadcrumbs label={t("learn.breadcrumb")} items={[{ label: t("learn.catalog.eyebrow"), href: hrefs.catalog() }, { label: discipline.title[locale] }]} />
      <h1 className="mt-4 font-display text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">{discipline.title[locale]}</h1>
      <p className="mt-4 max-w-3xl text-lg leading-relaxed">{discipline.summary[locale]}</p>
      <ul className="mt-10 grid gap-4 md:grid-cols-2">
        {discipline.courses.map((c) => {
          const status = courseStatus(c);
          const units = c.modules.flatMap((m) => m.units.map(listing));
          const ready = units.filter((u) => u.status === "available");
          const content = (
            <>
              <span className="flex items-start justify-between gap-3">
                <span className={`text-lg font-bold ${status === "available" ? "text-ink" : "text-muted"}`}>{c.title[locale]}</span>
                <StatusBadge status={status} t={t} />
              </span>
              <span className="mt-2 block leading-relaxed text-muted">{c.summary[locale]}</span>
              {units.length > 0 && (
                <span className="mt-3 block font-mono text-xs text-muted uppercase">
                  {t("learn.courseCounts", { modules: c.modules.length, units: units.length, ready: ready.length })}
                </span>
              )}
              {ready.length > 0 && (
                <span className="mt-3 flex flex-wrap gap-2">
                  {ready.map((u) => (
                    <span key={u.id} className="rounded-full border border-primary px-3 py-1 text-sm font-bold text-primary">
                      {u.title[locale]}
                    </span>
                  ))}
                </span>
              )}
            </>
          );
          return (
            <li key={c.id}>
              {status === "available" ? (
                <Link href={hrefs.course(locale, discipline, c)} className="block h-full rounded-2xl border border-border bg-surface p-5 hover:border-primary">
                  {content}
                </Link>
              ) : (
                <div className="h-full rounded-2xl border border-dashed border-border p-5">{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </Shell>
  );
}
