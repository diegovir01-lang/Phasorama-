"use client";

import { ellipticK, formatFixed } from "@phasorama/sim-core";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { ParamPanel } from "@/components/sim/ParamPanel";
import { Plot, Readout, type Series } from "./Plot";

const RAD = Math.PI / 180;
const sample = (from: number, to: number, n: number, f: (x: number) => number): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const x = from + ((to - from) * i) / n;
    return [x, f(x)];
  });

function useDecimal(): "." | "," {
  return useLocale() === "es" ? "," : ".";
}
const pct = (x: number, digits: number, decimal: "." | ",") => `${formatFixed(x * 100, digits, decimal)}${decimal === "," ? " %" : "%"}`;

/**
 * θ(t) = A cos(2πt/T + φ): what amplitude, period and phase each do to the curve, with the frequency and the
 * angular frequency that follow from the period.
 */
export function OscillationGraph() {
  const t = useTranslations("learnUi.graphs.oscillation");
  const decimal = useDecimal();
  const [v, setV] = useState({ A: 20, T: 2, phi: 0 });
  const f = (x: number, d: number) => formatFixed(x, d, decimal);
  const series: Series[] = useMemo(
    () => [{ id: "theta", label: t("series"), color: 1, points: sample(0, 8, 400, (s) => v.A * Math.cos((2 * Math.PI * s) / v.T + v.phi * RAD)) }],
    [v, t],
  );
  // The first maximum at or after t = 0, and the next one a period later.
  const first = (((-v.phi / 360) % 1) + 1) % 1 * v.T;
  return (
    <div>
      <Plot
        x={{ min: 0, max: 8, label: t("x") }}
        y={{ min: -45, max: 45, label: t("y") }}
        series={series}
        guides={[
          { kind: "hline", y: v.A, label: `+A` },
          { kind: "hline", y: -v.A, label: `−A` },
          ...(first + v.T <= 8 ? [{ kind: "bracket" as const, x0: first, x1: first + v.T, y: Math.min(42, v.A + 6), label: `T = ${f(v.T, 1)} s` }] : []),
        ]}
        decimal={decimal}
        label={t("label", { A: f(v.A, 0), T: f(v.T, 1) })}
      />
      <ParamPanel
        className="mt-4 grid gap-3 sm:grid-cols-3"
        controls={[
          { key: "A", kind: "range", min: 5, max: 40, step: 1, unit: "°" },
          { key: "T", kind: "range", min: 0.5, max: 4, step: 0.1, unit: "s" },
          { key: "phi", kind: "range", min: 0, max: 345, step: 15, unit: "°" },
        ]}
        values={v}
        decimal={decimal}
        label={(key) => t(`controls.${key}`)}
        onChange={(key, value) => setV((s) => ({ ...s, [key]: value as number }))}
      />
      <Readout
        rows={[
          { label: t("readout.f"), value: `${f(1 / v.T, 3)} Hz` },
          { label: t("readout.omega"), value: `${f((2 * Math.PI) / v.T, 3)} rad/s` },
        ]}
      />
    </div>
  );
}

/** First angle (degrees) where replacing sin θ by θ is off by more than `tolerance` (relative). */
export function smallAngleLimit(tolerance: number): number {
  let lo = 1e-6;
  let hi = Math.PI / 2;
  const err = (x: number) => (x - Math.sin(x)) / Math.sin(x);
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (err(mid) < tolerance) lo = mid;
    else hi = mid;
  }
  return lo / RAD;
}

/** sin θ against θ: where the small-angle approximation holds, and how fast it fails. */
export function SmallAngleGraph() {
  const t = useTranslations("learnUi.graphs.smallAngle");
  const decimal = useDecimal();
  const [deg, setDeg] = useState(30);
  const f = (x: number, d: number) => formatFixed(x, d, decimal);
  const series: Series[] = useMemo(
    () => [
      { id: "theta", label: t("theta"), color: 2, dash: true, points: sample(0, 90, 180, (d) => d * RAD) },
      { id: "sin", label: t("sin"), color: 1, points: sample(0, 90, 180, (d) => Math.sin(d * RAD)) },
    ],
    [t],
  );
  const x = deg * RAD;
  const limit = smallAngleLimit(0.01);
  return (
    <div>
      <Plot
        x={{ min: 0, max: 90, label: t("x"), format: (v) => `${f(v, 0)}°` }}
        y={{ min: 0, max: 1.6, label: t("y") }}
        series={series}
        guides={[{ kind: "vline", x: limit, label: t("limit") }]}
        marker={{ x: deg, onChange: setDeg, step: 1 }}
        decimal={decimal}
        label={t("label")}
      />
      <ParamPanel
        className="mt-4 grid gap-3"
        controls={[{ key: "theta", kind: "range", min: 0, max: 90, step: 1, unit: "°" }]}
        values={{ theta: deg }}
        decimal={decimal}
        label={() => t("control")}
        onChange={(_, value) => setDeg(value as number)}
      />
      <Readout
        rows={[
          { label: t("readout.theta"), value: `${f(x, 4)} rad`, color: 2 },
          { label: t("readout.sin"), value: f(Math.sin(x), 4), color: 1 },
          { label: t("readout.error"), value: deg === 0 ? "0" : pct((x - Math.sin(x)) / Math.sin(x), 2, decimal) },
          { label: t("readout.limit"), value: `${f(limit, 1)}°` },
        ]}
      />
    </div>
  );
}

/** T / T₀ = 2K(m)/π with m = sin²(θ₀/2): the exact period, the series 1 + θ₀²/16, and the small-angle 1. */
export const periodRatio = (deg: number) => (2 * ellipticK(Math.sin((deg * RAD) / 2) ** 2)) / Math.PI;

export function PeriodAmplitudeGraph() {
  const t = useTranslations("learnUi.graphs.periodAmplitude");
  const decimal = useDecimal();
  const [deg, setDeg] = useState(90);
  const f = (x: number, d: number) => formatFixed(x, d, decimal);
  const series: Series[] = useMemo(
    () => [
      { id: "exact", label: t("exact"), color: 1, points: sample(0, 179, 358, periodRatio) },
      { id: "series", label: t("series"), color: "ink", dash: "dot", points: sample(0, 179, 358, (d) => 1 + (d * RAD) ** 2 / 16) },
      { id: "small", label: t("small"), color: 2, dash: true, points: [[0, 1], [179, 1]] },
    ],
    [t],
  );
  const exact = periodRatio(deg);
  return (
    <div>
      <Plot
        x={{ min: 0, max: 180, label: t("x"), format: (v) => `${f(v, 0)}°` }}
        y={{ min: 0.8, max: 4, label: t("y") }}
        series={series}
        marker={{ x: Math.min(deg, 179), onChange: setDeg, step: 1 }}
        decimal={decimal}
        label={t("label")}
      />
      <ParamPanel
        className="mt-4 grid gap-3"
        controls={[{ key: "theta0", kind: "range", min: 1, max: 179, step: 1, unit: "°" }]}
        values={{ theta0: deg }}
        decimal={decimal}
        label={() => t("control")}
        onChange={(_, value) => setDeg(value as number)}
      />
      <Readout
        rows={[
          { label: t("readout.exact"), value: f(exact, 4), color: 1 },
          { label: t("readout.series"), value: f(1 + (deg * RAD) ** 2 / 16, 4), color: "ink" },
          { label: t("readout.longer"), value: pct(exact - 1, exact - 1 < 0.01 ? 2 : 1, decimal) },
          { label: t("readout.seriesError"), value: pct(Math.abs(1 + (deg * RAD) ** 2 / 16 - exact) / exact, 2, decimal) },
        ]}
      />
    </div>
  );
}

/** T₀ = 2π√(L/g) against L, on the Moon, the Earth and Jupiter. */
const BODIES = [
  // All three are T₀, so none takes a model color (blue and orange mean the exact and small-angle models in this
  // unit, magenta gravity's force): ink, told apart by their dashes and named in the readout.
  { id: "moon", g: 1.62, color: "ink" as const, dash: "dot" as const },
  { id: "earth", g: 9.81, color: "ink" as const, dash: false },
  { id: "jupiter", g: 24.79, color: "ink" as const, dash: true },
];

export function PeriodLengthGraph() {
  const t = useTranslations("learnUi.graphs.periodLength");
  const decimal = useDecimal();
  const [L, setL] = useState(1);
  const f = (x: number, d: number) => formatFixed(x, d, decimal);
  const series: Series[] = useMemo(
    () =>
      BODIES.map((b) => ({
        id: b.id,
        label: t(`bodies.${b.id}`, { g: formatFixed(b.g, 2, decimal) }),
        color: b.color,
        dash: b.dash,
        points: sample(0, 5, 200, (l) => 2 * Math.PI * Math.sqrt(l / b.g)),
      })),
    [t, decimal],
  );
  return (
    <div>
      <Plot
        x={{ min: 0, max: 5, label: t("x") }}
        y={{ min: 0, max: 12, label: t("y") }}
        series={series}
        marker={{ x: L, onChange: setL, step: 0.05 }}
        decimal={decimal}
        label={t("label")}
      />
      <ParamPanel
        className="mt-4 grid gap-3"
        controls={[{ key: "L", kind: "range", min: 0.05, max: 5, step: 0.05, unit: "m" }]}
        values={{ L }}
        decimal={decimal}
        label={() => t("control")}
        onChange={(_, value) => setL(value as number)}
      />
      <Readout
        rows={BODIES.map((b) => ({
          label: t(`bodies.${b.id}`, { g: formatFixed(b.g, 2, decimal) }),
          value: `${f(2 * Math.PI * Math.sqrt(L / b.g), 2)} s`,
          color: b.color,
        }))}
      />
    </div>
  );
}
