"use client";

import { formatFixed, type Run } from "@phasorama/sim-core";
import { accumulation, DOUBLINGS, LYAPUNOV_N, MAX_PERIOD, ONSET_3, type LogisticParams, type LogisticScene } from "@phasorama/sims/logistic-map";
import { useTranslations } from "next-intl";
import { ReadoutTable } from "./Rows";

const SUPERSCRIPT: Record<string, string> = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
const power = (n: number) => `10${[...String(n)].map((c) => SUPERSCRIPT[c] ?? c).join("")}`;
const SUBSCRIPT = ["₀", "₁", "₂", "₃", "₄", "₅", "₆", "₇", "₈", "₉"];
const sub = (k: number) => [...String(k)].map((c) => SUBSCRIPT[Number(c)]).join("");

/**
 * The logistic laboratory's numbers: the fixed points and the period-2 orbit with their multipliers (lessons 1
 * to 3), where r sits in the cascade of period doublings, what the orbit settles on and its Lyapunov exponent
 * (lesson 4), and when start B leaves start A, beside the time λ predicts.
 */
export function LogisticReadout({ run, decimal }: { run: Run<LogisticParams, LogisticScene>; decimal: "." | "," }) {
  const t = useTranslations("sims.logistic-map.readout");
  const s = run.scene;
  const r = s.r;
  const f = (x: number, d: number) => formatFixed(x, d, decimal);
  const verdict = (m: number) => (Math.abs(m) < 1 ? t("stable") : Math.abs(m) > 1 ? t("unstable") : t("neutral"));
  const fixed = s.fixed[1];
  const c2 = s.cycle2;
  const rs = DOUBLINGS;
  const rInf = accumulation(rs);
  const generations = String(LYAPUNOV_N).replace(/\B(?=(\d{3})+(?!\d))/g, decimal === "," ? "\u00a0" : ",");

  // Where r sits in the cascade: below r₁, between r_k and r_{k+1} (period 2^k expected), or past r∞.
  let cascade: { value: string; note: string };
  if (r < rs[0]!) cascade = { value: `r < r₁ = ${f(rs[0]!, 0)}`, note: t("cascadeBelow") };
  else if (r >= rInf) cascade = { value: `r > r∞ ≈ ${f(rInf, 4)}`, note: r >= ONSET_3 && r < 3.8568 ? t("cascadeWindow", { onset: f(ONSET_3, 4) }) : t("cascadePast") };
  else {
    const k = rs.findIndex((x, i) => r >= x && (i + 1 >= rs.length || r < rs[i + 1]!)) + 1;
    const next = rs[k];
    cascade = {
      value: next !== undefined ? `r${sub(k)} ≤ r < r${sub(k + 1)}` : `r ≥ r${sub(k)}`,
      note: next !== undefined ? t("cascadeBetween", { period: 2 ** k, lo: f(rs[k - 1]!, 4), hi: f(next, 4) }) : t("cascadeNear", { period: 2 ** k }),
    };
  }

  const lam = s.lyapunov;
  const lamText = Number.isFinite(lam) ? f(lam, 3) : "−∞";
  const settled =
    s.period === 1
      ? { value: t("settleFixed"), note: t("settleFixedNote", { x: f(s.attractor[0]!, 4) }) }
      : s.period > 1
        ? { value: t("settlePeriod", { period: s.period }), note: t("settlePeriodNote", { points: s.attractor.length <= 4 ? s.attractor.map((x) => f(x, 4)).join(decimal === "," ? "; " : ", ") : "" }) }
        : { value: t("settleNone", { max: MAX_PERIOD }), note: lam > 0 ? t("settleChaos") : t("settleSlow") };
  const delta0 = Math.abs(s.x0b - s.x0);
  const predicted = lam > 0 && Number.isFinite(lam) ? Math.log(0.1 / delta0) / lam : Number.NaN;

  const rows: { label: string; value: string; note?: string | undefined }[] = [
    { label: t("origin"), value: verdict(r), note: t("originNote", { m: f(r, 3) }) },
    fixed && fixed.x <= 1
      ? {
          label: t("fixed"),
          value: f(fixed.x, 4),
          note: t("fixedNote", { m: f(fixed.multiplier, 3), verdict: verdict(fixed.multiplier), side: fixed.multiplier < 0 && Math.abs(fixed.multiplier) < 1 ? "alternate" : fixed.multiplier > 0 && fixed.multiplier < 1 ? "one" : "none" }),
        }
      : { label: t("fixed"), value: "—", note: t("fixedNone") },
    c2
      ? { label: t("cycle2"), value: `${f(c2.p, 4)} ${t("and")} ${f(c2.q, 4)}`, note: t("cycle2Note", { m: f(c2.multiplier, 3), verdict: verdict(c2.multiplier) }) }
      : { label: t("cycle2"), value: "—", note: t("cycle2None") },
    { label: t("cascade"), value: cascade.value, note: cascade.note },
    { label: t("settles"), value: settled.value, note: settled.note || undefined },
    {
      label: t("lyapunov"),
      value: lamText,
      note: !Number.isFinite(lam) ? t("lyapunovSuper") : lam > 0 ? t("lyapunovPositive", { n: generations, factor: f(Math.exp(lam), 2) }) : t("lyapunovNegative", { n: generations }),
    },
    { label: t("start"), value: power(run.config.params.separation) },
    {
      label: t("apart"),
      value: s.apart >= 0 ? `n = ${s.apart}` : "—",
      note: s.apart < 0 ? t("apartNever", { frames: run.config.frames }) : Number.isFinite(predicted) ? t("apartPredicted", { n: f(predicted, 1) }) : undefined,
    },
  ];
  return <ReadoutTable title={t("title")} rows={rows} />;
}
