import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { billingMode } from "@/lib/billing/mode";

/**
 * Pricing and account links for static pages' headers. Shown only when billing is public: these pages are
 * built once for everyone, so they cannot show it to the owner alone (ADR-027).
 */
export async function BillingNav() {
  if (billingMode(process.env) !== "public") return null;
  const t = await getTranslations("billing");
  return (
    <nav aria-label={t("account")} className="flex items-center gap-4 text-sm">
      <Link href="/pricing" className="hover:text-primary">
        {t("pricing")}
      </Link>
      <Link href="/account" className="hover:text-primary">
        {t("account")}
      </Link>
    </nav>
  );
}

/** A "Pro" tag beside a Pro simulation's link, while billing is public. */
export async function ProTag({ pro }: { pro: boolean }) {
  if (!pro || billingMode(process.env) !== "public") return null;
  const t = await getTranslations("billing");
  return <span className="rounded-full border border-primary px-2 py-0.5 font-mono text-xs text-primary uppercase">{t("pro")}</span>;
}
