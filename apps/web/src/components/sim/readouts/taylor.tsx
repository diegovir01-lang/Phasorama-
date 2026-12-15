"use client";

import { formatFixed, formatScientific, type Run } from "@phasorama/sim-core";
import { evaluate, lagrangeBounds, probePoint, taylorValue, truncationError, type TaylorParams, type TaylorScene } from "@phasorama/sims/taylor";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { ReadoutTable } from "./Rows";

/**
 * The Taylor laboratory's numbers at a point the reader picks: f(x), Tₙ(x), the true error (within about half
 * the radius summed from the omitted terms, so it is right far below double precision; farther out f − Tₙ
 * itself), Lagrange's bound, and whether x is inside the interval of convergence.
 */
export function TaylorReadout({ run, decimal }: { run: Run<TaylorParams, TaylorScene>; decimal: "." | "," }) {
  const t = useTranslations("sims.taylor.readout");
  const id = useId();
  const { scene } = run;
  const { fn, center: a, order: n, window } = scene;
  const [picked, setPicked] = useState<number | null>(null);
  const x = Math.min(window.x1, Math.max(window.x0, picked ?? Math.round(probePoint(scene) * 100) / 100));
  const f = (v: number, d: number) => formatFixed(v, d, decimal);
  const small = (v: number) => (!Number.isFinite(v) ? "∞" : v === 0 ? "0" : Math.abs(v) >= 1e-3 && Math.abs(v) < 1e6 ? f(v, 6) : formatScientific(v, 2, decimal));
  const fx = evaluate(fn, x);
  const tn = taylorValue(scene.coefficients, a, x, n);
  const error = truncationError(fn, a, x, n);
  const bounds = new Float64Array(n + 1);
  lagrangeBounds(fn, a, x, n, bounds, 1, 0);
  const R = scene.radius;
  const inside = Math.abs(x - a) < R;
  const rows = [
    { label: t("fx"), value: Number.isFinite(fx) ? f(fx, 6) : "—", note: Number.isFinite(fx) ? undefined : t("outside") },
    { label: t("tn", { n }), value: f(tn, 6) },
    { label: t("error"), value: Number.isFinite(fx) ? small(error) : "—" },
    { label: t("bound"), value: small(bounds[n]!) },
    { label: t("radius"), value: Number.isFinite(R) ? f(R, 3) : "∞" },
    { label: t("inside"), value: inside ? t("yes") : t("no"), note: Number.isFinite(R) ? t("interval", { from: f(a - R, 3), to: f(a + R, 3) }) : t("everywhere") },
  ];
  return (
    <div>
      <div className="mt-6 grid grid-cols-[1fr_auto] items-baseline gap-x-3">
        <label htmlFor={id} className="text-sm text-ink">
          {t("point")}
        </label>
        <output htmlFor={id} className="font-mono text-sm text-ink tabular-nums">
          x = {f(x, 2)}
        </output>
        <input
          id={id}
          type="range"
          min={window.x0}
          max={window.x1}
          step={0.01}
          value={x}
          onChange={(e) => setPicked(Number(e.currentTarget.value))}
          className="col-span-2 h-6 w-full accent-primary"
        />
      </div>
      <ReadoutTable title={t("title")} rows={rows} />
    </div>
  );
}
