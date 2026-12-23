import type { ReactNode } from "react";
import { Arrow, Axes, C, Comparison, f1, Legend, plot, type Plot, type Pt, type FigureProps, Svg, Text, tick } from "./kit";
import { curve, EXAMPLE, motion, peaks, QUIZ_DRIVES } from "./resonance-data";

/**
 * The resonance unit's figures (ADR-033). Colors keep one meaning in every figure of the unit, as in the
 * simulation: blue, the spring's motion and how far it swings; gray, the drive; ink, the theory (the steady swing,
 * dashed, and the response curves); orange, the transient, what the start leaves behind; magenta, power and the
 * envelopes that contain a swing. A dotted line marks the natural frequency ω₀.
 */

const TEXT = {
  en: {
    axes: { t: "t, s", x: "x, m", w: "ω, rad/s" },
    sum: {
      label:
        "The example's position x against time t for 30 s, started at rest. A solid blue curve, the motion, starts at 0, swings up to about 0.7 m within the first 5 s, then settles onto a dashed ink curve, the steady swing, which keeps an amplitude of about 0.54 m. A dotted orange curve, the transient, starts at about −0.51 m and oscillates with a shrinking size, nearly gone by 20 s. At every moment the blue curve is the sum of the other two.",
      motion: "motion, x",
      steady: "steady swing",
      transient: "transient",
    },
    complex: {
      label:
        "The complex plane, real part across and imaginary part up. An ink arrow from the origin to the point D = 1.75 + 0.6i, the example's denominator. Its horizontal part, ω₀² − ω² = 1.75, is drawn as a blue segment along the real axis, and its vertical part, γω = 0.6, as an orange segment up from its end. An arc at the origin marks the angle φ between the real axis and the arrow, the lag. A second, gray arrow, for a drive above ω₀, points up and to the left, with an angle larger than 90°.",
      real: "ω₀² − ω²",
      imag: "γω",
      modulus: "|D| = F/A",
      above: "ω > ω₀",
    },
    regimes: {
      label:
        "Two panels with the drive's angular frequency ω across, from 0 to 4 rad/s. Above, the example's steady amplitude: a blue curve that starts at 0.25 m, rises to a peak of about 1.26 m just below ω₀ = 2 rad/s, marked by a dotted line, and falls toward zero, below 0.1 m by 4 rad/s. Below, the lag: an ink curve that starts near 0°, passes 90° at ω₀ and approaches 180°. Three labels name the regimes: the spring dominates on the left, the damping in the middle, the inertia on the right.",
      amp: "A, m",
      lag: "φ",
      spring: "spring",
      damping: "damping",
      inertia: "inertia",
    },
    family: {
      label:
        "The steady amplitude, in units of the static stretch F/ω₀², against ω/ω₀ from 0 to 2, for four quality factors. All four blue curves start at 1, each with its own dash: dotted for Q = 1, short dashes for Q = 2, long dashes for Q = 5 and solid for Q = 10. The curve for Q = 1 rises only to about 1.15, the one for Q = 2 to about 2, the one for Q = 5 to about 5 and the one for Q = 10 to about 10, each in a narrower peak just below ω/ω₀ = 1, marked by a dotted line. Ink dots on that line at 1, 2, 5 and 10 mark where each curve crosses it, at height Q. Above the peak every curve falls toward zero.",
      x: "ω/ω₀",
      y: "A ÷ (F/ω₀²)",
      atOmega0: "each reaches Q here",
    },
    power: {
      label:
        "The average power the drive puts into the example, against ω from 0 to 4 rad/s: a magenta curve that rises from zero to a peak of 1.25 W/kg exactly at ω₀ = 2 rad/s, marked by a dotted line, and falls back toward zero. A dashed ink line marks half the peak. It crosses the curve at about 1.81 and 2.21 rad/s, where two thin vertical lines drop to the axis, and a bracket between them, just below the dashed line, is labeled with the width, γ.",
      y: "power, W/kg",
      half: "half the peak",
      width: "Δω = γ",
    },
    beats: {
      label:
        "The beats preset, ω₀ = 2 rad/s, ω = 1.8 rad/s and γ = 0.05 s⁻¹ from rest, position against time for 80 s. A blue curve oscillates quickly inside a magenta envelope drawn through its maxima and minima. The envelope swells to about 2.2 m near 15 s, pinches to about 0.7 m near 31 s, swells to about 1.7 m near 46 s and pinches again near 63 s, each beat weaker than the last. Dotted ink lines at ±1.31 m mark the steady swing the beats fade into. A bracket above, from the first quiet moment to the second, marks one beat period, about 31 s.",
      motion: "motion, x",
      envelope: "envelope",
      steady: "steady swing, ±A",
      period: "T = 2π/|ω₀ − ω|",
    },
    growth: {
      label:
        "Driven exactly at ω₀ = 2 rad/s with F = 1 m/s², from rest, position against time for 30 s. Without damping, a blue curve swings between two dashed ink lines, ±t/4, so its size grows in a straight line to about 7.5 m. With γ = 0.2 s⁻¹, a magenta curve, the size of the swing, follows the same line at first and then levels off at 2.5 m.",
      undamped: "no damping, x",
      lines: "±F t/(2ω₀)",
      damped: "with γ = 0.2: its size",
    },
    quiz: {
      label:
        "Three panels, A, B and C, each over two periods of the drive. In each, a thin gray curve is the force and a blue curve the steady swing of the same spring. In A the blue curve is of moderate size and its maxima almost coincide with the force's. In B it is the largest, and each of its maxima comes a quarter of a period after the force's. In C it is the smallest, and its maxima fall close to the force's minima.",
    },
  },
  es: {
    axes: { t: "t, s", x: "x, m", w: "ω, rad/s" },
    sum: {
      label:
        "La posición x del ejemplo en función del tiempo t durante 30 s, desde el reposo. Una curva azul continua, el movimiento, empieza en 0, sube hasta unos 0,7 m en los primeros 5 s y luego se asienta sobre una curva a trazos en tinta, la oscilación estacionaria, que mantiene una amplitud de unos 0,54 m. Una curva naranja punteada, el transitorio, empieza en unos −0,51 m y oscila cada vez más pequeña, casi desaparecida a los 20 s. En cada instante la curva azul es la suma de las otras dos.",
      motion: "movimiento, x",
      steady: "oscilación estacionaria",
      transient: "transitorio",
    },
    complex: {
      label:
        "El plano complejo, con la parte real en horizontal y la imaginaria en vertical. Una flecha en tinta del origen al punto D = 1,75 + 0,6i, el denominador del ejemplo. Su parte horizontal, ω₀² − ω² = 1,75, se dibuja como un segmento azul sobre el eje real, y su parte vertical, γω = 0,6, como un segmento naranja hacia arriba desde su extremo. Un arco en el origen marca el ángulo φ entre el eje real y la flecha, el desfase. Una segunda flecha, gris, para un forzamiento por encima de ω₀, apunta hacia arriba y a la izquierda, con un ángulo mayor que 90°.",
      real: "ω₀² − ω²",
      imag: "γω",
      modulus: "|D| = F/A",
      above: "ω > ω₀",
    },
    regimes: {
      label:
        "Dos paneles con la frecuencia angular del forzamiento ω en horizontal, de 0 a 4 rad/s. Arriba, la amplitud estacionaria del ejemplo: una curva azul que empieza en 0,25 m, sube hasta un pico de unos 1,26 m justo por debajo de ω₀ = 2 rad/s, marcada con una línea punteada, y baja hacia cero, por debajo de 0,1 m a los 4 rad/s. Abajo, el desfase: una curva en tinta que empieza cerca de 0°, pasa por 90° en ω₀ y se acerca a 180°. Tres rótulos nombran los regímenes: a la izquierda domina el resorte, en el medio el amortiguamiento, a la derecha la inercia.",
      amp: "A, m",
      lag: "φ",
      spring: "resorte",
      damping: "amortiguamiento",
      inertia: "inercia",
    },
    family: {
      label:
        "La amplitud estacionaria, en unidades del estiramiento estático F/ω₀², según ω/ω₀ de 0 a 2, para cuatro factores de calidad. Las cuatro curvas azules empiezan en 1, cada una con su propio trazo: punteada la de Q = 1, a trazos cortos la de Q = 2, a trazos largos la de Q = 5 y continua la de Q = 10. La de Q = 1 solo sube hasta unos 1,15, la de Q = 2 hasta unos 2, la de Q = 5 hasta unos 5 y la de Q = 10 hasta unos 10, cada una en un pico más estrecho justo por debajo de ω/ω₀ = 1, marcado con una línea punteada. Puntos en tinta sobre esa línea en 1, 2, 5 y 10 marcan dónde la cruza cada curva, a la altura Q. Por encima del pico todas bajan hacia cero.",
      x: "ω/ω₀",
      y: "A ÷ (F/ω₀²)",
      atOmega0: "cada una llega a Q aquí",
    },
    power: {
      label:
        "La potencia media que el forzamiento pone en el ejemplo, según ω de 0 a 4 rad/s: una curva magenta que sube desde cero hasta un pico de 1,25 W/kg justo en ω₀ = 2 rad/s, marcado con una línea punteada, y vuelve a bajar hacia cero. Una línea a trazos en tinta marca la mitad del pico. Corta la curva hacia 1,81 y 2,21 rad/s, donde dos líneas verticales finas bajan hasta el eje, y una llave entre ellas, justo debajo de la línea a trazos, lleva el ancho, γ.",
      y: "potencia, W/kg",
      half: "mitad del pico",
      width: "Δω = γ",
    },
    beats: {
      label:
        "La configuración de pulsaciones, ω₀ = 2 rad/s, ω = 1,8 rad/s y γ = 0,05 s⁻¹ desde el reposo, posición según el tiempo durante 80 s. Una curva azul oscila rápido dentro de una envolvente magenta trazada por sus máximos y sus mínimos. La envolvente crece hasta unos 2,2 m hacia los 15 s, se estrecha hasta unos 0,7 m hacia los 31 s, crece hasta unos 1,7 m hacia los 46 s y vuelve a estrecharse hacia los 63 s, cada pulsación más débil que la anterior. Líneas punteadas en tinta en ±1,31 m marcan la oscilación estacionaria en la que se apagan las pulsaciones. Una llave arriba, del primer momento de calma al segundo, marca un periodo de pulsación, unos 31 s.",
      motion: "movimiento, x",
      envelope: "envolvente",
      steady: "oscilación estacionaria, ±A",
      period: "T = 2π/|ω₀ − ω|",
    },
    growth: {
      label:
        "Forzado justo en ω₀ = 2 rad/s con F = 1 m/s², desde el reposo, posición según el tiempo durante 30 s. Sin amortiguamiento, una curva azul oscila entre dos rectas a trazos en tinta, ±t/4, así que su tamaño crece en línea recta hasta unos 7,5 m. Con γ = 0,2 s⁻¹, una curva magenta, el tamaño de la oscilación, sigue la misma recta al principio y luego se estabiliza en 2,5 m.",
      undamped: "sin amortiguamiento, x",
      lines: "±F t/(2ω₀)",
      damped: "con γ = 0,2: su tamaño",
    },
    quiz: {
      label:
        "Tres paneles, A, B y C, cada uno durante dos periodos del forzamiento. En cada uno, una curva gris fina es la fuerza y una curva azul la oscilación estacionaria del mismo resorte. En A la curva azul es de tamaño moderado y sus máximos casi coinciden con los de la fuerza. En B es la mayor, y cada uno de sus máximos llega un cuarto de periodo después de los de la fuerza. En C es la menor, y sus máximos caen cerca de los mínimos de la fuerza.",
    },
  },
} as const;

const RAD = 180 / Math.PI;

/** A dotted vertical guide at x = v across the plot. */
function VLine({ p, v, color = C.muted, dash = "2 3", width = 1.25 }: { p: Plot; v: number; color?: string; dash?: string; width?: number }) {
  return <line x1={f1(p.sx(v))} x2={f1(p.sx(v))} y1={p.m.t} y2={p.h - p.m.b} stroke={color} strokeWidth={width} strokeDasharray={dash} />;
}

/** A horizontal guide at y = v across the plot. */
function HLine({ p, v, color = C.ink, dash = "5 4", width = 1.25 }: { p: Plot; v: number; color?: string; dash?: string; width?: number }) {
  return <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(v))} y2={f1(p.sy(v))} stroke={color} strokeWidth={width} strokeDasharray={dash} />;
}

const samples = (a: number, b: number, n: number, fn: (x: number) => number): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const x = a + ((b - a) * i) / n;
    return [x, fn(x)] as const;
  });

// ---------------------------------------------------------------------------------------------------------
// Lesson 1

function DriveSum({ locale }: FigureProps) {
  const tx = TEXT[locale].sum;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const m = motion({}, 30);
  const p = plot(360, 210, { l: 34, r: 12, t: 18, b: 30 }, [0, 30], [-0.8, 0.8]);
  return (
    <div>
      <Svg w={360} h={210} label={tx.label}>
        <Axes p={p} xs={[0, 5, 10, 15, 20, 25, 30]} ys={[-0.5, 0, 0.5]} xLabel={ax.t} yLabel={ax.x} fmtX={fmt} fmtY={fmt} />
        <path d={p.line(m.points.map((q) => [q.t, q.transient] as const))} fill="none" stroke={C.orange} strokeWidth={2} strokeDasharray="2 3" />
        <path d={p.line(m.points.map((q) => [q.t, q.steady] as const))} fill="none" stroke={C.ink} strokeWidth={1.5} strokeDasharray="6 4" />
        <path d={p.line(m.points.map((q) => [q.t, q.x] as const))} fill="none" stroke={C.blue} strokeWidth={2.25} />
      </Svg>
      <Legend
        items={[
          { label: tx.motion, color: C.blue },
          { label: tx.steady, color: C.ink, dash: "6 4" },
          { label: tx.transient, color: C.orange, dash: "2 3" },
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 2

/** The drive above ω₀ that the complex-plane figure draws in gray, in rad/s. */
const ABOVE = 2.3;

function ComplexAmplitude({ locale }: FigureProps) {
  const tx = TEXT[locale].complex;
  const ex = EXAMPLE;
  const D: Pt = [ex.omega0 ** 2 - ex.omega ** 2, ex.gamma * ex.omega];
  const above: Pt = [ex.omega0 ** 2 - ABOVE ** 2, ex.gamma * ABOVE];
  // Equal scales on both axes, so the angle is drawn true; narrow, to sit beside the step on a wide screen.
  const x: Pt = [-1.75, 2.25];
  const y: Pt = [-0.3, 1.2];
  const W = 250;
  const m = { l: 8, r: 8, t: 14, b: 14 };
  const unit = (W - m.l - m.r) / (x[1] - x[0]);
  const H = Math.round(unit * (y[1] - y[0])) + m.t + m.b;
  const p = plot(W, H, m, x, y);
  const o: Pt = [p.sx(0), p.sy(0)];
  const phi = Math.atan2(D[1], D[0]);
  const r = 30;
  const arc = `M${f1(o[0] + r)} ${f1(o[1])} A${r} ${r} 0 0 0 ${f1(o[0] + r * Math.cos(phi))} ${f1(o[1] - r * Math.sin(phi))}`;
  return (
    <Svg w={W} h={H} label={tx.label} className="mx-auto max-w-xs">
      <g stroke={C.border} strokeWidth={1.25}>
        <line x1={m.l} x2={W - m.r} y1={f1(o[1])} y2={f1(o[1])} />
        <line x1={f1(o[0])} x2={f1(o[0])} y1={m.t} y2={H - m.b} />
      </g>
      <Text x={W - m.r} y={o[1] + 16} anchor="end" size={12.5} color={C.muted}>
        Re
      </Text>
      <Text x={o[0] + 6} y={m.t + 10} size={12.5} color={C.muted}>
        Im
      </Text>
      <Arrow from={o} to={[p.sx(above[0]), p.sy(above[1])]} color={C.muted} width={1.5} head={8} />
      <Text x={p.sx(above[0]) + 4} y={p.sy(above[1]) - 6} anchor="start" size={12.5} color={C.muted}>
        {tx.above}
      </Text>
      <line x1={f1(o[0])} x2={f1(p.sx(D[0]))} y1={f1(o[1])} y2={f1(o[1])} stroke={C.blue} strokeWidth={3} />
      <line x1={f1(p.sx(D[0]))} x2={f1(p.sx(D[0]))} y1={f1(o[1])} y2={f1(p.sy(D[1]))} stroke={C.orange} strokeWidth={3} />
      <Arrow from={o} to={[p.sx(D[0]), p.sy(D[1])]} color={C.ink} width={2.25} />
      <path d={arc} fill="none" stroke={C.ink} strokeWidth={1.5} />
      <Text x={o[0] + r + 6} y={o[1] - 7} size={14} italic>
        φ
      </Text>
      <Text x={(o[0] + p.sx(D[0])) / 2} y={o[1] + 16} anchor="middle" size={13} color={C.blue}>
        {tx.real}
      </Text>
      <Text x={p.sx(D[0]) + 6} y={p.sy(D[1] / 2)} baseline="middle" size={13} color={C.orangeText}>
        {tx.imag}
      </Text>
      <Text x={p.sx(D[0] * 0.42) - 4} y={p.sy(D[1] * 0.42) - 14} anchor="middle" size={13}>
        {tx.modulus}
      </Text>
      <circle cx={f1(p.sx(D[0]))} cy={f1(p.sy(D[1]))} r={3.5} fill={C.ink} />
      <Text x={p.sx(D[0]) + 6} y={p.sy(D[1]) - 6} size={13} weight="bold">
        D
      </Text>
    </Svg>
  );
}

function ThreeRegimes({ locale }: FigureProps) {
  const tx = TEXT[locale].regimes;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const top = plot(360, 170, { l: 40, r: 12, t: 26, b: 12 }, [0, 4], [0, 1.4]);
  const bottom = plot(360, 128, { l: 40, r: 12, t: 10, b: 30 }, [0, 4], [0, 180]);
  const ws = samples(0.001, 4, 400, (w) => w);
  const deg = (v: number) => `${fmt(v)}°`;
  return (
    <Svg w={360} h={298} label={tx.label}>
      <g>
        <Axes p={top} xs={[0, 1, 2, 3, 4]} ys={[0, 0.5, 1]} yLabel={tx.amp} fmtX={() => ""} fmtY={fmt} />
        <VLine p={top} v={EXAMPLE.omega0} />
        <path d={top.line(ws.map(([w]) => [w, curve({}, w).amplitude] as const))} fill="none" stroke={C.blue} strokeWidth={2.5} />
        <Text x={top.sx(0.7)} y={top.m.t - 8} anchor="middle" size={12.5}>
          {tx.spring}
        </Text>
        <Text x={top.sx(2)} y={top.m.t - 8} anchor="middle" size={12.5}>
          {tx.damping}
        </Text>
        <Text x={top.sx(3.35)} y={top.m.t - 8} anchor="middle" size={12.5}>
          {tx.inertia}
        </Text>
      </g>
      <g transform="translate(0 170)">
        <Axes p={bottom} xs={[0, 1, 2, 3, 4]} ys={[0, 90, 180]} xLabel={ax.w} fmtX={fmt} fmtY={deg} />
        <VLine p={bottom} v={EXAMPLE.omega0} />
        <path d={bottom.line(ws.map(([w]) => [w, curve({}, w).phase * RAD] as const))} fill="none" stroke={C.ink} strokeWidth={2.25} />
        <Text x={bottom.m.l + 4} y={bottom.m.t + 10} size={12.5} color={C.muted}>
          {tx.lag}
        </Text>
      </g>
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 3

/** The quality factors the q-family figure draws, each with its own dash so the curves are told apart without color. */
const FAMILY = [
  { q: 10, dash: undefined },
  { q: 5, dash: "8 4" },
  { q: 2, dash: "4 3" },
  { q: 1, dash: "1.5 3" },
] as const;

function QFamily({ locale }: FigureProps) {
  const tx = TEXT[locale].family;
  const fmt = tick(locale);
  const p = plot(360, 230, { l: 34, r: 14, t: 22, b: 32 }, [0, 2], [0, 11]);
  // In units of ω₀ = 1 and F = 1, the static stretch is 1.
  const rel = (q: number, w: number) => curve({ omega0: 1, gamma: 1 / q, force: 1 }, w).amplitude;
  return (
    <div>
      <Svg w={360} h={230} label={tx.label}>
        <Axes p={p} xs={[0, 0.5, 1, 1.5, 2]} ys={[0, 2, 4, 6, 8, 10]} xLabel={tx.x} yLabel={tx.y} fmtX={fmt} fmtY={fmt} />
        <VLine p={p} v={1} />
        {FAMILY.map(({ q, dash }) => (
          <path key={q} d={p.line(samples(0, 2, 500, (w) => rel(q, w)))} fill="none" stroke={C.blue} strokeWidth={2.25} strokeDasharray={dash} />
        ))}
        {FAMILY.map(({ q }) => (
          <circle key={q} cx={f1(p.sx(1))} cy={f1(p.sy(q))} r={3.5} fill={C.ink} stroke="var(--surface)" strokeWidth={1.5} />
        ))}
        <Text x={p.sx(1) + 8} y={p.sy(10)} baseline="middle" size={12.5}>
          {tx.atOmega0}
        </Text>
      </Svg>
      <Legend items={FAMILY.map(({ q, dash }) => ({ label: `Q = ${q}`, color: C.blue, dash: dash ?? false }))} />
    </div>
  );
}

function HalfPower({ locale }: FigureProps) {
  const tx = TEXT[locale].power;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const ex = EXAMPLE;
  const P = (w: number) => 0.5 * ex.gamma * w * w * curve({}, w).amplitude ** 2;
  const top = (ex.force * ex.force) / (2 * ex.gamma);
  const r = Math.sqrt(ex.omega0 ** 2 + ex.gamma ** 2 / 4);
  const [lo, hi] = [r - ex.gamma / 2, r + ex.gamma / 2];
  const p = plot(360, 220, { l: 40, r: 14, t: 22, b: 32 }, [0, 4], [0, 1.45]);
  // The width's bracket, just below the half-power line, labeled on its left where the curve is low.
  const yb = p.sy(top / 2 - 0.12);
  return (
    <div>
      <Svg w={360} h={220} label={tx.label}>
        <Axes p={p} xs={[0, 1, 2, 3, 4]} ys={[0, 0.5, 1]} xLabel={ax.w} yLabel={tx.y} fmtX={fmt} fmtY={fmt} />
        <VLine p={p} v={ex.omega0} />
        <HLine p={p} v={top / 2} />
        <g stroke={C.ink} strokeWidth={1}>
          <line x1={f1(p.sx(lo))} x2={f1(p.sx(lo))} y1={f1(p.sy(top / 2))} y2={f1(p.sy(0))} />
          <line x1={f1(p.sx(hi))} x2={f1(p.sx(hi))} y1={f1(p.sy(top / 2))} y2={f1(p.sy(0))} />
        </g>
        <path d={p.line(samples(0, 4, 400, P))} fill="none" stroke={C.magenta} strokeWidth={2.5} />
        <line x1={f1(p.sx(lo))} x2={f1(p.sx(hi))} y1={f1(yb)} y2={f1(yb)} stroke={C.ink} strokeWidth={1.75} />
        <Text x={p.sx(lo) - 22} y={yb} anchor="end" baseline="middle" size={13}>
          {tx.width}
        </Text>
        <Text x={p.sx(0.15)} y={p.sy(top / 2) - 6} size={12.5}>
          {tx.half}
        </Text>
      </Svg>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 4

function BeatsEnvelope({ locale }: FigureProps) {
  const tx = TEXT[locale].beats;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const m = motion({ gamma: 0.05, omega: 1.8 }, 80, [0, 0], 0.01);
  const A = m.steady!.amplitude;
  const maxima = peaks(m.points.map((q) => ({ t: q.t, v: q.x })));
  const minima = peaks(m.points.map((q) => ({ t: q.t, v: -q.x }))).map(([t, v]) => [t, -v] as const);
  const p = plot(360, 220, { l: 30, r: 12, t: 30, b: 30 }, [0, 80], [-2.6, 2.6]);
  const wd = Math.sqrt(4 - 0.05 ** 2 / 4);
  const T = (2 * Math.PI) / (wd - 1.8);
  const yb = p.m.t - 6;
  return (
    <div>
      <Svg w={360} h={220} label={tx.label}>
        <Axes p={p} xs={[0, 20, 40, 60, 80]} ys={[-2, -1, 0, 1, 2]} xLabel={ax.t} yLabel={ax.x} fmtX={fmt} fmtY={fmt} />
        <HLine p={p} v={A} dash="2 3" />
        <HLine p={p} v={-A} dash="2 3" />
        <path d={p.line(m.points.map((q) => [q.t, q.x] as const))} fill="none" stroke={C.blue} strokeWidth={1} />
        <path d={p.line([[0, 0], ...maxima])} fill="none" stroke={C.magenta} strokeWidth={2.25} />
        <path d={p.line([[0, 0], ...minima])} fill="none" stroke={C.magenta} strokeWidth={2.25} />
        {/* One beat period, from the first quiet moment to the second. */}
        <g stroke={C.ink} strokeWidth={1.5}>
          <line x1={f1(p.sx(T))} x2={f1(p.sx(2 * T))} y1={f1(yb)} y2={f1(yb)} />
          <line x1={f1(p.sx(T))} x2={f1(p.sx(T))} y1={f1(yb - 4)} y2={f1(yb + 4)} />
          <line x1={f1(p.sx(2 * T))} x2={f1(p.sx(2 * T))} y1={f1(yb - 4)} y2={f1(yb + 4)} />
        </g>
        <Text x={p.sx(1.5 * T)} y={yb - 8} anchor="middle" size={12.5}>
          {tx.period}
        </Text>
      </Svg>
      <Legend
        items={[
          { label: tx.motion, color: C.blue },
          { label: tx.envelope, color: C.magenta },
          { label: tx.steady, color: C.ink, dash: "2 3" },
        ]}
      />
    </div>
  );
}

function LinearGrowth({ locale }: FigureProps) {
  const tx = TEXT[locale].growth;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const u = motion({ gamma: 0, omega: 2 }, 30);
  const d = motion({ gamma: 0.2, omega: 2 }, 30);
  // The damped swing's size: the envelope through its maxima.
  const size = peaks(d.points.map((q) => ({ t: q.t, v: Math.abs(q.x) })));
  const p = plot(360, 220, { l: 30, r: 12, t: 18, b: 30 }, [0, 30], [-8, 8]);
  return (
    <div>
      <Svg w={360} h={220} label={tx.label}>
        <Axes p={p} xs={[0, 10, 20, 30]} ys={[-8, -4, 0, 4, 8]} xLabel={ax.t} yLabel={ax.x} fmtX={fmt} fmtY={fmt} />
        <path d={p.line(u.points.map((q) => [q.t, q.x] as const))} fill="none" stroke={C.blue} strokeWidth={1.25} />
        <path d={p.line([[0, 0], [30, 7.5]])} fill="none" stroke={C.ink} strokeWidth={1.5} strokeDasharray="6 4" />
        <path d={p.line([[0, 0], [30, -7.5]])} fill="none" stroke={C.ink} strokeWidth={1.5} strokeDasharray="6 4" />
        <path d={p.line([[0, 0], ...size])} fill="none" stroke={C.magenta} strokeWidth={2.75} />
      </Svg>
      <Legend
        items={[
          { label: tx.undamped, color: C.blue },
          { label: tx.lines, color: C.ink, dash: "6 4" },
          { label: tx.damped, color: C.magenta },
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Final assessment

function QuizLags({ locale }: FigureProps) {
  const tx = TEXT[locale].quiz;
  // The same spring, ω₀ = 2 rad/s and γ = 0.8 s⁻¹, driven below, at and above ω₀; the force drawn at a fixed size.
  const panel = (w: number) => {
    const s = curve({ gamma: 0.8 }, w);
    const T = (2 * Math.PI) / w;
    const p = plot(220, 130, { l: 8, r: 8, t: 10, b: 10 }, [0, 2 * T], [-0.72, 0.72]);
    return (
      <Svg w={220} h={130} label={tx.label}>
        <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(0))} y2={f1(p.sy(0))} stroke={C.border} strokeWidth={1.25} />
        <path d={p.line(samples(0, 2 * T, 200, (t) => 0.5 * Math.cos(w * t)))} fill="none" stroke={C.muted} strokeWidth={1.5} />
        <path d={p.line(samples(0, 2 * T, 200, (t) => s.amplitude * Math.cos(w * t - s.phase)))} fill="none" stroke={C.blue} strokeWidth={2.5} />
      </Svg>
    );
  };
  return (
    <Comparison
      items={[
        { title: "A", svg: panel(QUIZ_DRIVES[0]) },
        { title: "B", svg: panel(QUIZ_DRIVES[1]) },
        { title: "C", svg: panel(QUIZ_DRIVES[2]) },
      ]}
    />
  );
}

// ---------------------------------------------------------------------------------------------------------
// Cover

/** The unit's cover: resonance curves of one spring for several dampings, the lightest drawn boldest. */
export function ResonanceCoverDrawing({ label }: { label: string }) {
  const W = 360;
  const H = 230;
  const p = plot(W, H, { l: 10, r: 10, t: 12, b: 10 }, [0, 2.2], [0, 11]);
  const rel = (q: number, w: number) => curve({ omega0: 1, gamma: 1 / q, force: 1 }, w).amplitude;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="block h-auto w-full">
      <g stroke={C.border} strokeWidth={1.25}>
        <line x1={p.m.l} x2={W - p.m.r} y1={f1(p.sy(0))} y2={f1(p.sy(0))} />
        <line x1={f1(p.sx(0))} x2={f1(p.sx(0))} y1={p.m.t} y2={H - p.m.b} />
      </g>
      <VLine p={p} v={1} />
      {[1, 2, 3.5, 5, 10].map((q, i) => (
        <path key={q} d={p.line(samples(0, 2.2, 600, (w) => rel(q, w)))} fill="none" stroke={C.blue} strokeWidth={i === 4 ? 3 : 1.5} />
      ))}
      <path d={p.line(samples(0, 2.2, 600, (w) => (curve({ omega0: 1, gamma: 0.1, force: 1 }, w).phase * RAD) / 18))} fill="none" stroke={C.ink} strokeWidth={1.5} strokeDasharray="6 4" />
    </svg>
  );
}

export const RESONANCE_FIGURES = {
  "drive-sum": DriveSum,
  "complex-amplitude": ComplexAmplitude,
  "three-regimes": ThreeRegimes,
  "q-family": QFamily,
  "half-power": HalfPower,
  "beats-envelope": BeatsEnvelope,
  "linear-growth": LinearGrowth,
  "quiz-lags": QuizLags,
} satisfies Record<string, (props: FigureProps) => ReactNode>;
