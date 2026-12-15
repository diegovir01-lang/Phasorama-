import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Mark } from "@/components/Mark";
import { Portrait } from "@/components/Portrait";
import { SimPlayer } from "@/components/sim/SimPlayer";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { AccountSlot } from "@/components/billing/AccountSlot";
import { BillingNav } from "@/components/billing/BillingNav";
import { Proof } from "@/components/home/Proof";
import { AccessTag } from "@/components/learn/course";
import { homeProof } from "@/content/home-proof";
import { billingMode } from "@/lib/billing/mode";
import { hrefs, labLesson, placeOf, UNITS } from "@/lib/learn/catalog";
import { billingLegalLive, legalLive } from "@/lib/legal";

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations();
  const other = locale === "es" ? "en" : "es";
  // Accounts open to everyone (ADR-029); the main way in is a free unit, with no account at all (ADR-032).
  const mode = billingMode(process.env);
  const open = mode === "preview" || mode === "public";
  const first = UNITS.find((u) => u.access === "free")!;
  const firstPlace = placeOf(first.id)!;
  const pendulumPlace = placeOf("simple-pendulum")!;
  const pendulumLab = labLesson(pendulumPlace.unit)!;
  const decimal = locale === "es" ? "," : ".";

  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-5 sm:px-8">
      <header className="flex items-center justify-between py-6">
        <span className="flex items-center gap-2 sm:gap-3 text-primary">
          <Mark className="h-8 w-8 shrink-0 sm:h-9 sm:w-9" />
          <span className="font-display text-lg font-semibold tracking-tight text-ink max-[359px]:sr-only sm:text-xl">Phasorama</span>
        </span>
        <div className="flex items-center gap-1 min-[400px]:gap-2 sm:gap-5">
          <Link href="/learn" className="px-0.5 text-sm text-ink hover:text-primary min-[400px]:px-1">
            {t("nav.courses")}
          </Link>
          <BillingNav />
          <Link
            href="/"
            locale={other}
            hrefLang={other}
            aria-label={t("nav.switchLocaleLabel")}
            className="rounded-full border border-border px-3 py-2 sm:px-4 text-sm text-ink hover:border-primary hover:text-primary"
          >
            <span className="sm:hidden">{t("nav.switchLocaleShort")}</span>
          <span className="hidden sm:inline">{t("nav.switchLocale")}</span>
          </Link>
          <AccountSlot />
        </div>
      </header>

      <main className="flex-1">
        <section className="grid items-center gap-10 py-10 md:grid-cols-[1.1fr_1fr] md:py-16">
          <div>
            <p className="max-w-xl font-semibold text-accent">{t("hero.audience")}</p>
            <h1 className="mt-4 font-display text-4xl max-[359px]:text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">
              {t("hero.title")}
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink">{t("hero.lead")}</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href={hrefs.lesson(locale, firstPlace, first.lessons[0]!)} className="rounded-full bg-primary px-6 py-3 font-bold text-on-primary hover:opacity-90">
                {t("hero.start")} <span aria-hidden="true">→</span>
              </Link>
              {open && (
                <Link href="/account" className="rounded-full border border-border px-6 py-3 font-bold text-ink hover:border-primary hover:text-primary">
                  {t("hero.account")}
                </Link>
              )}
            </div>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted">
              {t("hero.noAccount")}
              {open && (
                <>
                  {" "}
                  <Link href="/pricing" className="font-bold text-primary underline-offset-4 hover:underline">
                    {t("hero.pricing")}
                  </Link>
                </>
              )}
            </p>
          </div>
          <figure className="m-0 mx-auto w-full max-w-sm md:max-w-md">
            <SimPlayer simId="van-der-pol" preset="portrait" autoplay speed={2}>
              <Portrait label={t("portrait.label")} />
            </SimPlayer>
            <figcaption className="mt-3 text-sm text-muted">{t("portrait.caption")}</figcaption>
          </figure>
        </section>

        <Proof proof={homeProof()} decimal={decimal} labHref={hrefs.lesson(locale, pendulumPlace, pendulumLab)} t={t} />

        <section aria-labelledby="learn" className="border-t border-border py-12">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="learn" className="font-display text-2xl font-semibold tracking-tight">
              {t("home.learn.heading")}
            </h2>
            <Link href="/learn" className="font-bold text-primary underline-offset-4 hover:underline">
              {t("home.learn.all")} <span aria-hidden="true">→</span>
            </Link>
          </div>
          <p className="mt-3 max-w-3xl leading-relaxed text-muted">{t("home.learn.lead")}</p>
          <ul className="mt-6 grid gap-4 md:grid-cols-3">
            {UNITS.map((unit) => {
              const place = placeOf(unit.id)!;
              return (
                <li key={unit.id}>
                  <Link href={hrefs.unit(locale, place)} className="flex h-full flex-col rounded-2xl border border-border bg-surface p-6 hover:border-primary">
                    <span className="font-mono text-xs tracking-wider text-muted uppercase">
                      {place.discipline.title[locale]} · {place.course.title[locale]}
                    </span>
                    <span className="mt-2 text-lg font-bold">{unit.title[locale]}</span>
                    <span className="mt-2">
                      <AccessTag access={unit.access} t={t} />
                    </span>
                    <span className="mt-2 leading-relaxed text-muted">{unit.summary[locale]}</span>
                    <span className="mt-auto pt-4 font-mono text-xs text-muted uppercase">
                      {t("learn.unitMeta", { lessons: unit.lessons.length, minutes: unit.lessons.reduce((a, l) => a + l.minutes, 0) })}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </main>

      <footer className="flex flex-wrap justify-between gap-4 border-t border-border py-6 text-sm text-muted">
        <span>{t("footer.rights")}</span>
        <span className="flex flex-wrap gap-4">
          {billingLegalLive(process.env.VERCEL_ENV) && (
            <>
              <Link href="/terms" className="hover:text-primary">
                {t("footer.terms")}
              </Link>
              <Link href="/refunds" className="hover:text-primary">
                {t("footer.refunds")}
              </Link>
            </>
          )}
          {legalLive(process.env.VERCEL_ENV) && (
            <Link href="/privacy" className="hover:text-primary">
              {t("privacy.link")}
            </Link>
          )}
        </span>
      </footer>
    </div>
  );
}
