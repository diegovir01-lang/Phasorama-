"use client";

import { useLocale, useTranslations } from "next-intl";
import { useActionState, useEffect, useId, useRef } from "react";
import { joinWaitlist } from "@/app/[locale]/actions";
import { Link } from "@/i18n/navigation";
import { ROLES, type WaitlistState } from "@/lib/waitlist";

const MESSAGE: Partial<Record<WaitlistState["status"], string>> = {
  "invalid-email": "invalidEmail",
  consent: "consentRequired",
  unavailable: "unavailable",
  error: "error",
};

/**
 * The launch waitlist (ADR-023). A server action does the work, so the form also posts without JavaScript.
 * The consent box starts unticked. A hidden field and the time the form was opened catch simple bots.
 */
export function WaitlistForm() {
  const t = useTranslations("waitlist");
  const locale = useLocale();
  const id = useId();
  const [state, action, pending] = useActionState<WaitlistState, FormData>(joinWaitlist, { status: "idle" });
  const started = useRef<HTMLInputElement>(null);
  const source = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (started.current) started.current.value = String(Date.now());
    if (source.current) source.current.value = new URLSearchParams(window.location.search).get("utm_source") ?? "";
  }, []);

  if (state.status === "ok") {
    return (
      <p role="status" className="rounded-2xl border border-primary bg-surface p-6 leading-relaxed">
        {t("ok")}
      </p>
    );
  }
  const message = MESSAGE[state.status];
  return (
    <form action={action} className="grid gap-4 rounded-2xl border border-border bg-surface p-6" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="started" ref={started} defaultValue="" />
      <input type="hidden" name="source" ref={source} defaultValue="" />
      {/* Left empty by people, who never see it; bots that fill every field give themselves away. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={`${id}-company`}>Company</label>
        <input id={`${id}-company`} name="company" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>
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
          className="rounded-lg border border-muted bg-ground px-3 py-2 text-base aria-invalid:border-accent aria-invalid:border-2"
        />
      </div>
      <div className="grid gap-1.5">
        <label htmlFor={`${id}-role`} className="text-sm font-bold">
          {t("role")}
        </label>
        <select id={`${id}-role`} name="role" defaultValue={state.role ?? ""} className="rounded-lg border border-muted bg-ground px-3 py-2 text-base">
          <option value="">{t("roleNone")}</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {t(`roles.${r}`)}
            </option>
          ))}
        </select>
      </div>
      <label className="flex items-start gap-3 text-sm leading-relaxed">
        <input
          type="checkbox"
          name="consent"
          value="yes"
          required
          defaultChecked={state.consent ?? false}
          aria-invalid={state.status === "consent" || undefined}
          className="mt-1 h-4 w-4 shrink-0 accent-primary"
        />
        <span>
          {t.rich("consent", {
            link: (chunks) => (
              <Link href="/privacy" className="font-bold text-primary underline underline-offset-4">
                {chunks}
              </Link>
            ),
          })}
        </span>
      </label>
      <button
        type="submit"
        disabled={pending}
        className="justify-self-start rounded-full bg-primary px-6 py-2.5 font-bold text-on-primary hover:opacity-90 disabled:opacity-60"
      >
        {pending ? t("sending") : t("submit")}
      </button>
      <p id={`${id}-message`} role="alert" className="min-h-[1.5rem] text-sm text-ink">
        {message ? t(message) : ""}
      </p>
    </form>
  );
}
