"use client";

import { formatFixed, formatScientific, type Run } from "@phasorama/sim-core";
import { exactError, measuredPeriod, measuredRate, type LinearParams, type LinearScene } from "@phasorama/sims/linear-plane";
import { useTranslations } from "next-intl";
import { ReadoutTable } from "./Rows";

/**
 * The linear-systems laboratory's numbers: trace, determinant and discriminant, the eigenvalues and
 * eigen-directions they give, and, beside them, what the run measures (the period of x(t), the growth rate of
 * |u|) and how far it stays from the exact solution e^{At}u₀.
 */
export function LinearPlaneReadout({ run, decimal }: { run: Run<LinearParams, LinearScene>; decimal: "." | "," }) {
  const t = useTranslations("sims.linear-plane");
  const s = run.scene;
  const f = (x: number, d = 2) => formatFixed(x, d, decimal);
  const sep = decimal === "," ? "; " : ", ";
  const tl = run.timeline[0]!;
  const duration = run.config.frames * run.config.substeps * run.config.dt;
  const complex = s.discriminant < 0 && s.kind !== "singular";
  const [l1, l2] = s.eigenvalues;
  const beta = Math.abs(l1.im);
  const maxRe = Math.max(l1.re, l2.re);
  const period = measuredPeriod(tl, run.config);
  const rate = measuredRate(tl, run.config);
  const error = exactError(tl, run.config);
  // A direction scaled so its first component is 1 (or (0, 1) when it is vertical): (1, 2) reads better than (0.45, 0.89).
  const direction = (v: [number, number]) => (Math.abs(v[0]) > 1e-9 ? `(1${sep}${f(v[1] / v[0])})` : `(0${sep}1)`);
  const rel = (a: number, b: number) => {
    const r = Math.abs(a - b) / Math.abs(b);
    return r === 0 ? "0" : r < 1e-3 ? formatScientific(r, 1, decimal) : `${f(r * 100, 2)}${decimal === "," ? " %" : "%"}`;
  };

  const rows: { label: string; value: string; note?: string | undefined }[] = [
    { label: t("readout.trace"), value: f(s.trace) },
    { label: t("readout.det"), value: f(s.det) },
    {
      label: t("readout.disc"),
      value: f(s.discriminant),
      note: s.repeated ? t("readout.discZero") : s.discriminant < 0 ? t("readout.discNegative") : t("readout.discPositive"),
    },
    {
      label: t("readout.eigenvalues"),
      value: complex ? `${f(l1.re)} ± ${f(beta)}i` : s.repeated ? f(l1.re) : `${f(l1.re)}${sep}${f(l2.re)}`,
      note: s.repeated ? t("readout.repeated") : undefined,
    },
    {
      label: t("readout.kind"),
      value: t(`kinds.${s.kind}`),
      note:
        s.kind === "center" || s.kind === "singular"
          ? t("readout.neutral")
          : s.classification.stable
            ? t("readout.stable")
            : t("readout.unstable"),
    },
  ];
  if (s.directions.length > 0) {
    const names = s.directions.length === 2 ? ["λ₁", "λ₂"] : ["λ"];
    s.directions.forEach((d, i) => rows.push({ label: t("readout.direction", { name: names[i]!, lambda: f(d.lambda) }), value: direction(d.v) }));
  } else {
    rows.push({ label: t("readout.directions"), value: "—", note: s.everyDirection ? t("readout.everyDirection") : t("readout.noDirections") });
  }
  rows.push(
    complex ? { label: t("readout.periodTheory"), value: f(((2 * Math.PI) / beta), 3) } : { label: t("readout.periodTheory"), value: "—", note: t("readout.noOscillation") },
    Number.isFinite(period)
      ? { label: t("readout.periodMeasured"), value: f(period, 3), note: complex ? t("readout.difference", { diff: rel(period, (2 * Math.PI) / beta) }) : undefined }
      : { label: t("readout.periodMeasured"), value: "—", note: complex ? t("readout.tooShort", { duration: f(duration, 1) }) : t("readout.noOscillation") },
    { label: t("readout.rateTheory"), value: f(maxRe, 3) },
    Number.isFinite(rate)
      ? { label: t("readout.rateMeasured"), value: f(rate, 3), note: t("readout.rateNote") }
      : { label: t("readout.rateMeasured"), value: "—", note: t("readout.noRate") },
    Number.isFinite(error) ? { label: t("readout.exact"), value: error === 0 ? "0" : formatScientific(error, 1, decimal), note: t("readout.exactNote") } : { label: t("readout.exact"), value: "—" },
  );
  return <ReadoutTable title={t("readout.title")} rows={rows} />;
}
