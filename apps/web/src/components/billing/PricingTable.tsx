"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { Link } from "@/i18n/navigation";
import { FEATURES, formatPrice, type BillingInterval, type PlanId } from "@/lib/billing/plans";
import { CheckoutButton, type CheckoutProps } from "./Checkout";

export interface PricingTableProps {
  prices: { interval: BillingInterval; amountMinor: number; priceId: string | null }[];
  savings: number;
  decimal: "." | ",";
  /** Who is looking: signed out, signed in with this plan, or anyone while subscriptions open soon (preview). */
  viewer: "signed-out" | "preview" | PlanId;
  /** Everything the checkout needs but the price; null when checkout is not configured. */
  checkout: Omit<CheckoutProps, "priceId"> | null;
}

/** Free beside Pro, with a monthly/yearly switch (a radio group, so it works from the keyboard). */
export function PricingTable({ prices, savings, decimal, viewer, checkout }: PricingTableProps) {
  const t = useTranslations("pricing");
  const id = useId();
  const [interval, setPeriod] = useState<BillingInterval>("year");
  const price = prices.find((p) => p.interval === interval)!;

  const features = (plan: PlanId) => (
    <ul className="mt-6 grid gap-3">
      {FEATURES[plan].map((f) => (
        <li key={f.id} className="flex gap-3 leading-relaxed">
          <span aria-hidden="true" className="mt-0.5 text-primary">
            ✓
          </span>
          <span>
            {t(`features.${f.id}`)}
            {f.soon && <span className="ml-2 inline-block rounded-full whitespace-nowrap border border-border px-2 py-0.5 font-mono text-xs text-muted uppercase">{t("soon")}</span>}
          </span>
        </li>
      ))}
    </ul>
  );

  let action;
  if (viewer === "pro") {
    action = (
      <Link href="/account" className="inline-block rounded-full border border-primary px-5 py-2.5 text-center font-bold text-primary">
        {t("cta.manage")}
      </Link>
    );
  } else if (viewer === "preview") {
    action = <p className="font-bold">{t("cta.preview")}</p>;
  } else if (viewer === "signed-out") {
    action = (
      <Link href="/account" className="inline-block rounded-full bg-primary px-5 py-2.5 text-center font-bold text-on-primary hover:opacity-90">
        {t("cta.signIn")}
      </Link>
    );
  } else if (checkout && price.priceId) {
    action = <CheckoutButton {...checkout} priceId={price.priceId} />;
  } else {
    action = <p className="text-sm text-muted">{t("notReady")}</p>;
  }

  return (
    <div>
      <fieldset className="mx-auto flex w-fit rounded-full border border-border p-1">
        <legend className="sr-only">{t("interval")}</legend>
        {(["month", "year"] as const).map((i) => (
          <label key={i} className="cursor-pointer rounded-full px-4 py-1.5 text-sm has-checked:bg-primary has-checked:text-on-primary has-focus-visible:outline-2 has-focus-visible:outline-primary">
            <input type="radio" name={`${id}-interval`} value={i} checked={interval === i} onChange={() => setPeriod(i)} className="sr-only" />
            {t(i)}
            {i === "year" && savings > 0 && <span className="ml-1.5 font-bold">({t("save", { percent: savings })})</span>}
          </label>
        ))}
      </fieldset>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <section aria-labelledby={`${id}-free`} className="flex flex-col rounded-2xl border border-border bg-surface p-6">
          <h2 id={`${id}-free`} className="font-display text-xl font-semibold">
            {t("free.name")}
          </h2>
          <p className="mt-1 text-muted">{t("free.tagline")}</p>
          <p className="mt-6 font-display text-4xl font-semibold">{t("free.price")}</p>
          {features("free")}
          <div className="mt-auto pt-8">
            <Link href="/learn" className="inline-block rounded-full border border-border px-5 py-2.5 font-bold hover:border-primary hover:text-primary">
              {t("cta.free")}
            </Link>
          </div>
        </section>

        <section aria-labelledby={`${id}-pro`} className="flex flex-col rounded-2xl border-2 border-primary bg-surface p-6">
          <h2 id={`${id}-pro`} className="font-display text-xl font-semibold">
            {t("pro.name")}
          </h2>
          <p className="mt-1 text-muted">{t("pro.tagline")}</p>
          <p className="mt-6" aria-live="polite">
            <span className="font-display text-4xl font-semibold">{formatPrice(price.amountMinor, decimal)}</span>{" "}
            <span className="text-muted">{t(interval === "year" ? "perYear" : "perMonth")}</span>
          </p>
          {interval === "year" && <p className="mt-1 text-sm text-muted">{t("yearAsMonth", { price: formatPrice(Math.round(price.amountMinor / 12), decimal) })}</p>}
          {features("pro")}
          <div className="mt-auto pt-8">{viewer === "pro" ? <p className="mb-3 font-bold">{t("cta.current")}</p> : null}{action}</div>
        </section>
      </div>
    </div>
  );
}
