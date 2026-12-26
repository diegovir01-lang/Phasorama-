"use client";

import { formatFixed, type Run } from "@phasorama/sim-core";
import type { MotionParams, MotionScene } from "@phasorama/sims/accelerated-motion";
import { useTranslations } from "next-intl";
import { ReadoutTable } from "./Rows";

/**
 * The run's numbers at its last frame, each beside the formula of the lessons that predicts it: A's position and
 * velocity (x₀ + v₀t + ½at², v₀ + at, with the reaction time when there is one), its average velocity and v² while
 * the acceleration has held throughout, where it stops or turns back, and, with B on the line, when the two meet and
 * when they move at the same velocity.
 */
export function AcceleratedMotionReadout({ run, decimal }: { run: Run<MotionParams, MotionScene>; decimal: "." | "," }) {
  const t = useTranslations("sims.accelerated-motion");
  const p = run.config.params;
  const s = run.scene;
  const f = (x: number, d = 2) => formatFixed(x, d, decimal);
  const last = (run.frameCount - 1) * run.dim;
  const tl = run.timeline[0]!;
  const time = tl[last]!;
  const x = tl[last + 1]!;
  const v = tl[last + 2]!;
  // When A has come to rest and stayed there, the formulas no longer hold; before its reaction time ends, a has not acted.
  const rest = s.stopA !== null && s.stopA.time <= time;
  const tau = Math.max(0, time - p.reaction);
  const delayed = p.reaction > 0;
  const fx = p.x0 + p.v0 * time + 0.5 * p.a * tau * tau;
  const fv = p.v0 + p.a * tau;
  const steady = !delayed && !rest && time > 0;

  const rows: { label: string; value: string; note?: string | undefined }[] = [];
  rows.push({ label: t("readout.time"), value: t("readout.timeValue", { t: f(time) }), note: t(s.endReason === "ground" ? "readout.timeGround" : "readout.timeEnd") });
  rows.push({
    label: t("readout.position"),
    value: `x = ${f(x)} m`,
    note: rest ? t("readout.positionRestNote", { t: f(s.stopA!.time) }) : t(delayed ? "readout.positionDelayNote" : "readout.positionNote", { x: f(fx) }),
  });
  rows.push({
    label: t("readout.velocity"),
    value: `v = ${f(v)} m/s`,
    note: rest ? t("readout.velocityRestNote") : t(delayed ? "readout.velocityDelayNote" : "readout.velocityNote", { v: f(fv) }),
  });
  if (steady) {
    rows.push({ label: t("readout.average"), value: t("readout.averageValue", { v: f((x - p.x0) / time) }), note: t("readout.averageNote", { v: f((p.v0 + v) / 2) }) });
    rows.push({ label: t("readout.timeless"), value: t("readout.timelessValue", { v2: f(v * v) }), note: t("readout.timelessNote", { v2: f(p.v0 * p.v0 + 2 * p.a * (x - p.x0)) }) });
  }
  // Where A's velocity reaches zero, from the formulas: v₀/|a| after the acceleration starts, v₀tᵣ + v₀²/2|a| on.
  const point = s.stopA ?? s.turnA;
  if (point && point.time <= time) {
    const key = s.stopA ? "stop" : "turn";
    const tb = Math.abs(p.v0 / p.a);
    const d = Math.abs(p.v0) * p.reaction + (p.v0 * p.v0) / (2 * Math.abs(p.a));
    rows.push({
      label: t(`readout.${key}`),
      value: t(`readout.${key}Value`, { t: f(point.time), x: f(point.x) }),
      note: t(`readout.${key}Note`, { reaction: delayed ? "yes" : "no", tb: f(tb), d: f(d) }),
    });
  } else if (!s.b) {
    rows.push({ label: t("readout.noStop"), value: t("readout.noStopValue"), note: t("readout.noStopNote") });
  }
  if (s.b) {
    const meet = s.meetings[0];
    rows.push({ label: t("readout.meet"), value: meet ? t("readout.meetValue", { t: f(meet.time), x: f(meet.x) }) : t("readout.noMeet"), note: t("readout.meetNote") });
    const eq = s.equalSpeeds[0];
    rows.push({ label: t("readout.equal"), value: eq ? t("readout.equalValue", { t: f(eq.time), gap: f(eq.gap) }) : t("readout.noEqual"), note: eq ? t("readout.equalNote") : undefined });
  }
  return <ReadoutTable title={t("readout.title")} rows={rows} />;
}
