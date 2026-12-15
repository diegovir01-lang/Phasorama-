"use client";

import { formatFixed, formatScientific } from "@phasorama/sim-core";
import { energy, measuredPeriod, type PendulumParams, type PendulumScene } from "@phasorama/sims/pendulum";
import type { Run } from "@phasorama/sim-core";
import { useTranslations } from "next-intl";
import { ReadoutTable } from "./Rows";

/**
 * The pendulum laboratory's numbers: each period the theory gives beside the one measured on the run (two
 * downward crossings of θ = 0), and how much of the starting energy is left at the end.
 */
export function PendulumReadout({ run, decimal }: { run: Run<PendulumParams, PendulumScene>; decimal: "." | "," }) {
  const t = useTranslations("sims.pendulum.readout");
  const { g, L, gamma } = run.config.params;
  const f = (x: number, d: number) => formatFixed(x, d, decimal);
  const s = (x: number) => `${f(x, 3)} s`;
  const rel = (a: number, b: number) => {
    const r = Math.abs(a - b) / b;
    return r === 0 ? "0" : r < 1e-3 ? formatScientific(r, 1, decimal) : `${f(r * 100, 2)}${decimal === "," ? " %" : "%"}`;
  };
  const duration = run.config.frames * run.config.substeps * run.config.dt;
  const motion = run.scene.motions[0];
  const T0 = run.scene.smallAnglePeriod;
  const exact = gamma === 0 && motion?.kind === "swing" ? motion.period : Number.NaN;
  const measured = measuredPeriod(run);
  const w2 = g / L - (gamma * gamma) / 4;
  const twinTheory = w2 > 0 ? (2 * Math.PI) / Math.sqrt(w2) : Number.NaN;
  const twinMeasured = measuredPeriod(run, 0, true);
  const tl = run.timeline[0]!;
  const last = (run.frameCount - 1) * run.dim;
  const E0 = energy(run.config.params, tl[0]!, tl[1]!);
  const E1 = energy(run.config.params, tl[last]!, tl[last + 1]!);

  const why = (kind: "exact" | "measured") => {
    if (motion?.kind === "rest") return t("rest");
    if (motion?.kind === "spin" || motion?.kind === "separatrix") return t("spin");
    if (kind === "exact" && gamma > 0) return t("damped");
    return t("tooShort", { duration: f(duration, 0) });
  };
  const rows = [
    { label: t("T0"), value: s(T0) },
    Number.isFinite(exact) ? { label: t("exact"), value: s(exact), note: t("ratio", { ratio: f(exact / T0, 3) }) } : { label: t("exact"), value: "—", note: why("exact") },
    Number.isFinite(measured)
      ? { label: t("measured"), value: s(measured), note: Number.isFinite(exact) ? t("difference", { diff: rel(measured, exact) }) : undefined }
      : { label: t("measured"), value: "—", note: why("measured") },
    Number.isFinite(twinTheory) ? { label: t("twinTheory"), value: s(twinTheory) } : { label: t("twinTheory"), value: "—", note: t("overdamped") },
    Number.isFinite(twinMeasured)
      ? { label: t("twinMeasured"), value: s(twinMeasured), note: Number.isFinite(twinTheory) ? t("difference", { diff: rel(twinMeasured, twinTheory) }) : undefined }
      : { label: t("twinMeasured"), value: "—", note: motion?.kind === "rest" ? t("rest") : t("tooShort", { duration: f(duration, 0) }) },
    E0 > 0
      ? gamma === 0
        ? { label: t("energy"), value: rel(E1, E0), note: t("energyConserved") }
        : { label: t("energyLeft"), value: `${f((E1 / E0) * 100, 1)}${decimal === "," ? " %" : "%"}`, note: t("energyDamped", { duration: f(duration, 0) }) }
      : { label: t("energy"), value: "0", note: t("rest") },
  ];
  return <ReadoutTable title={t("title")} rows={rows} />;
}
