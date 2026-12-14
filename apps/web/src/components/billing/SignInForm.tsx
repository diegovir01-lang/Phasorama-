"use client";

import { useLocale, useTranslations } from "next-intl";
import { useActionState, useId } from "react";
import { sendSignInLink } from "@/app/[locale]/account/actions";
import { Link } from "@/i18n/navigation";
import type { SignInState } from "@/lib/billing/account";

const MESSAGE: Partial<Record<SignInState["status"], string>> = {
  "invalid-email": "invalidEmail",
  consent: "consentRequired",
  unavailable: "unavailable",
  rate: "rate",
  error: "error",
};

/** Sign in or sign up with an emailed link (ADR-027). Posts without JavaScript too; the box starts unticked. */
export function SignInForm({ failed }: { failed: boolean }) {
  const t = useTranslations("account.signIn");
  const locale = useLocale();
  const id = useId();
  const [state, action, pending] = useActionState<SignInState, FormData>(sendSignInLink, { status: "idle" });

  if (state.status === "sent") {
    return (
      <p role="status" className="rounded-2xl border border-primary bg-surface p-6 leading-relaxed">
        {t("sent")}
      </p>
    );
  }
  const message = MESSAGE[state.status] ?? (failed && state.status === "idle" ? "failed" : undefined);
  return (
    <form action={action} className="grid gap-4 rounded-2xl border border-border bg-surface p-6" noValidate>
      <div>
        <h2 className="text-lg font-bold">{t("heading")}</h2>
        <p className="mt-1 text-muted">{t("lead")}</p>
      </div>
      <input type="hidden" name="locale" value={locale} />
      <div className="grid gap-1.5">
        <label htmlFor={`${id}-email`} className="text-sm font-bold">
          {t("email")}
        </label>
        <input
          id={`${id}-email`}
          name="email"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          maxLength={254}
          defaultValue={state.email ?? ""}
          aria-invalid={state.status === "invalid-email" || undefined}
          aria-describedby={message ? `${id}-message` : undefined}
          className="rounded-lg border border-muted bg-ground px-3 py-2 text-base aria-invalid:border-2 aria-invalid:border-accent"
        />
      </div>
      <label className="flex items-start gap-3 text-sm leading-relaxed">
        <input type="checkbox" name="consent" value="yes" defaultChecked={state.consent ?? false} className="mt-1 h-4 w-4 shrink-0 accent-primary" aria-invalid={state.status === "consent" || undefined} />
        <span>
          {t.rich("consent", {
            terms: (chunks) => (
              <Link href="/terms" className="font-bold text-primary underline underline-offset-2">
                {chunks}
              </Link>
            ),
            privacy: (chunks) => (
              <Link href="/privacy" className="font-bold text-primary underline underline-offset-2">
                {chunks}
              </Link>
            ),
          })}
        </span>
      </label>
      {message && (
        <p id={`${id}-message`} role="alert" className="text-sm font-bold">
          {t(message)}
        </p>
      )}
      <button type="submit" disabled={pending} className="justify-self-start rounded-full bg-primary px-5 py-2.5 font-bold text-on-primary hover:opacity-90 disabled:opacity-60">
        {pending ? t("sending") : t("submit")}
      </button>
    </form>
  );
}
