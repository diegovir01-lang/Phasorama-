import type { ReactNode } from "react";
import type { Locale } from "@/lib/learn/model";
import { Arrow, Axes, C, f1, Legend, plot, type Plot, type Pt, type FigureProps, Svg, Text, tick } from "./kit";
import { headOn, Trajectory } from "./linear";
import { EXAMPLE, fieldAt, finalSizeSides, LEVEL_STARTS, QUIZ_R0, sirRun, START, VACCINATED, type Vec } from "./sir-data";

/**
 * The epidemic unit's figures (ADR-033). Colors keep one meaning in every figure of the unit: blue, the infectious
 * share and the paths an epidemic traces in the (s, i) plane; orange, the susceptible share and what is computed
 * from it alone; magenta, the threshold s = 1/R₀, where every outbreak peaks. Ink draws the peaks, the end points,
 * the theory's lines and the triangle's edge; gray, the direction field. Curves compared in one figure keep their
 * color and differ by dash, each also named in a legend.
 */

const num = (locale: Locale) => (x: number, digits: number) => x.toFixed(digits).replace(".", locale === "es" ? "," : ".");
const pct = (locale: Locale) => (x: number, digits = 1) => `${num(locale)(100 * x, digits)}${locale === "es" ? "\u00a0%" : "%"}`;

const TEXT = {
  en: {
    axes: { s: "s, susceptible", i: "i, infectious", t: "t, days", iPct: "i, % of population" },
    compartments: {
      label:
        "Three boxes in a row joined by two arrows. The first box, outlined in orange, is S, the susceptible. An arrow labeled βsi, new infections, leads to the second box, outlined in blue, I, the infectious. An arrow labeled γi, recoveries, leads to the third box, outlined in ink, R, the recovered. No arrow leads back.",
      boxes: ["susceptible", "infectious", "recovered"],
      flows: ["new infections", "recoveries"],
    },
    plane: {
      label: (peak: string, end: string) =>
        `The triangle of possible states of the example, the susceptible share s across from 0 to 1 and the infectious share i up from 0 to 0.7, bounded by the ink line s + i = 1. Gray arrows show the direction field: to the right of the dashed magenta line s = 0.4 they point up and left, to its left down and left. A blue trajectory starts at (0.999, 0.001), near the bottom right corner, rises to a peak of ${peak} on the dashed line, marked with an ink dot, and comes down to the bottom edge at s = ${end}, marked with a hollow ink circle.`,
      grows: "i grows",
      falls: "i falls",
      edge: "s + i = 1",
      path: "the outbreak",
      threshold: "s = γ/β = 0.4",
    },
    early: {
      label: (doubling: string) =>
        `The infectious share of the example over its first 30 days, on a logarithmic scale from 0.001 to 1. A dashed ink straight line, i₀ exp(λt), rises from 0.001 and doubles every ${doubling} days. The blue curve, the simulation, follows it closely for about ten days, then bends below it, peaks near day 24 at about 0.23 and starts to fall.`,
      y: "i, log scale",
      sim: "i(t), the simulation",
      line: "i₀ exp(λt), the start's growth",
    },
    levels: {
      label:
        "Six blue trajectories of the example in the triangle, the susceptible share s across from 0 to 1 and the infectious share i up from 0 to 0.7. Four start on the edge s + i = 1, at s = 0.999, 0.85, 0.7 and 0.55; two start near the bottom edge, at s = 0.75 and 0.55. Each rises, peaks on the dashed magenta line s = 0.4, marked with an ink dot, and comes down to the bottom edge to the left of the line, at a hollow circle. The higher the curve, the farther left it ends.",
      paths: "trajectories: level curves of H",
      line: "s = 1/R₀, where each one peaks",
    },
    root: {
      label: (root: string) =>
        `The two sides of the example's final-size equation against s∞ from 0 to 1. The orange curve, ln(s∞/s₀), rises steeply from far below and reaches 0 at s∞ = s₀, near 1. The dashed ink line, −R₀(s₀ + i₀ − s∞), rises straight from −2.5 at s∞ = 0 to 0 at s∞ = 1. They cross at s∞ = ${root}, marked with an ink dot, to the left of a dotted magenta line at 1/R₀ = 0.4. Near s∞ = 1 they almost meet again.`,
      x: "s∞",
      left: "ln(s∞/s₀), left side",
      right: "−R₀(s₀ + i₀ − s∞), right side",
      threshold: "1/R₀",
      root: "s∞",
    },
    vaccination: {
      label: (p0: string, p40: string, d40: string) =>
        `The infectious share, in percent of the population, over 150 days for the example with 0%, 40% and 65% vaccinated beforehand. With nobody vaccinated, the solid blue curve rises to a peak of ${p0} near day 24 and falls back by day 60. With 40% vaccinated, the dashed curve rises slowly to ${p40} on day ${d40} and falls back by day 120. With 65% vaccinated, the dotted curve starts at 0.1% and only falls.`,
      names: ["nobody vaccinated", "40% vaccinated", "65% vaccinated"],
      short: ["0%", "40%", "65%"],
    },
    contacts: {
      label: (p5: string, d5: string, p3: string, d3: string) =>
        `The infectious share, in percent of the population, over 200 days. The solid blue curve, the example with β = 0.5, peaks at ${p5} on day ${d5}. The dashed blue curve, with fewer contacts, β = 0.3, rises slowly to ${p3} on day ${d3} and is still above 1% on day 90. Both have γ = 0.2 and start with 0.1% infectious.`,
      names: ["β = 0.5, the example", "β = 0.3, fewer contacts"],
      day: (d: string) => `day ${d}`,
    },
    quiz: {
      label:
        "The infectious share against time for three outbreaks, labeled A, B and C, over 120 days, drawn in ink and gray. A, solid, peaks near 23% around day 24. B, dashed, rises fastest and peaks highest, near 40% around day 14. C, dotted, rises slowly to a low, wide peak near 6% around day 57.",
    },
  },
  es: {
    axes: { s: "s, susceptibles", i: "i, infecciosos", t: "t, días", iPct: "i, % de la población" },
    compartments: {
      label:
        "Tres cajas en fila unidas por dos flechas. La primera caja, con borde naranja, es S, los susceptibles. Una flecha con la etiqueta βsi, contagios nuevos, lleva a la segunda caja, con borde azul, I, los infecciosos. Una flecha con la etiqueta γi, recuperaciones, lleva a la tercera caja, con borde de tinta, R, los recuperados. Ninguna flecha regresa.",
      boxes: ["susceptibles", "infecciosos", "recuperados"],
      flows: ["contagios nuevos", "recuperaciones"],
    },
    plane: {
      label: (peak: string, end: string) =>
        `El triángulo de los estados posibles del ejemplo, la fracción susceptible s en horizontal de 0 a 1 y la fracción infecciosa i en vertical de 0 a 0,7, limitado por la recta de tinta s + i = 1. Flechas grises muestran el campo de direcciones: a la derecha de la recta magenta discontinua s = 0,4 apuntan hacia arriba y a la izquierda, a su izquierda hacia abajo y a la izquierda. Una trayectoria azul empieza en (0,999; 0,001), cerca de la esquina inferior derecha, sube a un pico de ${peak} sobre la recta discontinua, marcado con un punto de tinta, y baja al borde inferior en s = ${end}, marcado con un círculo hueco de tinta.`,
      grows: "i crece",
      falls: "i baja",
      edge: "s + i = 1",
      path: "el brote",
      threshold: "s = γ/β = 0,4",
    },
    early: {
      label: (doubling: string) =>
        `La fracción infecciosa del ejemplo durante sus primeros 30 días, en escala logarítmica de 0,001 a 1. Una recta discontinua de tinta, i₀ exp(λt), sube desde 0,001 y se duplica cada ${doubling} días. La curva azul, la simulación, la sigue de cerca durante unos diez días, después se curva por debajo de ella, llega a su pico cerca del día 24 en cerca de 0,23 y empieza a bajar.`,
      y: "i, escala log.",
      sim: "i(t), la simulación",
      line: "i₀ exp(λt), el crecimiento inicial",
    },
    levels: {
      label:
        "Seis trayectorias azules del ejemplo en el triángulo, la fracción susceptible s en horizontal de 0 a 1 y la fracción infecciosa i en vertical de 0 a 0,7. Cuatro empiezan en el borde s + i = 1, en s = 0,999; 0,85; 0,7 y 0,55; dos empiezan cerca del borde inferior, en s = 0,75 y 0,55. Cada una sube, llega a su pico sobre la recta magenta discontinua s = 0,4, marcado con un punto de tinta, y baja al borde inferior a la izquierda de la recta, en un círculo hueco. Cuanto más alta la curva, más a la izquierda termina.",
      paths: "trayectorias: curvas de nivel de H",
      line: "s = 1/R₀, donde cada una llega a su pico",
    },
    root: {
      label: (root: string) =>
        `Los dos lados de la ecuación del tamaño final del ejemplo en función de s∞, de 0 a 1. La curva naranja, ln(s∞/s₀), sube muy empinada desde muy abajo y llega a 0 en s∞ = s₀, cerca de 1. La recta discontinua de tinta, −R₀(s₀ + i₀ − s∞), sube recta desde −2,5 en s∞ = 0 hasta 0 en s∞ = 1. Se cruzan en s∞ = ${root}, marcado con un punto de tinta, a la izquierda de una recta magenta punteada en 1/R₀ = 0,4. Cerca de s∞ = 1 casi vuelven a encontrarse.`,
      x: "s∞",
      left: "ln(s∞/s₀), lado izquierdo",
      right: "−R₀(s₀ + i₀ − s∞), lado derecho",
      threshold: "1/R₀",
      root: "s∞",
    },
    vaccination: {
      label: (p0: string, p40: string, d40: string) =>
        `La fracción infecciosa, en porcentaje de la población, durante 150 días para el ejemplo con el 0 %, el 40 % y el 65 % vacunado de antemano. Sin nadie vacunado, la curva azul continua sube a un pico de ${p0} cerca del día 24 y vuelve a bajar hacia el día 60. Con el 40 % vacunado, la curva discontinua sube despacio a ${p40} el día ${d40} y vuelve a bajar hacia el día 120. Con el 65 % vacunado, la curva punteada empieza en 0,1 % y solo baja.`,
      names: ["nadie vacunado", "40 % vacunado", "65 % vacunado"],
      short: ["0 %", "40 %", "65 %"],
    },
    contacts: {
      label: (p5: string, d5: string, p3: string, d3: string) =>
        `La fracción infecciosa, en porcentaje de la población, durante 200 días. La curva azul continua, el ejemplo con β = 0,5, llega a su pico con ${p5} el día ${d5}. La curva azul discontinua, con menos contactos, β = 0,3, sube despacio hasta ${p3} el día ${d3} y sigue por encima del 1 % el día 90. Las dos tienen γ = 0,2 y empiezan con el 0,1 % infeccioso.`,
      names: ["β = 0,5, el ejemplo", "β = 0,3, menos contactos"],
      day: (d: string) => `día ${d}`,
    },
    quiz: {
      label:
        "La fracción infecciosa en función del tiempo para tres brotes, con las etiquetas A, B y C, durante 120 días, dibujados en tinta y gris. A, continua, llega a su pico cerca del 23 % hacia el día 24. B, discontinua, sube más rápido y llega al pico más alto, cerca del 40 % hacia el día 14. C, punteada, sube despacio hasta un pico bajo y ancho cerca del 6 % hacia el día 57.",
    },
  },
} as const;

const THRESHOLD_DASH = "6 4";
const DASHES = [undefined, "6 4", "2 3"] as const;

/** The triangle's slanted edge, s + i = 1, within the plot. */
function Edge({ p }: { p: Plot }) {
  const top = Math.min(1, p.y[1]);
  return <line x1={f1(p.sx(1 - top))} y1={f1(p.sy(top))} x2={f1(p.sx(1))} y2={f1(p.sy(0))} stroke={C.ink} strokeWidth={1.5} />;
}

/** The dashed magenta line s = 1/R₀, from the bottom edge up to the slanted one. */
function ThresholdLine({ p, s = 0.4, dash = THRESHOLD_DASH }: { p: Plot; s?: number; dash?: string }) {
  return <line x1={f1(p.sx(s))} y1={f1(p.sy(0))} x2={f1(p.sx(s))} y2={f1(p.sy(Math.min(1 - s, p.y[1])))} stroke={C.magenta} strokeWidth={2} strokeDasharray={dash} />;
}

/** A point of the plane: a filled ink dot, or an open one. */
function Dot({ p, at, open, r = 4 }: { p: Plot; at: Vec; open?: boolean; r?: number }) {
  return <circle cx={f1(p.sx(at[0]))} cy={f1(p.sy(at[1]))} r={r} fill={open ? C.surface : C.ink} stroke={open ? C.ink : C.surface} strokeWidth={open ? 2 : 1.5} />;
}

/** Short gray arrows of the example's field on a grid inside the triangle, each the same length on the page. */
function Field({ p, step = 0.1, length = 13 }: { p: Plot; step?: number; length?: number }) {
  const arrows: ReactNode[] = [];
  const kx = (p.w - p.m.l - p.m.r) / (p.x[1] - p.x[0]);
  const ky = (p.h - p.m.t - p.m.b) / (p.y[1] - p.y[0]);
  for (let s = step / 2; s < 1; s += step)
    for (let i = step / 2; i < p.y[1]; i += step) {
      if (s + i > 1 - step / 3) continue;
      const [ds, di] = fieldAt(s, i);
      const [dx, dy] = [ds * kx, -di * ky];
      const n = Math.hypot(dx, dy);
      if (!(n > 0)) continue;
      const [cx, cy] = [p.sx(s), p.sy(i)];
      const [ux, uy] = [(dx / n) * length * 0.5, (dy / n) * length * 0.5];
      arrows.push(<Arrow key={`${s.toFixed(2)},${i.toFixed(2)}`} from={[cx - ux, cy - uy]} to={[cx + ux, cy + uy]} color={C.muted} width={1.25} head={5} />);
    }
  return <g opacity={0.8}>{arrows}</g>;
}

/** A curve against time, with its points in screen units for arrowheads if wanted. */
function Curve({ p, points, color = C.blue, width = 2.5, dash }: { p: Plot; points: readonly Pt[]; color?: string; width?: number; dash?: string | undefined }) {
  return <path d={p.line(points)} fill="none" stroke={color} strokeWidth={width} strokeDasharray={dash} strokeLinejoin="round" />;
}

/** The fraction of a run's points at which its path on the page has covered `frac` of its length: arrowheads placed by it sit at the same stretch of every path, however fast each one moves. */
function alongPath(p: Plot, points: readonly Vec[], frac: number) {
  let total = 0;
  const lengths = [0];
  for (let k = 1; k < points.length; k++) {
    total += Math.hypot(p.sx(points[k]![0]) - p.sx(points[k - 1]![0]), p.sy(points[k]![1]) - p.sy(points[k - 1]![1]));
    lengths.push(total);
  }
  const k = lengths.findIndex((l) => l >= frac * total);
  return Math.max(0, k) / Math.max(1, points.length - 1);
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 1

function Compartments({ locale }: FigureProps) {
  const tx = TEXT[locale].compartments;
  const W = 360;
  const H = 118;
  const box = { w: 84, h: 54, y: 40 };
  const xs = [12, 138, 264];
  const colors = [C.orange, C.blue, C.ink];
  const letters = ["S", "I", "R"];
  const flows = ["βsi", "γi"];
  return (
    <Svg w={W} h={H} label={tx.label}>
      {xs.map((x, k) => (
        <g key={k}>
          <rect x={x} y={box.y} width={box.w} height={box.h} rx={10} fill={C.surface} stroke={colors[k]} strokeWidth={2.5} />
          <Text x={x + box.w / 2} y={box.y + 23} anchor="middle" size={17} weight="bold">
            {letters[k]}
          </Text>
          <Text x={x + box.w / 2} y={box.y + 42} anchor="middle" size={12}>
            {tx.boxes[k]}
          </Text>
        </g>
      ))}
      {[0, 1].map((k) => {
        const x0 = xs[k]! + box.w + 4;
        const x1 = xs[k + 1]! - 4;
        const y = box.y + box.h / 2;
        return (
          <g key={k}>
            <Arrow from={[x0, y]} to={[x1, y]} color={C.ink} width={2} head={8} />
            <Text x={(x0 + x1) / 2} y={y - 10} anchor="middle" size={14} italic>
              {flows[k]}
            </Text>
            <Text x={(x0 + x1) / 2} y={box.y - 14} anchor="middle" size={11.5} color={C.muted}>
              {tx.flows[k]}
            </Text>
          </g>
        );
      })}
    </Svg>
  );
}

function PlaneFigure({ locale }: FigureProps) {
  const tx = TEXT[locale].plane;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const p = plot(360, 270, { l: 34, r: 12, t: 24, b: 32 }, [0, 1], [0, 0.7]);
  const run = sirRun(START, 160);
  const ob = run.outbreak;
  const path = run.points.map((q) => q.u);
  return (
    <div>
      <Svg w={360} h={270} label={tx.label(pct(locale)(ob.peakI), num(locale)(run.sEnd, 3))}>
        <Axes p={p} xs={[0, 0.2, 0.4, 0.6, 0.8, 1]} ys={[0, 0.2, 0.4, 0.6]} xLabel={ax.s} yLabel={ax.i} fmtX={fmt} fmtY={fmt} />
        <Field p={p} />
        <Edge p={p} />
        <ThresholdLine p={p} />
        <Trajectory p={p} points={path} width={2.5} heads={[0.04, 0.12]} />
        <Dot p={p} at={[1 / 2.5, ob.peakI]} />
        <Dot p={p} at={[run.sEnd, 0]} open />
        <Text x={p.sx(0.43)} y={p.sy(0.5)} size={12.5}>
          {tx.grows} →
        </Text>
        <Text x={p.sx(0.37)} y={p.sy(0.5)} anchor="end" size={12.5}>
          ← {tx.falls}
        </Text>
        <Text x={p.sx(0.66) + 6} y={p.sy(0.34)} size={12.5}>
          {tx.edge}
        </Text>
      </Svg>
      <Legend
        items={[
          { label: tx.path, color: C.blue },
          { label: tx.threshold, color: C.magenta, dash: THRESHOLD_DASH },
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 2

function EarlyGrowth({ locale }: FigureProps) {
  const tx = TEXT[locale].early;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const days = 30;
  const p = plot(360, 230, { l: 44, r: 12, t: 22, b: 32 }, [0, days], [-3, 0]);
  const run = sirRun(START, days);
  const lambda = EXAMPLE.beta * START[0] - EXAMPLE.gamma;
  const log = (v: number) => Math.log10(v);
  const sim = run.points.map((q) => [q.t, log(q.u[1])] as const);
  const exact = Array.from({ length: 61 }, (_, k) => {
    const t = (days * k) / 60;
    return [t, log(START[1] * Math.exp(lambda * t))] as const;
  }).filter(([, y]) => y <= 0);
  return (
    <div>
      <Svg w={360} h={230} label={tx.label(num(locale)(Math.LN2 / lambda, 1))}>
        <Axes
          p={p}
          xs={[0, 5, 10, 15, 20, 25, 30]}
          ys={[-3, -2, -1, 0]}
          xLabel={ax.t}
          yLabel={tx.y}
          fmtX={fmt}
          fmtY={(v) => fmt(10 ** v >= 1 ? 1 : Number((10 ** v).toPrecision(1)))}
          zero={false}
        />
        <Curve p={p} points={exact} color={C.ink} width={1.75} dash="6 4" />
        <Curve p={p} points={sim} />
      </Svg>
      <Legend
        items={[
          { label: tx.sim, color: C.blue },
          { label: tx.line, color: C.ink, dash: "6 4" },
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 3

function HLevels({ locale }: FigureProps) {
  const tx = TEXT[locale].levels;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const p = plot(300, 236, { l: 30, r: 10, t: 22, b: 32 }, [0, 1], [0, 0.7]);
  const runs = LEVEL_STARTS.map((u) => sirRun(u, 320));
  return (
    <div>
      <Svg w={300} h={236} label={tx.label} className="mx-auto max-w-sm">
        <Axes p={p} xs={[0, 0.2, 0.4, 0.6, 0.8, 1]} ys={[0, 0.2, 0.4, 0.6]} xLabel={ax.s} yLabel={ax.i} fmtX={fmt} fmtY={fmt} />
        <Edge p={p} />
        <ThresholdLine p={p} />
        {runs.map((r, k) => (
          <Trajectory key={k} p={p} points={r.points.map((q) => q.u)} width={k === 0 ? 2.5 : 1.75} heads={[alongPath(p, r.points.map((q) => q.u), 0.3)]} />
        ))}
        {runs.map((r, k) => (
          <g key={k}>
            {Number.isFinite(r.outbreak.peakI) && <Dot p={p} at={[0.4, r.outbreak.peakI]} r={3.5} />}
            <Dot p={p} at={[r.sEnd, 0]} r={3.5} open />
          </g>
        ))}
      </Svg>
      <Legend
        items={[
          { label: tx.paths, color: C.blue },
          { label: tx.line, color: C.magenta, dash: THRESHOLD_DASH },
        ]}
      />
    </div>
  );
}

function FinalSizeRoot({ locale }: FigureProps) {
  const tx = TEXT[locale].root;
  const fmt = tick(locale);
  const p = plot(360, 236, { l: 34, r: 12, t: 20, b: 32 }, [0, 1], [-5, 0.5]);
  const eq = finalSizeSides();
  const xs = Array.from({ length: 400 }, (_, k) => 0.004 + (0.996 * k) / 399);
  const at = eq.left(eq.root);
  return (
    <div>
      <Svg w={360} h={236} label={tx.label(num(locale)(eq.root, 3))}>
        <Axes p={p} xs={[0, 0.2, 0.4, 0.6, 0.8, 1]} ys={[-5, -4, -3, -2, -1, 0]} xLabel={tx.x} fmtX={fmt} fmtY={fmt} />
        <line x1={f1(p.sx(eq.threshold))} x2={f1(p.sx(eq.threshold))} y1={f1(p.sy(-5))} y2={f1(p.sy(0.5))} stroke={C.magenta} strokeWidth={2} strokeDasharray="2 3" />
        <Text x={p.sx(eq.threshold) + 5} y={p.sy(-4.4)} size={12.5}>
          {tx.threshold}
        </Text>
        <Curve p={p} points={xs.map((x) => [x, eq.right(x)] as const)} color={C.ink} width={1.75} dash="6 4" />
        <Curve p={p} points={xs.map((x) => [x, eq.left(x)] as const)} color={C.orange} />
        <Dot p={p} at={[eq.root, at]} r={4.5} />
        <Text x={p.sx(eq.root) + 8} y={p.sy(at) + 16} size={13}>
          {tx.root}
        </Text>
      </Svg>
      <Legend
        items={[
          { label: tx.left, color: C.orange },
          { label: tx.right, color: C.ink, dash: "6 4" },
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 4

function VaccinationCurves({ locale }: FigureProps) {
  const tx = TEXT[locale].vaccination;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const days = 150;
  const p = plot(360, 220, { l: 30, r: 12, t: 22, b: 32 }, [0, days], [0, 26]);
  const runs = VACCINATED.map((v) => sirRun(v.start, days));
  const series = runs.map((r) => r.points.map((q) => [q.t, 100 * q.u[1]] as const));
  const [o0, o40] = [runs[0]!.outbreak, runs[1]!.outbreak];
  return (
    <div>
      <Svg w={360} h={220} label={tx.label(pct(locale)(o0.peakI), pct(locale)(o40.peakI), num(locale)(o40.peakTime, 0))}>
        <Axes p={p} xs={[0, 30, 60, 90, 120, 150]} ys={[0, 5, 10, 15, 20, 25]} xLabel={ax.t} yLabel={ax.iPct} fmtX={fmt} fmtY={fmt} />
        {series.map((s, k) => (
          <Curve key={k} p={p} points={s} dash={DASHES[k]} width={k === 0 ? 2.5 : 2.25} />
        ))}
        {/* The two peaks are named where they are; the 65 % curve, flat along the axis, by the legend. */}
        <Text x={p.sx(o0.peakTime) + 10} y={p.sy(100 * o0.peakI) + 2} size={12.5}>
          {tx.short[0]}
        </Text>
        <Text x={p.sx(o40.peakTime)} y={p.sy(100 * o40.peakI) - 8} anchor="middle" size={12.5}>
          {tx.short[1]}
        </Text>
      </Svg>
      <Legend items={tx.names.map((label, k) => ({ label, color: C.blue, dash: DASHES[k] ?? false }))} />
    </div>
  );
}

function FewerContacts({ locale }: FigureProps) {
  const tx = TEXT[locale].contacts;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const days = 200;
  const p = plot(360, 220, { l: 30, r: 12, t: 22, b: 32 }, [0, days], [0, 26]);
  const runs = [sirRun(START, days), sirRun(START, days, { beta: 0.3 })];
  const peaks = runs.map((r) => r.outbreak);
  const n = num(locale);
  return (
    <div>
      <Svg w={360} h={220} label={tx.label(pct(locale)(peaks[0]!.peakI), n(peaks[0]!.peakTime, 0), pct(locale)(peaks[1]!.peakI), n(peaks[1]!.peakTime, 0))}>
        <Axes p={p} xs={[0, 50, 100, 150, 200]} ys={[0, 5, 10, 15, 20, 25]} xLabel={ax.t} yLabel={ax.iPct} fmtX={fmt} fmtY={fmt} />
        {runs.map((r, k) => (
          <Curve key={k} p={p} points={r.points.map((q) => [q.t, 100 * q.u[1]] as const)} dash={DASHES[k]} />
        ))}
        {peaks.map((o, k) => (
          <g key={k}>
            <Dot p={p} at={[o.peakTime, 100 * o.peakI]} r={3.5} />
            <Text x={p.sx(o.peakTime) + 8} y={p.sy(100 * o.peakI) - 6} size={12}>
              {tx.day(n(o.peakTime, 0))}
            </Text>
          </g>
        ))}
      </Svg>
      <Legend items={tx.names.map((label, k) => ({ label, color: C.blue, dash: DASHES[k] ?? false }))} />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Final assessment: drawn in ink and gray only, so color does not give the answer away.

function QuizEpidemics({ locale }: FigureProps) {
  const tx = TEXT[locale].quiz;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const days = 120;
  const p = plot(360, 220, { l: 30, r: 12, t: 22, b: 32 }, [0, days], [0, 45]);
  const order = [
    { name: "A", r0: QUIZ_R0.a, color: C.ink, dash: undefined },
    { name: "B", r0: QUIZ_R0.b, color: C.ink, dash: "6 4" },
    { name: "C", r0: QUIZ_R0.c, color: C.muted, dash: "2 3" },
  ];
  return (
    <Svg w={360} h={220} label={tx.label}>
      <Axes p={p} xs={[0, 20, 40, 60, 80, 100, 120]} ys={[0, 10, 20, 30, 40]} xLabel={ax.t} yLabel={ax.iPct} fmtX={fmt} fmtY={fmt} />
      {order.map((o) => {
        const run = sirRun(START, days, { beta: o.r0 * EXAMPLE.gamma });
        return (
          <g key={o.name}>
            <Curve p={p} points={run.points.map((q) => [q.t, 100 * q.u[1]] as const)} color={o.color} width={2.25} dash={o.dash} />
            <Text x={p.sx(run.outbreak.peakTime) + 9} y={p.sy(100 * run.outbreak.peakI) - 7} size={14} weight="bold">
              {o.name}
            </Text>
          </g>
        );
      })}
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Cover

/** The unit's cover: epidemics from several starts in the triangle, each peaking on the line s = 1/R₀. */
export function SirCoverDrawing({ label }: { label: string }) {
  const W = 360;
  const H = 230;
  const p = plot(W, H, { l: 10, r: 10, t: 10, b: 10 }, [0, 1], [0, 0.62]);
  const starts: Vec[] = [
    [0.999, 0.001],
    [0.9, 0.1],
    [0.8, 0.2],
    [0.7, 0.3],
    [0.6, 0.4],
    [0.8, 0.001],
  ];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="block h-auto w-full">
      <g stroke={C.border} strokeWidth={1.25}>
        <line x1={p.m.l} x2={W - p.m.r} y1={f1(p.sy(0))} y2={f1(p.sy(0))} />
        <line x1={f1(p.sx(0))} x2={f1(p.sx(0))} y1={p.m.t} y2={H - p.m.b} />
      </g>
      <Edge p={p} />
      <ThresholdLine p={p} />
      {starts.map((u, k) => {
        const run = sirRun(u, 260);
        const screen = run.points.map((q) => [p.sx(q.u[0]), p.sy(q.u[1])] as const);
        return (
          <g key={k}>
            <path d={p.line(run.points.map((q) => q.u))} fill="none" stroke={C.blue} strokeWidth={k === 0 ? 3 : 1.75} strokeLinejoin="round" />
            {headOn(screen, alongPath(p, run.points.map((q) => q.u), 0.3), C.blue, k === 0 ? 10 : 8)}
            <Dot p={p} at={[run.sEnd, 0]} r={3} open />
          </g>
        );
      })}
    </svg>
  );
}

export const SIR_FIGURES = {
  "sir-compartments": Compartments,
  "sir-plane": PlaneFigure,
  "early-growth": EarlyGrowth,
  "h-levels": HLevels,
  "final-size-root": FinalSizeRoot,
  "vaccination-curves": VaccinationCurves,
  "fewer-contacts": FewerContacts,
  "quiz-epidemics": QuizEpidemics,
} satisfies Record<string, (props: FigureProps) => ReactNode>;
