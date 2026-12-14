import { getTranslations } from "next-intl/server";
import { PADDLE_ENVIRONMENT } from "@/lib/billing/mode";

/** Says plainly that payments are a test while Paddle runs in its sandbox (ADR-027). */
export async function SandboxNote() {
  if (PADDLE_ENVIRONMENT !== "sandbox") return null;
  const t = await getTranslations("billing");
  return <p className="mb-6 rounded-xl border border-accent p-3 text-sm font-bold">{t("sandbox")}</p>;
}
