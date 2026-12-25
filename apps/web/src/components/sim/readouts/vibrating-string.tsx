"use client";

import { formatFixed, frameTime, type Run } from "@phasorama/sim-core";
import { energies, harmonic, measureTiming, type StringParams, type StringScene } from "@phasorama/sims/vibrating-string";
import { useTranslations } from "next-intl";
import { ReadoutTable } from "./Rows";

/**
 * The string's numbers: the wave speed √(T/μ) (lesson 1), the harmonics' frequencies nc/2L (lesson 3), the time the start
 * takes to come back, 2L/c, and to appear mirrored, L/c (lesson 2), each measured on the run, the start's energy by
 * harmonic with the ones it lacks (lesson 4), and the energy on the points at the start and the end.
 */
export function StringReadout({ run, decimal }: { run: Run<StringParams, StringScene>; decimal: "." | "," }) {
  const t = useTranslations("sims.vibrating-string");
  const p = run.config.params;
  const s = run.scene;
  const f = (x: number, d = 2) => formatFixed(x, d, decimal);
  const n = run.config.frames;
  const duration = frameTime(run.config, n);
  const timing = measureTiming(run);
  const tl = run.timeline[0]!;
  const start = energies(p, tl.subarray(0, run.dim)).total;
  const end = energies(p, tl.subarray(n * run.dim, (n + 1) * run.dim)).total;
  const one = p.shape === "harmonic";

  const rows: { label: string; value: string; note?: string | undefined }[] = [
    { label: t("readout.speed"), value: `c = ${f(s.speed)} m/s`, note: t("readout.speedNote", { cross: f(1 / s.speed) }) },
    {
      label: t("readout.fundamental"),
      value: `f₁ = ${f(s.fundamental)} Hz`,
      note: t("readout.fundamentalNote", { f2: f(harmonic(p, 2).frequency), f3: f(harmonic(p, 3).frequency) }),
    },
    {
      label: t(one ? (p.gamma > 0 ? "readout.periodHarmonicDamped" : "readout.periodHarmonic") : "readout.period"),
      value: `${f(s.period)} s`,
      note: Number.isFinite(timing.period)
        ? t(p.gamma > 0 && !one ? "readout.periodDampedNote" : "readout.periodNote", { t: f(timing.period) })
        : t("readout.tooShort", { duration: f(duration, 0) }),
    },
  ];
  if (!one) {
    rows.push({
      label: t("readout.mirror"),
      value: `${f(s.mirror)} s`,
      note: Number.isFinite(timing.mirror) ? t("readout.mirrorNote", { t: f(timing.mirror) }) : t("readout.tooShort", { duration: f(duration, 0) }),
    });
  }

  const ranked = Array.from(s.shares, (share, i) => ({ n: i + 1, share }))
    .filter((h) => h.share > 1e-9)
    .sort((a, b) => b.share - a.share)
    .slice(0, 3);
  const missing = Array.from(s.shares, (share, i) => ({ n: i + 1, share })).filter((h) => h.share <= 1e-12);
  rows.push({
    label: t("readout.shares"),
    // No-break spaces keep each share whole on a narrow screen: 21.4% in English, 21,4 % in Spanish.
    value: ranked.map((h) => `E${subscript(h.n)}\u00a0${f(100 * h.share, 1)}${decimal === "," ? "\u00a0%" : "%"}`).join(", "),
    note: one
      ? t("readout.sharesNoteOne")
      : missing.length === 0
        ? t("readout.sharesNoteAll")
        : t("readout.sharesNote", { missing: missing.map((h) => String(h.n)).join(", ") }),
  });
  rows.push({
    label: t("readout.energy"),
    value: `${f(1000 * s.energy, 3)} mJ`,
    note:
      p.gamma > 0
        ? t("readout.energyDampedNote", { start: f(1000 * start, 3), end: f(1000 * end, 3), predicted: f(1000 * start * Math.exp(-p.gamma * duration), 3) })
        : t("readout.energyNote", { start: f(1000 * start, 3), end: f(1000 * end, 3) }),
  });
  return <ReadoutTable title={t("readout.title")} rows={rows} />;
}

const SUB = "₀₁₂₃₄₅₆₇₈₉";
const subscript = (n: number) => [...String(n)].map((d) => SUB[Number(d)]).join("");
