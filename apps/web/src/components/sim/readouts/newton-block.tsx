"use client";

import { formatFixed, type Run } from "@phasorama/sim-core";
import { G, type BlockParams, type BlockScene } from "@phasorama/sims/newton-block";
import { useTranslations } from "next-intl";
import { ReadoutTable } from "./Rows";

/**
 * The run's numbers beside the laws of the lessons: the weight, the normal force mg cos θ, the most static friction
 * can hold and whether the block starts; at the last frame, the net force F − mg sin θ + f, the acceleration ΣF/m, the
 * velocity and the position (beside v₀ + at and v₀t + ½at² while the forces have not changed); where the block comes
 * to rest (beside v₀/(μ_k g) and v₀²/(2μ_k g) on a level floor with no push) or turns back.
 */
export function NewtonBlockReadout({ run, decimal }: { run: Run<BlockParams, BlockScene>; decimal: "." | "," }) {
  const t = useTranslations("sims.newton-block");
  const p = run.config.params;
  const s = run.scene;
  const f = (x: number, d = 2) => formatFixed(x, d, decimal);
  const last = (run.frameCount - 1) * run.dim;
  const tl = run.timeline[0]!;
  const time = tl[last]!;
  const x = tl[last + 1]!;
  const v = tl[last + 2]!;
  const a = tl[last + 3]!;
  const push = tl[last + 4]!;
  const friction = tl[last + 5]!;
  const first = s.pieces[0]!;
  const changes = s.pieces.filter((q) => q.t <= time).length - 1;
  const D = Math.abs(first.push - s.along);

  const rows: { label: string; value: string; note?: string | undefined }[] = [];
  rows.push({ label: t("readout.time"), value: t("readout.timeValue", { t: f(time) }), note: t("readout.timeNote") });
  rows.push({ label: t("readout.weight"), value: t("readout.weightValue", { w: f(s.weight) }), note: t("readout.weightNote") });
  rows.push({ label: t("readout.normal"), value: t("readout.normalValue", { n: f(s.normal) }), note: t("readout.normalNote", { level: p.theta === 0 ? "yes" : "no", n: f(p.m * G * Math.cos((p.theta * Math.PI) / 180)) }) });
  rows.push({ label: t("readout.hold"), value: t("readout.holdValue", { h: f(s.holdMax) }), note: t("readout.holdNote", { d: f(D) }) });
  if (p.v0 === 0) {
    const moves = first.motion !== 0;
    rows.push({ label: t("readout.start"), value: t(moves ? "readout.startYes" : "readout.startNo"), note: t("readout.startNote", { moves: moves ? "yes" : "no", d: f(D) }) });
  }
  rows.push({ label: t("readout.net"), value: t("readout.netValue", { net: f(p.m * a) }), note: t("readout.netNote", { F: f(push), along: f(s.along), f: f(friction) }) });
  rows.push({ label: t("readout.acceleration"), value: t("readout.accelerationValue", { a: f(a) }), note: t("readout.accelerationNote", { a: f((push - s.along + friction) / p.m) }) });
  const steady = changes === 0;
  rows.push({
    label: t("readout.velocity"),
    value: t("readout.velocityValue", { v: f(v) }),
    note: steady ? t("readout.velocityNote", { v: f(p.v0 + first.a * time) }) : t("readout.velocityStretches", { n: changes }),
  });
  rows.push({ label: t("readout.position"), value: t("readout.positionValue", { x: f(x) }), note: steady ? t("readout.positionNote", { x: f(p.v0 * time + 0.5 * first.a * time * time) }) : undefined });
  const stop = s.stops[0];
  if (stop && stop.time <= time) {
    // On a level floor with no push, the formulas of lesson 4; otherwise, where v reaches 0.
    const plain = p.theta === 0 && s.pieces.length === 2 && first.push === 0 && p.muK > 0;
    rows.push({
      label: t("readout.stop"),
      value: t("readout.stopValue", { t: f(stop.time), x: f(stop.x) }),
      note: plain ? t("readout.stopNote", { tb: f(Math.abs(p.v0) / (p.muK * G)), d: f((p.v0 * p.v0) / (2 * p.muK * G)) }) : t("readout.stopNoteOther"),
    });
  }
  const turn = s.turns[0];
  if (turn && turn.time <= time) rows.push({ label: t("readout.turn"), value: t("readout.turnValue", { t: f(turn.time), x: f(turn.x) }), note: t("readout.turnNote") });
  return <ReadoutTable title={t("readout.title")} rows={rows} />;
}
