import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { StatusBadge } from "@/components/learn/course";
import { ContinueLearning } from "@/components/learn/nav";
import { Shell } from "@/components/Shell";
import { Link } from "@/i18n/navigation";
import { CATALOG, courseStatus, disciplineStatus, hrefs, learnPath, lessonPath, placeOf, UNITS } from "@/lib/learn/catalog";
import { lessonKey } from "@/lib/learn/progress";
import { localeOf, pageMetadata } from "@/lib/learn/pages";

type Params = Promise<{ locale: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const locale = localeOf((await params).locale);
  if (!locale) return {};
  const t = await getTranslations({ locale });
  return pageMetadata(locale, t("learn.catalog.title"), t("learn.catalog.description"), (l) => learnPath(l, {}));
}

/** Every discipline and course: what is available, what comes soon, and what is planned, told apart. */
export default async function CatalogPage({ params }: { params: Params }) {
  const locale = localeOf((await params).locale);
  if (!locale) notFound();
  setRequestLocale(locale);
  const t = await getTranslations();
  const resume = UNITS.flatMap((u) => {
    const place = placeOf(u.id)!;
    return u.lessons.map((l) => ({ key: lessonKey(u.id, l.id), href: lessonPath(locale, place, l), title: l.title[locale], unitTitle: u.title[locale] }));
  });
  return (
    <Shell locale={locale} switchHref={hrefs.catalog()} width="max-w-6xl">
      <p className="font-mono text-xs tracking-wider text-muted uppercase">{t("learn.catalog.eyebrow")}</p>
      <h1 className="mt-2 font-display text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">{t("learn.catalog.title")}</h1>
      <p className="mt-4 max-w-3xl text-lg leading-relaxed">{t("learn.catalog.lead")}</p>
      <p className="mt-3 max-w-3xl leading-relaxed text-muted">{t("learn.catalog.statuses")}</p>
      <ContinueLearning lessons={resume} />
      <p className="mt-6">
        <Link href="/progress" className="font-bold text-primary underline-offset-4 hover:underline">
          {t("learn.catalog.progress")} →
        </Link>
      </p>

      {CATALOG.map((d) => (
        <section key={d.id} aria-labelledby={`d-${d.id}`} className="mt-14">
          <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border pb-3">
            <h2 id={`d-${d.id}`} className="font-display text-2xl font-semibold tracking-tight">
              <Link href={hrefs.discipline(locale, d)} className="hover:text-primary">
                {d.title[locale]}
              </Link>
            </h2>
            <StatusBadge status={disciplineStatus(d)} t={t} />
          </div>
          <p className="mt-3 max-w-3xl leading-relaxed text-muted">{d.summary[locale]}</p>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {d.courses.map((c) => {
              const status = courseStatus(c);
              const body = (
                <>
                  <span className="flex items-start justify-between gap-3">
                    <span className={`font-bold ${status === "available" ? "text-ink" : "text-muted"}`}>{c.title[locale]}</span>
                    <StatusBadge status={status} t={t} />
                  </span>
                  <span className="mt-2 block text-sm leading-relaxed text-muted">{c.summary[locale]}</span>
                </>
              );
              return (
                <li key={c.id}>
                  {status === "available" ? (
                    <Link href={hrefs.course(locale, d, c)} className="block h-full rounded-2xl border border-border bg-surface p-4 hover:border-primary">
                      {body}
                    </Link>
                  ) : (
                    <div className="h-full rounded-2xl border border-dashed border-border p-4">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </Shell>
  );
}
