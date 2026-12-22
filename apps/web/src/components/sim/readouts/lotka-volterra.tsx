"use client";

import { formatFixed, formatScientific, frameTime, type Run } from "@phasorama/sim-core";
import { lyapunov, measureCycle, type LvParams, type LvScene } from "@phasorama/sims/lotka-volterra";
import { useTranslations } from "next-intl";
import { ReadoutTable } from "./Rows";

/**
 * The predator–prey laboratory's numbers: the equilibrium where both populations live, its kind and eigenvalues,
 * the period, the predators' lag and the averages measured on the first start over its last full cycle, and how
 * much V = δ(x − x* ln x) + β(y − y* ln y) changed over the run (constant on a closed orbit, falling on a spiral).
 */
export function LvReadout({ run, decimal }: { run: Run<LvParams, LvScene>; decimal: "." | "," }) {
  const t = useTranslations("sims.lotka-volterra");
  const p = run.config.params;
  const f = (x: number, d = 2) => formatFixed(x, d, decimal);
  const pair = (a: number, b: number) => (decimal === "," ? `(${f(a)}; ${f(b)})` : `(${f(a)}, ${f(b)})`);
  const duration = frameTime(run.config, run.config.frames);
  const co = run.scene.coexistence;
  const m = measureCycle(run.timeline[0]!, run.config);
  const short = t("readout.tooShort", { duration: f(duration, 0) });
  const rows: { label: string; value: string; note?: string | undefined }[] = [];

  if (!co) {
    rows.push({ label: t("readout.equilibrium"), value: "—", note: p.alpha - p.fishing <= 0 ? t("readout.noPrey") : t("readout.noPredators") });
  } else {
    const [l1, l2] = co.eigenvalues;
    const kind = co.classification.kind;
    const complex = l1.im !== 0;
    rows.push(
      { label: t("readout.equilibrium"), value: pair(co.x, co.y), note: p.growth === "logistic" ? t("readout.equilibriumLogistic") : t("readout.equilibriumNote") },
      { label: t("readout.kind"), value: t(`kinds.${kind}`), note: kind === "center" ? t("readout.neutral") : co.classification.stable ? t("readout.attracts") : undefined },
      {
        label: t("readout.eigenvalues"),
        value: complex ? `${Math.abs(l1.re) < 5e-13 ? "" : f(l1.re)} ± ${f(Math.abs(l1.im))}i` : `${f(l1.re)}${decimal === "," ? "; " : ", "}${f(l2.re)}`,
      },
      complex
        ? { label: t("readout.small"), value: f((2 * Math.PI) / Math.abs(l1.im), 3), note: t("readout.smallNote") }
        : { label: t("readout.small"), value: "—", note: t("readout.noOscillation") },
    );
  }
  rows.push(
    Number.isFinite(m.period)
      ? { label: t("readout.period"), value: f(m.period, 3), note: t("readout.periodNote") }
      : { label: t("readout.period"), value: "—", note: short },
    Number.isFinite(m.lag) ? { label: t("readout.lag"), value: f(m.lag, 2), note: t("readout.lagNote") } : { label: t("readout.lag"), value: "—", note: short },
  );
  if (Number.isFinite(m.meanX)) {
    rows.push(
      { label: t("readout.meanX"), value: f(m.meanX, 3), note: co ? t("readout.versus", { value: f(co.x, 3) }) : undefined },
      { label: t("readout.meanY"), value: f(m.meanY, 3), note: co ? t("readout.versus", { value: f(co.y, 3) }) : undefined },
    );
  } else {
    rows.push({ label: t("readout.meanX"), value: "—", note: short }, { label: t("readout.meanY"), value: "—", note: short });
  }
  const V = lyapunov(p);
  const tl = run.timeline[0]!;
  const n = run.config.frames;
  const end = [tl[2 * n]!, tl[2 * n + 1]!] as const;
  if (V && end.every((v) => Number.isFinite(v) && v > 0)) {
    const dv = V(end[0], end[1]) - V(tl[0]!, tl[1]!);
    rows.push({
      label: t("readout.vChange"),
      value: Math.abs(dv) < 1e-3 ? formatScientific(dv, 1, decimal) : `${dv > 0 ? "+" : "−"}${f(Math.abs(dv), 3)}`,
      note: Math.abs(dv) < 1e-6 ? t("readout.vConstant") : dv < 0 ? t("readout.vFalls") : t("readout.vRises"),
    });
  } else {
    rows.push({ label: t("readout.vChange"), value: "—", note: t("readout.noV") });
  }
  return <ReadoutTable title={t("readout.title")} rows={rows} />;
}
