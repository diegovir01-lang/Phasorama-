import type { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { findListing, hrefs, placeOf, type UnitListing } from "@/lib/learn/catalog";
import type { CourseDef, Locale, Localized, Status } from "@/lib/learn/model";
import { moduleStatus } from "@/lib/learn/catalog";
import { UnitMeter } from "./nav";

type T = Awaited<ReturnType<typeof getTranslations>>;

/**
 * The course and unit pages' building blocks (ADR-030): server components over catalog data, so a course page
 * is data plus these, never hand-written markup.
 */

export function Breadcrumbs({ items, label }: { items: readonly { label: string; href?: Parameters<typeof Link>[0]["href"] }[]; label: string }) {
  return (
    <nav aria-label={label}>
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs tracking-wider text-muted uppercase">
        {items.map((item, i) => (
          <li key={i} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden="true">/</span>}
            {item.href ? (
              <Link href={item.href} className="hover:text-primary">
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="text-ink">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Available, soon or planned: written out, never a color alone. */
export function StatusBadge({ status, t }: { status: Status; t: T }) {
  const style = status === "available" ? "border-primary text-primary" : status === "soon" ? "border-accent text-accent" : "border-border text-muted";
  return <span className={`inline-block rounded-full border px-2 py-0.5 font-mono text-xs whitespace-nowrap uppercase ${style}`}>{t(`learn.status.${status}`)}</span>;
}

/**
 * Free or Pro, on every unit (ADR-032): written out, and Pro filled, so it never rests on color alone. A Pro
 * unit also says that its first lesson is open to everyone. It describes the plan the unit belongs to, as the
 * pricing page does; whether the gate is enforced yet is the billing mode's business (ADR-029).
 */
export function AccessTag({ access, t }: { access: "free" | "pro"; t: T }) {
  const tag = "inline-block rounded-full border px-2 py-0.5 font-mono text-xs whitespace-nowrap uppercase";
  if (access === "free") return <span className={`${tag} border-ink text-ink`}>{t("learn.access.free")}</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className={`${tag} border-primary bg-primary text-on-primary`}>{t("learn.access.pro")}</span>
      <span className="font-mono text-xs whitespace-nowrap text-muted uppercase">{t("learn.access.preview")}</span>
    </span>
  );
}

export function CourseIntroduction({ eyebrow, title, intro, children, aside }: { eyebrow: string; title: string; intro: string; children?: ReactNode; aside?: ReactNode }) {
  const text = (
    <>
      <p className="font-mono text-xs tracking-wider text-muted uppercase">{eyebrow}</p>
      <h1 className="mt-2 font-display text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">{title}</h1>
      <p className="mt-4 max-w-3xl text-lg leading-relaxed">{intro}</p>
      {children}
    </>
  );
  // A unit's cover sits beside the introduction on wide screens and after it on narrow ones.
  if (!aside) return <header className="mt-4">{text}</header>;
  return (
    <header className="mt-4 md:grid md:grid-cols-[minmax(0,1fr)_19rem] md:items-start md:gap-10">
      <div>{text}</div>
      <div className="mt-8 md:mt-6">{aside}</div>
    </header>
  );
}

export function LearningObjectives({ items, locale, t }: { items: readonly Localized[]; locale: Locale; t: T }) {
  if (!items.length) return null;
  return (
    <section className="mt-10">
      <h2 className="font-display text-xl font-semibold tracking-tight">{t("learn.objectives")}</h2>
      <ul className="mt-3 grid gap-2">
        {items.map((o, i) => (
          <li key={i} className="flex gap-3 leading-relaxed">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
            {o[locale]}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What to know first: units of the catalog (linked when they have pages) and concepts recapped in the lessons. */
export function Prerequisites({ units = [], concepts, locale, t }: { units?: readonly string[]; concepts: readonly Localized[]; locale: Locale; t: T }) {
  if (!units.length && !concepts.length) return null;
  return (
    <section className="mt-10">
      <h2 className="font-display text-xl font-semibold tracking-tight">{t("learn.prerequisites")}</h2>
      {units.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {units.map((id) => (
            <li key={id}>
              <UnitChip id={id} locale={locale} t={t} />
            </li>
          ))}
        </ul>
      )}
      {concepts.length > 0 && (
        <ul className="mt-3 grid gap-2">
          {concepts.map((c, i) => (
            <li key={i} className="flex gap-3 leading-relaxed text-ink">
              <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-muted" />
              {c[locale]}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** A unit by id: a link when it has pages, its name and status otherwise. */
export function UnitChip({ id, locale, t }: { id: string; locale: Locale; t: T }) {
  const listing = findListing(id);
  if (!listing) throw new Error(`No unit "${id}" in the catalog`);
  const place = listing.def ? placeOf(id) : undefined;
  if (place)
    return (
      <Link href={hrefs.unit(locale, place)} className="inline-flex items-center gap-2 rounded-full border border-primary px-3 py-1.5 text-sm font-bold text-primary hover:bg-primary hover:text-on-primary">
        {listing.title[locale]} →
      </Link>
    );
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-sm text-muted">
      {listing.title[locale]}
      <StatusBadge status={listing.status} t={t} />
    </span>
  );
}

/** A course's modules, each with its units: available ones linked with the reader's progress, the rest labeled. */
export function ModuleList({ course, locale, t }: { course: CourseDef; locale: Locale; t: T }) {
  return (
    <section className="mt-12">
      <h2 className="font-display text-2xl font-semibold tracking-tight">{t("learn.modules")}</h2>
      <ol className="mt-6 grid gap-6">
        {course.modules.map((m, i) => (
          <li key={m.id} id={m.id} className="scroll-mt-6 rounded-2xl border border-border p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg font-bold">
                <span className="mr-2 font-mono text-sm text-muted">{t("learn.moduleNumber", { n: i + 1 })}</span>
                {m.title[locale]}
              </h3>
              <StatusBadge status={moduleStatus(m)} t={t} />
            </div>
            {m.summary && <p className="mt-2 leading-relaxed text-muted">{m.summary[locale]}</p>}
            <ul className="mt-4 grid gap-2">
              {m.units.map((entry) => (
                <UnitRow key={"unit" in entry ? entry.unit : entry.id} listing={findListing("unit" in entry ? entry.unit : entry.id)!} locale={locale} t={t} />
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}

function UnitRow({ listing, locale, t }: { listing: UnitListing; locale: Locale; t: T }) {
  const place = listing.def ? placeOf(listing.id) : undefined;
  if (!place || !listing.def)
    return (
      <li className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-muted">
        <span>{listing.title[locale]}</span>
        <StatusBadge status={listing.status} t={t} />
      </li>
    );
  const unit = listing.def;
  return (
    <li>
      <Link href={hrefs.unit(locale, place)} className="block rounded-xl border border-border bg-surface px-4 py-3 hover:border-primary">
        <span className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-ink">{unit.title[locale]}</span>
            <AccessTag access={unit.access} t={t} />
          </span>
          <span className="font-mono text-xs text-muted uppercase">{t("learn.lessonCount", { n: unit.lessons.length })}</span>
        </span>
        <span className="mt-1 block text-sm leading-relaxed text-muted">{unit.summary[locale]}</span>
        <UnitMeter unit={unit.id} lessons={unit.lessons.map((l) => l.id)} />
      </Link>
    </li>
  );
}

/** "Where to go next": the unit's recommendations, in order. */
export function NextUnits({ ids, locale, t }: { ids: readonly string[]; locale: Locale; t: T }) {
  if (!ids.length) return null;
  return (
    <section className="mt-10">
      <h2 className="font-display text-xl font-semibold tracking-tight">{t("learn.next")}</h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {ids.map((id) => (
          <li key={id}>
            <UnitChip id={id} locale={locale} t={t} />
          </li>
        ))}
      </ul>
    </section>
  );
}
