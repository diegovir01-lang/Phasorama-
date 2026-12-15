import { getTranslations } from "next-intl/server";
import type { ComponentProps, ReactNode } from "react";
import { AccountSlot } from "@/components/billing/AccountSlot";
import { Mark } from "@/components/Mark";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";

/** The frame of the plain pages (pricing, account, legal texts): logo home, language switch, footer. */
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
        <Link href="/" className="flex items-center gap-3 rounded-lg text-primary">
          <Mark className="h-9 w-9" />
          <span className="font-display text-xl font-semibold tracking-tight text-ink">Phasorama</span>
        </Link>
        <div className="flex items-center gap-3 sm:gap-5">
        <Link
          href={switchHref}
          locale={other}
          hrefLang={other}
          aria-label={t("nav.switchLocaleLabel")}
          className="rounded-full border border-border px-4 py-2 text-sm text-ink hover:border-primary hover:text-primary"
        >
          {t("nav.switchLocale")}
        </Link>
        <AccountSlot />
        </div>
      </header>
      <main className="flex-1 pb-16">{children}</main>
      <footer className="border-t border-border py-6 text-sm text-muted">{t("footer.rights")}</footer>
    </div>
  );
}
