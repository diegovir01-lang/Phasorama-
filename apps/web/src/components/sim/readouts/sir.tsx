"use client";

import { formatFixed, frameTime, type Run } from "@phasorama/sim-core";
import { growthRate, herdThreshold, measureOutbreak, reproductionNumber, type SirParams, type SirScene } from "@phasorama/sims/sir";
import { useTranslations } from "next-intl";
import { ReadoutTable } from "./Rows";

/**
 * The epidemic laboratory's numbers for the first start: R₀ and the infectious period, the effective number at the
 * start and the early growth, the peak and the final size from their formulas beside what the run measured, and the
 * herd threshold beside the share immune at the start.
 */
export function SirReadout({ run, decimal }: { run: Run<SirParams, SirScene>; decimal: "." | "," }) {
  const t = useTranslations("sims.sir");
  const p = run.config.params;
  const f = (x: number, d = 2) => formatFixed(x, d, decimal);
  // "23.4%" in English, "23,4 %" in Spanish, as in the lessons.
  const pct = (x: number, d = 1) => `${formatFixed(100 * x, d, decimal)}${decimal === "," ? "\u00a0%" : "%"}`;
  const R0 = reproductionNumber(p);
  const start = run.scene.starts[0]!;
  const { s0, i0 } = start;
  const m = measureOutbreak(run.timeline[0]!, run.config);
  const duration = frameTime(run.config, run.config.frames);
  const lambda = growthRate(p, s0);
  const rows: { label: string; value: string; note?: string | undefined }[] = [
    { label: t("readout.r0"), value: f(R0), note: t("readout.r0Note") },
    { label: t("readout.period"), value: f(1 / p.gamma, 1), note: t("readout.periodNote") },
    { label: t("readout.effective"), value: f(R0 * s0), note: R0 * s0 > 1 ? t("readout.grows") : t("readout.fades") },
    lambda > 0
      ? { label: t("readout.doubling"), value: f(Math.LN2 / lambda, 1), note: t("readout.doublingNote", { rate: f(lambda, 3) }) }
      : { label: t("readout.doubling"), value: "—", note: t("readout.noGrowth") },
    { label: t("readout.peak"), value: pct(start.peak.i), note: start.peak.grows ? t("readout.peakNote") : t("readout.peakAtStart") },
    Number.isFinite(m.peakTime)
      ? { label: t("readout.peakMeasured"), value: pct(m.peakI), note: t("readout.peakDay", { day: f(m.peakTime, 1) }) }
      : { label: t("readout.peakMeasured"), value: "—", note: start.peak.grows ? t("readout.tooShort", { duration: f(duration, 0) }) : t("readout.noPeak") },
    { label: t("readout.final"), value: pct(s0 + i0 - start.sEnd), note: t("readout.finalNote") },
    { label: t("readout.finalMeasured"), value: pct(m.infected), note: m.end.i > 1e-4 ? t("readout.stillGoing", { infectious: pct(m.end.i, 2) }) : t("readout.over") },
    { label: t("readout.herd"), value: pct(herdThreshold(p)), note: t("readout.herdNote") },
    // The controls can set s₀ + i₀ a little above 1; then no one is left to be immune, and the row says why.
    1 - s0 - i0 < -1e-9
      ? { label: t("readout.immune"), value: "—", note: t("readout.overfull") }
      : { label: t("readout.immune"), value: pct(Math.max(0, 1 - s0 - i0)), note: 1 - s0 - i0 >= herdThreshold(p) ? t("readout.immuneEnough") : t("readout.immuneShort") },
  ];
  return <ReadoutTable title={t("readout.title")} rows={rows} />;
}
