import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { billingMode } from "@/lib/billing/mode";

/**
 * The pricing link for static pages' headers, on wider screens (on phones it is in the account menu). Shown when
 * pricing is open to everyone ("preview" or "public"): these pages are built once for everyone, so they cannot
 * show it to the owner alone (ADR-027, ADR-029).
 */
export async function BillingNav() {
  const mode = billingMode(process.env);
  if (mode !== "public" && mode !== "preview") return null;
  const t = await getTranslations("billing");
  return (
    <nav aria-label={t("pricing")} className="hidden items-center gap-4 text-sm sm:flex">
      <Link href="/pricing" className="hover:text-primary">
        {t("pricing")}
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
