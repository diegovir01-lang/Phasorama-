"use client";

import { formatFixed, type Run } from "@phasorama/sim-core";
import { heightAt, type EnergyParams, type EnergyScene } from "@phasorama/sims/energy-track";
import { useTranslations } from "next-intl";
import { ReadoutTable } from "./Rows";

/**
 * The run's numbers at its last frame beside the formulas of the lessons: where the car is and how high, its kinetic
 * energy ½mv², its gravitational potential energy mg(h − h_ref), the spring's ½kx², and their sum E beside E₀; the
 * interval where U(x) ≤ E; where it first turns back and first passes a level point of the track, beside
 * √(2(E − U)/m); how far it compresses the spring and the speed it leaves it with.
 */
export function EnergyTrackReadout({ run, decimal }: { run: Run<EnergyParams, EnergyScene>; decimal: "." | "," }) {
  const t = useTranslations("sims.energy-track");
  const p = run.config.params;
  const s = run.scene;
  const f = (x: number, d = 2) => formatFixed(x, d, decimal);
  const last = (run.frameCount - 1) * run.dim;
  const tl = run.timeline[0]!;
  const [time, x, v, h, K, Ug, Ue, E] = Array.from(tl.subarray(last, last + 8));

  const rows: { label: string; value: string; note?: string | undefined }[] = [];
  rows.push({ label: t("readout.time"), value: t("readout.timeValue", { t: f(time!) }), note: t("readout.timeNote", { exits: s.exit ? "yes" : "no" }) });
  rows.push({ label: t("readout.position"), value: t("readout.positionValue", { x: f(x!), h: f(h!) }), note: t("readout.positionNote", { x0: f(p.x0), h0: f(s.h0) }) });
  rows.push({ label: t("readout.kinetic"), value: t("readout.kineticValue", { K: f(K!) }), note: t("readout.kineticNote", { v: f(v!), K0: f(s.start.K) }) });
  rows.push({
    label: t("readout.gravity"),
    value: t("readout.gravityValue", { U: f(Ug!) }),
    note: t("readout.gravityNote", { m: f(p.m, 1), h: f(h!), href: f(p.href, 1), U0: f(s.start.gravity) }),
  });
  if (p.k > 0) {
    rows.push({
      label: t("readout.spring"),
      value: t("readout.springValue", { U: f(Ue!) }),
      note: t("readout.springNote", { pressed: x! < 0 ? "yes" : "no", k: f(p.k, 0), c: f(-x!), U0: f(s.start.spring) }),
    });
  }
  rows.push({ label: t("readout.total"), value: t("readout.totalValue", { E: f(E!) }), note: t("readout.totalNote", { E0: f(s.start.E) }) });
  const reg = s.region;
  rows.push({
    label: t("readout.region"),
    value: t("readout.regionValue", { wall: reg.wall ? "yes" : "no", left: f(reg.left), escapes: reg.escapes ? "yes" : "no", right: f(reg.right) }),
    note: t("readout.regionNote"),
  });
  const turn = s.events.find((e) => e.kind === "turn" && e.time <= time!);
  if (turn) {
    rows.push({
      label: t("readout.turn"),
      value: t("readout.turnValue", { t: f(turn.time), x: f(turn.x), h: f(heightAt(s.profile, turn.x)) }),
      note: t("readout.turnNote", { spring: turn.x < 0 ? "yes" : "no" }),
    });
  }
  const pass = s.events.find((e) => e.kind === "pass" && e.time <= time!);
  if (pass) {
    rows.push({ label: t("readout.pass"), value: t("readout.passValue", { x: f(pass.x), h: f(heightAt(s.profile, pass.x)), v: f(Math.abs(pass.v)) }), note: t("readout.passNote") });
  }
  if (s.compression > 0) rows.push({ label: t("readout.compression"), value: t("readout.compressionValue", { c: f(s.compression) }), note: t("readout.compressionNote") });
  const leave = s.events.find((e) => e.kind === "leave" && e.time <= time!);
  if (leave) rows.push({ label: t("readout.leave"), value: t("readout.leaveValue", { t: f(leave.time), v: f(leave.v) }), note: t("readout.leaveNote") });
  return <ReadoutTable title={t("readout.title")} rows={rows} />;
}
