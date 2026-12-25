"use client";

import { formatFixed, frameTime, type Run } from "@phasorama/sim-core";
import { energies, measureSwing, normal, type CoupledParams, type CoupledScene } from "@phasorama/sims/coupled-oscillators";
import { useTranslations } from "next-intl";
import { ReadoutTable } from "./Rows";

/**
 * The coupled oscillators' numbers: the two modes' frequencies (lesson 2), the start split into the modes and each
 * mode's energy at the start and the end (lesson 3), the masses' energies, the exchange time π/(ω₂ − ω₁) beside the
 * moment mass 1 was stillest on the run (lesson 3), the last swing of mass 1 measured against the theory, and with a
 * drive the steady swings and the frequencies of the resonances and of the stillness of mass 1 (lesson 4).
 */
export function CoupledReadout({ run, decimal }: { run: Run<CoupledParams, CoupledScene>; decimal: "." | "," }) {
  const t = useTranslations("sims.coupled-oscillators");
  const p = run.config.params;
  const s = run.scene;
  const [m1, m2] = s.modes;
  const tl = run.timeline[0]!;
  const n = run.config.frames;
  const f = (x: number, d = 2) => formatFixed(x, d, decimal);
  const u0 = run.config.initial[0]!;
  const [q1, r1, q2, r2] = normal(u0);
  const in1 = q1 !== 0 || r1 !== 0;
  const in2 = q2 !== 0 || r2 !== 0;
  const start = !in1 && !in2 ? "rest" : !in2 ? "together" : !in1 ? "opposite" : "mixed";
  const driven = p.force > 0;
  const end = energies(p, [tl[4 * n]!, tl[4 * n + 1]!, tl[4 * n + 2]!, tl[4 * n + 3]!]);

  const rows: { label: string; value: string; note?: string | undefined }[] = [
    {
      label: t("readout.modes"),
      value: `ω₁ = ${f(m1.omega)}, ω₂ = ${f(m2.omega)}`,
      note:
        p.gamma > 0
          ? Number.isFinite(m1.damped) && Number.isFinite(m2.damped)
            ? t("readout.modesDamped", { d1: f(m1.damped, 3), d2: f(m2.damped, 3) })
            : t("readout.modesOverdamped")
          : t("readout.modesNote", { T1: f(m1.period), T2: f(m2.period) }),
    },
    {
      label: t("readout.start"),
      value: `q₁ = ${f(q1)}, q₂ = ${f(q2)}`,
      note: t(`readout.startNote.${start}`),
    },
    {
      label: t("readout.modeEnergy"),
      value: `${f(s.start.mode1, 3)}, ${f(s.start.mode2, 3)}`,
      note: t(driven || p.gamma > 0 ? "readout.modeEnergyChanged" : "readout.modeEnergyNote", { a: f(end.mode1, 3), b: f(end.mode2, 3) }),
    },
    {
      label: t("readout.massEnergy"),
      value: `E₁ = ${f(end.mass1, 3)}, E₂ = ${f(end.mass2, 3)}, U = ${f(end.coupling, 3)}`,
      note: t("readout.massEnergyNote", { end: f(end.total, 3), start: f(s.start.total, 3) }),
    },
  ];

  if (!driven) {
    const ex = s.exchange;
    if (!Number.isFinite(ex.transfer)) {
      rows.push({ label: t("readout.exchange"), value: "∞", note: t(p.kappa === 0 ? "readout.exchangeNone" : "readout.exchangeOverdamped") });
    } else if (start !== "mixed") {
      rows.push({ label: t("readout.exchange"), value: f(ex.transfer), note: t("readout.exchangeSingle") });
    } else {
      let low = Infinity;
      let at = 0;
      for (let k = 1; k <= n; k++) {
        const e = energies(p, [tl[4 * k]!, tl[4 * k + 1]!, tl[4 * k + 2]!, tl[4 * k + 3]!]);
        if (e.mass1 < low) {
          low = e.mass1;
          at = k;
        }
      }
      rows.push({
        label: t("readout.exchange"),
        value: f(ex.transfer),
        note: t("readout.exchangeNote", { beat: f(ex.beat), share: f((100 * low) / s.start.total, 1), t: f(frameTime(run.config, at)) }),
      });
    }
  }

  const swing = measureSwing(tl, run.config, 0);
  const wbar = (m1.damped + m2.damped) / 2;
  const theory = driven
    ? t("readout.swingDriven", { T: f((2 * Math.PI) / p.omega) })
    : start === "together"
      ? t("readout.swingMode", { mode: 1, T: f(m1.period) })
      : start === "opposite"
        ? t("readout.swingMode", { mode: 2, T: f(m2.period) })
        : start === "mixed" && Number.isFinite(wbar)
          ? t("readout.swingBeats", { T: f((2 * Math.PI) / wbar) })
          : "";
  rows.push({
    label: t("readout.swing"),
    value: Number.isFinite(swing.period) ? `T = ${f(swing.period)}, A = ${f(swing.amplitude)}` : "—",
    note: Number.isFinite(swing.period) ? theory : t("readout.tooShort", { duration: f(frameTime(run.config, n), 0) }),
  });

  if (driven) {
    const sw = s.steady;
    const a = measureSwing(tl, run.config, 0).amplitude;
    const b = measureSwing(tl, run.config, 1).amplitude;
    rows.push({
      label: t("readout.steady"),
      value: sw ? `A₁ = ${f(sw[0].amplitude, 3)}, A₂ = ${f(sw[1].amplitude, 3)}` : "—",
      note: sw ? t("readout.steadyNote", { a: f(a, 3), b: f(b, 3) }) : t("readout.grows"),
    });
    rows.push({
      label: t("readout.resonances"),
      value: `${f(m1.omega)}, ${f(m2.omega)}; ${Number.isFinite(s.antiresonance) ? f(s.antiresonance) : "—"}`,
      note: t("readout.resonancesNote", { omega: f(p.omega) }),
    });
  }
  return <ReadoutTable title={t("readout.title")} rows={rows} />;
}
