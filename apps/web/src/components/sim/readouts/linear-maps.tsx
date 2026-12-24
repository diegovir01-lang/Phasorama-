"use client";

import { formatFixed, type Run } from "@phasorama/sim-core";
import { apply, ellipseArea, measureVector, type MapParams, type MapScene } from "@phasorama/sims/linear-maps";
import { useTranslations } from "next-intl";
import { ReadoutTable } from "./Rows";

/**
 * The matrix laboratory's numbers: the columns and the image of v from the columns rule, beside where the morph
 * left v; how v turned and stretched; the determinant, trace, eigenvalues and eigen-directions of A; and the area
 * of the ellipse the unit circle becomes, from π|det A| and measured on the curve the canvas draws.
 */
export function LinearMapsReadout({ run, decimal }: { run: Run<MapParams, MapScene>; decimal: "." | "," }) {
  const t = useTranslations("sims.linear-maps");
  const p = run.config.params;
  const s = run.scene;
  const f = (x: number, d = 2) => formatFixed(x, d, decimal);
  // A point as the lessons write it: (3.00, 3.00) in English, (3,00; 3,00) in Spanish.
  const point = (x: number, y: number) => `(${f(x)}${decimal === "," ? ";" : ","} ${f(y)})`;
  // A direction scaled so that its larger component is 1: (1, 0.5) rather than (0.89, 0.45).
  const direction = ([x, y]: [number, number]) => {
    const m = Math.max(Math.abs(x), Math.abs(y));
    return point(x / m, y / m);
  };
  const v = measureVector(run.timeline[0]!, run.config.frames);
  const [x0, y0] = v.start;
  const [ax, ay] = apply([p.a, p.b, p.c, p.d], x0, y0);
  const [l1, l2] = s.eigenvalues;
  const flat = Math.abs(s.det) < 1e-12;
  const angleNote = !Number.isFinite(v.angle)
    ? t("readout.angleNone")
    : Math.abs(v.angle) < 1e-9
      ? t("readout.angleEigen")
      : Math.abs(Math.abs(v.angle) - 180) < 1e-9
        ? t("readout.angleFlip")
        : t("readout.angleTurn");
  const eigenvalues =
    s.eigenKind === "complex"
      ? `${f(l1.re)} ± ${f(Math.abs(l1.im))}i`
      : s.eigenKind === "distinct"
        ? `${f(l1.re)} ${t("readout.and")} ${f(l2.re)}`
        : `${f(l1.re)} (${t("readout.twice")})`;
  const directions =
    s.eigenKind === "scalar"
      ? t("readout.everyDirection")
      : s.directions.length === 0
        ? "—"
        : s.directions.map((d) => direction(d.v)).join(` ${t("readout.and")} `);
  const rows: { label: string; value: string; note?: string | undefined }[] = [
    { label: t("readout.e1"), value: point(p.a, p.c) },
    { label: t("readout.e2"), value: point(p.b, p.d) },
    { label: t("readout.image"), value: point(ax, ay), note: t("readout.imageNote") },
    { label: t("readout.imageMeasured"), value: point(v.end[0], v.end[1]), note: t("readout.imageMeasuredNote") },
    { label: t("readout.angle"), value: Number.isFinite(v.angle) ? `${f(v.angle, 1)}°` : "—", note: angleNote },
    { label: t("readout.ratio"), value: Number.isFinite(v.ratio) ? f(v.ratio) : "—", note: t("readout.ratioNote") },
    { label: t("readout.det"), value: f(s.det), note: flat ? t("readout.detFlat") : s.det > 0 ? t("readout.detKept") : t("readout.detReversed") },
    { label: t("readout.trace"), value: f(s.trace), note: t("readout.traceNote") },
    { label: t("readout.eigenvalues"), value: eigenvalues, note: t(`readout.${s.eigenKind}`) },
    { label: t("readout.directions"), value: directions, note: s.eigenKind === "complex" ? t("readout.noDirections") : undefined },
    { label: t("readout.ellipse"), value: f(Math.PI * Math.abs(s.det)), note: t("readout.ellipseNote", { s1: f(s.stretches[0]), s2: f(s.stretches[1]) }) },
    { label: t("readout.ellipseMeasured"), value: f(ellipseArea([p.a, p.b, p.c, p.d])), note: t("readout.ellipseMeasuredNote") },
  ];
  return <ReadoutTable title={t("readout.title")} rows={rows} />;
}
