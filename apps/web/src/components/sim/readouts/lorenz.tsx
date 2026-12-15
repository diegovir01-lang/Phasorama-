"use client";

import { formatFixed, formatScientific, frameTime, type Run } from "@phasorama/sim-core";
import { powerLabel, separationAt, separationRate, type LorenzParams, type LorenzScene } from "@phasorama/sims/lorenz";
import { useTranslations } from "next-intl";
import { ReadoutTable } from "./Rows";

/**
 * The Lorenz laboratory's numbers: where the equilibria are and whether they attract (from the eigenvalues of
 * the Jacobian), the Hopf value for the current σ and β, and the separation's measured growth.
 */
export function LorenzReadout({ run, decimal }: { run: Run<LorenzParams, LorenzScene>; decimal: "." | "," }) {
  const t = useTranslations("sims.lorenz.readout");
  const p = run.config.params;
  const f = (x: number, d: number) => formatFixed(x, d, decimal);
  const sep = decimal === "," ? "; " : ", ";
  const maxRe = (e: LorenzScene["equilibria"][number]) => Math.max(...e.eigenvalues.map((z) => z.re));
  const origin = run.scene.equilibria.find((e) => e.id === "origin")!;
  const c = run.scene.equilibria.find((e) => e.id === "cPlus");
  const rhoH = run.scene.rhoHopf;
  const tl = run.timeline[0]!;
  const times: number[] = [];
  const seps: number[] = [];
  for (let k = 0; k < run.frameCount; k++) {
    times.push(frameTime(run.config, k));
    seps.push(separationAt(tl, k));
  }
  const rate = separationRate(times, seps);
  const reach = seps.findIndex((d) => d >= 1);
  const duration = run.config.frames * run.config.substeps * run.config.dt;
  const final = seps[seps.length - 1]!;
  const stability = (re: number) => (re < 0 ? t("stable") : t("unstable"));
  const rows = [
    { label: t("rhoH"), value: Number.isFinite(rhoH) ? f(rhoH, 2) : "—", note: Number.isFinite(rhoH) ? undefined : t("noHopf") },
    { label: t("origin"), value: stability(maxRe(origin)), note: t("largest", { re: f(maxRe(origin), 2) }) },
    c
      ? { label: t("centres"), value: `(±${f(c.point[0], 2)}${sep}±${f(c.point[1], 2)}${sep}${f(c.point[2], 2)})` }
      : { label: t("centres"), value: "—", note: t("noCentres") },
    c ? { label: t("centresStability"), value: stability(maxRe(c)), note: t("largest", { re: f(maxRe(c), 3) }) } : { label: t("centresStability"), value: "—" },
    { label: t("start"), value: powerLabel(p.separation) },
    Number.isFinite(rate)
      ? { label: t("rate"), value: `${f(rate, 2)} s⁻¹`, note: rate > 0 ? t("doubling", { time: f(Math.LN2 / rate, 2) }) : t("shrinking") }
      : { label: t("rate"), value: "—", note: t("noRate") },
    reach >= 0 ? { label: t("reach"), value: `${f(times[reach]!, 1)} s` } : { label: t("reach"), value: "—", note: t("neverReaches", { duration: f(duration, 0) }) },
    { label: t("final"), value: final >= 0.01 ? f(final, 2) : formatScientific(final, 1, decimal) },
  ];
  return <ReadoutTable title={t("title")} rows={rows} />;
}
