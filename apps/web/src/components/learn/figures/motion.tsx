import type { ReactNode } from "react";
import type { Locale } from "@/lib/learn/model";
import { Arrow, Axes, C, f1, Legend, plot, type FigureProps, type Plot, Svg, Text, tick } from "./kit";
import {
  CHASE,
  curve,
  MIRROR_OFFSETS,
  MOVING,
  BRAKE,
  RAMP,
  scene,
  START,
  stateA,
  stateB,
  STOP_SPEEDS,
  stopping,
  STROBE_SECONDS,
  TANGENT_TIMES,
  THROW,
  type Pt,
} from "./motion-data";

/**
 * The uniformly accelerated motion unit's figures (ADR-050). Colors keep one meaning in every figure of the unit, as in
 * the simulation: blue, mover A, the body each figure follows; orange, mover B, a second body on the same road; ink,
 * the tangents and the guides of the theory; gray, what a body would do without its acceleration (the rectangle v₀t)
 * or the part of a stop before the brakes act.
 */

const num = (v: number, digits: number, locale: Locale) => {
  const s = v.toFixed(digits);
  const signed = s.startsWith("-") ? `−${s.slice(1)}` : s;
  return locale === "es" ? signed.replace(".", ",") : signed;
};

const TEXT = {
  en: {
    axes: { t: "t, s", x: "x, m", v: "v, m/s", d: "stopping distance, m" },
    strobe: {
      label: (xs: string, gaps: string) =>
        `A road along which a car that pulls away from rest at 2 m/s² is drawn every second for 5 s, as hollow blue dots: at ${xs} m from the start. Brackets under the road mark the distance covered in each second: ${gaps} m, each 2 m more than the one before.`,
      time: "t, s",
      road: "x, m",
      gaps: "Δx, m",
    },
    velocity: {
      label: (turn: string, back: string, stop: string) =>
        `Four velocities against time, each a blue line labelled with its formula. From rest at 2 m/s², 2t, and from 10 m/s at 1.5 m/s², 10 + 1.5t, both rise: they speed up. The ball on the ramp, 6 − 2t, falls through zero at ${turn} s, marked with a hollow dot, and carries on to negative values, rolling back, until it is back at the bottom at ${back} s. The braking car, 20 − 5t, falls to zero at ${stop} s, marked with a filled dot, and stays at zero.`,
      formulas: ["2t", "10 + 1.5t", "6 − 2t", "20 − 5t"],
    },
    area: {
      label: (v0: string, v: string, t: string, total: string, rect: string, tri: string) =>
        `The velocity of the car that speeds up from ${v0} m/s to ${v} m/s in ${t} s, a rising blue line. The area under it, ${total} m, is split in two: a gray rectangle ${v0} m/s high, v₀t = ${rect} m, and a blue triangle on top of it, ½at² = ${tri} m.`,
      rect: (d: string) => `v₀t = ${d} m`,
      tri: (d: string) => `½at² = ${d} m`,
      rectLegend: "v₀t: at the starting speed",
      triLegend: "½at²: what the acceleration adds",
    },
    tangent: {
      label: (rows: readonly [string, string, string][]) =>
        `The position of the car that pulls away from rest at 2 m/s², a blue parabola x = t² over 10 s, with three black lines touching it: ${rows.map(([t, x, v]) => `at ${t} s, where x = ${x} m, with slope ${v} m/s`).join("; ")}. The later the moment, the steeper the line.`,
      v: (v: string) => `v = ${v} m/s`,
    },
    stopping: {
      label: (rows: readonly [string, string, string][]) =>
        `Five horizontal bars, the stopping distance from five speeds with a reaction time of 1 s and braking at 5 m/s². Each bar is a gray part, the distance during the reaction, and a blue part, the braking distance: ${rows.map(([v, r, d]) => `from ${v} m/s, ${r} m and then ${d} m`).join("; ")}. The gray parts grow evenly; the blue parts grow faster and faster.`,
      speed: (v: string) => `${v} m/s`,
      total: (d: string) => `${d} m`,
      reaction: "reaction, v₀tᵣ",
      braking: "braking, v₀²/2|a|",
    },
    chase: {
      label: (equal: string, gap: string, meet: string, meetX: string) =>
        `The positions against time of a car that sets off from rest at 3 m/s², a blue parabola, and a truck that passes it at 24 m/s, an orange straight line, both from x = 0 at t = 0. The truck leads until they meet again at ${meet} s, ${meetX} m on, marked with a dot. At ${equal} s a black double arrow marks the widest gap, ${gap} m, where a dashed black line touching the car's curve runs parallel to the truck's line: both move at 24 m/s.`,
      car: "car, from rest at 3 m/s²",
      truck: "truck, 24 m/s",
      gap: (d: string) => `${d} m`,
      meet: (t: string, x: string) => `${t} s, ${x} m`,
    },
    throw: {
      label: (top: string, h: string, time: string, v: string) =>
        `Two panels for a ball thrown straight up at 15 m/s. Above, its height against time, a blue parabola that rises to H = ${h} m at t = ${top} s, marked with a dot and a dotted line, and is back at the ground at ${time} s. Hollow dots pair the moments 0.5 s, 1 s and 1.5 s before and after the top, joined by faint lines: each pair is at the same height. Below, its velocity: a blue straight line from 15 m/s down to ${v} m/s, crossing zero at the top, its slope −9.81 m/s² all the way.`,
      top: (t: string) => `t = ${t} s`,
      h: (h: string) => `H = ${h} m`,
      slope: "slope −9.81 m/s²",
    },
  },
  es: {
    axes: { t: "t, s", x: "x, m", v: "v, m/s", d: "distancia de detención, m" },
    strobe: {
      label: (xs: string, gaps: string) =>
        `Un camino a lo largo del cual se dibuja un auto que arranca desde el reposo a 2 m/s² cada segundo durante 5 s, como puntos azules huecos: a ${xs} m del inicio. Corchetes bajo el camino marcan la distancia recorrida en cada segundo: ${gaps} m, cada una 2 m más que la anterior.`,
      time: "t, s",
      road: "x, m",
      gaps: "Δx, m",
    },
    velocity: {
      label: (turn: string, back: string, stop: string) =>
        `Cuatro velocidades contra el tiempo, cada una una recta azul marcada con su fórmula. Desde el reposo a 2 m/s², 2t, y desde 10 m/s a 1,5 m/s², 10 + 1,5t, las dos suben: aceleran. La bola en la rampa, 6 − 2t, baja a través del cero a los ${turn} s, marcado con un punto hueco, y sigue hacia valores negativos, rodando de vuelta, hasta volver al pie de la rampa a los ${back} s. El auto que frena, 20 − 5t, baja hasta cero a los ${stop} s, marcado con un punto lleno, y se queda en cero.`,
      formulas: ["2t", "10 + 1,5t", "6 − 2t", "20 − 5t"],
    },
    area: {
      label: (v0: string, v: string, t: string, total: string, rect: string, tri: string) =>
        `La velocidad del auto que acelera de ${v0} m/s a ${v} m/s en ${t} s, una recta azul que sube. El área bajo ella, ${total} m, se divide en dos: un rectángulo gris de ${v0} m/s de alto, v₀t = ${rect} m, y un triángulo azul encima, ½at² = ${tri} m.`,
      rect: (d: string) => `v₀t = ${d} m`,
      tri: (d: string) => `½at² = ${d} m`,
      rectLegend: "v₀t: a la rapidez inicial",
      triLegend: "½at²: lo que agrega la aceleración",
    },
    tangent: {
      label: (rows: readonly [string, string, string][]) =>
        `La posición del auto que arranca desde el reposo a 2 m/s², una parábola azul x = t² durante 10 s, con tres rectas negras que la tocan: ${rows.map(([t, x, v]) => `a los ${t} s, donde x = ${x} m, con pendiente ${v} m/s`).join("; ")}. Cuanto más tarde el instante, más empinada la recta.`,
      v: (v: string) => `v = ${v} m/s`,
    },
    stopping: {
      label: (rows: readonly [string, string, string][]) =>
        `Cinco barras horizontales, la distancia de detención desde cinco rapideces con un tiempo de reacción de 1 s y un frenado de 5 m/s². Cada barra es una parte gris, la distancia durante la reacción, y una parte azul, la distancia de frenado: ${rows.map(([v, r, d]) => `desde ${v} m/s, ${r} m y luego ${d} m`).join("; ")}. Las partes grises crecen de manera uniforme; las azules, cada vez más rápido.`,
      speed: (v: string) => `${v} m/s`,
      total: (d: string) => `${d} m`,
      reaction: "reacción, v₀tᵣ",
      braking: "frenado, v₀²/2|a|",
    },
    chase: {
      label: (equal: string, gap: string, meet: string, meetX: string) =>
        `Las posiciones contra el tiempo de un auto que arranca desde el reposo a 3 m/s², una parábola azul, y de un camión que lo rebasa a 24 m/s, una recta naranja, los dos desde x = 0 en t = 0. El camión va adelante hasta que se encuentran otra vez a los ${meet} s, a ${meetX} m, marcado con un punto. A los ${equal} s una flecha doble negra marca la mayor separación, ${gap} m, donde una recta negra discontinua que toca la curva del auto es paralela a la recta del camión: los dos van a 24 m/s.`,
      car: "auto, desde el reposo a 3 m/s²",
      truck: "camión, 24 m/s",
      gap: (d: string) => `${d} m`,
      meet: (t: string, x: string) => `${t} s, ${x} m`,
    },
    throw: {
      label: (top: string, h: string, time: string, v: string) =>
        `Dos paneles para una bola lanzada hacia arriba a 15 m/s. Arriba, su altura contra el tiempo, una parábola azul que sube hasta H = ${h} m en t = ${top} s, marcado con un punto y una línea punteada, y vuelve al suelo a los ${time} s. Puntos huecos emparejan los instantes 0,5 s, 1 s y 1,5 s antes y después del punto más alto, unidos por líneas tenues: cada pareja está a la misma altura. Abajo, su velocidad: una recta azul de 15 m/s hasta ${v} m/s, que cruza el cero en lo más alto, con pendiente −9,81 m/s² todo el tiempo.`,
      top: (t: string) => `t = ${t} s`,
      h: (h: string) => `H = ${h} m`,
      slope: "pendiente −9,81 m/s²",
    },
  },
} as const;

/** A hollow dot. */
function Ring({ p, at, color, r = 3.5 }: { p: Plot; at: Pt; color: string; r?: number }) {
  return <circle cx={f1(p.sx(at[0]))} cy={f1(p.sy(at[1]))} r={r} fill="var(--surface)" stroke={color} strokeWidth={1.5} />;
}

/** A filled dot. */
function Dot({ p, at, color, r = 4 }: { p: Plot; at: Pt; color: string; r?: number }) {
  return <circle cx={f1(p.sx(at[0]))} cy={f1(p.sy(at[1]))} r={r} fill={color} stroke="var(--surface)" strokeWidth={1.5} />;
}

const list = (vs: readonly string[], locale: Locale) => `${vs.slice(0, -1).join(", ")}${locale === "es" ? " y " : " and "}${vs[vs.length - 1]}`;

// ---------------------------------------------------------------------------------------------------------
// Lesson 1

function Strobe({ locale }: FigureProps) {
  const tx = TEXT[locale].strobe;
  const times = Array.from({ length: STROBE_SECONDS + 1 }, (_, i) => i);
  const xs = times.map((t) => stateA(START, t)[0]);
  const gaps = xs.slice(1).map((x, i) => x - xs[i]!);
  const W = 360;
  const H = 132;
  const p = plot(W, H, { l: 48, r: 14, t: 0, b: 0 }, [0, 25], [0, H]);
  const sx = p.sx;
  const yTime = 22;
  const yRoad = 46;
  const yRuler = 72;
  const yBracket = 92;
  const yGap = 116;
  const fmt = tick(locale);
  return (
    <Svg w={W} h={H} label={tx.label(list(xs.map((x) => num(x, 0, locale)), locale), list(gaps.map((g) => num(g, 0, locale)), locale))}>
      <g fontSize={12.5} fill={C.muted}>
        <text x={3} y={yTime} dominantBaseline="middle">
          {tx.time}
        </text>
        <text x={3} y={yRuler} dominantBaseline="middle">
          {tx.road}
        </text>
        <text x={3} y={yGap} dominantBaseline="middle">
          {tx.gaps}
        </text>
      </g>
      <line x1={f1(sx(-0.6))} x2={f1(sx(25.6))} y1={yRoad} y2={yRoad} stroke={C.border} strokeWidth={6} strokeLinecap="round" />
      {[0, 5, 10, 15, 20, 25].map((x) => (
        <g key={x}>
          <line x1={f1(sx(x))} x2={f1(sx(x))} y1={yRoad + 6} y2={yRoad + 11} stroke={C.muted} strokeWidth={1} />
          <text x={f1(sx(x))} y={yRuler} textAnchor="middle" dominantBaseline="middle" fontSize={12.5} fill={C.muted} className="font-mono">
            {fmt(x)}
          </text>
        </g>
      ))}
      {times.map((t, i) => (
        <g key={t}>
          <circle cx={f1(sx(xs[i]!))} cy={yRoad} r={4.5} fill="var(--surface)" stroke={C.blue} strokeWidth={1.75} />
          <Text x={sx(xs[i]!)} y={yTime} anchor="middle" baseline="middle" size={12.5}>
            {String(t)}
          </Text>
        </g>
      ))}
      {gaps.map((g, i) => {
        const a = sx(xs[i]!) + 1.5;
        const b = sx(xs[i + 1]!) - 1.5;
        return (
          <g key={i}>
            <path d={`M${f1(a)} ${yBracket - 5}V${yBracket}H${f1(b)}V${yBracket - 5}`} fill="none" stroke={C.blue} strokeWidth={1.5} />
            <Text x={(a + b) / 2} y={yGap} anchor="middle" baseline="middle" size={12.5}>
              {num(g, 0, locale)}
            </Text>
          </g>
        );
      })}
    </Svg>
  );
}

function Velocity({ locale }: FigureProps) {
  const tx = TEXT[locale].velocity;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const T = 8;
  const p = plot(360, 230, { l: 34, r: 74, t: 24, b: 30 }, [0, T], [-10, 25]);
  const ramp = scene(RAMP);
  const brake = scene(BRAKE);
  const runs: { pts: Pt[]; end: Pt }[] = [
    { pts: curve(START, 1, { end: T }), end: [T, stateA(START, T)[1]] },
    { pts: curve(MOVING, 1, { end: T }), end: [T, stateA(MOVING, T)[1]] },
    { pts: curve(RAMP, 1), end: [ramp.end, stateA(RAMP, ramp.end)[1]] },
    { pts: curve(BRAKE, 1, { end: T }), end: [T, stateA(BRAKE, T)[1]] },
  ];
  return (
    <Svg w={360} h={230} label={tx.label(num(ramp.turnA!.time, 0, locale), num(ramp.end, 0, locale), num(brake.stopA!.time, 0, locale))}>
      <Axes p={p} xs={[0, 2, 4, 6, 8]} ys={[-10, 0, 10, 20]} xLabel={ax.t} yLabel={ax.v} fmtX={fmt} fmtY={fmt} />
      {runs.map((r, i) => (
        <path key={i} d={p.line(r.pts)} fill="none" stroke={C.blue} strokeWidth={2.25} />
      ))}
      <Ring p={p} at={[ramp.turnA!.time, 0]} color={C.blue} r={4} />
      <Dot p={p} at={[brake.stopA!.time, 0]} color={C.blue} />
      {runs.map((r, i) => (
        <Text key={i} x={p.sx(r.end[0]) + 6} y={p.sy(r.end[1])} baseline="middle" size={12.5} italic>
          {tx.formulas[i]}
        </Text>
      ))}
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 2

function Area({ locale }: FigureProps) {
  const tx = TEXT[locale].area;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const T = MOVING.duration;
  const v0 = MOVING.v0;
  const v = stateA(MOVING, T)[1];
  const total = stateA(MOVING, T)[0];
  const rect = v0 * T;
  const tri = total - rect;
  const p = plot(360, 210, { l: 34, r: 14, t: 24, b: 30 }, [0, 8.5], [0, 25]);
  const n = (x: number) => num(x, 0, locale);
  const poly = (pts: readonly Pt[]) => pts.map(([a, b], i) => `${i ? "L" : "M"}${f1(p.sx(a))} ${f1(p.sy(b))}`).join("") + "Z";
  return (
    <div>
      <Svg w={360} h={210} label={tx.label(n(v0), n(v), n(T), n(total), n(rect), n(tri))}>
        <Axes p={p} xs={[0, 2, 4, 6, 8]} ys={[0, 5, 10, 15, 20, 25]} xLabel={ax.t} yLabel={ax.v} fmtX={fmt} fmtY={fmt} />
        <path d={poly([[0, 0], [T, 0], [T, v0], [0, v0]])} fill={C.muted} opacity={0.3} />
        <path d={poly([[0, v0], [T, v0], [T, v]])} fill={C.blue} opacity={0.35} />
        <line x1={f1(p.sx(0))} x2={f1(p.sx(T))} y1={f1(p.sy(v0))} y2={f1(p.sy(v0))} stroke="var(--surface)" strokeWidth={2} />
        <path d={p.line(curve(MOVING, 1))} fill="none" stroke={C.blue} strokeWidth={2.5} />
        <Text x={p.sx(T / 2)} y={p.sy(v0 / 2)} anchor="middle" baseline="middle" size={13}>
          {tx.rect(n(rect))}
        </Text>
        <Text x={p.sx(T - 0.15)} y={p.sy(v0 + 2.6)} anchor="end" baseline="middle" size={13}>
          {tx.tri(n(tri))}
        </Text>
      </Svg>
      <Legend
        items={[
          { label: tx.rectLegend, color: C.muted, area: true },
          { label: tx.triLegend, color: C.blue, area: true },
        ]}
      />
    </div>
  );
}

function Tangent({ locale }: FigureProps) {
  const tx = TEXT[locale].tangent;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const p = plot(360, 230, { l: 40, r: 14, t: 24, b: 30 }, [0, 10], [0, 100]);
  const half = 1.6;
  const rows = TANGENT_TIMES.map((t) => {
    const [x, v] = stateA(START, t);
    return { t, x, v };
  });
  return (
    <Svg w={360} h={230} label={tx.label(rows.map(({ t, x, v }) => [num(t, 0, locale), num(x, 0, locale), num(v, 0, locale)] as [string, string, string]))}>
      <Axes p={p} xs={[0, 2, 4, 6, 8, 10]} ys={[0, 25, 50, 75, 100]} xLabel={ax.t} yLabel={ax.x} fmtX={fmt} fmtY={fmt} />
      <path d={p.line(curve(START, 0))} fill="none" stroke={C.blue} strokeWidth={2.5} />
      {rows.map(({ t, x, v }) => {
        const a = Math.max(t - half, -x / v + t, 0);
        const b = Math.min(t + half, 10);
        return (
          <g key={t}>
            <line x1={f1(p.sx(a))} x2={f1(p.sx(b))} y1={f1(p.sy(x + v * (a - t)))} y2={f1(p.sy(x + v * (b - t)))} stroke={C.ink} strokeWidth={1.75} />
            <Dot p={p} at={[t, x]} color={C.ink} r={3.5} />
            <Text x={p.sx(t - 0.3)} y={p.sy(x + 12)} anchor="end" baseline="middle" size={12.5}>
              {tx.v(num(v, 0, locale))}
            </Text>
          </g>
        );
      })}
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 3

function Stopping({ locale }: FigureProps) {
  const tx = TEXT[locale].stopping;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const rows = STOP_SPEEDS.map((v0) => ({ v0, ...stopping(v0) }));
  const W = 360;
  const H = 214;
  const p = plot(W, H, { l: 58, r: 50, t: 10, b: 30 }, [0, 125], [0, rows.length]);
  const bar = 18;
  const n = (x: number) => num(x, Number.isInteger(x) ? 0 : 1, locale);
  return (
    <div>
      <Svg w={W} h={H} label={tx.label(rows.map(({ v0, reaction, total }) => [n(v0), n(reaction), n(total - reaction)] as [string, string, string]))}>
        <Axes p={p} xs={[0, 25, 50, 75, 100, 125]} ys={[]} xLabel={ax.d} fmtX={fmt} />
        {rows.map(({ v0, reaction, total }, i) => {
          const y = p.sy(rows.length - i - 0.5);
          const r = p.sx(reaction);
          return (
            <g key={v0}>
              <text x={p.m.l - 8} y={f1(y)} textAnchor="end" dominantBaseline="middle" fontSize={12.5} fill={C.muted} className="font-mono">
                {tx.speed(n(v0))}
              </text>
              <rect x={f1(p.sx(0))} y={f1(y - bar / 2)} width={f1(r - p.sx(0) - 1)} height={bar} fill={C.muted} opacity={0.45} />
              <rect x={f1(r + 1)} y={f1(y - bar / 2)} width={f1(p.sx(total) - r - 1)} height={bar} rx={3} fill={C.blue} opacity={0.75} />
              <Text x={p.sx(total) + 5} y={y} baseline="middle" size={12.5}>
                {tx.total(n(total))}
              </Text>
            </g>
          );
        })}
      </Svg>
      <Legend
        items={[
          { label: tx.reaction, color: C.muted, area: true },
          { label: tx.braking, color: C.blue, area: true },
        ]}
      />
    </div>
  );
}

function Chase({ locale }: FigureProps) {
  const tx = TEXT[locale].chase;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const sc = scene(CHASE);
  const meet = sc.meetings[sc.meetings.length - 1]!;
  const eq = sc.equalSpeeds[0]!;
  const [xa, va] = stateA(CHASE, eq.time);
  const xb = stateB(CHASE, eq.time)[0];
  const p = plot(360, 240, { l: 40, r: 14, t: 24, b: 30 }, [0, 20], [0, 600]);
  const S = (t: number, x: number): Pt => [p.sx(t), p.sy(x)];
  const n = (x: number) => num(x, 0, locale);
  // The line touching the car's curve at the moment of equal speeds, from where it crosses x = 0 to 5 s after.
  const t0 = eq.time - xa / va;
  const t1 = eq.time + 5;
  return (
    <div>
      <Svg w={360} h={240} label={tx.label(n(eq.time), n(eq.gap), n(meet.time), n(meet.x))}>
        <Axes p={p} xs={[0, 4, 8, 12, 16, 20]} ys={[0, 200, 400, 600]} xLabel={ax.t} yLabel={ax.x} fmtX={fmt} fmtY={fmt} />
        <line
          x1={f1(p.sx(t0))}
          x2={f1(p.sx(t1))}
          y1={f1(p.sy(0))}
          y2={f1(p.sy(xa + va * (t1 - eq.time)))}
          stroke={C.ink}
          strokeWidth={1.5}
          strokeDasharray="5 3"
        />
        <path d={p.line(curve(CHASE, 0, { mover: "B" }))} fill="none" stroke={C.orange} strokeWidth={2.5} />
        <path d={p.line(curve(CHASE, 0))} fill="none" stroke={C.blue} strokeWidth={2.5} />
        <Arrow from={S(eq.time, (xa + xb) / 2)} to={S(eq.time, xb)} color={C.ink} width={1.5} head={6} />
        <Arrow from={S(eq.time, (xa + xb) / 2)} to={S(eq.time, xa)} color={C.ink} width={1.5} head={6} />
        <Text x={p.sx(eq.time) + 6} y={p.sy(xb - eq.gap / 4)} baseline="middle" size={12.5}>
          {tx.gap(n(eq.gap))}
        </Text>
        <Dot p={p} at={[meet.time, meet.x]} color={C.ink} />
        <Text x={p.sx(meet.time) - 8} y={p.sy(meet.x) - 10} anchor="end" size={12.5}>
          {tx.meet(n(meet.time), n(meet.x))}
        </Text>
      </Svg>
      <Legend
        items={[
          { label: tx.car, color: C.blue },
          { label: tx.truck, color: C.orange },
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 4

function Throw({ locale }: FigureProps) {
  const tx = TEXT[locale].throw;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const sc = scene(THROW);
  const top = sc.turnA!;
  const end = sc.end;
  const vEnd = stateA(THROW, end)[1];
  const W = 360;
  const up = plot(W, 176, { l: 40, r: 14, t: 24, b: 12 }, [0, 3.2], [0, 13]);
  const vp = plot(W, 150, { l: 40, r: 14, t: 24, b: 30 }, [0, 3.2], [-16, 16]);
  const n = (x: number) => num(x, 2, locale);
  return (
    <Svg w={W} h={326} label={tx.label(n(top.time), n(top.x), n(end), num(vEnd, 0, locale))}>
      <Axes p={up} xs={[0, 1, 2, 3]} ys={[0, 5, 10]} yLabel={ax.x} fmtX={() => ""} fmtY={fmt} />
      <line x1={f1(up.sx(top.time))} x2={f1(up.sx(top.time))} y1={f1(up.sy(0))} y2={f1(up.sy(top.x))} stroke={C.ink} strokeWidth={1.25} strokeDasharray="2 3" />
      {MIRROR_OFFSETS.map((d) => {
        const y = stateA(THROW, top.time - d)[0];
        return <line key={d} x1={f1(up.sx(top.time - d))} x2={f1(up.sx(top.time + d))} y1={f1(up.sy(y))} y2={f1(up.sy(y))} stroke={C.border} strokeWidth={1.25} />;
      })}
      <path d={up.line(curve(THROW, 0))} fill="none" stroke={C.blue} strokeWidth={2.5} />
      {MIRROR_OFFSETS.flatMap((d) => [top.time - d, top.time + d]).map((t) => (
        <Ring key={t} p={up} at={[t, stateA(THROW, t)[0]]} color={C.blue} />
      ))}
      <Dot p={up} at={[top.time, top.x]} color={C.ink} />
      <Text x={up.sx(top.time) + 8} y={up.sy(top.x) - 8} size={12.5}>
        {tx.h(n(top.x))}
      </Text>
      <Text x={up.sx(top.time) + 5} y={up.sy(1.2)} baseline="middle" size={12.5}>
        {tx.top(n(top.time))}
      </Text>
      <g transform="translate(0 176)">
        <Axes p={vp} xs={[0, 1, 2, 3]} ys={[-15, 0, 15]} xLabel={ax.t} yLabel={ax.v} fmtX={fmt} fmtY={fmt} />
        <line x1={f1(vp.sx(top.time))} x2={f1(vp.sx(top.time))} y1={f1(vp.sy(16))} y2={f1(vp.sy(-16))} stroke={C.ink} strokeWidth={1.25} strokeDasharray="2 3" />
        <path d={vp.line(curve(THROW, 1))} fill="none" stroke={C.blue} strokeWidth={2.5} />
        <Ring p={vp} at={[top.time, 0]} color={C.blue} r={4} />
        <Text x={vp.sx(top.time) + 10} y={vp.sy(9)} baseline="middle" size={12.5}>
          {tx.slope}
        </Text>
      </g>
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Cover

/** The cover: the chase, positions above and velocities below, with the moment of equal speeds and the meeting. */
export function MotionCoverDrawing({ label }: { label: string }) {
  const W = 360;
  const H = 236;
  const sc = scene(CHASE);
  const meet = sc.meetings[sc.meetings.length - 1]!;
  const eq = sc.equalSpeeds[0]!;
  const [xa, va] = stateA(CHASE, eq.time);
  const top = plot(W, 140, { l: 14, r: 14, t: 10, b: 8 }, [0, 20], [-10, 610]);
  const bottom = plot(W, 92, { l: 14, r: 14, t: 6, b: 8 }, [0, 20], [-3, 62]);
  const t0 = eq.time - xa / va;
  const t1 = eq.time + 5;
  const vCar = curve(CHASE, 1);
  const area: Pt[] = [[0, 0], ...vCar.filter(([t]) => t <= eq.time), [eq.time, 0]];
  const poly = (pts: readonly Pt[]) => pts.map(([a, b], i) => `${i ? "L" : "M"}${f1(bottom.sx(a))} ${f1(bottom.sy(b))}`).join("") + "Z";
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="block h-auto w-full">
      <line x1={top.m.l} x2={W - top.m.r} y1={f1(top.sy(0))} y2={f1(top.sy(0))} stroke={C.border} strokeWidth={1.25} />
      <line x1={f1(top.sx(t0))} x2={f1(top.sx(t1))} y1={f1(top.sy(0))} y2={f1(top.sy(xa + va * (t1 - eq.time)))} stroke={C.ink} strokeWidth={1.5} strokeDasharray="5 3" />
      <path d={top.line(curve(CHASE, 0, { mover: "B" }))} fill="none" stroke={C.orange} strokeWidth={2.5} />
      <path d={top.line(curve(CHASE, 0))} fill="none" stroke={C.blue} strokeWidth={2.5} />
      {[2, 4, 6, 8, 10, 12, 14].map((t) => (
        <g key={t}>
          <Ring p={top} at={[t, stateA(CHASE, t)[0]]} color={C.blue} r={3} />
          <Ring p={top} at={[t, stateB(CHASE, t)[0]]} color={C.orange} r={3} />
        </g>
      ))}
      <Dot p={top} at={[meet.time, meet.x]} color={C.ink} />
      <g transform="translate(0 142)">
        <path d={poly(area)} fill={C.blue} opacity={0.25} />
        <line x1={bottom.m.l} x2={W - bottom.m.r} y1={f1(bottom.sy(0))} y2={f1(bottom.sy(0))} stroke={C.border} strokeWidth={1.25} />
        <path d={bottom.line(curve(CHASE, 1, { mover: "B" }))} fill="none" stroke={C.orange} strokeWidth={2.25} />
        <path d={bottom.line(vCar)} fill="none" stroke={C.blue} strokeWidth={2.25} />
        <Dot p={bottom} at={[eq.time, va]} color={C.ink} />
      </g>
    </svg>
  );
}

export const MOTION_FIGURES = {
  "accel-strobe": Strobe,
  "accel-velocity": Velocity,
  "accel-area": Area,
  "accel-tangent": Tangent,
  "accel-stopping": Stopping,
  "accel-chase": Chase,
  "accel-throw": Throw,
} satisfies Record<string, (props: FigureProps) => ReactNode>;
