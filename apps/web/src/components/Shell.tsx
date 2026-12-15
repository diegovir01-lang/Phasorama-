import { getTranslations } from "next-intl/server";
import type { ComponentProps, ReactNode } from "react";
import { AccountSlot } from "@/components/billing/AccountSlot";
import { BillingNav } from "@/components/billing/BillingNav";
import { Mark } from "@/components/Mark";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";

/**
 * The frame of every page but the home page: logo home, the courses link, pricing, the language switch (to this
 * same page in the other language), the account, and the footer.
 */
export async function Shell({
  locale,
  switchHref,
  width = "max-w-3xl",
  children,
}: {
  locale: AppLocale;
  switchHref: ComponentProps<typeof Link>["href"];
  width?: string;
  children: ReactNode;
}) {
  const t = await getTranslations();
  const other: AppLocale = locale === "es" ? "en" : "es";
  return (
    <div className={`mx-auto flex min-h-dvh ${width} flex-col px-5 sm:px-8`}>
      <header className="flex items-center justify-between py-6">
        <Link href="/" className="flex items-center gap-2 sm:gap-3 rounded-lg text-primary">
          <Mark className="h-8 w-8 shrink-0 sm:h-9 sm:w-9" />
          <span className="font-display text-lg font-semibold tracking-tight text-ink max-[359px]:sr-only sm:text-xl">Phasorama</span>
        </Link>
        <div className="flex items-center gap-1 min-[400px]:gap-2 sm:gap-5">
        <Link href="/learn" className="px-0.5 text-sm text-ink hover:text-primary min-[400px]:px-1">
          {t("nav.courses")}
        </Link>
        <BillingNav />
        <Link
          href={switchHref}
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
      <main className="flex-1 pb-16">{children}</main>
      <footer className="border-t border-border py-6 text-sm text-muted">{t("footer.rights")}</footer>
    </div>
  );
}
