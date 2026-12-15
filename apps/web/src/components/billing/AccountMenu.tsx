"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { signOut } from "@/app/[locale]/account/actions";
import { Link } from "@/i18n/navigation";
import type { BillingMode } from "@/lib/billing/mode";
import { menuStart, type Me } from "@/lib/billing/menu";

export interface AccountMenuLabels {
  signIn: string;
  signInButton: string;
  signInShort: string;
  open: string;
  signedInAs: string;
  plan: { free: string; pro: string };
  account: string;
  pricing: string;
  signOut: string;
}

type View =
  | { kind: "none" }
  | { kind: "signin" }
  | {
      kind: "user";
      initial: string;
      email: string | null;
      plan: "free" | "pro";
    };

const ring =
  "rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/**
 * The account icon at the top right of every page (ADR-027). The pages are static, so the icon finds out who is
 * signed in from the browser: it asks /api/me only when there may be a session, and shows nothing while billing is
 * off, or while it is the owner's alone and this is not the owner's browser.
 */
export function AccountMenu({
  mode,
  locale,
  labels,
}: {
  mode: BillingMode;
  locale: string;
  labels: AccountMenuLabels;
}) {
  // Read once the page is in the browser; the server, which builds these pages for everyone, sees "none".
  const start = useSyncExternalStore(noSubscription, () => menuStart(mode, document.cookie), () => "none" as const);
  const [asked, setAsked] = useState<View>({ kind: "none" });
  const [open, setOpen] = useState(false);
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (start !== "ask") return;
    let live = true;
    fetch("/api/me", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? (r.json() as Promise<Me>) : null))
      .then((me) => {
        if (!live || !me?.visible) return;
        setAsked(me.signedIn ? { kind: "user", initial: me.initial, email: me.email, plan: me.plan } : { kind: "signin" });
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [start]);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  const view: View = start === "signin" ? { kind: "signin" } : start === "ask" ? asked : { kind: "none" };
  if (view.kind === "none") return null;

  if (view.kind === "signin") {
    return (
      <Link
        href="/account"
        title={labels.signIn}
        className={`flex h-10 shrink-0 items-center gap-1.5 bg-primary px-2.5 text-sm font-bold whitespace-nowrap text-on-primary hover:opacity-90 min-[400px]:px-3 sm:px-4 ${ring}`}
      >
        {/* Below 400 px the label alone, so the header fits a phone in every language. */}
        <span className="flex max-[399px]:hidden">
          <PersonIcon />
        </span>
        <span className="sm:hidden">{labels.signInShort}</span>
        <span className="hidden sm:inline">{labels.signInButton}</span>
      </Link>
    );
  }

  const item = `block rounded-lg px-3 py-2 hover:bg-surface ${ring}`;
  return (
    <div ref={box} className="relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={labels.open}
        title={labels.open}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-10 w-10 shrink-0 items-center justify-center bg-primary font-display text-lg font-semibold text-on-primary hover:opacity-90 ${ring}`}
      >
        <span aria-hidden="true">{view.initial}</span>
      </button>
      {open && (
        <div
          id={id}
          className="absolute right-0 z-20 mt-2 w-64 rounded-2xl border border-border bg-ground p-2 text-sm shadow-lg"
        >
          <div className="px-3 pt-2 pb-3">
            <p className="text-muted">{labels.signedInAs}</p>
            <p className="truncate font-bold" title={view.email ?? undefined}>
              {view.email}
            </p>
            <p className="mt-2 inline-block rounded-full border border-primary px-2 py-0.5 font-mono text-xs text-primary uppercase">
              {labels.plan[view.plan]}
            </p>
          </div>
          <ul className="border-t border-border pt-2">
            <li>
              <Link
                href="/account"
                className={item}
                onClick={() => setOpen(false)}
              >
                {labels.account}
              </Link>
            </li>
            <li>
              <Link
                href="/pricing"
                className={item}
                onClick={() => setOpen(false)}
              >
                {labels.pricing}
              </Link>
            </li>
            <li>
              <form action={signOut}>
                <input type="hidden" name="locale" value={locale} />
                <button type="submit" className={`w-full text-left ${item}`}>
                  {labels.signOut}
                </button>
              </form>
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}

const noSubscription = () => () => undefined;

function PersonIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="8.5" r="3.75" />
      <path d="M4.75 20c.9-3.6 3.9-5.5 7.25-5.5s6.35 1.9 7.25 5.5" />
    </svg>
  );
}
