"use client";

import { formatFixed } from "@phasorama/sim-core";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { DEFAULT_TOLERANCE, gradeNumeric } from "@/lib/learn/grading";
import { questionKey, score } from "@/lib/learn/progress";
import type { RenderedQuestion } from "@/lib/learn/questions";
import { record, timestamp, useProgress } from "./progress-store";

type Verdict = "right" | "wrong" | "unreadable";
interface Feedback {
  verdict: Verdict;
  html: string;
}

/** Choice and true/false share one form: options, each with the feedback its choice earns. */
function optionsOf(q: RenderedQuestion, t: (key: string) => string): { html: string; correct: boolean; feedbackHtml: string }[] {
  if (q.type === "choice") return q.options;
  if (q.type === "truefalse")
    return [true, false].map((value) => ({
      html: t(value ? "true" : "false"),
      correct: value === q.answer,
      feedbackHtml: value === q.answer ? q.correctHtml : q.incorrectHtml,
    }));
  return [];
}

const Html = ({ html, className }: { html: string; className?: string }) => <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;

/**
 * One question of a lesson (ADR-030). Every answer gets an explanation: a wrong choice says what it confuses and
 * how to reason instead, a right one says why it is right. A numeric answer that comes from a known mistake
 * gets that mistake's explanation; any other gets a hint, and the worked solution on request. Each check is
 * recorded in the learner's progress.
 */
export function KnowledgeCheck({ q, number, children }: { q: RenderedQuestion; number?: number; children?: ReactNode }) {
  const t = useTranslations("learnUi.check");
  const decimal = useLocale() === "es" ? "," : ".";
  const base = useId();
  const progress = useProgress();
  const past = progress.answers[questionKey(q.unit, q.id)];
  const [choice, setChoice] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [checkedChoice, setCheckedChoice] = useState<number | null>(null);
  const [missed, setMissed] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const options = optionsOf(q, t);

  const answer = (correct: boolean) => record({ type: "answer", unit: q.unit, question: q.id, correct, at: timestamp() });

  const check = (e: FormEvent) => {
    e.preventDefault();
    if (q.type === "numeric") {
      const result = gradeNumeric(input, q.answer, q.mistakes.map((m) => m.answer), q.tolerance ?? DEFAULT_TOLERANCE);
      if (result.verdict === "unreadable") {
        setFeedback({ verdict: "unreadable", html: "" });
        return;
      }
      const right = result.verdict === "correct";
      answer(right);
      if (!right) setMissed(true);
      setFeedback({
        verdict: right ? "right" : "wrong",
        html: right ? q.correctHtml : result.verdict === "mistake" ? q.mistakes[result.index]!.feedbackHtml : q.hintHtml,
      });
      return;
    }
    if (choice === null) return;
    const picked = options[choice]!;
    answer(picked.correct);
    if (!picked.correct) setMissed(true);
    setCheckedChoice(choice);
    setFeedback({ verdict: picked.correct ? "right" : "wrong", html: picked.feedbackHtml });
  };

  const correctIndex = options.findIndex((o) => o.correct);
  const promptId = `${base}-prompt`;
  const feedbackTitle = feedback && (feedback.verdict === "right" ? t("right") : feedback.verdict === "wrong" ? t("wrong") : t("unreadable"));

  return (
    <section aria-labelledby={promptId} className="mt-8 rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs tracking-wider text-muted uppercase">
        {number !== undefined && <span>{t("number", { n: number })}</span>}
        <span>{t(`kind.${q.kind}`)}</span>
        {past?.correct && (
          <span className="text-good">
            <span aria-hidden="true">✓ </span>
            {t("answered")}
          </span>
        )}
      </p>
      {children && <div className="mt-4">{children}</div>}
      <div id={promptId} className="lesson-html mt-3 leading-relaxed text-ink">
        <Html html={q.promptHtml} />
      </div>

      <form onSubmit={check} className="mt-4">
        {q.type === "numeric" ? (
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor={`${base}-input`} className="sr-only">
              {t("yourAnswer")}
            </label>
            <input
              id={`${base}-input`}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={input}
              onChange={(e) => setInput(e.currentTarget.value)}
              placeholder={t("placeholder", { example: formatFixed(1.5, 1, decimal) })}
              className="w-44 rounded-lg border border-border bg-ground px-3 py-2 font-mono text-ink tabular-nums"
            />
            {q.measure && <span className="font-mono text-ink">{q.measure}</span>}
            <button type="submit" disabled={input.trim() === ""} className="rounded-full bg-primary px-5 py-2 font-bold text-on-primary hover:opacity-90 disabled:opacity-40">
              {t("check")}
            </button>
          </div>
        ) : (
          <fieldset>
            <legend className="sr-only">{t("options")}</legend>
            <div className="grid gap-2">
              {options.map((o, i) => {
                const checked = checkedChoice === i;
                const tone = (checked && feedback?.verdict === "right") || (revealed && i === correctIndex) ? "border-good" : checked && feedback?.verdict === "wrong" ? "border-bad" : "";
                return (
                  <label
                    key={i}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 hover:border-primary has-[:checked]:border-primary ${tone || "border-border"}`}
                  >
                    <input type="radio" name={`${base}-choice`} checked={choice === i} onChange={() => setChoice(i)} className="mt-1 accent-primary" />
                    <span className="lesson-html min-w-0 flex-1 leading-relaxed" dangerouslySetInnerHTML={{ __html: o.html }} />
                    {revealed && i === correctIndex && <span className="text-sm font-bold text-good">{t("correctOption")}</span>}
                  </label>
                );
              })}
            </div>
            <button type="submit" disabled={choice === null} className="mt-4 rounded-full bg-primary px-5 py-2 font-bold text-on-primary hover:opacity-90 disabled:opacity-40">
              {t("check")}
            </button>
          </fieldset>
        )}
      </form>

      <div role="status" aria-live="polite">
        {feedback && (
          <div className={`mt-4 rounded-xl border-l-4 bg-ground px-4 py-3 ${feedback.verdict === "right" ? "border-good" : feedback.verdict === "wrong" ? "border-bad" : "border-border"}`}>
            <p className={`font-bold ${feedback.verdict === "right" ? "text-good" : feedback.verdict === "wrong" ? "text-bad" : "text-ink"}`}>
              <span aria-hidden="true">{feedback.verdict === "right" ? "✓ " : feedback.verdict === "wrong" ? "✗ " : ""}</span>
              {feedbackTitle}
            </p>
            {feedback.html ? <Html html={feedback.html} className="lesson-html mt-1 leading-relaxed" /> : <p className="mt-1">{t("unreadableHelp")}</p>}
          </div>
        )}
      </div>

      {missed && feedback?.verdict !== "right" && !revealed && (
        <button type="button" onClick={() => setRevealed(true)} className="mt-3 text-sm font-bold text-primary underline-offset-4 hover:underline">
          {q.type === "numeric" ? t("showSolution") : t("showAnswer")}
        </button>
      )}
      {revealed && q.type === "numeric" && (
        <div className="mt-4 rounded-xl border border-border px-4 py-3">
          <p className="font-bold">{t("solution")}</p>
          <Html html={q.solutionHtml} className="lesson-html mt-1 leading-relaxed" />
        </div>
      )}
      {revealed && q.type !== "numeric" && correctIndex >= 0 && checkedChoice !== correctIndex && (
        <div className="mt-4 rounded-xl border border-border px-4 py-3">
          <p className="font-bold">{t("whyCorrect")}</p>
          <Html html={options[correctIndex]!.feedbackHtml} className="lesson-html mt-1 leading-relaxed" />
        </div>
      )}
    </section>
  );
}

/**
 * A unit's final assessment: its questions in order, and a score that counts first attempts only, so trying
 * again after reading the feedback teaches without inflating the result. Retaking starts the questions over.
 */
export function FinalAssessment({ unit, items }: { unit: string; items: { q: RenderedQuestion; figure?: ReactNode }[] }) {
  const t = useTranslations("learnUi.assessment");
  const progress = useProgress();
  const [round, setRound] = useState(0);
  const ids = items.map((i) => i.q.id);
  const s = score(progress, unit, ids);
  const done = s.answered === s.total;
  const ratio = s.total ? s.firstTry / s.total : 0;
  const verdict = ratio >= 0.8 ? "mastered" : ratio >= 0.5 ? "review" : "again";
  return (
    <div>
      <p className="mt-6 leading-relaxed text-muted">{t("intro", { n: s.total })}</p>
      {items.map((item, i) => (
        <KnowledgeCheck key={`${round}-${item.q.id}`} q={item.q} number={i + 1}>
          {item.figure}
        </KnowledgeCheck>
      ))}
      <section aria-live="polite" className="mt-10 rounded-2xl border-2 border-primary p-5 sm:p-6">
        <h3 className="font-display text-xl font-semibold tracking-tight">{t("score")}</h3>
        <p className="mt-2 font-mono text-ink tabular-nums">
          {t("tally", { firstTry: s.firstTry, answered: s.answered, total: s.total })}
        </p>
        <p className="mt-3 leading-relaxed">{done ? t(`verdict.${verdict}`) : t("pending", { left: s.total - s.answered })}</p>
        {s.answered > 0 && (
          <button
            type="button"
            onClick={() => {
              record({ type: "forget", unit, questions: ids });
              setRound((r) => r + 1);
            }}
            className="mt-4 rounded-full border border-primary px-4 py-2 text-sm font-bold text-primary hover:bg-primary hover:text-on-primary"
          >
            {t("retake")}
          </button>
        )}
      </section>
    </div>
  );
}
