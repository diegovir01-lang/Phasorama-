import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { AccessTag, StatusBadge } from "@/components/learn/course";
import { ContinueLearning, UnitMeter } from "@/components/learn/nav";
import { Shell } from "@/components/Shell";
import { Link } from "@/i18n/navigation";
import { allListings, CATALOG, courseStatus, disciplineStatus, hrefs, learnPath, lessonPath, placeOf, UNITS } from "@/lib/learn/catalog";
import { lessonKey } from "@/lib/learn/progress";
import { localeOf, pageMetadata } from "@/lib/learn/pages";

type Params = Promise<{ locale: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const locale = localeOf((await params).locale);
  if (!locale) return {};
  const t = await getTranslations({ locale });
  return pageMetadata(locale, t("learn.catalog.title"), t("learn.catalog.description"), (l) => learnPath(l, {}));
}

/**
 * The catalog (ADR-032): first the units you can take now, then the ones being built, and only then, folded
 * away, the full map of disciplines and courses with everything planned.
 */
export default async function CatalogPage({ params }: { params: Params }) {
  const locale = localeOf((await params).locale);
  if (!locale) notFound();
  setRequestLocale(locale);
  const t = await getTranslations();
  const resume = UNITS.flatMap((u) => {
    const place = placeOf(u.id)!;
    return u.lessons.map((l) => ({ key: lessonKey(u.id, l.id), href: lessonPath(locale, place, l), title: l.title[locale], unitTitle: u.title[locale] }));
  });
  const soon = allListings().filter((l) => l.listing.status === "soon");
  // The map's legend names only the statuses something on the map has: no "coming soon" line when nothing is.
  const present = new Set(allListings().map((l) => l.listing.status));
  const legend = (["available", "soon", "planned"] as const).filter((s) => present.has(s));
  const courses = CATALOG.reduce((n, d) => n + d.courses.length, 0);
  return (
    <Shell locale={locale} switchHref={hrefs.catalog()} width="max-w-6xl">
      <p className="font-mono text-xs tracking-wider text-muted uppercase">{t("learn.catalog.eyebrow")}</p>
      <h1 className="mt-2 font-display text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">{t("learn.catalog.title")}</h1>
      <p className="mt-4 max-w-3xl text-lg leading-relaxed">{t("learn.catalog.lead")}</p>
      <ContinueLearning lessons={resume} />
      <p className="mt-6">
        <Link href="/progress" className="font-bold text-primary underline-offset-4 hover:underline">
          {t("learn.catalog.progress")} →
        </Link>
      </p>

      <section aria-labelledby="available" className="mt-12">
        <h2 id="available" className="font-display text-2xl font-semibold tracking-tight">
          {t("learn.catalog.available")}
        </h2>
        <p className="mt-2 max-w-3xl leading-relaxed text-muted">{t("learn.catalog.availableLead")}</p>
        <ul className="mt-6 grid gap-4 md:grid-cols-3">
          {UNITS.map((unit) => {
            const place = placeOf(unit.id)!;
            return (
              <li key={unit.id}>
                <Link href={hrefs.unit(locale, place)} className="flex h-full flex-col rounded-2xl border border-border bg-surface p-5 hover:border-primary">
                  <span className="font-mono text-xs tracking-wider text-muted uppercase">
                    {place.discipline.title[locale]} · {place.course.title[locale]}
                  </span>
                  <span className="mt-2 text-lg font-bold text-ink">{unit.title[locale]}</span>
                  <span className="mt-2">
                    <AccessTag access={unit.access} t={t} />
                  </span>
                  <span className="mt-2 text-sm leading-relaxed text-muted">{unit.summary[locale]}</span>
                  <span className="mt-auto pt-3 font-mono text-xs text-muted uppercase">
                    {t("learn.unitMeta", { lessons: unit.lessons.length, minutes: unit.lessons.reduce((n, l) => n + l.minutes, 0) })}
                  </span>
                  <UnitMeter unit={unit.id} lessons={unit.lessons.map((l) => l.id)} />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {soon.length > 0 && (
        <section aria-labelledby="soon" className="mt-12">
          <h2 id="soon" className="font-display text-2xl font-semibold tracking-tight">
            {t("learn.catalog.soon")}
          </h2>
          <p className="mt-2 max-w-3xl leading-relaxed text-muted">{t("learn.catalog.soonLead")}</p>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {soon.map(({ discipline, course, listing }) => (
              <li key={listing.id} className="h-full rounded-2xl border border-dashed border-accent/50 p-4">
                <span className="block font-mono text-xs tracking-wider text-muted uppercase">
                  {discipline.title[locale]} · {course.title[locale]}
                </span>
                <span className="mt-2 block font-bold text-ink">{listing.title[locale]}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="map" className="mt-14 border-t border-border pt-10">
        <h2 id="map" className="font-display text-2xl font-semibold tracking-tight">
          {t("learn.catalog.map")}
        </h2>
        <p className="mt-2 max-w-3xl leading-relaxed text-muted">{t("learn.catalog.mapLead")}</p>
        <details className="group mt-6 rounded-2xl border border-border bg-surface">
          <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl px-5 py-4 font-bold text-ink hover:text-primary [&::-webkit-details-marker]:hidden">
            <span aria-hidden="true" className="inline-block text-primary motion-safe:transition-transform group-open:rotate-90">
              ▸
            </span>
            {t("learn.catalog.mapSummary", { disciplines: CATALOG.length, courses })}
          </summary>
          <div className="border-t border-border px-5 pb-8">
            <p className="mt-5 max-w-3xl leading-relaxed text-muted">{legend.map((s) => t(`learn.catalog.statusLegend.${s}`)).join(" ")}</p>
            {CATALOG.map((d) => (
              <section key={d.id} aria-labelledby={`d-${d.id}`} className="mt-10">
                <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border pb-3">
                  <h3 id={`d-${d.id}`} className="font-display text-xl font-semibold tracking-tight">
                    <Link href={hrefs.discipline(locale, d)} className="hover:text-primary">
                      {d.title[locale]}
                    </Link>
                  </h3>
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
          </div>
        </details>
      </section>
    </Shell>
  );
}
