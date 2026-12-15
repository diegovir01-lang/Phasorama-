import { getLocale, getTranslations } from "next-intl/server";
import { billingMode } from "@/lib/billing/mode";
import { AccountMenu } from "./AccountMenu";

/** The account icon for a page header; nothing at all while billing is off (ADR-027). */
export async function AccountSlot() {
  const mode = billingMode(process.env);
  if (mode === "off") return null;
  const [t, locale] = await Promise.all([
    getTranslations("accountMenu"),
    getLocale(),
  ]);
  return (
    <AccountMenu
      mode={mode}
      locale={locale}
      labels={{
        signIn: t("signIn"),
        signInButton: t("signInButton"),
        signInShort: t("signInShort"),
        open: t("open"),
        signedInAs: t("signedInAs"),
        plan: { free: t("plan.free"), pro: t("plan.pro") },
        account: t("account"),
        pricing: t("pricing"),
        signOut: t("signOut"),
      }}
    />
  );
}
