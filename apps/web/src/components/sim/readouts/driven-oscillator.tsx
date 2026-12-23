"use client";

import { formatFixed, frameTime, type Run } from "@phasorama/sim-core";
import { averagePower, measureSwing, type DrivenParams, type DrivenScene } from "@phasorama/sims/driven-oscillator";
import { useTranslations } from "next-intl";
import { ReadoutTable } from "./Rows";

/**
 * The driven oscillator laboratory's numbers: the free motion and how fast the transient dies, the quality factor,
 * the steady amplitude and lag the theory gives beside those measured on the first start's last swing, the period,
 * the peak of the resonance curve and the average power the drive puts in.
 */
export function DrivenReadout({ run, decimal }: { run: Run<DrivenParams, DrivenScene>; decimal: "." | "," }) {
  const t = useTranslations("sims.driven-oscillator.readout");
  const p = run.config.params;
  const f = (x: number, d = 3) => formatFixed(x, d, decimal);
  const deg = (rad: number) => `${formatFixed((rad * 180) / Math.PI, 1, decimal)}°`;
  const duration = frameTime(run.config, run.config.frames);
  const { steady, peak, free, quality } = run.scene;
  const m = measureSwing(run.timeline[0]!, run.config);
  const short = t("tooShort", { duration: f(duration, 0) });
  const rows: { label: string; value: string; note?: string | undefined }[] = [];

  rows.push(
    free.regime === "underdamped"
      ? { label: t("free"), value: `${f(free.omegaD)} rad/s`, note: t("freeNote") }
      : { label: t("free"), value: "—", note: t(free.regime === "critical" ? "critical" : "overdamped") },
    p.gamma > 0
      ? { label: t("decay"), value: `${f(1 / free.decay, 2)} s`, note: t("decayNote") }
      : { label: t("decay"), value: "—", note: t("noDamping") },
    { label: t("quality"), value: Number.isFinite(quality) ? f(quality, 2) : "∞" },
  );
  if (steady) {
    rows.push({ label: t("amplitude"), value: `${f(steady.amplitude)} m`, note: t("amplitudeNote") });
  } else {
    rows.push({ label: t("amplitude"), value: "—", note: t("grows") });
  }
  rows.push(
    Number.isFinite(m.amplitude)
      ? { label: t("measured"), value: `${f(m.amplitude)} m`, note: t("measuredNote") }
      : { label: t("measured"), value: "—", note: short },
  );
  if (steady) rows.push({ label: t("phase"), value: deg(steady.phase), note: t("phaseNote") });
  rows.push(
    Number.isFinite(m.phase)
      ? { label: t("phaseMeasured"), value: deg(m.phase), note: t("phaseMeasuredNote") }
      : { label: t("phaseMeasured"), value: "—", note: short },
    Number.isFinite(m.period)
      ? { label: t("period"), value: `${f(m.period)} s`, note: t("periodNote", { value: f((2 * Math.PI) / p.omega) }) }
      : { label: t("period"), value: "—", note: short },
    peak
      ? {
          label: t("peak"),
          value: `${f(peak.omega)} rad/s`,
          note: Number.isFinite(peak.amplitude) ? t("peakNote", { value: f(peak.amplitude) }) : t("peakInfinite"),
        }
      : { label: t("peak"), value: "—", note: t("noPeak") },
  );
  if (steady) rows.push({ label: t("power"), value: `${f(averagePower(p))} W/kg`, note: t("powerNote") });
  return <ReadoutTable title={t("title")} rows={rows} />;
}
