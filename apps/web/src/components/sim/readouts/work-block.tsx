"use client";

import { formatFixed, type Run } from "@phasorama/sim-core";
import { G, hasPull, type WorkParams, type WorkScene } from "@phasorama/sims/work-block";
import { useTranslations } from "next-intl";
import { ReadoutTable } from "./Rows";

/**
 * The run's numbers at its last frame beside the formulas of the lessons: the displacement, the kinetic energy, the
 * work of the rope (F cos φ times the part of its stretch crossed), of the normal force (none), of gravity (−mg Δh), of
 * friction (−μ_k N times the distance slid), of the spring (½k(x₀² − x²)), and their sum beside K − K₀; the rope's power
 * F v cos φ while it pulls; where the block leaves the rope's stretch, comes to rest (beside v₀²/(2μ_k g) when only
 * friction acts on a level floor), turns back, passes back through its start, and how far it compresses the spring.
 */
export function WorkBlockReadout({ run, decimal }: { run: Run<WorkParams, WorkScene>; decimal: "." | "," }) {
  const t = useTranslations("sims.work-block");
  const p = run.config.params;
  const s = run.scene;
  const f = (x: number, d = 2) => formatFixed(x, d, decimal);
  const last = (run.frameCount - 1) * run.dim;
  const tl = run.timeline[0]!;
  const time = tl[last]!;
  const x = tl[last + 1]!;
  const v = tl[last + 2]!;
  const pull = tl[last + 4]!;
  const [wF, wg, wf, ws, K] = [tl[last + 8]!, tl[last + 9]!, tl[last + 10]!, tl[last + 11]!, tl[last + 12]!];

  // The distance slid, and whether friction kept one value all along (the normal force can change where the rope stops).
  let slid = 0;
  const kinetic = new Set<number>();
  s.pieces.forEach((q, i) => {
    if (q.motion === 0 || q.t > time) return;
    const next = s.pieces[i + 1];
    const end = next && next.t <= time ? next.x : x;
    slid += Math.abs(end - q.x);
    kinetic.add(Math.abs(q.friction));
  });
  const lo = p.x0;
  const hi = p.x0 + p.reach;
  const crossed = Math.max(lo, Math.min(hi, x)) - lo;

  const rows: { label: string; value: string; note?: string | undefined }[] = [];
  rows.push({ label: t("readout.time"), value: t("readout.timeValue", { t: f(time) }), note: t("readout.timeNote") });
  rows.push({ label: t("readout.displacement"), value: t("readout.displacementValue", { d: f(x - p.x0) }), note: t("readout.displacementNote", { x0: f(p.x0), x: f(x) }) });
  rows.push({ label: t("readout.kinetic"), value: t("readout.kineticValue", { K: f(K) }), note: t("readout.kineticNote", { v: f(v), K0: f(s.K0) }) });
  rows.push({
    label: t("readout.rope"),
    value: t("readout.ropeValue", { w: f(wF) }),
    note: t("readout.ropeNote", { pulled: hasPull(p) ? "yes" : "no", F: f(p.F, 1), phi: f(p.phi, 0), len: f(crossed) }),
  });
  rows.push({ label: t("readout.normal"), value: t("readout.normalValue"), note: t("readout.normalNote") });
  rows.push({
    label: t("readout.gravity"),
    value: t("readout.gravityValue", { w: f(wg) }),
    note: t("readout.gravityNote", { level: p.theta === 0 ? "yes" : "no", h: f((x - p.x0) * Math.sin((p.theta * Math.PI) / 180)) }),
  });
  const steady = kinetic.size <= 1;
  rows.push({
    label: t("readout.friction"),
    value: t("readout.frictionValue", { w: f(wf) }),
    note: t("readout.frictionNote", { steady: steady ? "yes" : "no", f: f([...kinetic][0] ?? 0), s: f(slid) }),
  });
  if (p.k > 0) {
    rows.push({
      label: t("readout.spring"),
      value: t("readout.springValue", { w: f(ws) }),
      note: t("readout.springNote", { k: f(p.k, 0), c0: f(Math.min(p.x0, 0)), c1: f(Math.min(x, 0)) }),
    });
  }
  rows.push({ label: t("readout.net"), value: t("readout.netValue", { w: f(wF + wg + wf + ws) }), note: t("readout.netNote", { dK: f(K - s.K0) }) });
  if (pull !== 0 && v !== 0) rows.push({ label: t("readout.power"), value: t("readout.powerValue", { P: f(pull * v) }), note: t("readout.powerNote") });
  const release = s.releases[0];
  if (release && release.time <= time) rows.push({ label: t("readout.release"), value: t("readout.releaseValue", { t: f(release.time), v: f(release.v) }), note: t("readout.releaseNote", { x: f(hi) }) });
  const stop = s.stops[0];
  if (stop && stop.time <= time) {
    // Only friction acting on a level floor: the braking distance of lesson 3.
    const plain = p.theta === 0 && !hasPull(p) && p.k === 0 && p.muK > 0 && s.pieces.length === 2;
    rows.push({
      label: t("readout.stop"),
      value: t("readout.stopValue", { t: f(stop.time), x: f(stop.x) }),
      note: plain ? t("readout.stopNote", { d: f((p.v0 * p.v0) / (2 * p.muK * G)) }) : t("readout.stopNoteOther"),
    });
  }
  const turn = s.turns[0];
  if (turn && turn.time <= time) rows.push({ label: t("readout.turn"), value: t("readout.turnValue", { t: f(turn.time), x: f(turn.x) }), note: t("readout.turnNote") });
  const back = s.returns[0];
  if (back && back.time <= time) rows.push({ label: t("readout.back"), value: t("readout.backValue", { t: f(back.time), v: f(back.v) }), note: t("readout.backNote") });
  if (s.compression > 0) rows.push({ label: t("readout.compression"), value: t("readout.compressionValue", { c: f(s.compression) }), note: t("readout.compressionNote") });
  const leave = s.contacts.find((c) => !c.enter && c.time <= time);
  if (leave) rows.push({ label: t("readout.leave"), value: t("readout.leaveValue", { t: f(leave.time), v: f(leave.v) }), note: t("readout.leaveNote") });
  return <ReadoutTable title={t("readout.title")} rows={rows} />;
}
