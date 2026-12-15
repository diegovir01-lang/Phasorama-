"use client";

import { useId, useState, type ReactNode } from "react";
import { questionKey } from "@/lib/learn/progress";
import { answeredThisVisit, useProgress } from "./progress-store";

export interface RevealLabels {
  show: string;
  hide: string;
  /** Under the closed button: what opens it. */
  waiting: string;
  /** Read out by screen readers when an answer opens it. */
  opened: string;
}

/**
 * What an experiment shows and why (ADR-031): closed until the learner answers the experiment's prediction, so
 * the result cannot be read before it is predicted. Answering opens it; the button opens or closes it at any
 * time, for whoever would rather skip the prediction. It follows the WAI-ARIA disclosure pattern: a button with
 * aria-expanded that controls the region right after it, so focus stays where it was and the revealed text is
 * the next thing to read. An answer given on this visit is announced through a polite live region; one restored
 * from an earlier visit opens it silently.
 *
 * On the server, and until hydration, the progress is empty, so the region starts closed for everyone and
 * opens after hydration for a learner who has already answered.
 */
export function Reveal({ unit, after, labels, children }: { unit: string; after: string; labels: RevealLabels; children: ReactNode }) {
  const key = questionKey(unit, after);
  const answered = useProgress().answers[key] !== undefined;
  // null: the learner has not used the button, so the answer decides.
  const [choice, setChoice] = useState<boolean | null>(null);
  const open = choice ?? answered;
  const region = useId();

  return (
    <div className="mt-4">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={region}
        onClick={() => setChoice(!open)}
        className="inline-flex items-center gap-2 text-sm font-bold text-primary underline-offset-4 hover:underline"
      >
        <svg viewBox="0 0 16 16" aria-hidden="true" className={`h-3 w-3 fill-current motion-safe:transition-transform ${open ? "rotate-90" : ""}`}>
          <path d="M5 3l6 5-6 5z" />
        </svg>
        {open ? labels.hide : labels.show}
      </button>
      {!open && !answered && <p className="mt-1 text-sm text-muted">{labels.waiting}</p>}
      <p role="status" aria-live="polite" className="sr-only">
        {open && answeredThisVisit(key) ? labels.opened : ""}
      </p>
      <div id={region} hidden={!open} className="mt-2 border-l-2 border-primary/40 pl-4">
        {children}
      </div>
    </div>
  );
}
