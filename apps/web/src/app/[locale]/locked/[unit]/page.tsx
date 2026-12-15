import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Shell } from "@/components/Shell";
import { Link } from "@/i18n/navigation";
import { hrefs, lessonIsFree, placeOf, UNITS } from "@/lib/learn/catalog";
import { localeOf, otherLocale } from "@/lib/learn/pages";

type Params = Promise<{ locale: string; unit: string }>;
export const dynamicParams = false;

export function generateStaticParams() {
  return UNITS.filter((u) => u.access === "pro").map((u) => ({ unit: u.id }));
}

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * What a visitor without Pro sees at a Pro lesson's address (ADR-027, ADR-030). The proxy serves it in place of
 * the lesson; it is never linked, and the address in the browser stays the lesson's. The unit's page and its
 * preview lessons stay open, and this page points to them.
 */
export default async function LockedPage({ params }: { params: Params }) {
  const p = await params;
  const locale = localeOf(p.locale);
  const unit = UNITS.find((u) => u.id === p.unit && u.access === "pro");
  const place = unit && placeOf(unit.id);
  if (!locale || !place) notFound();
  setRequestLocale(locale);
  const t = await getTranslations();
  const previews = place.unit.lessons.filter((l) => lessonIsFree(place.unit, l));
  const free = UNITS.filter((u) => u.access === "free").map((u) => placeOf(u.id)!);
  return (
    <Shell locale={locale} switchHref={hrefs.unit(otherLocale(locale), place)}>
      <p className="font-mono text-xs tracking-wider text-muted uppercase">{place.course.title[locale]}</p>
      <h1 className="mt-3 font-display text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">{t("locked.title", { unit: place.unit.title[locale] })}</h1>
      <p className="mt-4 text-lg leading-relaxed">{place.unit.summary[locale]}</p>
      <p className="mt-4 leading-relaxed">{t("locked.lead")}</p>
      <div className="mt-8 flex flex-wrap gap-4">
        <Link href="/pricing" className="rounded-full bg-primary px-5 py-2.5 font-bold text-on-primary hover:opacity-90">
          {t("locked.pricing")}
        </Link>
        <Link href="/account" className="rounded-full border border-primary px-5 py-2.5 font-bold text-primary">
          {t("locked.signIn")}
        </Link>
      </div>
      {previews.length > 0 && (
        <>
          <h2 className="mt-12 text-sm font-bold tracking-wider text-muted uppercase">{t("locked.preview")}</h2>
          <ul className="mt-3 grid gap-2">
            {previews.map((l) => (
              <li key={l.id}>
                <Link href={hrefs.lesson(locale, place, l)} className="font-bold text-primary underline-offset-4 hover:underline">
                  {l.title[locale]} →
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      <h2 className="mt-12 text-sm font-bold tracking-wider text-muted uppercase">{t("locked.free")}</h2>
      <ul className="mt-3 grid gap-2">
        {free.map((f) => (
          <li key={f.unit.id}>
            <Link href={hrefs.unit(locale, f)} className="font-bold text-primary underline-offset-4 hover:underline">
              {f.unit.title[locale]} →
            </Link>
          </li>
        ))}
      </ul>
    </Shell>
  );
}
