"use client";

import { formatFixed, type Complex } from "@phasorama/sim-core";
import { equilibria, hopfRho } from "@phasorama/sims/lorenz";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { ParamPanel } from "@/components/sim/ParamPanel";
import { Plot, Readout, type Series } from "./Plot";

const CLASSIC = { sigma: 10, beta: 8 / 3 };

/** The largest real part among the eigenvalues of the Jacobian at C± (they share them), for ρ > 1. */
export function largestRealPart(rho: number, p = CLASSIC): number {
  const c = equilibria({ ...p, rho }).find((e) => e.id === "cPlus");
  return c ? Math.max(...c.eigenvalues.map((z) => z.re)) : Number.NaN;
}

/**
 * The stability of the wing centers C± as ρ grows (σ = 10, β = 8/3): the largest real part of their
 * eigenvalues, which crosses zero at the Hopf value ρ_H.
 */
export function HopfGraph() {
  const t = useTranslations("learnUi.graphs.hopf");
  const decimal = useLocale() === "es" ? "," : ".";
  const f = (x: number, d: number) => formatFixed(x, d, decimal);
  const [rho, setRho] = useState(28);
  const rhoH = hopfRho(CLASSIC);
  const series: Series[] = useMemo(
    () => [
      {
        id: "re",
        label: t("series"),
        color: "ink",
        points: Array.from({ length: 391 }, (_, i) => {
          const r = 1.01 + (i * (40 - 1.01)) / 390;
          return [r, largestRealPart(r)] as const;
        }),
      },
    ],
    [t],
  );
  const c = equilibria({ ...CLASSIC, rho }).find((e) => e.id === "cPlus");
  const z = (w: Complex) => (w.im === 0 ? f(w.re, 3) : `${f(w.re, 3)} ${w.im > 0 ? "+" : "−"} ${f(Math.abs(w.im), 2)}i`);
  const largest = largestRealPart(rho);
  return (
    <div>
      <Plot
        x={{ min: 1, max: 40, label: t("x") }}
        y={{ min: -1.4, max: 0.5, label: t("y") }}
        series={series}
        guides={[
          { kind: "hline", y: 0 },
          { kind: "vline", x: rhoH, label: `ρ_H = ${f(rhoH, 2)}` },
        ]}
        marker={{ x: rho, onChange: setRho, step: 0.1 }}
        decimal={decimal}
        label={t("label")}
      />
      <ParamPanel
        className="mt-4 grid gap-3"
        controls={[{ key: "rho", kind: "range", min: 1.1, max: 40, step: 0.1 }]}
        values={{ rho }}
        decimal={decimal}
        label={() => t("control")}
        onChange={(_, value) => setRho(value as number)}
      />
      <Readout
        rows={[
          { label: t("readout.eigenvalues"), value: c ? c.eigenvalues.map(z).join(decimal === "," ? "; " : ", ") : "—" },
          { label: t("readout.largest"), value: f(largest, 3), color: "ink" },
          { label: t("readout.verdict"), value: largest < 0 ? t("stable") : t("unstable") },
          { label: t("readout.rhoH"), value: f(rhoH, 2) },
        ]}
      />
    </div>
  );
}
