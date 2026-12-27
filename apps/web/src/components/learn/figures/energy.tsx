import type { ReactNode } from "react";
import type { Locale } from "@/lib/learn/model";
import { Axes, C, f1, type FigureProps, plot, type Plot, Svg, Text, tick } from "./kit";
import {
  CRUISE,
  height,
  kinetic,
  LAUNCH,
  OVER,
  pieces,
  potentialAt,
  potentialCurve,
  reach,
  rests,
  SLIDE,
  SPEEDS,
  startEnergy,
  TRAPPED,
  VALLEY,
  ZERO,
  type Pt,
} from "./energy-data";

/**
 * The kinetic and potential energy unit's figures (ADR-053). Colors keep one meaning in every figure of the unit, as
 * in the simulation: blue, the car and its kinetic energy; orange, gravity and its potential energy U_g; magenta, the
 * spring and its U_e; ink, the mechanical energy E; gray, the track and the guides.
 */

const num = (v: number, digits: number, locale: Locale) => {
  const s = v.toFixed(digits);
  const signed = s.startsWith("-") ? `−${s.slice(1)}` : s;
  return locale === "es" ? signed.replace(".", ",") : signed;
};

const TEXT = {
  en: {
    square: {
      label: (rows: readonly [string, string][]) =>
        `The kinetic energy of the 2 kg car against its speed, from 0 to 9 m/s: a blue parabola. Dots mark ${rows.map(([v, K]) => `${K} J at ${v} m/s`).join(" and ")}: twice the speed, four times the energy.`,
      axes: { v: "v, m/s", K: "K, J" },
    },
    steps: {
      label: (drops: string, total: string, work: string) =>
        `The slide from where the car starts, 5 m up, to the bottom 3 m farther on: a gray curve, cut into five straight orange pieces. Their drops, orange vertical segments, are ${drops} m, steep pieces first; they add up to ${total} m, and for the 1 kg car gravity's works on them add up to m g × 5 m = ${work} J.`,
      axes: { x: "x, m", h: "h, m" },
      total: (h: string) => `Δh = ${h} m`,
      work: "W_g = m g Δh",
    },
    zero: {
      label: (top: string, E: string, top2: string, bottom: string) =>
        `The 1 kg car's gravitational potential energy against its position along the valley, from x = 0 to 12 m, for two choices of zero. With h_ref = 0 m, a solid orange curve runs from ${top} J at the ends down to 0 J at the bottom, x = 6 m, and the car's energy is a solid black line at ${E} J. With h_ref = 5 m, a dashed orange curve of the same shape runs ${E} J lower, from ${top2} J down to ${bottom} J, and the car's energy is a dashed black line at 0 J. Each line meets its curve at x = 3 m and x = 9 m, where the car turns back.`,
      axes: { x: "x, m", U: "U_g, J" },
      ref: (h: string) => `h_ref = ${h} m`,
      E: (E: string) => `E = ${E} J`,
    },
    spring: {
      label: (E: string, K: string) =>
        `The elastic potential energy of a spring of 1000 N/m against the position, from x = −0.25 m to 0.05 m: a magenta parabola, ½kx², that falls to zero at the spring's free end, x = 0, and stays zero beyond. The car's energy, a black line at ${E} J, meets it at x = −0.2 m, where the car starts at rest. A blue segment from the curve up to the line at x = −0.1 m is the kinetic energy there, ${K} J; at x = 0 all ${E} J are kinetic.`,
      axes: { x: "x, m", U: "U, J" },
      E: (E: string) => `E = ${E} J`,
      K: (K: string) => `K = ${K} J`,
      Ue: "U_e = ½kx²",
    },
    diagram: {
      label: (top: string, E1: string, l1: string, r1: string, E2: string, l2: string, r2: string) =>
        `The coaster's energy diagram for the 1 kg car: an orange curve U(x) from x = 0 to 12 m, with a valley at x = 3 m, a hill at x = 6 m whose top has U = ${top} J, a shallower valley at x = 9 m and a last rise. A black line at E = ${E1} J passes under the hilltop and meets the curve at the turning points x = ${l1} m and x = ${r1} m, hollow markers, with the stretch between them shaded. A black line at E = ${E2} J clears the hilltop and meets the curve at x = ${l2} m and x = ${r2} m. Filled dots at the two valley bottoms mark stable equilibria, a hollow dot at the hilltop an unstable one.`,
      axes: { x: "x, m", U: "U, J" },
      E: (E: string) => `E = ${E} J`,
      top: (U: string) => `${U} J`,
      stable: "stable",
      unstable: "unstable",
    },
  },
  es: {
    square: {
      label: (rows: readonly [string, string][]) =>
        `La energía cinética del carrito de 2 kg contra su rapidez, de 0 a 9 m/s: una parábola azul. Unos puntos marcan ${rows.map(([v, K]) => `${K} J a ${v} m/s`).join(" y ")}: el doble de rapidez, cuatro veces la energía.`,
      axes: { v: "v, m/s", K: "K, J" },
    },
    steps: {
      label: (drops: string, total: string, work: string) =>
        `El tobogán desde donde parte el carrito, a 5 m de altura, hasta el fondo 3 m más allá: una curva gris, cortada en cinco tramos rectos naranjas. Sus bajadas, segmentos verticales naranjas, son de ${drops} m, primero los tramos empinados; suman ${total} m, y para el carrito de 1 kg los trabajos de la gravedad en ellos suman m g × 5 m = ${work} J.`,
      axes: { x: "x, m", h: "h, m" },
      total: (h: string) => `Δh = ${h} m`,
      work: "W_g = m g Δh",
    },
    zero: {
      label: (top: string, E: string, top2: string, bottom: string) =>
        `La energía potencial gravitatoria del carrito de 1 kg contra su posición a lo largo del valle, de x = 0 a 12 m, para dos elecciones del cero. Con h_ref = 0 m, una curva naranja continua va de ${top} J en los extremos a 0 J en el fondo, x = 6 m, y la energía del carrito es una recta negra continua en ${E} J. Con h_ref = 5 m, una curva naranja discontinua de la misma forma va ${E} J más abajo, de ${top2} J a ${bottom} J, y la energía del carrito es una recta negra discontinua en 0 J. Cada recta toca su curva en x = 3 m y x = 9 m, donde el carrito se da la vuelta.`,
      axes: { x: "x, m", U: "U_g, J" },
      ref: (h: string) => `h_ref = ${h} m`,
      E: (E: string) => `E = ${E} J`,
    },
    spring: {
      label: (E: string, K: string) =>
        `La energía potencial elástica de un resorte de 1000 N/m contra la posición, de x = −0,25 m a 0,05 m: una parábola magenta, ½kx², que baja a cero en el extremo libre del resorte, x = 0, y sigue en cero más allá. La energía del carrito, una recta negra en ${E} J, la toca en x = −0,2 m, donde el carrito parte en reposo. Un segmento azul de la curva a la recta en x = −0,1 m es la energía cinética ahí, ${K} J; en x = 0 los ${E} J son todos cinéticos.`,
      axes: { x: "x, m", U: "U, J" },
      E: (E: string) => `E = ${E} J`,
      K: (K: string) => `K = ${K} J`,
      Ue: "U_e = ½kx²",
    },
    diagram: {
      label: (top: string, E1: string, l1: string, r1: string, E2: string, l2: string, r2: string) =>
        `El diagrama de energía de la montaña rusa para el carrito de 1 kg: una curva naranja U(x) de x = 0 a 12 m, con un valle en x = 3 m, una colina en x = 6 m cuya cima tiene U = ${top} J, un valle menos hondo en x = 9 m y una última subida. Una recta negra en E = ${E1} J pasa por debajo de la cima y toca la curva en los puntos de retorno x = ${l1} m y x = ${r1} m, marcadores huecos, con el tramo entre ellos sombreado. Una recta negra en E = ${E2} J pasa por encima de la cima y toca la curva en x = ${l2} m y x = ${r2} m. Puntos llenos en los fondos de los dos valles marcan equilibrios estables, un punto hueco en la cima uno inestable.`,
      axes: { x: "x, m", U: "U, J" },
      E: (E: string) => `E = ${E} J`,
      top: (U: string) => `${U} J`,
      stable: "estable",
      unstable: "inestable",
    },
  },
} as const;

/** A filled dot. */
function Dot({ p, at, color, r = 4 }: { p: Plot; at: Pt; color: string; r?: number }) {
  return <circle cx={f1(p.sx(at[0]))} cy={f1(p.sy(at[1]))} r={r} fill={color} stroke="var(--surface)" strokeWidth={1.5} />;
}

/** A hollow marker. */
function Ring({ p, at, color = C.ink, r = 4.5 }: { p: Plot; at: Pt; color?: string; r?: number }) {
  return <circle cx={f1(p.sx(at[0]))} cy={f1(p.sy(at[1]))} r={r} fill="var(--surface)" stroke={color} strokeWidth={1.75} />;
}

/** A horizontal line across the plot at y. */
function HLine({ p, y, color, dashed, width = 1.75 }: { p: Plot; y: number; color: string; dashed?: boolean; width?: number }) {
  return <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(y))} y2={f1(p.sy(y))} stroke={color} strokeWidth={width} strokeDasharray={dashed ? "6 4" : undefined} />;
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 1

function Square({ locale }: FigureProps) {
  const tx = TEXT[locale].square;
  const fmt = tick(locale);
  const m = CRUISE.m;
  const p = plot(360, 220, { l: 34, r: 14, t: 24, b: 30 }, [0, 9], [0, 85]);
  const curve = Array.from({ length: 91 }, (_, i) => [(9 * i) / 90, kinetic(m, (9 * i) / 90)] as const);
  const dots = SPEEDS.map((v) => [v, kinetic(m, v)] as const);
  return (
    <Svg w={360} h={220} label={tx.label(dots.map(([v, K]) => [num(v, 0, locale), num(K, 0, locale)] as [string, string]))}>
      <Axes p={p} xs={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]} ys={[0, 20, 40, 60, 80]} xLabel={tx.axes.v} yLabel={tx.axes.K} fmtX={fmt} fmtY={fmt} />
      {dots.map(([v, K]) => (
        <g key={v}>
          <line x1={f1(p.sx(v))} x2={f1(p.sx(v))} y1={f1(p.sy(0))} y2={f1(p.sy(K))} stroke={C.muted} strokeWidth={1.25} strokeDasharray="4 3" />
          <line x1={f1(p.sx(0))} x2={f1(p.sx(v))} y1={f1(p.sy(K))} y2={f1(p.sy(K))} stroke={C.muted} strokeWidth={1.25} strokeDasharray="4 3" />
        </g>
      ))}
      <path d={p.line(curve)} fill="none" stroke={C.blue} strokeWidth={2.5} />
      {dots.map((d) => (
        <Dot key={d[0]} p={p} at={d} color={C.blue} />
      ))}
      {dots.map(([v, K]) => (
        <Text key={v} x={p.sx(v) - 8} y={p.sy(K) - 8} anchor="end" size={12.5}>
          {`${num(K, 0, locale)} J`}
        </Text>
      ))}
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 2

function Steps({ locale }: FigureProps) {
  const tx = TEXT[locale].steps;
  const fmt = (v: number) => tick(locale)(Math.round(v * 10) / 10);
  const p = plot(360, 220, { l: 30, r: 16, t: 24, b: 30 }, [2.85, 6.6], [-0.2, 5.8]);
  const parts = pieces(SLIDE);
  const curve = Array.from({ length: 121 }, (_, i) => {
    const x = 2.85 + (3.75 * i) / 120;
    return [x, height(SLIDE, x)] as const;
  });
  const total = parts.reduce((s, q) => s + q.drop, 0);
  const work = SLIDE.m * 9.81 * total;
  const ground = `M${f1(p.sx(2.85))} ${f1(p.sy(-0.2))}${curve.map(([x, h]) => `L${f1(p.sx(x))} ${f1(p.sy(h))}`).join("")}L${f1(p.sx(6.6))} ${f1(p.sy(-0.2))}Z`;
  const xr = 6.45;
  return (
    <Svg w={360} h={220} label={tx.label(parts.map((q) => num(q.drop, 2, locale)).join(", "), num(total, 0, locale), num(work, 2, locale))}>
      <Axes p={p} xs={[3, 4, 5, 6]} ys={[0, 1, 2, 3, 4, 5]} xLabel={tx.axes.x} yLabel={tx.axes.h} fmtX={fmt} fmtY={fmt} zero={false} />
      <path d={ground} fill={C.border} opacity={0.55} />
      <path d={p.line(curve)} fill="none" stroke={C.muted} strokeWidth={3} />
      {parts.map((q) => (
        <g key={q.x0}>
          <line x1={f1(p.sx(q.x0))} y1={f1(p.sy(q.h0))} x2={f1(p.sx(q.x1))} y2={f1(p.sy(q.h1))} stroke={C.orange} strokeWidth={2.25} />
          <line x1={f1(p.sx(q.x1))} y1={f1(p.sy(q.h0))} x2={f1(p.sx(q.x1))} y2={f1(p.sy(q.h1))} stroke={C.orange} strokeWidth={1.5} strokeDasharray="3 2" />
          <line x1={f1(p.sx(q.x0))} y1={f1(p.sy(q.h0))} x2={f1(p.sx(q.x1))} y2={f1(p.sy(q.h0))} stroke={C.muted} strokeWidth={1} strokeDasharray="2 3" />
        </g>
      ))}
      {parts.slice(1).map((q) => (
        <circle key={q.x0} cx={f1(p.sx(q.x0))} cy={f1(p.sy(q.h0))} r={2.75} fill={C.orange} />
      ))}
      <Dot p={p} at={[SLIDE.x0, height(SLIDE, SLIDE.x0)]} color={C.blue} r={5} />
      <line x1={f1(p.sx(xr))} x2={f1(p.sx(xr))} y1={f1(p.sy(total))} y2={f1(p.sy(0))} stroke={C.orange} strokeWidth={2} />
      <line x1={f1(p.sx(xr) - 5)} x2={f1(p.sx(xr) + 5)} y1={f1(p.sy(total))} y2={f1(p.sy(total))} stroke={C.orange} strokeWidth={2} />
      <line x1={f1(p.sx(xr) - 5)} x2={f1(p.sx(xr) + 5)} y1={f1(p.sy(0))} y2={f1(p.sy(0))} stroke={C.orange} strokeWidth={2} />
      <Text x={p.sx(xr) - 8} y={p.sy(total / 2 + 0.9)} anchor="end" size={12.5} color={C.orangeText}>
        {tx.total(num(total, 0, locale))}
      </Text>
      <Text x={p.sx(xr) - 8} y={p.sy(total / 2 + 0.3)} anchor="end" size={12.5}>
        {tx.work}
      </Text>
    </Svg>
  );
}

function Zero({ locale }: FigureProps) {
  const tx = TEXT[locale].zero;
  const fmt = tick(locale);
  const p = plot(360, 240, { l: 38, r: 14, t: 24, b: 30 }, [0, 12], [-60, 110]);
  const a = potentialCurve(VALLEY, 0, 12);
  const b = potentialCurve(ZERO, 0, 12);
  const E1 = startEnergy(VALLEY);
  const E2 = startEnergy(ZERO);
  const top = potentialAt(VALLEY, 0);
  const turns = [reach(VALLEY).left, reach(VALLEY).right];
  return (
    <Svg w={360} h={240} label={tx.label(num(top, 1, locale), num(E1, 2, locale), num(potentialAt(ZERO, 0), 2, locale), num(potentialAt(ZERO, 6), 2, locale))}>
      <Axes p={p} xs={[0, 2, 4, 6, 8, 10, 12]} ys={[-50, 0, 50, 100]} xLabel={tx.axes.x} yLabel={tx.axes.U} fmtX={fmt} fmtY={fmt} />
      <HLine p={p} y={E1} color={C.ink} />
      <HLine p={p} y={E2} color={C.ink} dashed />
      <path d={p.line(a)} fill="none" stroke={C.orange} strokeWidth={2.5} />
      <path d={p.line(b)} fill="none" stroke={C.orange} strokeWidth={2.5} strokeDasharray="7 4" />
      {turns.map((x) => (
        <g key={x}>
          <Ring p={p} at={[x, E1]} />
          <Ring p={p} at={[x, E2]} />
        </g>
      ))}
      <Text x={p.sx(6)} y={p.sy(E1) - 7} anchor="middle" size={12.5}>
        {tx.E(num(E1, 2, locale))}
      </Text>
      <Text x={p.sx(10.6)} y={p.sy(E2) - 7} anchor="middle" size={12.5}>
        {tx.E(num(E2, 0, locale))}
      </Text>
      <Text x={p.sx(6)} y={p.sy(0) + 17} anchor="middle" size={12.5} color={C.orangeText}>
        {tx.ref("0")}
      </Text>
      <Text x={p.sx(6)} y={p.sy(potentialAt(ZERO, 6)) + 17} anchor="middle" size={12.5} color={C.orangeText}>
        {tx.ref("5")}
      </Text>
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 3

function Spring({ locale }: FigureProps) {
  const tx = TEXT[locale].spring;
  const fmt = (v: number) => tick(locale)(Math.round(v * 100) / 100);
  const p = plot(360, 220, { l: 34, r: 16, t: 24, b: 30 }, [-0.25, 0.05], [0, 34]);
  const curve = potentialCurve(LAUNCH, -0.25, 0.05, 150);
  const E = startEnergy(LAUNCH);
  const xm = -0.1;
  const Um = potentialAt(LAUNCH, xm);
  return (
    <Svg w={360} h={220} label={tx.label(num(E, 0, locale), num(E - Um, 0, locale))}>
      <Axes p={p} xs={[-0.25, -0.2, -0.15, -0.1, -0.05, 0, 0.05]} ys={[0, 10, 20, 30]} xLabel={tx.axes.x} yLabel={tx.axes.U} fmtX={fmt} fmtY={tick(locale)} />
      <HLine p={p} y={E} color={C.ink} />
      <path d={p.line(curve)} fill="none" stroke={C.magenta} strokeWidth={2.5} />
      <line x1={f1(p.sx(xm))} x2={f1(p.sx(xm))} y1={f1(p.sy(Um))} y2={f1(p.sy(E))} stroke={C.blue} strokeWidth={3} />
      <line x1={f1(p.sx(0))} x2={f1(p.sx(0))} y1={f1(p.sy(0))} y2={f1(p.sy(E))} stroke={C.blue} strokeWidth={3} />
      <Ring p={p} at={[LAUNCH.x0, E]} />
      <Dot p={p} at={[xm, Um]} color={C.blue} />
      <Text x={p.sx(xm) + 7} y={p.sy((Um + E) / 2)} baseline="middle" size={12.5}>
        {tx.K(num(E - Um, 0, locale))}
      </Text>
      <Text x={p.sx(0.05) - 2} y={p.sy(E) - 8} anchor="end" size={12.5}>
        {tx.E(num(E, 0, locale))}
      </Text>
      <Text x={p.sx(-0.215)} y={p.sy(30)} size={12.5} color={C.magenta}>
        {tx.Ue}
      </Text>
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 4

function Diagram({ locale }: FigureProps) {
  const tx = TEXT[locale].diagram;
  const fmt = tick(locale);
  const p = plot(360, 240, { l: 34, r: 14, t: 24, b: 30 }, [0, 12], [0, 105]);
  const curve = potentialCurve(TRAPPED, 0, 12);
  const E1 = startEnergy(TRAPPED);
  const E2 = startEnergy(OVER);
  const r1 = reach(TRAPPED);
  const r2 = reach(OVER);
  const band = potentialCurve(TRAPPED, r1.left, r1.right, 120);
  const shade = `M${f1(p.sx(r1.left))} ${f1(p.sy(E1))}${band.map(([x, U]) => `L${f1(p.sx(x))} ${f1(p.sy(U))}`).join("")}L${f1(p.sx(r1.right))} ${f1(p.sy(E1))}Z`;
  const eq = rests(TRAPPED);
  const hill = eq.find((e) => e.kind === "unstable")!;
  const topU = potentialAt(TRAPPED, hill.x);
  return (
    <Svg
      w={360}
      h={240}
      label={tx.label(num(topU, 2, locale), num(E1, 0, locale), num(r1.left, 2, locale), num(r1.right, 2, locale), num(E2, 0, locale), num(r2.left, 2, locale), num(r2.right, 2, locale))}
    >
      <Axes p={p} xs={[0, 2, 4, 6, 8, 10, 12]} ys={[0, 20, 40, 60, 80, 100]} xLabel={tx.axes.x} yLabel={tx.axes.U} fmtX={fmt} fmtY={fmt} />
      <path d={shade} fill={C.blue} opacity={0.16} />
      <HLine p={p} y={E1} color={C.ink} width={1.5} />
      <HLine p={p} y={E2} color={C.ink} width={1.5} />
      <path d={p.line(curve)} fill="none" stroke={C.orange} strokeWidth={2.5} />
      {[r1.left, r1.right].map((x) => (
        <Ring key={x} p={p} at={[x, E1]} />
      ))}
      {[r2.left, r2.right].map((x) => (
        <Ring key={x} p={p} at={[x, E2]} />
      ))}
      {eq.map((e) =>
        e.kind === "stable" ? <Dot key={e.x} p={p} at={[e.x, potentialAt(TRAPPED, e.x)]} color={C.ink} /> : <Ring key={e.x} p={p} at={[e.x, potentialAt(TRAPPED, e.x)]} color={C.orange} r={4} />,
      )}
      <Text x={p.sx(3)} y={p.sy(E1) - 7} anchor="middle" size={12.5}>
        {tx.E(num(E1, 0, locale))}
      </Text>
      <Text x={p.sx(8.6)} y={p.sy(E2) - 7} anchor="middle" size={12.5}>
        {tx.E(num(E2, 0, locale))}
      </Text>
      <Text x={p.sx(hill.x) - 7} y={p.sy(topU) - 7} anchor="end" size={12.5} color={C.orangeText}>
        {tx.top(num(topU, 2, locale))}
      </Text>
      <Text x={p.sx(hill.x) + 7} y={p.sy(topU) - 7} size={12}>
        {tx.unstable}
      </Text>
      <Text x={p.sx(3)} y={p.sy(0) - 8} anchor="middle" size={12}>
        {tx.stable}
      </Text>
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// The unit's cover

/** The car on the coaster above its energy diagram: U(x), the line E and the gap K between them (the unit's colours). */
export function EnergyCoverDrawing({ label }: { label: string }) {
  const W = 360;
  const H = 212;
  const track = plot(W, H, { l: 14, r: 14, t: 10, b: 118 }, [0, 12], [-0.5, 10.5]);
  const diag = plot(W, H, { l: 14, r: 14, t: 112, b: 12 }, [0, 12], [-4, 104]);
  const pts = Array.from({ length: 161 }, (_, i) => {
    const x = (12 * i) / 160;
    return [x, height(OVER, x)] as const;
  });
  const U = potentialCurve(OVER, 0, 12, 160);
  const E = startEnergy(OVER);
  const xc = 8.2;
  const hc = height(OVER, xc);
  const Uc = potentialAt(OVER, xc);
  const ground = `M${f1(track.sx(0))} ${f1(track.sy(-0.5))}${pts.map(([x, h]) => `L${f1(track.sx(x))} ${f1(track.sy(h))}`).join("")}L${f1(track.sx(12))} ${f1(track.sy(-0.5))}Z`;
  const slope = (height(OVER, xc + 0.01) - height(OVER, xc - 0.01)) / 0.02;
  const ang = (Math.atan2(-slope * (track.sy(1) - track.sy(0)), track.sx(1) - track.sx(0)) * 180) / Math.PI;
  const r = reach(OVER);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="block h-auto w-full">
      <path d={ground} fill={C.border} opacity={0.55} />
      <path d={track.line(pts)} fill="none" stroke={C.muted} strokeWidth={2.5} />
      <g transform={`translate(${f1(track.sx(xc))} ${f1(track.sy(hc))}) rotate(${f1(-ang)})`}>
        <rect x={-13} y={-14} width={26} height={12} rx={3} fill={C.blue} />
      </g>
      <line x1={f1(diag.sx(0))} x2={f1(diag.sx(12))} y1={f1(diag.sy(E))} y2={f1(diag.sy(E))} stroke={C.ink} strokeWidth={1.75} />
      <path d={diag.line(U)} fill="none" stroke={C.orange} strokeWidth={2.5} />
      <line x1={f1(diag.sx(xc))} x2={f1(diag.sx(xc))} y1={f1(diag.sy(Uc))} y2={f1(diag.sy(E))} stroke={C.blue} strokeWidth={3} />
      <circle cx={f1(diag.sx(xc))} cy={f1(diag.sy(Uc))} r={4.5} fill={C.blue} stroke="var(--surface)" strokeWidth={1.5} />
      {[r.left, r.right].map((x) => (
        <circle key={x} cx={f1(diag.sx(x))} cy={f1(diag.sy(E))} r={4.5} fill="var(--surface)" stroke={C.ink} strokeWidth={1.75} />
      ))}
      <line x1={f1(track.sx(xc))} x2={f1(diag.sx(xc))} y1={f1(track.sy(hc) + 4)} y2={f1(diag.sy(E) - 6)} stroke={C.muted} strokeWidth={1} strokeDasharray="3 3" />
    </svg>
  );
}

export const ENERGY_FIGURES = {
  "energy-square": Square,
  "energy-steps": Steps,
  "energy-zero": Zero,
  "energy-spring": Spring,
  "energy-diagram": Diagram,
} satisfies Record<string, (props: FigureProps) => ReactNode>;
