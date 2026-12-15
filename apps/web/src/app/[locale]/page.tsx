import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Mark } from "@/components/Mark";
import { Portrait } from "@/components/Portrait";
import { SimPlayer } from "@/components/sim/SimPlayer";
import { registry } from "@phasorama/sims";
import { SIM_PAGES } from "@/content/sim-pages";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { AccountSlot } from "@/components/billing/AccountSlot";
import { BillingNav, ProTag } from "@/components/billing/BillingNav";
import { billingMode } from "@/lib/billing/mode";
import { isProSim } from "@/lib/billing/plans";
import { billingLegalLive, legalLive } from "@/lib/legal";

const LABS = ["dynamics", "physics", "math"] as const;

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations();
  const other = locale === "es" ? "en" : "es";
  // Accounts open to everyone (ADR-029): the invitation to create one replaces the old waitlist.
  const mode = billingMode(process.env);
  const open = mode === "preview" || mode === "public";

  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-5 sm:px-8">
      <header className="flex items-center justify-between py-6">
        <span className="flex items-center gap-2 sm:gap-3 text-primary">
          <Mark className="h-8 w-8 shrink-0 sm:h-9 sm:w-9" />
          <span className="font-display text-lg font-semibold tracking-tight text-ink max-[359px]:sr-only sm:text-xl">Phasorama</span>
        </span>
        <div className="flex items-center gap-2 sm:gap-5">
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
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 font-mono text-xs uppercase tracking-wider text-muted">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-accent" />
              {t("hero.status")}
            </p>
            <h1 className="font-display text-4xl max-[359px]:text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">
              {t("hero.title")}
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink">{t("hero.lead")}</p>
            <p className="mt-4 max-w-xl leading-relaxed text-muted">{t("hero.soon")}</p>
          </div>
          <figure className="m-0 mx-auto w-full max-w-sm md:max-w-md">
            <SimPlayer simId="van-der-pol" preset="portrait" autoplay speed={2}>
              <Portrait label={t("portrait.label")} />
            </SimPlayer>
            <figcaption className="mt-3 text-sm text-muted">{t("portrait.caption")}</figcaption>
          </figure>
        </section>

        {open && (
          <section aria-labelledby="join" className="grid items-center gap-6 border-t border-border py-12 md:grid-cols-[1.1fr_1fr]">
            <div>
              <h2 id="join" className="font-display text-2xl font-semibold tracking-tight">
                {t("join.heading")}
              </h2>
              <p className="mt-4 max-w-md leading-relaxed text-muted">{t("join.lead")}</p>
            </div>
            <div className="flex flex-wrap gap-3 md:justify-end">
              <Link href="/account" className="rounded-full bg-primary px-6 py-3 font-bold text-on-primary hover:opacity-90">
                {t("join.account")}
              </Link>
              <Link href="/pricing" className="rounded-full border border-border px-6 py-3 font-bold text-ink hover:border-primary hover:text-primary">
                {t("join.pricing")}
              </Link>
            </div>
          </section>
        )}

        <section aria-labelledby="labs" className="border-t border-border py-12">
          <h2 id="labs" className="font-display text-2xl font-semibold tracking-tight">
            {t("labs.heading")}
          </h2>
          <ul className="mt-6 grid gap-4 md:grid-cols-3">
            {LABS.map((lab) => (
              <li key={lab} className="flex flex-col rounded-2xl border border-border bg-surface p-6">
                <h3 className="text-lg font-bold">{t(`labs.${lab}.title`)}</h3>
                <p className="mt-2 leading-relaxed text-muted">{t(`labs.${lab}.body`)}</p>
                {SIM_PAGES.filter((p) => p.lab === lab).map((p) => (
                  <Link
                    key={p.simId}
                    href={{ pathname: "/simulations/[slug]", params: { slug: registry[p.simId].meta.slug[locale] } }}
                    className="mt-4 inline-flex items-center gap-2 self-start font-bold text-primary underline-offset-4 hover:underline"
                  >
                    {t(`sims.${p.simId}.title`)}
                    <ProTag pro={isProSim(p.simId)} />
                    <span aria-hidden="true">→</span>
                  </Link>
                ))}
              </li>
            ))}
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
