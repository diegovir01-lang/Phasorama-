"use client";

import { formatFixed } from "@phasorama/sim-core";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { ParamPanel } from "@/components/sim/ParamPanel";
import { Plot, Readout, type Series } from "./Plot";

const Q = 4;
const T_MAX = 10;
const N = 500;

/** The damped spring ẍ + pẋ + qx = 0 from x = 1 at rest: its eigenvalues, kind and x(t), in closed form. */
export function damped(p: number, q = Q) {
  const disc = p * p - 4 * q;
  const alpha = -p / 2;
  if (Math.abs(disc) < 1e-9) {
    // Critical: a repeated eigenvalue α, x = (1 − αt) e^{αt}.
    return { kind: "critical" as const, alpha, beta: 0, roots: [alpha, alpha] as const, x: (t: number) => (1 - alpha * t) * Math.exp(alpha * t) };
  }
  if (disc < 0) {
    const beta = Math.sqrt(-disc) / 2;
    return {
      kind: p === 0 ? ("none" as const) : ("under" as const),
      alpha,
      beta,
      roots: [alpha, alpha] as const,
      x: (t: number) => Math.exp(alpha * t) * (Math.cos(beta * t) - (alpha / beta) * Math.sin(beta * t)),
    };
  }
  const r = Math.sqrt(disc) / 2;
  const l1 = alpha + r;
  const l2 = alpha - r;
  return { kind: "over" as const, alpha, beta: 0, roots: [l1, l2] as const, x: (t: number) => (l2 * Math.exp(l1 * t) - l1 * Math.exp(l2 * t)) / (l2 - l1) };
}

const sample = (f: (t: number) => number) => Array.from({ length: N + 1 }, (_, i) => [(i * T_MAX) / N, f((i * T_MAX) / N)] as const);

/**
 * x(t) for the spring ẍ + pẋ + 4x = 0, released from x = 1, as the friction p grows: it swings inside a
 * shrinking envelope until p reaches 4, critical damping, and creeps back without swinging from there on.
 */
export function DampingGraph() {
  const t = useTranslations("learnUi.graphs.damping");
  const decimal = useLocale() === "es" ? "," : ".";
  const f = (x: number, d: number) => formatFixed(x, d, decimal);
  const [p, setP] = useState(1);
  const s = damped(p);
  const series: Series[] = useMemo(() => {
    const now = damped(p);
    const out: Series[] = [{ id: "x", label: t("series"), color: 1, points: sample(now.x) }];
    if (now.kind === "under" || now.kind === "none") {
      // The envelope ±(√q/β) e^{αt}, which the curve touches once per half-swing: two branches, split by a gap.
      const amp = Math.sqrt(Q) / now.beta;
      const upper = sample((u) => amp * Math.exp(now.alpha * u));
      const lower = sample((u) => -amp * Math.exp(now.alpha * u));
      out.push({ id: "envelope", label: t("envelope"), color: "muted", dash: true, points: [...upper, [T_MAX, Number.NaN], ...lower] });
    }
    out.push({ id: "critical", label: t("critical"), color: 3, dash: "dot", points: sample(damped(2 * Math.sqrt(Q)).x) });
    return out;
  }, [p, t]);
  const [l1, l2] = s.roots;
  const eig =
    s.kind === "under" || s.kind === "none"
      ? `${f(s.alpha, 2)} ± ${f(s.beta, 2)}i`
      : s.kind === "critical"
        ? `${f(l1, 2)} (${t("repeated")})`
        : `${f(l1, 2)}${decimal === "," ? "; " : ", "}${f(l2, 2)}`;
  return (
    <div>
      <Plot
        x={{ min: 0, max: T_MAX, label: t("x") }}
        y={{ min: -1.1, max: 1.1, label: t("y") }}
        series={series}
        guides={[{ kind: "hline", y: 0 }]}
        decimal={decimal}
        label={t("label", { p: f(p, 2), kind: t(`kinds.${s.kind}`) })}
      />
      <ParamPanel
        className="mt-4 grid gap-3"
        controls={[{ key: "p", kind: "range", min: 0, max: 6, step: 0.05 }]}
        values={{ p }}
        decimal={decimal}
        label={() => t("control")}
        onChange={(_, value) => setP(value as number)}
      />
      <Readout
        rows={[
          { label: t("readout.eigenvalues"), value: eig },
          { label: t("readout.kind"), value: t(`kinds.${s.kind}`) },
          { label: t("readout.period"), value: s.beta > 0 ? `${f((2 * Math.PI) / s.beta, 2)} s` : "—" },
          { label: t("readout.rate"), value: f(Math.max(l1, l2), 2) },
        ]}
      />
    </div>
  );
}
