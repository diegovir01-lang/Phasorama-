"use client";

import { formatFixed, formatScientific, type Run } from "@phasorama/sim-core";
import { largeMuPeriod, measureCycle, smallMuPeriod, type VdpParams, type VdpScene } from "@phasorama/sims/van-der-pol";
import { useTranslations } from "next-intl";
import { ReadoutTable } from "./Rows";

/**
 * The Van der Pol laboratory's numbers: what the origin is (its eigenvalues decide), the period and amplitude
 * measured on x(t) of the first start (its maxima, interpolated between frames), how much the amplitude still
 * changes per turn, and the two textbook estimates of the period beside the measurement.
 */
export function VdpReadout({ run, decimal }: { run: Run<VdpParams, VdpScene>; decimal: "." | "," }) {
  const t = useTranslations("sims.van-der-pol");
  const { mu } = run.config.params;
  const f = (x: number, d = 2) => formatFixed(x, d, decimal);
  const percent = decimal === "," ? "\u00a0%" : "%";
  const rel = (a: number, b: number) => {
    const r = Math.abs(a - b) / Math.abs(b);
    return r === 0 ? "0" : r < 1e-3 ? formatScientific(r, 1, decimal) : `${f(r * 100, 2)}${percent}`;
  };
  const duration = run.config.frames * run.config.substeps * run.config.dt;
  const eq = run.scene.equilibrium;
  const [l1, l2] = eq.eigenvalues;
  const kind = eq.classification.kind;
  const m = measureCycle(run.timeline[0]!, run.config);
  const small = smallMuPeriod(mu);
  const large = largeMuPeriod(mu);
  // A change below 10⁻⁴ per turn is what a settled cycle shows at this frame spacing: call it settled.
  const settled = Math.abs(m.change) < 1e-4;

  const rows: { label: string; value: string; note?: string | undefined }[] = [
    { label: t("readout.mu"), value: f(mu) },
    {
      label: t("readout.eigenvalues"),
      value: l1.im !== 0 ? `${f(l1.re)} ± ${f(Math.abs(l1.im))}i` : `${f(l1.re)}${decimal === "," ? "; " : ", "}${f(l2.re)}`,
      note: t("readout.eigenNote"),
    },
    {
      label: t("readout.kind"),
      value: t(`kinds.${kind}`),
      note: kind === "center" ? t("readout.neutral") : t("readout.unstable"),
    },
    Number.isFinite(m.period)
      ? { label: t("readout.periodMeasured"), value: f(m.period, 3), note: t("readout.periodNote") }
      : { label: t("readout.periodMeasured"), value: "—", note: t("readout.tooShort", { duration: f(duration, 0) }) },
    Number.isFinite(m.amplitude)
      ? { label: t("readout.amplitude"), value: f(m.amplitude, 3), note: t("readout.amplitudeNote") }
      : { label: t("readout.amplitude"), value: "—", note: t("readout.tooShort", { duration: f(duration, 0) }) },
    Number.isFinite(m.change)
      ? {
          label: t("readout.change"),
          value: Math.abs(m.change) >= 1e-3 ? `${m.change > 0 ? "+" : "−"}${f(Math.abs(m.change), 3)}` : formatScientific(m.change, 1, decimal),
          note: settled ? t("readout.settled") : m.change > 0 ? t("readout.growing") : t("readout.shrinking"),
        }
      : { label: t("readout.change"), value: "—", note: t("readout.tooShort", { duration: f(duration, 0) }) },
    {
      label: t("readout.small"),
      value: f(small, 3),
      note: Number.isFinite(m.period) ? t("readout.difference", { diff: rel(small, m.period) }) : undefined,
    },
    mu > 0
      ? { label: t("readout.large"), value: f(large, 3), note: Number.isFinite(m.period) ? t("readout.difference", { diff: rel(large, m.period) }) : undefined }
      : { label: t("readout.large"), value: "—", note: t("readout.noLarge") },
  ];
  return <ReadoutTable title={t("readout.title")} rows={rows} />;
}
