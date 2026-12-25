"use client";

import { formatFixed, frameTime, type Run } from "@phasorama/sim-core";
import { CRITICAL_FORCE, energy, fate, measurePeriod, trappedFrame, type WellEquilibrium, type WellParams, type WellScene } from "@phasorama/sims/double-well";
import { useTranslations } from "next-intl";
import { ReadoutTable } from "./Rows";

/**
 * The double well's numbers: how many equilibria the push leaves, each one's trace, determinant, eigenvalues and
 * kind (lessons 1 to 3), the friction that separates a spiral from a node, and for the followed ball its energy, the
 * valley it ends in and when that is decided (lesson 4), and its last turn timed beside the 2π/ω its valley's
 * linearization predicts.
 */
export function WellReadout({ run, decimal }: { run: Run<WellParams, WellScene>; decimal: "." | "," }) {
  const t = useTranslations("sims.double-well");
  const p = run.config.params;
  const s = run.scene;
  const f = (x: number, d = 2) => formatFixed(x, d, decimal);
  const sep = decimal === "," ? "; " : ", ";
  const eig = (e: WellEquilibrium) => {
    const [a, b] = e.eigenvalues;
    if (a.im !== 0) return `${Math.abs(a.re) < 5e-13 ? "" : f(a.re)} ± ${f(Math.abs(a.im))}i`;
    return `${f(a.re)}${sep}${f(b.re)}`;
  };
  const tl = run.timeline[0]!;
  const n = run.config.frames;
  const end = fate(p, tl[2 * n]!, tl[2 * n + 1]!);
  const three = s.equilibria.length === 3;

  const rows: { label: string; value: string; note?: string | undefined }[] = [
    {
      label: t("readout.count"),
      value: String(s.equilibria.length),
      note: t(three ? "readout.countThree" : "readout.countOne", { force: f(Math.abs(p.force)), critical: f(CRITICAL_FORCE, 3) }),
    },
  ];
  for (const e of s.equilibria) {
    rows.push({
      label: t(`readout.role.${e.role}`, { x: f(e.x, 3) }),
      value: `${t(`kinds.${e.classification.kind}`)}: λ = ${eig(e)}`,
      note: t("readout.eqNote", { trace: f(e.trace), det: f(e.det) }),
    });
  }

  // The valley the followed ball ends in, or else the deepest one: its threshold and its linear period.
  const valleys = s.equilibria.filter((e) => e.role !== "hump");
  const valley = valleys.find((e) => e.role === end) ?? valleys.reduce((a, b) => (b.energy < a.energy ? b : a));
  if (valley.nodeAbove !== null) {
    rows.push({
      label: t("readout.threshold", { x: f(valley.x, 3) }),
      value: `γ = ${f(p.gamma)} ${p.gamma < valley.nodeAbove ? "<" : "≥"} ${f(valley.nodeAbove)}`,
      note: p.gamma < 0 ? t("readout.thresholdPumped") : t(p.gamma < valley.nodeAbove ? "readout.thresholdSpiral" : "readout.thresholdNode"),
    });
  }

  const e0 = energy(p, tl[0]!, tl[1]!);
  const e1 = energy(p, tl[2 * n]!, tl[2 * n + 1]!);
  const hump = s.saddle;
  rows.push({
    label: t("readout.energy"),
    value: Number.isFinite(e1) ? `${f(e0, 3)} → ${f(e1, 3)}` : "—",
    note: hump ? t("readout.energyHump", { hump: f(hump.energy, 3) }) : t("readout.energyNoHump"),
  });
  const k = trappedFrame(p, tl, n);
  rows.push({
    label: t("readout.fate"),
    value: t(`readout.fates.${end}`),
    note:
      end === "undecided"
        ? t(p.gamma < 0 ? "readout.fatePumped" : "readout.fateOpen")
        : p.gamma === 0
          ? t("readout.fateCircles")
          : k === 0
            ? t("readout.fateFromStart")
            : t("readout.fateAt", { t: f(frameTime(run.config, k), 2) }),
  });

  const turns = measurePeriod(p, tl, run.config);
  const omega = Math.abs(valley.eigenvalues[0].im);
  rows.push({
    label: t("readout.period"),
    value: Number.isFinite(turns.period) ? f(turns.period, 3) : "—",
    note:
      omega > 0
        ? t("readout.periodNote", { linear: f((2 * Math.PI) / omega, 3), x: f(valley.x, 3) })
        : t("readout.periodNode"),
  });
  return <ReadoutTable title={t("readout.title")} rows={rows} />;
}
