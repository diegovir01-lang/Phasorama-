"use client";

import { formatFixed, frameTime, type Run } from "@phasorama/sim-core";
import { apsidesOnRun, circularSpeed, crashFrame, escapeSpeed, measurePeriod, orbitOf, sweptArea, type OrbitParams, type OrbitScene } from "@phasorama/sims/orbits";
import { useTranslations } from "next-intl";
import { ReadoutTable } from "./Rows";

/**
 * The orbit's numbers: the start's speed against the circular and escape speeds (lessons 1 and 4), the shape and
 * eccentricity it gives (lesson 2), energy and angular momentum at the start and at the end (lessons 3 and 4), the
 * nearest and farthest distances predicted beside those measured on the run, the speeds there (the second law), the
 * areas of the shaded sectors (the second law again) and the period T = 2π√(a³/GM) beside the one timed on the run
 * (the third law).
 */
export function OrbitReadout({ run, decimal }: { run: Run<OrbitParams, OrbitScene>; decimal: "." | "," }) {
  const t = useTranslations("sims.orbits");
  const p = run.config.params;
  const o = run.scene.orbits[0]!;
  const tl = run.timeline[0]!;
  const n = run.config.frames;
  const [x0, y0, u0, v0] = run.config.initial[0]! as [number, number, number, number];
  const f = (x: number, d = 2) => formatFixed(x, d, decimal);
  const r0 = Math.hypot(x0, y0);
  const speed = Math.hypot(u0, v0);
  const closed = o.kind === "circle" || o.kind === "ellipse";
  const crash = o.kind === "crash";

  const rows: { label: string; value: string; note?: string | undefined }[] = [
    {
      label: t("readout.speed"),
      value: `v = ${f(speed)}`,
      note: t("readout.speedNote", { circular: f(circularSpeed(p, r0)), escape: f(escapeSpeed(p, r0)), ratio: f(speed / circularSpeed(p, r0)) }),
    },
    {
      label: t("readout.orbit"),
      value: `${t(`kinds.${o.kind}`)}, e = ${f(o.eccentricity, 3)}`,
      note: t(`readout.orbitNote.${o.kind}`),
    },
  ];

  const end = orbitOf(p, tl[4 * n]!, tl[4 * n + 1]!, tl[4 * n + 2]!, tl[4 * n + 3]!);
  const k = crashFrame(tl, n);
  rows.push({
    label: t("readout.conserved"),
    value: `E = ${f(o.energy)}, L = ${f(o.angularMomentum)}`,
    note: k >= 0 ? t("readout.conservedCrash", { t: f(frameTime(run.config, k)) }) : t("readout.conservedNote", { E: f(end.energy), L: f(end.angularMomentum) }),
  });

  if (!crash) {
    const { near, far } = apsidesOnRun(run.config, tl);
    rows.push({
      label: t("readout.apsides"),
      value: closed ? `q = ${f(o.periapsis, 3)}, Q = ${f(o.apoapsis, 3)}` : `q = ${f(o.periapsis, 3)}, Q = ∞`,
      note: closed
        ? t("readout.apsidesNote", { near: f(near.distance, 3), far: f(far.distance, 3) })
        : t("readout.apsidesNoteOpen", { near: f(near.distance, 3) }),
    });
    rows.push({
      label: t("readout.speeds"),
      value: closed ? `v_q = ${f(o.speedPeriapsis)}, v_Q = ${f(o.speedApoapsis)}` : `v_q = ${f(o.speedPeriapsis)}`,
      note: closed
        ? t("readout.speedsNote", { near: f(near.speed), far: f(far.speed), L: f(Math.abs(o.angularMomentum)) })
        : t("readout.speedsNoteOpen", { near: f(near.speed), L: f(Math.abs(o.angularMomentum)) }),
    });

    const span = run.scene.sectorFrames[0]!;
    const dt = span * run.config.dt * run.config.substeps;
    const areas: number[] = [];
    for (let s = 0; (s + 1) * span <= n; s++) areas.push(sweptArea(run.config, tl, s * span, (s + 1) * span));
    rows.push({
      label: t("readout.areas"),
      value: areas.length === 0 ? "—" : `${f(Math.min(...areas), 4)} … ${f(Math.max(...areas), 4)}`,
      note:
        areas.length === 0
          ? t("readout.areasNone", { dt: f(dt) })
          : t("readout.areasNote", { count: areas.length, dt: f(dt), predicted: f(o.arealVelocity * dt, 4) }),
    });
  }

  if (closed) {
    const T = measurePeriod(run.config, tl);
    rows.push({
      label: t("readout.period"),
      value: `T = ${f(o.period)}`,
      note: T === null ? t("readout.periodShort", { a: f(o.semiMajor, 3) }) : t("readout.periodNote", { a: f(o.semiMajor, 3), measured: f(T) }),
    });
    rows.push({
      label: t("readout.third"),
      value: `T²/a³ = ${f((o.period * o.period) / (o.semiMajor * o.semiMajor * o.semiMajor), 3)}`,
      note: t("readout.thirdNote", { mass: f(p.mass), inverse: f(1 / p.mass, 3) }),
    });
  } else if (!crash) {
    rows.push({ label: t("readout.period"), value: "T = ∞", note: t("readout.periodOpen", { E: f(o.energy) }) });
  }
  return <ReadoutTable title={t("readout.title")} rows={rows} />;
}
