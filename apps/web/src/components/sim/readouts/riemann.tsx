"use client";

import { formatFixed, formatScientific, type Run } from "@phasorama/sim-core";
import {
  DEFS,
  evaluations,
  isRounding,
  leadingError,
  measuredOrder,
  ORDER,
  ruleSum,
  RULES,
  type RiemannParams,
  type RiemannScene,
} from "@phasorama/sims/riemann";
import { useTranslations } from "next-intl";
import { ReadoutTable } from "./Rows";

/**
 * The integration laboratory's numbers for the chosen n: the exact integral and the rule's sum, with the width
 * and the number of evaluations; the error beside the leading term of lesson 3; the error with twice the strips
 * and the order the two give, beside the order the rule should have; and the error of every rule with the same
 * n. Errors are printed as the lessons print them: four decimals down to 10⁻³, scientific notation below.
 */
export function RiemannReadout({ run, decimal }: { run: Run<RiemannParams, RiemannScene>; decimal: "." | "," }) {
  const t = useTranslations("sims.riemann");
  const { fn, rule, n } = run.config.params;
  const { a, b, exact } = DEFS[fn];
  const f = (x: number, d: number) => formatFixed(x, d, decimal);
  const error = (x: number) => (isRounding(x, exact) ? "0" : Math.abs(x) >= 1e-3 ? f(x, 4) : formatScientific(x, 2, decimal));
  const E = (r: typeof rule, m: number) => exact - ruleSum(fn, r, m);
  const e = E(rule, n);
  const e2 = E(rule, 2 * n);
  const lead = leadingError(fn, rule, n);
  const p = measuredOrder(fn, rule, n);
  const rows: { label: string; value: string; note?: string | undefined }[] = [
    { label: t("readout.exact"), value: f(exact, 5), note: t("readout.exactNote") },
    { label: t("readout.sum"), value: f(ruleSum(fn, rule, n), 5), note: t("readout.sumNote", { h: f((b - a) / n, 4), count: evaluations(rule, n) }) },
    { label: t("readout.error"), value: error(e), note: isRounding(e, exact) ? t("readout.exactError") : e > 0 ? t("readout.under") : t("readout.over") },
    {
      label: t("readout.lead"),
      value: Number.isNaN(lead) ? "—" : error(lead),
      note: Number.isNaN(lead) ? t("readout.leadNone") : isRounding(lead, exact) ? t("readout.leadZero") : t("readout.leadNote"),
    },
    {
      label: t("readout.double"),
      value: error(e2),
      // A ratio only when the error shrank without changing sign: otherwise "times smaller" says nothing.
      note: isRounding(e2, exact) ? t("readout.doubleExact") : isRounding(e, exact) || e / e2 < 1 ? undefined : t("readout.doubleNote", { ratio: f(e / e2, 2) }),
    },
    { label: t("readout.order"), value: Number.isNaN(p) ? "—" : f(p, 2), note: Number.isNaN(p) ? t("readout.orderNone") : t("readout.orderNote", { p: ORDER[rule] }) },
    ...RULES.map((r) => ({ label: t(`readout.${r}`), value: error(E(r, n)), note: t("readout.same", { count: evaluations(r, n) }) })),
  ];
  return <ReadoutTable title={t("readout.title")} rows={rows} />;
}
