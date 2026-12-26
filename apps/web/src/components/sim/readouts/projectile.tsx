"use client";

import { formatFixed, frameTime, type Run } from "@phasorama/sim-core";
import { energy, type ProjectileParams, type ProjectileScene, type Shot } from "@phasorama/sims/projectile";
import { useTranslations } from "next-intl";
import { ReadoutTable } from "./Rows";

/**
 * The flight's numbers, measured on the run: the time of flight, range, highest point, the times up and down and the
 * landing, each beside its formula where one exists (the parabola of lesson 2, Lambert's W for drag ∝ v in lesson 3,
 * the throw straight up with drag ∝ v² in lesson 4) or beside the flight without air where none does; the best angle
 * with the run's air; the braking rate D of the laboratory's equation; and the energy per kilogram, ½v² + gy.
 */
export function ProjectileReadout({ run, decimal }: { run: Run<ProjectileParams, ProjectileScene>; decimal: "." | "," }) {
  const t = useTranslations("sims.projectile");
  const p = run.config.params;
  const s = run.scene;
  const fl = s.flight;
  const f = (x: number, d = 2) => formatFixed(x, d, decimal);
  const theory = s.theory;
  // Beside each measurement: the formula where the law has one, else the flight without air.
  const ref: Shot = theory ?? s.vacuum;
  const refKey = theory ? (p.law === "linear" ? "Lambert" : "Formula") : "Vacuum";
  const pct = (x: number) => `${f(100 * x, 0)}${decimal === "," ? "\u00a0%" : "%"}`;

  const rows: { label: string; value: string; note?: string | undefined }[] = [];
  if (!fl.landed) {
    rows.push({ label: t("readout.time"), value: t("readout.inAir"), note: t("readout.inAirNote", { duration: f(frameTime(run.config, run.frameCount - 1), 1) }) });
  } else {
    rows.push({ label: t("readout.time"), value: `T = ${f(fl.time)} s`, note: t(`readout.time${refKey}`, { t: f(ref.time) }) });
    rows.push({ label: t("readout.range"), value: `R = ${f(fl.range)} m`, note: t(`readout.range${refKey}`, { r: f(ref.range) }) });
  }
  rows.push({
    label: t("readout.top"),
    value: t("readout.topValue", { h: f(fl.apexHeight), t: f(fl.apexTime) }),
    note: t(`readout.top${refKey}`, { h: f(ref.apexHeight), t: f(ref.apexTime) }),
  });
  if (fl.landed) {
    rows.push({
      label: t("readout.updown"),
      value: t("readout.updownValue", { up: f(fl.apexTime), down: f(fl.time - fl.apexTime) }),
      note: t(`readout.updown${refKey}`, { up: f(ref.apexTime), down: f(ref.time - ref.apexTime) }),
    });
    rows.push({
      label: t("readout.landing"),
      value: t("readout.landingValue", { v: f(fl.impactSpeed, 1), a: f(fl.impactAngle, 1) }),
      note: t(`readout.landing${refKey}`, { v: f(ref.impactSpeed, 1), a: f(ref.impactAngle, 1) }),
    });
  }
  rows.push({
    label: t("readout.best"),
    value: t("readout.bestValue", { a: f(s.best.angle, 1), r: f(s.best.range) }),
    note: p.law === "none" ? t("readout.bestNoteNone") : t("readout.bestNote", { a: f(s.vacuumBest.angle, 1), r: f(s.vacuumBest.range) }),
  });
  if (p.law === "none") {
    rows.push({ label: t("readout.drag"), value: "D = 0", note: t("readout.dragNoneNote") });
  } else if (p.law === "linear") {
    rows.push({ label: t("readout.drag"), value: `D = g/vₜ = ${f(s.drag, 3)} s⁻¹`, note: t("readout.dragLinearNote", { x: f(s.start[2] / s.drag) }) });
  } else {
    const speed = Math.hypot(s.start[2], s.start[3]);
    rows.push({
      label: t("readout.drag"),
      value: t("readout.dragQuadraticValue", { start: f(s.drag * speed, 3), end: f(s.drag * fl.impactSpeed, 3) }),
      note: t(fl.landed ? "readout.dragQuadraticNote" : "readout.dragQuadraticAirNote"),
    });
  }
  const e0 = energy(p, s.start);
  const e1 = energy(p, fl.landing);
  rows.push({
    label: t("readout.energy"),
    value: `${f(e0, 1)} J/kg → ${f(e1, 1)} J/kg`,
    note: p.law === "none" ? t("readout.energyNoneNote") : t("readout.energyDragNote", { lost: pct(1 - e1 / e0) }),
  });
  return <ReadoutTable title={t("readout.title")} rows={rows} />;
}
