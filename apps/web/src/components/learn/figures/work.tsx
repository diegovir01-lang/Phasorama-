import type { ReactNode } from "react";
import type { Locale } from "@/lib/learn/model";
import { Arrow, Axes, C, DEG, f1, type FigureProps, plot, type Plot, Svg, Text, tick } from "./kit";
import {
  BRAKE_MU,
  BRAKE_SPEEDS,
  brakingDistance,
  forces,
  LAUNCH,
  PULL,
  ropeWork,
  scene,
  springForce,
  STRIP,
  TILT,
  UPDOWN,
  workCurves,
  worksAt,
  type Pt,
} from "./work-data";

/**
 * The mechanical work unit's figures (ADR-052). Colors keep one meaning in every figure of the unit, as in the
 * simulation: blue, the net work and the kinetic energy it changes; orange, the rope's pull and its work; magenta, the
 * friction and its work; ink, the weight, the normal force and the spring, and their works; gray, the guides.
 */

const num = (v: number, digits: number, locale: Locale) => {
  const s = v.toFixed(digits);
  const signed = s.startsWith("-") ? `−${s.slice(1)}` : s;
  return locale === "es" ? signed.replace(".", ",") : signed;
};

const TEXT = {
  en: {
    angle: {
      label: (w0: string, w60: string) =>
        `The work of a 10 N pull over 5 m against the angle between the pull and the motion, from 0° to 180°: an orange cosine curve that starts at ${w0} J, falls through ${w60} J at 60°, marked with a dot, crosses zero at 90°, also marked, and ends at −${w0} J at 180°. Above zero the pull helps the motion; below, it hinders it.`,
      axes: { phi: "φ, °", W: "W, J" },
      helps: "helps the motion",
      hinders: "hinders it",
      none: "none at 90°",
    },
    round: {
      label: (top: string, turn: string, back: string, wf: string) =>
        `The works of gravity and of friction on the 1 kg block sent up a 30° slope at 5 m/s, against time from the launch until the block is back at its start. Gravity's work, a black line, falls to ${top} J at ${turn} s, where the block turns back, marked with a dot, and rises back to zero at ${back} s, when the block passes its start again, also marked. Friction's work, a magenta line, only falls, steeply going up and gently coming down, to ${wf} J at the return.`,
      axes: { t: "t, s", W: "W, J" },
      gravity: "gravity",
      friction: "friction",
      turn: "turns back",
      back: "back at the start",
    },
    braking: {
      label: (rows: readonly [string, string][]) =>
        `The distance a sliding block takes to stop against its start speed, from 0 to 9 m/s, for two floors: a magenta parabola for μₖ = 0.4 and a steeper black dashed parabola for μₖ = 0.8, half as long at every speed. Dots on the magenta curve mark ${rows.map(([v, d]) => `${d} m at ${v} m/s`).join(" and ")}: twice the speed, four times the distance.`,
      axes: { v: "v₀, m/s", d: "d, m" },
      mu: (mu: string) => `μₖ = ${mu}`,
    },
    area: {
      label: (F: string, W: string) =>
        `The push of a spring of 200 N/m on a block against its position, from x = −0.1 m, where the spring is compressed 0.1 m and pushes with ${F} N, to its free end at x = 0, where it pushes with nothing: a falling black straight line. The triangle under it is shaded; its area, ${W} J, is the spring's work. Five strips 2 cm wide, each as tall as the force at its middle, fill the same area.`,
      axes: { x: "x, m", F: "Fₑ, N" },
      area: (W: string) => `area = ${W} J`,
    },
  },
  es: {
    angle: {
      label: (w0: string, w60: string) =>
        `El trabajo de un tirón de 10 N a lo largo de 5 m contra el ángulo entre el tirón y el movimiento, de 0° a 180°: una curva coseno naranja que empieza en ${w0} J, baja por ${w60} J a 60°, marcado con un punto, cruza el cero a 90°, también marcado, y termina en −${w0} J a 180°. Sobre el cero el tirón ayuda al movimiento; bajo él, lo frena.`,
      axes: { phi: "φ, °", W: "W, J" },
      helps: "ayuda al movimiento",
      hinders: "lo frena",
      none: "nulo a 90°",
    },
    round: {
      label: (top: string, turn: string, back: string, wf: string) =>
        `Los trabajos de la gravedad y del rozamiento sobre el bloque de 1 kg lanzado por una pendiente de 30° a 5 m/s, contra el tiempo desde el lanzamiento hasta que el bloque vuelve a su punto de partida. El trabajo de la gravedad, una línea negra, baja a ${top} J a los ${turn} s, donde el bloque da la vuelta, marcado con un punto, y vuelve a cero a los ${back} s, cuando el bloque pasa otra vez por su punto de partida, también marcado. El trabajo del rozamiento, una línea magenta, solo baja, rápido al subir y despacio al bajar, hasta ${wf} J al regreso.`,
      axes: { t: "t, s", W: "W, J" },
      gravity: "gravedad",
      friction: "rozamiento",
      turn: "da la vuelta",
      back: "de vuelta al inicio",
    },
    braking: {
      label: (rows: readonly [string, string][]) =>
        `La distancia que tarda en detenerse un bloque que se desliza contra su rapidez inicial, de 0 a 9 m/s, para dos pisos: una parábola magenta para μₖ = 0,4 y una parábola negra discontinua más baja para μₖ = 0,8, la mitad de larga a cada rapidez. Unos puntos sobre la curva magenta marcan ${rows.map(([v, d]) => `${d} m a ${v} m/s`).join(" y ")}: el doble de rapidez, cuatro veces la distancia.`,
      axes: { v: "v₀, m/s", d: "d, m" },
      mu: (mu: string) => `μₖ = ${mu}`,
    },
    area: {
      label: (F: string, W: string) =>
        `El empuje de un resorte de 200 N/m sobre un bloque contra su posición, desde x = −0,1 m, donde el resorte está comprimido 0,1 m y empuja con ${F} N, hasta su extremo libre en x = 0, donde no empuja nada: una recta negra que baja. El triángulo bajo ella está sombreado; su área, ${W} J, es el trabajo del resorte. Cinco franjas de 2 cm de ancho, cada una tan alta como la fuerza en su centro, llenan la misma área.`,
      axes: { x: "x, m", F: "Fₑ, N" },
      area: (W: string) => `área = ${W} J`,
    },
  },
} as const;

/** A filled dot. */
function Dot({ p, at, color, r = 4 }: { p: Plot; at: Pt; color: string; r?: number }) {
  return <circle cx={f1(p.sx(at[0]))} cy={f1(p.sy(at[1]))} r={r} fill={color} stroke="var(--surface)" strokeWidth={1.5} />;
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 1

function Angle({ locale }: FigureProps) {
  const tx = TEXT[locale].angle;
  const fmt = tick(locale);
  const p = plot(360, 220, { l: 38, r: 14, t: 24, b: 30 }, [0, 180], [-60, 60]);
  const curve = Array.from({ length: 91 }, (_, i) => [2 * i, ropeWork(PULL, 2 * i)] as const);
  const w0 = ropeWork(PULL, 0);
  const w60 = ropeWork(PULL, 60);
  return (
    <Svg w={360} h={220} label={tx.label(num(w0, 0, locale), num(w60, 0, locale))}>
      <Axes p={p} xs={[0, 30, 60, 90, 120, 150, 180]} ys={[-50, -25, 0, 25, 50]} xLabel={tx.axes.phi} yLabel={tx.axes.W} fmtX={fmt} fmtY={fmt} />
      <path d={p.line(curve)} fill="none" stroke={C.orange} strokeWidth={2.5} />
      <Dot p={p} at={[60, w60]} color={C.orange} />
      <Dot p={p} at={[90, 0]} color={C.ink} />
      <Text x={p.sx(64)} y={p.sy(w60) - 9} size={12.5}>
        {`${num(w60, 0, locale)} J`}
      </Text>
      <Text x={p.sx(94)} y={p.sy(0) - 9} size={12.5}>
        {tx.none}
      </Text>
      <Text x={p.sx(174)} y={p.sy(40)} anchor="end" size={12.5} color={C.muted}>
        {`W > 0: ${tx.helps}`}
      </Text>
      <Text x={p.sx(6)} y={p.sy(-40)} size={12.5} color={C.muted}>
        {`W < 0: ${tx.hinders}`}
      </Text>
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 2

function RoundTrip({ locale }: FigureProps) {
  const tx = TEXT[locale].round;
  const fmt = tick(locale);
  const s = scene(UPDOWN);
  const turn = s.turns[0]!;
  const back = s.returns[0]!;
  const top = worksAt(UPDOWN, turn.time).gravity;
  const wf = worksAt(UPDOWN, back.time).friction;
  // The round trip: from the start up to the turn and back down to the start.
  const { gravity, friction } = workCurves(UPDOWN, back.time);
  const p = plot(360, 230, { l: 38, r: 14, t: 24, b: 30 }, [0, 2.2], [-12, 2]);
  return (
    <Svg w={360} h={230} label={tx.label(num(top, 1, locale), num(turn.time, 2, locale), num(back.time, 2, locale), num(wf, 1, locale))}>
      <Axes p={p} xs={[0, 0.5, 1, 1.5, 2]} ys={[-12, -9, -6, -3, 0]} xLabel={tx.axes.t} yLabel={tx.axes.W} fmtX={fmt} fmtY={fmt} />
      <path d={p.line(gravity)} fill="none" stroke={C.ink} strokeWidth={2.25} />
      <path d={p.line(friction)} fill="none" stroke={C.magenta} strokeWidth={2.5} />
      <Dot p={p} at={[turn.time, top]} color={C.ink} />
      <Dot p={p} at={[back.time, 0]} color={C.ink} />
      <Dot p={p} at={[back.time, wf]} color={C.magenta} />
      <Text x={p.sx(turn.time) + 8} y={p.sy(top) + 4} size={12.5}>
        {`${tx.turn}, ${num(top, 1, locale)} J`}
      </Text>
      <Text x={p.sx(back.time) - 7} y={p.sy(0) - 8} anchor="end" size={12.5}>
        {tx.back}
      </Text>
      <Text x={p.sx(0.45)} y={p.sy(-7)} size={12.5}>
        {tx.gravity}
      </Text>
      <Text x={p.sx(1)} y={p.sy(-0.9)} size={12.5}>
        {tx.friction}
      </Text>
      <Text x={p.sx(back.time) + 7} y={p.sy(wf)} baseline="middle" size={12.5}>
        {`${num(wf, 1, locale)} J`}
      </Text>
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 3

function Braking({ locale }: FigureProps) {
  const tx = TEXT[locale].braking;
  const fmt = tick(locale);
  const V = 9;
  const p = plot(360, 230, { l: 34, r: 14, t: 24, b: 30 }, [0, V], [0, 11]);
  const curves = BRAKE_MU.map((mu) => ({ mu, pts: Array.from({ length: 46 }, (_, i) => [(V * i) / 45, brakingDistance((V * i) / 45, mu)] as const) }));
  const dots = BRAKE_SPEEDS.map((v) => [v, brakingDistance(v, BRAKE_MU[0])] as const);
  const end = (mu: number) => brakingDistance(V, mu);
  return (
    <Svg w={360} h={230} label={tx.label(dots.map(([v, d]) => [num(v, 0, locale), num(d, 2, locale)] as [string, string]))}>
      <Axes p={p} xs={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]} ys={[0, 2, 4, 6, 8, 10]} xLabel={tx.axes.v} yLabel={tx.axes.d} fmtX={fmt} fmtY={fmt} />
      <path d={p.line(curves[0]!.pts)} fill="none" stroke={C.magenta} strokeWidth={2.5} />
      <path d={p.line(curves[1]!.pts)} fill="none" stroke={C.ink} strokeWidth={2} strokeDasharray="6 4" />
      {dots.map((d) => (
        <Dot key={d[0]} p={p} at={d} color={C.magenta} />
      ))}
      {dots.map(([v, d], i) => (
        <Text key={v} x={i === 0 ? p.sx(v) - 7 : p.sx(v) + 8} y={i === 0 ? p.sy(d) - 8 : p.sy(d) + 14} anchor={i === 0 ? "end" : "start"} size={12.5}>
          {`${num(d, 2, locale)} m`}
        </Text>
      ))}
      <Text x={p.sx(curves[0]!.pts.find(([, d]) => d >= 9)![0]) - 8} y={p.sy(9)} anchor="end" baseline="middle" size={12.5}>
        {tx.mu(num(BRAKE_MU[0], 1, locale))}
      </Text>
      <Text x={p.sx(V) - 4} y={p.sy(end(BRAKE_MU[1])) - 9} anchor="end" size={12.5}>
        {tx.mu(num(BRAKE_MU[1], 1, locale))}
      </Text>
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 4

function Area({ locale }: FigureProps) {
  const tx = TEXT[locale].area;
  const fmt = (v: number) => tick(locale)(Math.round(v * 100) / 100);
  const x0 = LAUNCH.x0;
  const p = plot(360, 220, { l: 34, r: 16, t: 24, b: 30 }, [-0.12, 0.02], [0, 24]);
  const F0 = springForce(LAUNCH, x0);
  const W = worksAt(LAUNCH, scene(LAUNCH).contacts[0]!.time).spring;
  const n = Math.round(-x0 / STRIP);
  const strips = Array.from({ length: n }, (_, i) => {
    const a = x0 + i * STRIP;
    return { a, b: a + STRIP, h: springForce(LAUNCH, a + STRIP / 2) };
  });
  const tri = `M${f1(p.sx(x0))} ${f1(p.sy(0))}L${f1(p.sx(x0))} ${f1(p.sy(F0))}L${f1(p.sx(0))} ${f1(p.sy(0))}Z`;
  return (
    <Svg w={360} h={220} label={tx.label(num(F0, 0, locale), num(W, 0, locale))}>
      <Axes p={p} xs={[-0.12, -0.1, -0.08, -0.06, -0.04, -0.02, 0, 0.02]} ys={[0, 5, 10, 15, 20]} xLabel={tx.axes.x} yLabel={tx.axes.F} fmtX={fmt} fmtY={tick(locale)} />
      <path d={tri} fill={C.ink} opacity={0.14} />
      {strips.map((s) => (
        <rect
          key={s.a}
          x={f1(p.sx(s.a))}
          y={f1(p.sy(s.h))}
          width={f1(p.sx(s.b) - p.sx(s.a))}
          height={f1(p.sy(0) - p.sy(s.h))}
          fill="none"
          stroke={C.muted}
          strokeWidth={1.25}
          strokeDasharray="3 2"
        />
      ))}
      <path d={p.line([[x0, F0], [0, 0]])} fill="none" stroke={C.ink} strokeWidth={2.5} />
      <Dot p={p} at={[x0, F0]} color={C.ink} />
      <Text x={p.sx(x0) + 8} y={p.sy(F0) - 2} size={12.5}>
        {`${num(F0, 0, locale)} N`}
      </Text>
      <Text x={p.sx(-0.096)} y={p.sy(3)} size={12.5}>
        {tx.area(num(W, 0, locale))}
      </Text>
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// The unit's cover

/**
 * A block dragged by a rope at 30° across a rough floor, with its forces and its displacement, beside the work each
 * force has done after 4 s: the rope's up, the friction's down, the net work and the change in kinetic energy level.
 */
export function WorkCoverDrawing({ label }: { label: string }) {
  const W = 360;
  const H = 212;
  const f = forces(TILT);
  const end = scene(TILT).end;
  const w = worksAt(TILT, end);
  const friction = Math.abs(scene(TILT).pieces[0]!.friction);
  const k = 1.1;
  const floorY = 126;
  const S = 52;
  const x0 = 40;
  const cy = floorY - S / 2;
  const ph = TILT.phi * DEG;
  const rope: Pt = [x0 + S, floorY - S * 0.55];
  const ropeEnd: Pt = [rope[0] + k * TILT.F * Math.cos(ph) * 2.2, rope[1] - k * TILT.F * Math.sin(ph) * 2.2];
  const bars = plot(W, H, { l: 212, r: 14, t: 26, b: 46 }, [0, 4], [-230, 420]);
  const rows: { v: number; color: string; outline?: boolean }[] = [
    { v: w.rope, color: C.orange },
    { v: w.friction, color: C.magenta },
    { v: w.net, color: C.blue },
    { v: w.dK, color: C.blue, outline: true },
  ];
  const bw = (bars.sx(1) - bars.sx(0)) * 0.62;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="block h-auto w-full">
      <rect x={8} y={floorY} width={186} height={9} rx={2} fill={C.border} />
      {[20, 52, 84, 116, 148, 180].map((x) => (
        <line key={x} x1={x} x2={x} y1={floorY + 9} y2={floorY + 14} stroke={C.muted} strokeWidth={1} />
      ))}
      <rect x={x0} y={floorY - S} width={S} height={S} rx={3} fill={C.blue} fillOpacity={0.16} stroke={C.blue} strokeWidth={1.5} />
      <line x1={f1(rope[0])} y1={f1(rope[1])} x2={f1(ropeEnd[0] + 14)} y2={f1(ropeEnd[1] - 8)} stroke={C.muted} strokeWidth={1.25} />
      <Arrow from={rope} to={ropeEnd} color={C.orange} width={2.5} />
      <Arrow from={rope} to={[ropeEnd[0], rope[1]]} color={C.orange} width={1.75} dashed />
      <Arrow from={[x0 + S / 2 + 6, cy]} to={[x0 + S / 2 + 6, cy + k * f.weight]} color={C.ink} />
      <Arrow from={[x0 + S / 4, floorY]} to={[x0 + S / 4, floorY - k * (f.weight - TILT.F * Math.sin(ph))]} color={C.ink} />
      <Arrow from={[x0 + S / 2, floorY - 3]} to={[x0 + S / 2 - k * friction * 1.6, floorY - 3]} color={C.magenta} width={2.5} />
      <Arrow from={[x0, floorY + 26]} to={[x0 + 120, floorY + 26]} color={C.ink} width={1.5} />
      <line x1={bars.m.l - 6} x2={W - bars.m.r} y1={f1(bars.sy(0))} y2={f1(bars.sy(0))} stroke={C.border} strokeWidth={1.5} />
      {rows.map((r, i) => {
        const x = bars.sx(i + 0.5) - bw / 2;
        const y = Math.min(bars.sy(r.v), bars.sy(0));
        const h = Math.abs(bars.sy(r.v) - bars.sy(0));
        return r.outline ? (
          <rect key={i} x={f1(x + 1)} y={f1(y + 1)} width={f1(bw - 2)} height={f1(h - 2)} rx={2} fill="none" stroke={r.color} strokeWidth={2} />
        ) : (
          <rect key={i} x={f1(x)} y={f1(y)} width={f1(bw)} height={f1(h)} rx={2} fill={r.color} opacity={0.85} />
        );
      })}
    </svg>
  );
}

export const WORK_FIGURES = {
  "work-angle": Angle,
  "work-round-trip": RoundTrip,
  "work-braking": Braking,
  "work-area": Area,
} satisfies Record<string, (props: FigureProps) => ReactNode>;
