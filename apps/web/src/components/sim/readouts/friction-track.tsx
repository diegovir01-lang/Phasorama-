"use client";

import { formatFixed, type Run } from "@phasorama/sim-core";
import { heightAt, type FrictionParams, type FrictionScene } from "@phasorama/sims/friction-track";
import { useTranslations } from "next-intl";
import { ReadoutTable } from "./Rows";

/**
 * The run's numbers at its last frame beside the formulas of the lessons: where the car is and how high, its kinetic
 * energy ½mv², its gravitational potential energy mgh, the spring's ½kx², their sum E beside E₀, the thermal energy Q
 * friction has taken with E + Q beside E₀; the rough stretch and its μ; where the car first turns back, where friction
 * holds it, and where it leaves the track.
 */
export function FrictionTrackReadout({ run, decimal }: { run: Run<FrictionParams, FrictionScene>; decimal: "." | "," }) {
  const t = useTranslations("sims.friction-track");
  const p = run.config.params;
  const s = run.scene;
  const f = (x: number, d = 2) => formatFixed(x, d, decimal);
  const last = (run.frameCount - 1) * run.dim;
  const tl = run.timeline[0]!;
  const [time, x, v, h, K, Ug, Ue, Q, E] = Array.from(tl.subarray(last, last + 9));

  const rows: { label: string; value: string; note?: string | undefined }[] = [];
  rows.push({ label: t("readout.time"), value: t("readout.timeValue", { t: f(time!) }), note: t("readout.timeNote", { exits: s.exit ? "yes" : "no" }) });
  rows.push({ label: t("readout.position"), value: t("readout.positionValue", { x: f(x!), h: f(h!) }), note: t("readout.positionNote", { x0: f(p.x0), h0: f(s.h0) }) });
  rows.push({ label: t("readout.kinetic"), value: t("readout.kineticValue", { K: f(K!) }), note: t("readout.kineticNote", { v: f(v!), K0: f(s.start.K) }) });
  rows.push({ label: t("readout.gravity"), value: t("readout.gravityValue", { U: f(Ug!) }), note: t("readout.gravityNote", { m: f(p.m, 1), h: f(h!), U0: f(s.start.gravity) }) });
  if (p.k > 0) {
    rows.push({
      label: t("readout.spring"),
      value: t("readout.springValue", { U: f(Ue!) }),
      note: t("readout.springNote", { pressed: x! < 0 ? "yes" : "no", k: f(p.k, 0), c: f(-x!), U0: f(s.start.spring) }),
    });
  }
  rows.push({ label: t("readout.total"), value: t("readout.totalValue", { E: f(E!) }), note: t("readout.totalNote", { E0: f(s.start.E) }) });
  rows.push({ label: t("readout.heat"), value: t("readout.heatValue", { Q: f(Q!) }), note: t("readout.heatNote", { sum: f(E! + Q!) }) });
  rows.push({
    label: t("readout.rough"),
    value: t("readout.roughValue", { rough: s.rough ? "yes" : "no", mu: f(p.mu), xa: f(s.rough?.lo ?? 0, 1), xb: f(s.rough?.hi ?? 0, 1) }),
    note: t("readout.roughNote", { rough: s.rough ? "yes" : "no" }),
  });
  const turn = s.events.find((e) => e.kind === "turn" && e.time <= time!);
  if (turn) rows.push({ label: t("readout.turn"), value: t("readout.turnValue", { t: f(turn.time), x: f(turn.x), h: f(heightAt(s.profile, turn.x)) }), note: t("readout.turnNote") });
  if (s.stop && s.stop.time <= time!) rows.push({ label: t("readout.stop"), value: t("readout.stopValue", { t: f(s.stop.time), x: f(s.stop.x) }), note: t("readout.stopNote") });
  if (s.exit) rows.push({ label: t("readout.exit"), value: t("readout.exitValue", { t: f(s.exit.time), v: f(Math.abs(s.exit.v)) }), note: t("readout.exitNote") });
  return <ReadoutTable title={t("readout.title")} rows={rows} />;
}
