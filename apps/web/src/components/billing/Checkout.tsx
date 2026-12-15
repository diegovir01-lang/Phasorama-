"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

/** The part of Paddle.js v2 this site uses. */
interface PaddleJs {
  Environment: { set(environment: "sandbox" | "production"): void };
  Initialize(options: { token: string }): void;
  Checkout: {
    open(options: {
      items: { priceId: string; quantity: number }[];
      customer?: { email: string };
      customData?: Record<string, string>;
      settings?: { displayMode?: "overlay"; locale?: string; successUrl?: string; allowLogout?: boolean; theme?: "light" | "dark"; variant?: "one-page" | "multi-page" };
    }): void;
  };
}
declare global {
  interface Window {
    Paddle?: PaddleJs;
  }
}

const PADDLE_JS = "https://cdn.paddle.com/paddle/v2/paddle.js";
let loading: Promise<PaddleJs> | null = null;

/** Loads Paddle.js once, on the first click, in the deployment's environment (ADR-029); production is its default. */
function loadPaddle(token: string, environment: "sandbox" | "live"): Promise<PaddleJs> {
  loading ??= new Promise<PaddleJs>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = PADDLE_JS;
    script.async = true;
    script.onload = () => {
      const paddle = window.Paddle;
      if (!paddle) return reject(new Error("Paddle.js did not load"));
      if (environment === "sandbox") paddle.Environment.set("sandbox");
      paddle.Initialize({ token });
      resolve(paddle);
    };
    script.onerror = () => reject(new Error("Paddle.js did not load"));
    document.head.appendChild(script);
  }).catch((e: unknown) => {
    loading = null;
    throw e;
  });
  return loading;
}

export interface CheckoutProps {
  token: string;
  environment: "sandbox" | "live";
  priceId: string;
  email: string;
  userId: string;
  locale: "en" | "es";
  successUrl: string;
}

/**
 * Opens Paddle's checkout over the page. The account's id travels as custom data, so the webhook knows whose
 * subscription it is; the email is fixed to the account's.
 */
export function CheckoutButton({ token, environment, priceId, email, userId, locale, successUrl }: CheckoutProps) {
  const t = useTranslations("pricing");
  const [state, setState] = useState<"idle" | "opening" | "error">("idle");
  const open = async () => {
    setState("opening");
    try {
      const paddle = await loadPaddle(token, environment);
      paddle.Checkout.open({
        items: [{ priceId, quantity: 1 }],
        customer: { email },
        customData: { user_id: userId },
        settings: { displayMode: "overlay", locale, successUrl, allowLogout: false, theme: "light", variant: "one-page" },
      });
      setState("idle");
    } catch {
      setState("error");
    }
  };
  return (
    <div className="grid gap-2">
      <button
        type="button"
        onClick={open}
        disabled={state === "opening"}
        className="rounded-full bg-primary px-5 py-2.5 font-bold text-on-primary hover:opacity-90 disabled:opacity-60"
      >
        {state === "opening" ? t("cta.opening") : t("cta.subscribe")}
      </button>
      {state === "error" && (
        <p role="alert" className="text-sm">
          {t("checkoutError")}
        </p>
      )}
    </div>
  );
}
