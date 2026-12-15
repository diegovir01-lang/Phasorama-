"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import type { LessonKind } from "@/lib/learn/model";
import { lessonKey, unitProgress } from "@/lib/learn/progress";
import { record, timestamp, useProgress } from "./progress-store";

/** A lesson as the navigation shows it: plain data from the server, paths already in the reader's language. */
export interface LessonLink {
  id: string;
  title: string;
  summary: string;
  href: string;
  kind: LessonKind;
  minutes: number;
  /** Marked Pro: billing is public and the lesson is not open to everyone. */
  pro: boolean;
}

export const CheckIcon = ({ className = "h-3.5 w-3.5" }: { className?: string }) => (
  <svg viewBox="0 0 16 16" aria-hidden="true" className={`${className} fill-none stroke-current`} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 8.5l3.2 3.2L13 5" />
  </svg>
);
export const LockIcon = ({ className = "h-3.5 w-3.5" }: { className?: string }) => (
  <svg viewBox="0 0 16 16" aria-hidden="true" className={`${className} fill-current`}>
    <path d="M5 7V5a3 3 0 0 1 6 0v2h.5A1.5 1.5 0 0 1 13 8.5v5a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 3 13.5v-5A1.5 1.5 0 0 1 4.5 7zm1.5 0h3V5a1.5 1.5 0 0 0-3 0z" />
  </svg>
);

/** A thin progress bar with its count, "3/6". */
export function Meter({ done, total, label }: { done: number; total: number; label: string }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="flex items-center gap-3">
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} className="h-1.5 min-w-16 flex-1 overflow-hidden rounded-full bg-border">
        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
      <span className="font-mono text-xs text-muted tabular-nums">
        {done}/{total}
      </span>
    </div>
  );
}

/**
 * A unit's lessons in order, each completed, current, Pro or available. `full` is the unit page's list, with
 * each lesson's summary; otherwise the lesson pages' sidebar.
 */
export function UnitLessons({ unit, lessons, current, full = false }: { unit: string; lessons: readonly LessonLink[]; current?: string; full?: boolean }) {
  const t = useTranslations("learnUi.nav");
  const progress = useProgress();
  const done = lessons.filter((l) => progress.completed[lessonKey(unit, l.id)] !== undefined).length;
  return (
    <nav aria-label={t("lessons")}>
      {!full && (
        <div className="mb-3">
          <Meter done={done} total={lessons.length} label={t("unitProgress")} />
        </div>
      )}
      <ol className={full ? "grid gap-3" : "grid gap-1"}>
        {lessons.map((l, i) => {
          const completed = progress.completed[lessonKey(unit, l.id)] !== undefined;
          const here = l.id === current;
          const badge = (
            <span
              className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border font-mono text-xs ${
                completed ? "border-primary bg-primary text-on-primary" : here ? "border-primary text-primary" : "border-border text-muted"
              }`}
            >
              {completed ? <CheckIcon /> : i + 1}
            </span>
          );
          const status = completed ? t("completed") : l.pro ? t("pro") : here ? t("current") : t("available");
          return (
            <li key={l.id}>
              <Link
                href={l.href}
                aria-current={here ? "page" : undefined}
                className={
                  full
                    ? "flex items-start gap-4 rounded-2xl border border-border bg-surface p-4 hover:border-primary sm:p-5"
                    : `flex items-center gap-3 rounded-xl px-2 py-2 text-sm hover:bg-surface ${here ? "bg-surface font-bold text-ink" : "text-ink"}`
                }
              >
                {badge}
                <span className="min-w-0 flex-1">
                  <span className={full ? "block font-bold" : "block"}>{l.title}</span>
                  {full && <span className="mt-1 block leading-relaxed text-muted">{l.summary}</span>}
                  {full && (
                    <span className="mt-2 block font-mono text-xs tracking-wider text-muted uppercase">
                      {t(`kind.${l.kind}`)} · {t("minutes", { n: l.minutes })}
                    </span>
                  )}
                </span>
                {l.pro && (
                  <span className="flex items-center gap-1 rounded-full border border-primary px-2 py-0.5 font-mono text-xs text-primary uppercase">
                    <LockIcon className="h-3 w-3" />
                    Pro
                  </span>
                )}
                <span className="sr-only">({status})</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** The unit page's call to action: start, continue where the reader stopped, or review. */
export function UnitStart({ unit, lessons }: { unit: string; lessons: readonly Pick<LessonLink, "id" | "href" | "title">[] }) {
  const t = useTranslations("learnUi.nav");
  const progress = useProgress();
  const p = unitProgress(progress, { id: unit, lessons });
  const next = lessons.find((l) => l.id === p.next);
  const target = next ?? lessons[0]!;
  const label = !p.started ? t("start") : next ? t("continue", { title: next.title }) : t("review");
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
      <Link href={target.href} className="rounded-full bg-primary px-6 py-3 font-bold text-on-primary hover:opacity-90">
        {label}
      </Link>
      {p.started && (
        <div className="w-48">
          <Meter done={p.completed} total={p.total} label={t("unitProgress")} />
        </div>
      )}
    </div>
  );
}

/** A unit's progress in lists (course and catalog pages); nothing until the reader has started it. */
export function UnitMeter({ unit, lessons }: { unit: string; lessons: readonly string[] }) {
  const t = useTranslations("learnUi.nav");
  const progress = useProgress();
  const p = unitProgress(progress, { id: unit, lessons: lessons.map((id) => ({ id })) });
  if (!p.started) return null;
  return (
    <div className="mt-3 w-40">
      <Meter done={p.completed} total={p.total} label={t("unitProgress")} />
    </div>
  );
}

/**
 * The end of a lesson: mark it completed, and go to the lesson before or after. Opening the lesson records a
 * visit; following "next" also marks this lesson completed.
 */
export function LessonNav({
  unit,
  lesson,
  previous,
  next,
  unitHref,
  unitTitle,
}: {
  unit: string;
  lesson: string;
  previous?: { href: string; title: string } | undefined;
  next?: { href: string; title: string } | undefined;
  unitHref: string;
  unitTitle: string;
}) {
  const t = useTranslations("learnUi.nav");
  const progress = useProgress();
  const completed = progress.completed[lessonKey(unit, lesson)] !== undefined;
  useEffect(() => {
    record({ type: "visit", unit, lesson, at: timestamp() });
  }, [unit, lesson]);
  const complete = () => record({ type: "complete", unit, lesson, at: timestamp() });
  return (
    <nav aria-label={t("lessonNav")} className="mt-16 border-t border-border pt-8">
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={complete}
          disabled={completed}
          className="inline-flex items-center gap-2 rounded-full border border-primary px-5 py-2.5 font-bold text-primary hover:bg-primary hover:text-on-primary disabled:border-border disabled:bg-transparent disabled:text-muted"
        >
          {completed && <CheckIcon />}
          {completed ? t("done") : t("markDone")}
        </button>
      </div>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {previous ? (
          <Link href={previous.href} className="rounded-2xl border border-border p-4 hover:border-primary">
            <span className="block font-mono text-xs tracking-wider text-muted uppercase">← {t("previous")}</span>
            <span className="mt-1 block font-bold">{previous.title}</span>
          </Link>
        ) : (
          <Link href={unitHref} className="rounded-2xl border border-border p-4 hover:border-primary">
            <span className="block font-mono text-xs tracking-wider text-muted uppercase">← {t("unit")}</span>
            <span className="mt-1 block font-bold">{unitTitle}</span>
          </Link>
        )}
        {next ? (
          <Link href={next.href} onClick={complete} className="rounded-2xl border border-primary p-4 text-right hover:bg-primary/5">
            <span className="block font-mono text-xs tracking-wider text-muted uppercase">{t("next")} →</span>
            <span className="mt-1 block font-bold text-primary">{next.title}</span>
          </Link>
        ) : (
          <Link href={unitHref} onClick={complete} className="rounded-2xl border border-primary p-4 text-right hover:bg-primary/5">
            <span className="block font-mono text-xs tracking-wider text-muted uppercase">{t("finish")} →</span>
            <span className="mt-1 block font-bold text-primary">{unitTitle}</span>
          </Link>
        )}
      </div>
    </nav>
  );
}

/** The catalog's "continue where you left off": the most recently opened lesson. */
export function ContinueLearning({ lessons }: { lessons: readonly { key: string; href: string; title: string; unitTitle: string }[] }) {
  const t = useTranslations("learnUi.nav");
  const progress = useProgress();
  let latest: (typeof lessons)[number] | undefined;
  let at = -1;
  for (const l of lessons) {
    const v = progress.visited[l.key];
    if (v !== undefined && v > at) {
      at = v;
      latest = l;
    }
  }
  if (!latest) return null;
  return (
    <Link href={latest.href} className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-primary p-5 hover:bg-primary/5">
      <span>
        <span className="block font-mono text-xs tracking-wider text-muted uppercase">{t("resume")}</span>
        <span className="mt-1 block font-bold">
          {latest.unitTitle} · {latest.title}
        </span>
      </span>
      <span aria-hidden="true" className="text-xl text-primary">
        →
      </span>
    </Link>
  );
}
