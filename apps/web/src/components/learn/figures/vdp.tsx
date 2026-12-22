import type { ReactNode } from "react";
import { largeMuPeriod, smallMuPeriod } from "@phasorama/sims/van-der-pol";
import { Arrow, Axes, C, Comparison, f1, Legend, plot, type Plot, type FigureProps, Svg, Text, tick } from "./kit";
import { Cross, headOn, Origin, Trajectory } from "./linear";
import { cubic, gainPerTurn, lienard, limitCycle, periodCurve, settledCycle, vdpRun, type Vec } from "./vdp-data";

/**
 * The Van der Pol unit's figures (ADR-033). Colors keep one meaning in every figure of the unit: orange, the
 * limit cycle; blue, the other solutions, which approach it; magenta, the borders: the cubic where x' = 0 in the
 * Liénard plane, and the borders of the trace–determinant map. Ink draws the theory's curves and the
 * measurements; the gray band is where the friction feeds energy in.
 */

const TEXT = {
  en: {
    bands: {
      label:
        "The phase plane, x across and y up. A gray vertical band covers −1 < x < 1, where the nonlinear friction pushes and the energy grows; outside it, where |x| > 1, the friction brakes and the energy falls. An orange closed curve, almost a circle of radius 2, is the limit cycle for μ = 0.25: it runs clockwise, partly inside the band and partly outside.",
      inside: "|x| < 1: pushes",
      insideNote: "energy in",
      outside: "|x| > 1: brakes",
      outsideNote: "energy out",
      cycle: "the limit cycle, μ = 0.25",
      band: "where the friction feeds energy in",
    },
    gain: {
      label:
        "The energy a turn of radius r gains, per unit of μ, from r = 0 to 2.4: the curve πr²(1 − r²/4) rises from 0 to a maximum π at r = √2, falls back to 0 at r = 2 and is negative beyond. Arrows on the r axis point right below r = 2 and left above it, toward the dot at r = 2.",
      r: "r, size of the turn",
      e: "ΔE per turn ÷ μ",
      grows: "gains: grows",
      shrinks: "loses: shrinks",
      balance: "r = 2: balance",
    },
    map: {
      label:
        "The trace–determinant map near its center, τ across and Δ up, with its magenta borders: the τ axis, the upper Δ axis and the parabola Δ = τ²/4. The origin of the Van der Pol oscillator sits at τ = μ, Δ = 1: an ink path runs along Δ = 1 from the center at μ = 0, through the unstable spirals, crosses the parabola at μ = 2 and continues among the unstable nodes, with dots at μ = 1.5 and μ = 4.",
      tau: "τ",
      delta: "Δ",
      center: "μ = 0: center",
      spirals: "unstable spirals",
      nodes: "unstable nodes",
      saddles: "saddles",
      stable: "stable",
      at: (mu: string) => `μ = ${mu}`,
      path: "the origin as μ grows: τ = μ, Δ = 1",
      border: "borders between kinds",
    },
    attract: {
      label:
        "The phase plane for μ = 1. An orange closed curve, the limit cycle, reaches x = ±2. One blue trajectory starts next to the origin and spirals out onto it; another starts outside, at (−3, 2.5), and spirals in onto it. Both end running clockwise along the cycle.",
      cycle: "the limit cycle",
      others: "solutions from inside and outside",
    },
    lienard: {
      label:
        "The Liénard plane, x across and w up. A magenta cubic w = x³/3 − x has a peak at (−1, 2/3) and a dip at (1, −2/3). The orange cycle, simulated with μ = 5, runs slowly down the right branch from x = 2 to the dip, jumps left to x = −2, runs slowly up the left branch to the peak, and jumps right back to x = 2. A dashed ink path shows the limit μ → ∞, which follows the cubic exactly and jumps horizontally.",
      knee: "knee",
      landing: "lands",
      slow: "slow",
      jump: "fast jump",
      cubic: "w = x³/3 − x, where ẋ = 0",
      cycle: "the cycle, μ = 5",
      limit: "the limit μ → ∞",
    },
    shapes: {
      label:
        "Two panels of x against time over two periods. Left, μ = 0.25: a smooth wave between −2 and 2 that looks like a sine. Right, μ = 5: x drifts slowly from 2 down to about 1, drops suddenly to −2, drifts slowly up to about −1 and jumps back to 2: a wave of flat stretches and steep jumps.",
      small: "μ = 0.25",
      large: "μ = 5",
      smallText: "Almost a sine wave, of amplitude 2.",
      largeText: "Slow drifts and sudden jumps: a relaxation oscillation.",
    },
    period: {
      label:
        "The period of the limit cycle against μ, from 0 to 5. Ink dots, measured on the simulation every 0.25, rise from 2π ≈ 6.28 at μ = 0 to about 11.6 at μ = 5. A blue dashed curve, 2π(1 + μ²/16), follows the dots closely up to μ ≈ 1.5 and then rises too fast. An orange dashed line, (3 − 2 ln 2)μ, stays below every dot; the dots climb almost parallel to it.",
      mu: "μ",
      t: "period",
      measured: "measured on the simulation",
      small: "2π(1 + μ²/16), small μ",
      large: "(3 − 2 ln 2)μ, large μ",
    },
    quiz: {
      label:
        "Two phase portraits, A and B, drawn in ink. A: three nested closed circles around the origin, of radius 0.8, 1.6 and 2.4. B: one bold closed curve around the origin; a thin gray trajectory spirals out from near the origin onto it, and another spirals in onto it from outside.",
      a: "A",
      b: "B",
    },
  },
  es: {
    bands: {
      label:
        "El plano de fase, con x en horizontal e y en vertical. Una franja gris vertical cubre −1 < x < 1, donde el rozamiento no lineal empuja y la energía crece; fuera de ella, donde |x| > 1, el rozamiento frena y la energía baja. Una curva cerrada naranja, casi una circunferencia de radio 2, es el ciclo límite para μ = 0,25: se recorre en sentido horario, en parte dentro de la franja y en parte fuera.",
      inside: "|x| < 1: empuja",
      insideNote: "entra energía",
      outside: "|x| > 1: frena",
      outsideNote: "sale energía",
      cycle: "el ciclo límite, μ = 0,25",
      band: "donde el rozamiento aporta energía",
    },
    gain: {
      label:
        "La energía que gana una vuelta de radio r, por unidad de μ, de r = 0 a 2,4: la curva πr²(1 − r²/4) sube desde 0 hasta un máximo π en r = √2, vuelve a 0 en r = 2 y es negativa más allá. Flechas sobre el eje r apuntan a la derecha por debajo de r = 2 y a la izquierda por encima, hacia el punto en r = 2.",
      r: "r, tamaño de la vuelta",
      e: "ΔE por vuelta ÷ μ",
      grows: "gana: crece",
      shrinks: "pierde: se encoge",
      balance: "r = 2: equilibrio",
    },
    map: {
      label:
        "El mapa traza–determinante cerca de su centro, con τ en horizontal y Δ en vertical, y sus fronteras magenta: el eje τ, el semieje superior de Δ y la parábola Δ = τ²/4. El origen del oscilador de Van der Pol está en τ = μ, Δ = 1: un camino en tinta recorre Δ = 1 desde el centro en μ = 0, pasa por las espirales inestables, cruza la parábola en μ = 2 y sigue entre los nodos inestables, con puntos en μ = 1,5 y μ = 4.",
      tau: "τ",
      delta: "Δ",
      center: "μ = 0: centro",
      spirals: "espirales inestables",
      nodes: "nodos inestables",
      saddles: "sillas",
      stable: "estables",
      at: (mu: string) => `μ = ${mu}`,
      path: "el origen al crecer μ: τ = μ, Δ = 1",
      border: "fronteras entre tipos",
    },
    attract: {
      label:
        "El plano de fase para μ = 1. Una curva cerrada naranja, el ciclo límite, llega a x = ±2. Una trayectoria azul sale de junto al origen y se abre en espiral hasta él; otra sale de fuera, de (−3; 2,5), y se cierra en espiral sobre él. Las dos acaban recorriendo el ciclo en sentido horario.",
      cycle: "el ciclo límite",
      others: "soluciones desde dentro y desde fuera",
    },
    lienard: {
      label:
        "El plano de Liénard, con x en horizontal y w en vertical. Una cúbica magenta w = x³/3 − x tiene un pico en (−1; 2/3) y un valle en (1; −2/3). El ciclo naranja, simulado con μ = 5, baja despacio por la rama derecha desde x = 2 hasta el valle, salta a la izquierda hasta x = −2, sube despacio por la rama izquierda hasta el pico y salta a la derecha de vuelta a x = 2. Un camino de tinta discontinuo muestra el límite μ → ∞, que sigue exactamente la cúbica y salta en horizontal.",
      knee: "rodilla",
      landing: "llega",
      slow: "lento",
      jump: "salto rápido",
      cubic: "w = x³/3 − x, donde ẋ = 0",
      cycle: "el ciclo, μ = 5",
      limit: "el límite μ → ∞",
    },
    shapes: {
      label:
        "Dos paneles de x frente al tiempo durante dos periodos. A la izquierda, μ = 0,25: una onda suave entre −2 y 2 que parece un seno. A la derecha, μ = 5: x baja despacio de 2 hasta cerca de 1, cae de golpe a −2, sube despacio hasta cerca de −1 y salta de vuelta a 2: una onda de tramos planos y saltos bruscos.",
      small: "μ = 0,25",
      large: "μ = 5",
      smallText: "Casi una onda seno, de amplitud 2.",
      largeText: "Derivas lentas y saltos bruscos: una oscilación de relajación.",
    },
    period: {
      label:
        "El periodo del ciclo límite frente a μ, de 0 a 5. Puntos en tinta, medidos en la simulación cada 0,25, suben de 2π ≈ 6,28 en μ = 0 a cerca de 11,6 en μ = 5. Una curva azul discontinua, 2π(1 + μ²/16), sigue de cerca a los puntos hasta μ ≈ 1,5 y luego sube demasiado rápido. Una recta naranja discontinua, (3 − 2 ln 2)μ, queda por debajo de todos los puntos; los puntos suben casi paralelos a ella.",
      mu: "μ",
      t: "periodo",
      measured: "medido en la simulación",
      small: "2π(1 + μ²/16), μ pequeño",
      large: "(3 − 2 ln 2)μ, μ grande",
    },
    quiz: {
      label:
        "Dos retratos de fase, A y B, dibujados en tinta. A: tres circunferencias cerradas, una dentro de otra, alrededor del origen, de radio 0,8, 1,6 y 2,4. B: una curva cerrada gruesa alrededor del origen; una trayectoria gris fina se abre en espiral desde cerca del origen hasta ella, y otra se cierra en espiral sobre ella desde fuera.",
      a: "A",
      b: "B",
    },
  },
} as const;

/** An equal-scale phase plane: `half` units each side of the origin across, and as many up as the box allows. */
function phasePlot(w: number, h: number, m: Plot["m"], half: number): Plot {
  const unit = (w - m.l - m.r) / (2 * half);
  const up = (h - m.t - m.b) / (2 * unit);
  return plot(w, h, m, [-half, half], [-up, up]);
}

/** A closed curve, drawn whole, with direction heads. */
function Loop({ p, points, color = C.orange, width = 2.75, heads = [0.12, 0.62] }: { p: Plot; points: readonly Vec[]; color?: string; width?: number; heads?: readonly number[] }) {
  const s = points.map(([x, y]) => [p.sx(x), p.sy(y)] as const);
  return (
    <g>
      <path d={p.line(points)} fill="none" stroke={color} strokeWidth={width} strokeLinejoin="round" />
      {heads.map((h, k) => headOn(s, h, color, 9, k))}
    </g>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 1

function EnergyBands({ locale }: FigureProps) {
  const tx = TEXT[locale].bands;
  const p = phasePlot(360, 280, { l: 10, r: 10, t: 12, b: 12 }, 3.4);
  const cycle = settledCycle(0.25).points;
  return (
    <div>
      <Svg w={360} h={280} label={tx.label}>
        <rect x={f1(p.sx(-1))} y={p.m.t} width={f1(p.sx(1) - p.sx(-1))} height={p.h - p.m.t - p.m.b} fill={C.ink} opacity={0.08} />
        <Cross p={p} />
        {[-1, 1].map((x) => (
          <line key={x} x1={f1(p.sx(x))} x2={f1(p.sx(x))} y1={p.m.t} y2={p.h - p.m.b} stroke={C.muted} strokeWidth={1.25} strokeDasharray="5 4" />
        ))}
        <Loop p={p} points={cycle} />
        <Origin p={p} />
        <Text x={p.sx(0)} y={p.sy(0.95)} anchor="middle" size={13} weight="bold">
          {tx.inside}
        </Text>
        <Text x={p.sx(0)} y={p.sy(0.6)} anchor="middle" size={12.5}>
          {tx.insideNote}
        </Text>
        {[-1, 1].map((s) => (
          <g key={s}>
            <Text x={p.sx(s * 2.75)} y={p.h - p.m.b - 26} anchor="middle" size={13} weight="bold">
              {tx.outside}
            </Text>
            <Text x={p.sx(s * 2.75)} y={p.h - p.m.b - 10} anchor="middle" size={12.5}>
              {tx.outsideNote}
            </Text>
          </g>
        ))}
      </Svg>
      <Legend
        items={[
          { label: tx.cycle, color: C.orange },
          { label: tx.band, color: C.ink, area: true },
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 2

function EnergyPerTurn({ locale }: FigureProps) {
  const tx = TEXT[locale].gain;
  const fmt = tick(locale);
  const p = plot(360, 240, { l: 34, r: 14, t: 16, b: 34 }, [0, 2.4], [-8, 4.2]);
  const curve = Array.from({ length: 241 }, (_, i) => {
    const r = (2.4 * i) / 240;
    return [r, gainPerTurn(r)] as const;
  });
  const y0 = p.sy(0);
  return (
    <Svg w={360} h={240} label={tx.label}>
      <Axes p={p} xs={[0, 0.5, 1, 1.5, 2]} ys={[-8, -4, 0, 4]} xLabel={tx.r} yLabel={tx.e} fmtX={fmt} fmtY={fmt} />
      <path d={p.line(curve)} fill="none" stroke={C.ink} strokeWidth={2.5} />
      <Arrow from={[p.sx(0.55), y0]} to={[p.sx(1.55), y0]} color={C.orange} width={3} head={11} />
      <Arrow from={[p.sx(2.38), y0]} to={[p.sx(2.12), y0]} color={C.orange} width={3} head={11} />
      <circle cx={f1(p.sx(2))} cy={f1(y0)} r={5.5} fill={C.orange} stroke={C.surface} strokeWidth={1.5} />
      <Text x={p.sx(1.05)} y={y0 - 12} anchor="middle" size={13}>
        {tx.grows}
      </Text>
      <Text x={p.sx(2.38)} y={y0 - 12} anchor="end" size={13}>
        {tx.shrinks}
      </Text>
      <Text x={p.sx(2) - 10} y={p.sy(-1.6)} anchor="end" size={13} weight="bold">
        {tx.balance}
      </Text>
    </Svg>
  );
}

const MAP_T: Vec = [-2.5, 5.5];
const MAP_D: Vec = [-1, 3.6];

function OriginPath({ locale }: FigureProps) {
  const tx = TEXT[locale].map;
  const fmt = tick(locale);
  const p = plot(360, 250, { l: 26, r: 12, t: 14, b: 30 }, MAP_T, MAP_D);
  // Only the part of the parabola inside the window: the plot would flatten the rest along its top edge.
  const reach = 2 * Math.sqrt(MAP_D[1]);
  const parabola = Array.from({ length: 161 }, (_, i) => {
    const t = Math.max(MAP_T[0], -reach) + ((reach - Math.max(MAP_T[0], -reach)) * i) / 160;
    return [t, (t * t) / 4] as const;
  });
  const dot = (mu: number, label: string, dy: number) => (
    <g key={mu}>
      <circle cx={f1(p.sx(mu))} cy={f1(p.sy(1))} r={4.5} fill={C.ink} stroke={C.surface} strokeWidth={1.5} />
      <Text x={p.sx(mu)} y={p.sy(1) + dy} anchor="middle" size={12.5}>
        {label}
      </Text>
    </g>
  );
  return (
    <div>
      <Svg w={360} h={250} label={tx.label}>
        <rect x={f1(p.sx(MAP_T[0]))} y={f1(p.sy(MAP_D[1]))} width={f1(p.sx(0) - p.sx(MAP_T[0]))} height={f1(p.sy(0) - p.sy(MAP_D[1]))} fill={C.ink} opacity={0.06} />
        <Axes p={p} xs={[-2, 0, 2, 4]} ys={[0, 1, 2, 3]} xLabel={tx.tau} yLabel={tx.delta} fmtX={fmt} fmtY={fmt} zero={false} />
        <g stroke={C.magenta} strokeWidth={2} fill="none">
          <line x1={f1(p.sx(MAP_T[0]))} x2={f1(p.sx(MAP_T[1]))} y1={f1(p.sy(0))} y2={f1(p.sy(0))} />
          <line x1={f1(p.sx(0))} x2={f1(p.sx(0))} y1={f1(p.sy(0))} y2={f1(p.sy(MAP_D[1]))} />
          <path d={p.line(parabola)} />
        </g>
        <Text x={p.sx(-1.3)} y={p.sy(3.1)} anchor="middle" size={12.5} color={C.muted}>
          {tx.stable}
        </Text>
        <Text x={p.sx(1.25)} y={p.sy(2.6)} anchor="middle" size={13}>
          {tx.spirals}
        </Text>
        <Text x={p.sx(4.3)} y={p.sy(2.2)} anchor="middle" size={13}>
          {tx.nodes}
        </Text>
        <Text x={p.sx(2.4)} y={p.sy(-0.55)} anchor="middle" size={13}>
          {tx.saddles}
        </Text>
        <Arrow from={[p.sx(0), p.sy(1)]} to={[p.sx(5.3), p.sy(1)]} color={C.ink} width={3} head={11} />
        <circle cx={f1(p.sx(0))} cy={f1(p.sy(1))} r={4.5} fill={C.surface} stroke={C.ink} strokeWidth={2} />
        <Text x={p.sx(0) - 7} y={p.sy(1) - 10} anchor="end" size={12.5}>
          {tx.center}
        </Text>
        {dot(1.5, tx.at(fmt(1.5)), 18)}
        {dot(2, tx.at(fmt(2)), -10)}
        {dot(4, tx.at(fmt(4)), 18)}
      </Svg>
      <Legend
        items={[
          { label: tx.path, color: C.ink },
          { label: tx.border, color: C.magenta },
        ]}
      />
    </div>
  );
}

function CycleAttracts({ locale }: FigureProps) {
  const tx = TEXT[locale].attract;
  const p = phasePlot(360, 300, { l: 10, r: 10, t: 10, b: 10 }, 3.6);
  const cycle = settledCycle(1).points;
  const inner = vdpRun(1, [0.05, 0], 22).points.map((q) => q.u);
  const outer = vdpRun(1, [-3, 2.5], 7).points.map((q) => q.u);
  return (
    <div>
      <Svg w={360} h={300} label={tx.label}>
        <Cross p={p} />
        <Loop p={p} points={cycle} width={4} heads={[]} />
        <Trajectory p={p} points={inner} width={1.75} heads={[0.3, 0.55, 0.8]} />
        <Trajectory p={p} points={outer} width={1.75} heads={[0.15, 0.45]} />
        <circle cx={f1(p.sx(-3))} cy={f1(p.sy(2.5))} r={4} fill={C.blue} />
        <Origin p={p} />
      </Svg>
      <Legend
        items={[
          { label: tx.cycle, color: C.orange },
          { label: tx.others, color: C.blue },
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 3

function LienardPlane({ locale }: FigureProps) {
  const tx = TEXT[locale].lienard;
  const fmt = tick(locale);
  const p = plot(380, 270, { l: 34, r: 12, t: 14, b: 30 }, [-2.7, 2.7], [-1.3, 1.3]);
  const mu = 5;
  const cycle = settledCycle(mu).points.map((u) => lienard(mu, u));
  const limit = limitCycle();
  const curve = Array.from({ length: 201 }, (_, i) => {
    // Only where the cubic stays inside the window (|w| ≤ 1.3): the plot would flatten the rest along its edges.
    const x = -2.18 + (4.36 * i) / 200;
    return [x, cubic(x)] as const;
  });
  const knees: Vec[] = [
    [1, cubic(1)],
    [-1, cubic(-1)],
  ];
  const lands: Vec[] = [
    [-2, cubic(-2)],
    [2, cubic(2)],
  ];
  return (
    <div>
      <Svg w={380} h={270} label={tx.label}>
        <Axes p={p} xs={[-2, -1, 0, 1, 2]} ys={[-1, 0, 1]} xLabel="x" yLabel="w" fmtX={fmt} fmtY={fmt} />
        <path d={p.line(curve)} fill="none" stroke={C.magenta} strokeWidth={2} />
        {limit.slow.map((b, i) => (
          <path key={i} d={p.line(b)} fill="none" stroke={C.ink} strokeWidth={1.5} strokeDasharray="5 4" />
        ))}
        {limit.jumps.map(([a, b], i) => (
          <line key={i} x1={f1(p.sx(a[0]))} y1={f1(p.sy(a[1]))} x2={f1(p.sx(b[0]))} y2={f1(p.sy(b[1]))} stroke={C.ink} strokeWidth={1.5} strokeDasharray="5 4" />
        ))}
        <Loop p={p} points={cycle} width={2.5} heads={[0.1, 0.35, 0.6, 0.85]} />
        {knees.map(([x, w]) => (
          <circle key={`k${x}`} cx={f1(p.sx(x))} cy={f1(p.sy(w))} r={4.5} fill={C.ink} stroke={C.surface} strokeWidth={1.5} />
        ))}
        {lands.map(([x, w]) => (
          <circle key={`l${x}`} cx={f1(p.sx(x))} cy={f1(p.sy(w))} r={4.5} fill={C.surface} stroke={C.ink} strokeWidth={2} />
        ))}
        <Text x={p.sx(1.18)} y={p.sy(-0.84)} size={12.5}>
          {tx.knee}
        </Text>
        <Text x={p.sx(-1.18)} y={p.sy(0.84)} anchor="end" size={12.5}>
          {tx.knee}
        </Text>
        <Text x={p.sx(-2.12)} y={p.sy(cubic(-2))} anchor="end" baseline="middle" size={12.5}>
          {tx.landing}
        </Text>
        <Text x={p.sx(2.12)} y={p.sy(cubic(2))} baseline="middle" size={12.5}>
          {tx.landing}
        </Text>
        <Text x={p.sx(1.88)} y={p.sy(-0.18)} size={12.5} weight="bold">
          {tx.slow}
        </Text>
        <Text x={p.sx(-1.88)} y={p.sy(0.18)} anchor="end" baseline="hanging" size={12.5} weight="bold">
          {tx.slow}
        </Text>
        <Text x={p.sx(-0.5)} y={p.sy(-1.02)} anchor="middle" baseline="hanging" size={12.5} weight="bold">
          {tx.jump}
        </Text>
        <Text x={p.sx(0.5)} y={p.sy(1.02)} anchor="middle" size={12.5} weight="bold">
          {tx.jump}
        </Text>
      </Svg>
      <Legend
        items={[
          { label: tx.cycle, color: C.orange },
          { label: tx.limit, color: C.ink, dash: "5 4" },
          { label: tx.cubic, color: C.magenta },
        ]}
      />
    </div>
  );
}

function TwoShapes({ locale }: FigureProps) {
  const tx = TEXT[locale].shapes;
  const fmt = tick(locale);
  const panel = (mu: number) => {
    const T = settledCycle(mu).period;
    const run = vdpRun(mu, [2, 0], 2 * T, 0.002, 5);
    const p = plot(300, 170, { l: 28, r: 10, t: 10, b: 28 }, [0, 2 * T], [-2.6, 2.6]);
    const ticks = Array.from({ length: Math.floor((2 * T) / 5) + 1 }, (_, i) => 5 * i);
    return (
      <Svg w={300} h={170} label={tx.label}>
        <Axes p={p} xs={ticks} ys={[-2, 0, 2]} xLabel="t" fmtX={fmt} fmtY={fmt} />
        <path d={p.line(run.points.map((q) => [q.t, q.u[0]] as const))} fill="none" stroke={C.orange} strokeWidth={2.5} />
      </Svg>
    );
  };
  return (
    <Comparison
      items={[
        { title: tx.small, svg: panel(0.25), text: tx.smallText },
        { title: tx.large, svg: panel(5), text: tx.largeText },
      ]}
    />
  );
}

function PeriodGrowth({ locale }: FigureProps) {
  const tx = TEXT[locale].period;
  const fmt = tick(locale);
  const p = plot(360, 260, { l: 34, r: 14, t: 26, b: 32 }, [0, 5], [0, 14]);
  const mus = Array.from({ length: 101 }, (_, i) => (5 * i) / 100);
  // 2π(1 + μ²/16) leaves the window at μ ≈ 4.45: drawn only inside it.
  const inside = mus.filter((m) => smallMuPeriod(m) <= 14);
  return (
    <div>
      <Svg w={360} h={260} label={tx.label}>
        <Axes p={p} xs={[0, 1, 2, 3, 4, 5]} ys={[0, 4, 8, 12]} xLabel={tx.mu} yLabel={tx.t} fmtX={fmt} fmtY={fmt} />
        <path d={p.line(inside.map((m) => [m, smallMuPeriod(m)] as const))} fill="none" stroke={C.blue} strokeWidth={2.25} strokeDasharray="7 4" />
        <path d={p.line(mus.map((m) => [m, largeMuPeriod(m)] as const))} fill="none" stroke={C.orange} strokeWidth={2.25} strokeDasharray="3 3" />
        {periodCurve().map((q) => (
          <circle key={q.mu} cx={f1(p.sx(q.mu))} cy={f1(p.sy(q.period))} r={3.75} fill={C.ink} stroke={C.surface} strokeWidth={1.25} />
        ))}
      </Svg>
      <Legend
        items={[
          { label: tx.measured, color: C.ink, dot: true },
          { label: tx.small, color: C.blue, dash: "7 4" },
          { label: tx.large, color: C.orange, dash: "3 3" },
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Final assessment: drawn in ink and gray only, so color does not give the answer away.

function QuizCycle({ locale }: FigureProps) {
  const tx = TEXT[locale].quiz;
  const panel = (which: "a" | "b") => {
    const p = phasePlot(260, 220, { l: 8, r: 8, t: 8, b: 8 }, 3.3);
    const circle = (r: number): Vec[] => Array.from({ length: 121 }, (_, i) => [r * Math.cos((i * Math.PI) / 60), r * Math.sin((i * Math.PI) / 60)] as const);
    return (
      <Svg w={260} h={220} label={tx.label}>
        <Cross p={p} />
        {which === "a" ? (
          [0.8, 1.6, 2.4].map((r) => <Loop key={r} p={p} points={circle(r)} color={C.ink} width={1.75} heads={[0.37]} />)
        ) : (
          <g>
            <Loop p={p} points={settledCycle(1).points} color={C.ink} width={3} heads={[]} />
            <Trajectory p={p} points={vdpRun(1, [0.05, 0], 22).points.map((q) => q.u)} color={C.muted} width={1.5} heads={[0.35, 0.6]} />
            <Trajectory p={p} points={vdpRun(1, [-3, 2.5], 7).points.map((q) => q.u)} color={C.muted} width={1.5} heads={[0.15, 0.45]} />
          </g>
        )}
        <Origin p={p} r={3.5} />
      </Svg>
    );
  };
  return (
    <Comparison
      items={[
        { title: tx.a, svg: panel("a") },
        { title: tx.b, svg: panel("b") },
      ]}
    />
  );
}

// ---------------------------------------------------------------------------------------------------------
// Cover

/** The unit's cover: trajectories from inside and outside, all ending on the limit cycle at μ = 1.5. */
export function VdpCoverDrawing({ label }: { label: string }) {
  const W = 360;
  const H = 230;
  const p = phasePlot(W, H, { l: 8, r: 8, t: 8, b: 8 }, 5.6);
  const mu = 1.5;
  const starts: Vec[] = [
    [0.05, 0],
    [-0.05, 0],
    // Far out on the x axis, started where the strong friction would bring y within a moment: on y = −x/(μ(x² − 1)).
    [-5.2, 5.2 / (1.5 * (5.2 * 5.2 - 1))],
    [5.2, -5.2 / (1.5 * (5.2 * 5.2 - 1))],
    [-3.2, 3.4],
    [3.2, -3.4],
  ];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="block h-auto w-full">
      <Cross p={p} />
      {starts.map((s, i) => (
        <Trajectory key={i} p={p} points={vdpRun(mu, s, i < 2 ? 16 : i < 4 ? 30 : 6).points.map((q) => q.u)} width={1.4} heads={i < 2 ? [0.4] : i < 4 ? [0.06] : [0.25]} />
      ))}
      <Loop p={p} points={settledCycle(mu).points} width={3.25} heads={[0.15, 0.65]} />
      <Origin p={p} r={3.5} />
    </svg>
  );
}

export const VDP_FIGURES = {
  "energy-bands": EnergyBands,
  "energy-per-turn": EnergyPerTurn,
  "origin-path": OriginPath,
  "cycle-attracts": CycleAttracts,
  "lienard-plane": LienardPlane,
  "two-shapes": TwoShapes,
  "period-growth": PeriodGrowth,
  "quiz-cycle": QuizCycle,
} satisfies Record<string, (props: FigureProps) => ReactNode>;
