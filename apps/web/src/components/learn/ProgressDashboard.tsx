"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { lessonKey, score, unitProgress } from "@/lib/learn/progress";
import { CheckIcon, Meter } from "./nav";
import { clearAll, record, useHydrated, useProgress } from "./progress-store";

export interface ProgressUnit {
  id: string;
  title: string;
  course: string;
  href: string;
  lessons: readonly { id: string; title: string; href: string }[];
  finalIds: readonly string[];
  lab?: string;
}
export interface ProgressDiscipline {
  id: string;
  title: string;
  units: readonly ProgressUnit[];
}

/**
 * The progress page: by discipline and unit, the lessons completed, the final assessment's score, and whether
 * the laboratory was opened. Everything comes from this browser's record (progress-store.ts).
 */
export function ProgressDashboard({ disciplines, catalogHref }: { disciplines: readonly ProgressDiscipline[]; catalogHref: string }) {
  const t = useTranslations("learnUi.progress");
  const progress = useProgress();
  const hydrated = useHydrated();
  const [confirming, setConfirming] = useState(false);
  const units = disciplines.flatMap((d) => d.units);
  const totals = units.reduce(
    (acc, u) => {
      const p = unitProgress(progress, u);
      const s = score(progress, u.id, u.finalIds);
      return {
        started: acc.started + (p.started ? 1 : 0),
        lessons: acc.lessons + p.completed,
        allLessons: acc.allLessons + p.total,
        answered: acc.answered + Object.keys(progress.answers).filter((k) => k.startsWith(`${u.id}/`)).length,
        firstTry: acc.firstTry + s.firstTry,
        labs: acc.labs + (u.lab && progress.visited[lessonKey(u.id, u.lab)] !== undefined ? 1 : 0),
      };
    },
    { started: 0, lessons: 0, allLessons: 0, answered: 0, firstTry: 0, labs: 0 },
  );
  if (!hydrated) return <p className="mt-8 text-muted">{t("loading")}</p>;
  if (totals.started === 0 && totals.answered === 0)
    return (
      <div className="mt-8 rounded-2xl border border-border bg-surface p-6">
        <p className="leading-relaxed">{t("empty")}</p>
        <Link href={catalogHref} className="mt-4 inline-block rounded-full bg-primary px-5 py-2.5 font-bold text-on-primary hover:opacity-90">
          {t("browse")}
        </Link>
      </div>
    );
  return (
    <div>
      <dl className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          [t("unitsStarted"), `${totals.started}`],
          [t("lessonsDone"), `${totals.lessons}/${totals.allLessons}`],
          [t("questions"), `${totals.answered}`],
          [t("labs"), `${totals.labs}/${units.filter((u) => u.lab).length}`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-border bg-surface p-4">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-1 font-display text-2xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {disciplines.map((d) => {
        const done = d.units.reduce((a, u) => a + unitProgress(progress, u).completed, 0);
        const total = d.units.reduce((a, u) => a + u.lessons.length, 0);
        return (
          <section key={d.id} className="mt-12">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="font-display text-2xl font-semibold tracking-tight">{d.title}</h2>
              <div className="w-56">
                <Meter done={done} total={total} label={t("disciplineProgress", { discipline: d.title })} />
              </div>
            </div>
            <ul className="mt-4 grid gap-4">
              {d.units.map((u) => {
                const p = unitProgress(progress, u);
                const s = score(progress, u.id, u.finalIds);
                const next = u.lessons.find((l) => l.id === p.next);
                const labSeen = u.lab !== undefined && progress.visited[lessonKey(u.id, u.lab)] !== undefined;
                return (
                  <li key={u.id} className="rounded-2xl border border-border bg-surface p-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <p className="font-mono text-xs tracking-wider text-muted uppercase">{u.course}</p>
                        <Link href={u.href} className="mt-1 block text-lg font-bold hover:text-primary">
                          {u.title}
                        </Link>
                      </div>
                      {p.started && next && (
                        <Link href={next.href} className="text-sm font-bold text-primary underline-offset-4 hover:underline">
                          {t("continue", { title: next.title })} →
                        </Link>
                      )}
                    </div>
                    <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                      <div>
                        <p className="text-muted">{t("lessons")}</p>
                        <Meter done={p.completed} total={p.total} label={t("unitLessons", { unit: u.title })} />
                      </div>
                      <div>
                        <p className="text-muted">{t("assessment")}</p>
                        <p className="font-mono tabular-nums">{s.answered ? t("score", { firstTry: s.firstTry, total: s.total, answered: s.answered }) : t("notTaken")}</p>
                      </div>
                      <div>
                        <p className="text-muted">{t("lab")}</p>
                        <p className="flex items-center gap-1">
                          {labSeen && <CheckIcon />}
                          {labSeen ? t("labSeen") : t("labNotSeen")}
                        </p>
                      </div>
                    </div>
                    {p.started && (
                      <button type="button" onClick={() => record({ type: "reset", unit: u.id })} className="mt-4 text-sm text-muted underline-offset-4 hover:text-primary hover:underline">
                        {t("resetUnit")}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      <div className="mt-12 border-t border-border pt-6">
        <p className="text-sm leading-relaxed text-muted">{t("storage")}</p>
        {confirming ? (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span className="text-sm">{t("confirm")}</span>
            <button
              type="button"
              onClick={() => {
                clearAll();
                setConfirming(false);
              }}
              className="rounded-full border border-bad px-4 py-1.5 text-sm font-bold text-bad"
            >
              {t("confirmYes")}
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="rounded-full border border-border px-4 py-1.5 text-sm">
              {t("confirmNo")}
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="mt-3 text-sm text-muted underline-offset-4 hover:text-primary hover:underline">
            {t("resetAll")}
          </button>
        )}
      </div>
    </div>
  );
}
