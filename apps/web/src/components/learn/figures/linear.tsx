import { formatFixed } from "@phasorama/sim-core";
import { type LinearParams, linearPlane } from "@phasorama/sims/linear-plane";
import type { ReactNode } from "react";
import {
  Arrow,
  Axes,
  C,
  Callout,
  Comparison,
  decimalOf,
  f1,
  Legend,
  plot,
  type Plot,
  polyline,
  pt,
  type FigureProps,
  type Pt,
  Svg,
  Text,
  tick,
} from "./kit";
import {
  clipBy,
  det,
  eigenpairs,
  NODE,
  nodeSplit,
  orbit,
  pkPhases,
  SADDLE,
  SPRING,
  springInstants,
  trace,
  type Vec,
} from "./linear-data";

/**
 * The linear-systems unit's figures (ADR-033). Colors keep the meaning they have in the unit's simulation:
 * blue, solutions (the followed one, in the simulation); orange, eigen-directions, the straight-line solutions;
 * magenta, the borders of the trace–determinant map. Ink marks the equilibrium and draws the field, the vectors
 * and the measured quantities.
 */

const TEXT = {
  en: {
    timePlane: {
      label:
        "Two panels. Left: x and y of the damped spring against time from 0 to 6 s; both swing with a shrinking amplitude. Right: the same motion as the point (x, y), a spiral that starts at (2, 0) and turns clockwise into the origin. Four numbered dots mark the same instants in both panels.",
      time: "Against time",
      plane: "In the phase plane",
      x: "x, position",
      y: "y = ẋ, velocity",
      timeText: "Two curves, one for each quantity.",
      planeText: "One curve: the point (x, y) as time passes.",
    },
    field: {
      label:
        "The direction field of the damped spring: short arrows all over the plane, all of the same length, turning clockwise around the origin. A blue trajectory starts at (2, 0) and spirals into the origin, tangent to the arrows. At the point (1, 2) a darker arrow points right and down, along Au = (2, −6).",
      at: "(1, 2)",
      au: "Au = (2, −6)",
    },
    straight: {
      label:
        "Two panels with a straight line through the origin along an eigenvector v. Left, λ > 0: five dots at equal time steps move out along the line, further apart each time. Right, λ < 0: five dots move in, closer together each time.",
      out: "λ > 0: out along v",
      in: "λ < 0: in along v",
      outText: "Equal time steps grow: each is e^λ times the one before.",
      inText:
        "Equal time steps shrink: the point slows down and never quite arrives.",
      start: "t = 0",
    },
    saddle: {
      label:
        "The phase portrait of the saddle with A = (1, 1; 4, 1). Two orange lines cross at the origin: along y = 2x the arrows point out, along y = −2x they point in. Blue trajectories shaped like hyperbolas come in along y = −2x and leave along y = 2x.",
      out: "λ₁ = 3, v₁ = (1, 2)",
      in: "λ₂ = −1, v₂ = (1, −2)",
      lines: "Straight-line solutions, along v₁ and v₂",
      others: "Other solutions",
    },
    fastSlow: {
      label: (x1: string) =>
        `Two panels for the node's start (2.4, 0). Left: x(t) from 0 to 3, with its slow term 1.6e^(−t) and its fast term 0.8e^(−4t); the fast term is almost gone by t = 1, where x = ${x1}. Right: the trajectory in the phase plane, which bends from its start onto the orange line of v₁ = (1, 1) and enters the origin along it.`,
      time: "x(t) and its two terms",
      plane: "The trajectory",
      x: "x(t)",
      slow: "slow term, λ₁ = −1",
      fast: "fast term, λ₂ = −4",
      v1: "v₁ = (1, 1)",
      v2: "v₂ = (1, −2)",
      lines: "straight-line solutions",
      timeText:
        "By t = 1 the fast term is almost gone: what is left is the slow one.",
      planeText: "It leaves its start bending upward, then runs in along v₁.",
    },
    rotation: {
      label:
        "The phase plane of the damped spring. A dashed ellipse through (2, 0) is the part of the solution in parentheses, traced once every 2π/β. Two ink arrows from the origin show the vectors u₀ = (2, 0) and Nu₀/β, which reaches the bottom of the ellipse. The blue spiral, the true solution, starts at (2, 0) on the ellipse and shrinks inside it, turn after turn.",
      u0: "u₀",
      w: "Nu₀/β",
      ellipse: "The parentheses: an ellipse",
      spiral: "u(t): the ellipse times e^(αt)",
    },
    spirals: {
      label:
        "Three phase portraits with the same β = 2. Left, α = −0.25: a trajectory spirals clockwise into the origin. Middle, α = 0: two closed circles. Right, α = 0.25: a trajectory spirals clockwise out from near the origin.",
      titles: ["α < 0", "α = 0", "α > 0"],
      names: ["stable spiral", "center", "unstable spiral"],
    },
    map: {
      label:
        "The trace–determinant map, τ across from −6 to 6 and Δ up from −4 to 9. Magenta borders: the τ axis, the upper half of the Δ axis and the parabola Δ = τ²/4. Below the τ axis, saddles. Above it, nodes outside the parabola and spirals inside it, stable on the left (shaded) and unstable on the right, with the centers on the Δ axis. Four dots mark the presets: saddle at (2, −3), node at (−5, 4), spiral at (−1, 4) and center at (0, 4).",
      regions: {
        saddles: "saddles",
        stableNodes: "stable nodes",
        stableSpirals: "stable spirals",
        unstableSpirals: "unstable spirals",
        unstableNodes: "unstable nodes",
        centers: "centers",
        stable: "stable: every trajectory goes to the origin",
        border: "borders between kinds",
      },
      presets: {
        saddle: "Saddle",
        node: "Node",
        spiral: "Spiral",
        center: "Center",
      },
      tau: "τ, trace",
      delta: "Δ, determinant",
    },
    twoPhase: {
      label: (fast: string, slow: string) =>
        `The amount of drug in the blood after an injection of 1 at t = 0, on a logarithmic scale from 0.01 to 1, over 24 hours. The blue curve falls steeply for the first two hours, along a dashed line with a half-life of ${fast} h, then slowly, along a second dashed line with a half-life of ${slow} h.`,
      t: "t (h)",
      b: "B, log scale",
      fast: (h: string) => `fast phase, half-life ${h} h`,
      slow: (h: string) => `slow phase, half-life ${h} h`,
    },
    borders: {
      label:
        "Three phase portraits on the borders of the map. Left, Δ = 0: the vertical axis is a dashed orange line of equilibria, and horizontal blue trajectories move straight toward it. Middle, τ² = 4Δ: trajectories from every side curve in and enter the origin tangent to a single orange line. Right, A = −I: straight blue rays run into the origin from every direction.",
      titles: ["Δ = 0", "τ² = 4Δ", "A = −I"],
      names: ["line of equilibria", "degenerate node", "star"],
    },
    quiz: {
      label:
        "A phase portrait with x and y from −3 to 3 and grid lines at every unit. Two straight lines cross at the origin: one through (1, 2), with arrows pointing away from the origin, and one through (1, −2), with arrows pointing toward it. The other trajectories come in along the line through (1, −2) and leave along the line through (1, 2).",
    },
  },
  es: {
    timePlane: {
      label:
        "Dos paneles. Izquierda: x e y del resorte amortiguado en función del tiempo de 0 a 6 s; las dos oscilan con una amplitud que se encoge. Derecha: el mismo movimiento como el punto (x, y), una espiral que empieza en (2, 0) y gira en sentido horario hacia el origen. Cuatro puntos numerados marcan los mismos instantes en los dos paneles.",
      time: "En función del tiempo",
      plane: "En el plano de fase",
      x: "x, posición",
      y: "y = ẋ, velocidad",
      timeText: "Dos curvas, una por cantidad.",
      planeText: "Una curva: el punto (x, y) con el paso del tiempo.",
    },
    field: {
      label:
        "El campo de direcciones del resorte amortiguado: flechitas por todo el plano, todas del mismo largo, que giran en sentido horario alrededor del origen. Una trayectoria azul empieza en (2, 0) y entra en espiral al origen, tangente a las flechas. En el punto (1, 2) una flecha más oscura apunta a la derecha y hacia abajo, según Au = (2, −6).",
      at: "(1, 2)",
      au: "Au = (2, −6)",
    },
    straight: {
      label:
        "Dos paneles con una recta por el origen en la dirección de un vector propio v. Izquierda, λ > 0: cinco puntos a pasos de tiempo iguales se alejan por la recta, cada vez más separados. Derecha, λ < 0: cinco puntos se acercan, cada vez más juntos.",
      out: "λ > 0: sale según v",
      in: "λ < 0: entra según v",
      outText:
        "Pasos de tiempo iguales crecen: cada uno es e^λ veces el anterior.",
      inText:
        "Pasos de tiempo iguales se encogen: el punto se frena y nunca llega del todo.",
      start: "t = 0",
    },
    saddle: {
      label:
        "El retrato de fase de la silla con A = (1, 1; 4, 1). Dos rectas naranjas se cruzan en el origen: sobre y = 2x las flechas salen, sobre y = −2x entran. Trayectorias azules con forma de hipérbola entran por y = −2x y salen por y = 2x.",
      out: "λ₁ = 3, v₁ = (1, 2)",
      in: "λ₂ = −1, v₂ = (1, −2)",
      lines: "Soluciones en línea recta, según v₁ y v₂",
      others: "Otras soluciones",
    },
    fastSlow: {
      label: (x1: string) =>
        `Dos paneles para el inicio (2,4; 0) del nodo. Izquierda: x(t) de 0 a 3, con su término lento 1,6e^(−t) y su término rápido 0,8e^(−4t); el término rápido casi desapareció en t = 1, donde x = ${x1}. Derecha: la trayectoria en el plano de fase, que se curva desde su inicio hacia la recta naranja de v₁ = (1, 1) y entra al origen por ella.`,
      time: "x(t) y sus dos términos",
      plane: "La trayectoria",
      x: "x(t)",
      slow: "término lento, λ₁ = −1",
      fast: "término rápido, λ₂ = −4",
      v1: "v₁ = (1, 1)",
      v2: "v₂ = (1, −2)",
      lines: "soluciones en línea recta",
      timeText: "En t = 1 el término rápido casi desapareció: queda el lento.",
      planeText:
        "Sale de su inicio curvándose hacia arriba, y luego entra según v₁.",
    },
    rotation: {
      label:
        "El plano de fase del resorte amortiguado. Una elipse discontinua que pasa por (2, 0) es la parte de la solución entre paréntesis, recorrida una vez cada 2π/β. Dos flechas oscuras desde el origen muestran los vectores u₀ = (2, 0) y Nu₀/β, que llega a la parte baja de la elipse. La espiral azul, la solución verdadera, empieza en (2, 0) sobre la elipse y se encoge dentro de ella, vuelta tras vuelta.",
      u0: "u₀",
      w: "Nu₀/β",
      ellipse: "El paréntesis: una elipse",
      spiral: "u(t): la elipse por e^(αt)",
    },
    spirals: {
      label:
        "Tres retratos de fase con el mismo β = 2. Izquierda, α = −0,25: una trayectoria entra en espiral, en sentido horario, al origen. Centro, α = 0: dos circunferencias cerradas. Derecha, α = 0,25: una trayectoria sale en espiral, en sentido horario, desde cerca del origen.",
      titles: ["α < 0", "α = 0", "α > 0"],
      names: ["espiral estable", "centro", "espiral inestable"],
    },
    map: {
      label:
        "El mapa traza–determinante, τ en horizontal de −6 a 6 y Δ en vertical de −4 a 9. Fronteras magenta: el eje τ, la mitad superior del eje Δ y la parábola Δ = τ²/4. Debajo del eje τ, las sillas. Encima, los nodos fuera de la parábola y las espirales dentro, estables a la izquierda (sombreado) e inestables a la derecha, con los centros sobre el eje Δ. Cuatro puntos marcan los ejemplos: silla en (2, −3), nodo en (−5, 4), espiral en (−1, 4) y centro en (0, 4).",
      regions: {
        saddles: "sillas",
        stableNodes: "nodos estables",
        stableSpirals: "espirales estables",
        unstableSpirals: "espirales inestables",
        unstableNodes: "nodos inestables",
        centers: "centros",
        stable: "estable: toda trayectoria va al origen",
        border: "fronteras entre tipos",
      },
      presets: {
        saddle: "Silla",
        node: "Nodo",
        spiral: "Espiral",
        center: "Centro",
      },
      tau: "τ, traza",
      delta: "Δ, determinante",
    },
    twoPhase: {
      label: (fast: string, slow: string) =>
        `La cantidad de fármaco en la sangre tras una inyección de 1 en t = 0, en escala logarítmica de 0,01 a 1, durante 24 horas. La curva azul cae rápido las dos primeras horas, a lo largo de una recta discontinua con vida media de ${fast} h, y luego despacio, a lo largo de otra recta discontinua con vida media de ${slow} h.`,
      t: "t (h)",
      b: "B, escala log.",
      fast: (h: string) => `fase rápida, vida media ${h}\u00a0h`,
      slow: (h: string) => `fase lenta, vida media ${h}\u00a0h`,
    },
    borders: {
      label:
        "Tres retratos de fase en las fronteras del mapa. Izquierda, Δ = 0: el eje vertical es una recta naranja discontinua de equilibrios, y trayectorias azules horizontales van derecho hacia ella. Centro, τ² = 4Δ: trayectorias de todos lados se curvan y entran al origen tangentes a una sola recta naranja. Derecha, A = −I: rayos azules rectos entran al origen desde todas las direcciones.",
      titles: ["Δ = 0", "τ² = 4Δ", "A = −I"],
      names: ["recta de equilibrios", "nodo degenerado", "estrella"],
    },
    quiz: {
      label:
        "Un retrato de fase con x e y de −3 a 3 y una cuadrícula en cada unidad. Dos rectas se cruzan en el origen: una pasa por (1, 2), con flechas que se alejan del origen, y otra pasa por (1, −2), con flechas que van hacia él. Las demás trayectorias entran por la recta que pasa por (1, −2) y salen por la que pasa por (1, 2).",
    },
  },
} as const;

// ---------------------------------------------------------------------------------------------------------
// Drawing helpers

/** An arrowhead at a point, pointing along a direction on the page. */
function Head({
  at: p,
  dir,
  color,
  size = 8,
}: {
  at: Pt;
  dir: Pt;
  color: string;
  size?: number;
}) {
  const a = Math.atan2(dir[1], dir[0]);
  const tip: Pt = [
    p[0] + size * 0.5 * Math.cos(a),
    p[1] + size * 0.5 * Math.sin(a),
  ];
  const l: Pt = [
    tip[0] - size * Math.cos(a - 0.45),
    tip[1] - size * Math.sin(a - 0.45),
  ];
  const r: Pt = [
    tip[0] - size * Math.cos(a + 0.45),
    tip[1] - size * Math.sin(a + 0.45),
  ];
  return (
    <polygon points={`${pt(...tip)} ${pt(...l)} ${pt(...r)}`} fill={color} />
  );
}

/** A head on a screen polyline at fraction `at` of its points, pointing along it. */
export function headOn(
  points: readonly Pt[],
  frac: number,
  color: string,
  size = 8,
  key?: string | number,
) {
  if (points.length < 3) return null;
  const i = Math.min(
    points.length - 2,
    Math.max(1, Math.round(frac * (points.length - 1))),
  );
  const [a, b] = [points[i - 1]!, points[i + 1]!];
  return (
    <Head
      key={key}
      at={points[i]!}
      dir={[b[0] - a[0], b[1] - a[1]]}
      color={color}
      size={size}
    />
  );
}

const screen = (p: Plot, points: readonly Vec[]): Pt[] =>
  points.map(([x, y]) => [p.sx(x), p.sy(y)] as const);
const inWindow = (p: Plot) => (q: Vec) =>
  q[0] >= p.x[0] && q[0] <= p.x[1] && q[1] >= p.y[0] && q[1] <= p.y[1];

/** A trajectory through the window: its pieces inside it, and a head on each long enough piece. */
export function Trajectory({
  p,
  points,
  color = C.blue,
  width = 1.75,
  heads = [0.4],
  inside = inWindow(p),
}: {
  p: Plot;
  points: readonly Vec[];
  color?: string;
  width?: number;
  heads?: readonly number[];
  inside?: (q: Vec) => boolean;
}) {
  const runs = clipBy(points, inside).map((r) => screen(p, r));
  return (
    <g>
      {runs.map((r, i) => (
        <g key={i}>
          <path
            d={polyline(r)}
            fill="none"
            stroke={color}
            strokeWidth={width}
            strokeLinejoin="round"
          />
          {r.length > 12 && heads.map((h, k) => headOn(r, h, color, 7.5, k))}
        </g>
      ))}
    </g>
  );
}

/** The line through the origin along v, across the window, with heads pointing out (λ > 0), in (λ < 0) or none (λ = 0, dashed). */
function EigenLine({
  p,
  v,
  lambda,
  width = 2.25,
  head = 10,
  color = C.orange,
  inside = inWindow(p),
}: {
  p: Plot;
  v: Vec;
  lambda: number;
  width?: number;
  head?: number;
  color?: string;
  inside?: (q: Vec) => boolean;
}) {
  const far = 50;
  const runs = clipBy(
    Array.from({ length: 401 }, (_, i) => {
      const s = -far + (2 * far * i) / 400;
      return [s * v[0], s * v[1]] as const;
    }),
    inside,
  );
  const line = runs[0] ?? [];
  if (line.length < 2) return null;
  const a = screen(p, [line[0]!])[0]!;
  const b = screen(p, [line[line.length - 1]!])[0]!;
  const o: Pt = [p.sx(0), p.sy(0)];
  const zero = Math.abs(lambda) < 1e-9;
  const heads =
    zero || head === 0
      ? []
      : [a, b].map((end, k) => {
          // A head two thirds of the way from the origin to each end, pointing out or in.
          const at: Pt = [
            o[0] + (end[0] - o[0]) * 0.62,
            o[1] + (end[1] - o[1]) * 0.62,
          ];
          const dir: Pt =
            lambda > 0
              ? [end[0] - o[0], end[1] - o[1]]
              : [o[0] - end[0], o[1] - end[1]];
          return <Head key={k} at={at} dir={dir} color={color} size={head} />;
        });
  return (
    <g>
      <line
        x1={f1(a[0])}
        y1={f1(a[1])}
        x2={f1(b[0])}
        y2={f1(b[1])}
        stroke={color}
        strokeWidth={width}
        strokeDasharray={zero ? "6 4" : undefined}
      />
      {heads}
    </g>
  );
}

export function Origin({ p, r = 4 }: { p: Plot; r?: number }) {
  return (
    <circle
      cx={f1(p.sx(0))}
      cy={f1(p.sy(0))}
      r={r}
      fill={C.ink}
      stroke={C.surface}
      strokeWidth={1.5}
    />
  );
}

/** Faint axes through the origin. */
export function Cross({ p }: { p: Plot }) {
  return (
    <g stroke={C.border} strokeWidth={1}>
      <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(0))} y2={f1(p.sy(0))} />
      <line x1={f1(p.sx(0))} x2={f1(p.sx(0))} y1={p.m.t} y2={p.h - p.m.b} />
    </g>
  );
}

const ring = (r: number, k: number, phase = 0): Vec[] =>
  Array.from(
    { length: k },
    (_, i) =>
      [
        r * Math.cos(phase + (2 * Math.PI * i) / k),
        r * Math.sin(phase + (2 * Math.PI * i) / k),
      ] as const,
  );

/**
 * The saddle of lesson 2, drawn for the derivation and, without names, for the final question. A question's
 * figure is drawn in ink and grey (the unit's colours would tell the answer apart from the options).
 */
function saddleDrawing(p: Plot, question = false) {
  // u = c₁e^{3t}(1, 2) + c₂e^{−t}(1, −2): every sign of c₁ and c₂, near and far from the incoming line.
  const curves: Vec[][] = [];
  for (const s2 of [1, -1])
    for (const s1 of [1, -1])
      for (const c1 of [0.011, 0.11, 0.6]) {
        const c2 = 1.8 * s2;
        const k1 = c1 * s1;
        curves.push(
          Array.from({ length: 601 }, (_, i) => {
            const t = -1.2 + (3.4 * i) / 600;
            const e1 = k1 * Math.exp(3 * t);
            const e2 = c2 * Math.exp(-t);
            return [e1 + e2, 2 * e1 - 2 * e2] as const;
          }),
        );
      }
  return (
    <g>
      {curves.map((c, i) => (
        <Trajectory
          key={i}
          p={p}
          points={c}
          heads={[0.25, 0.8]}
          color={question ? C.muted : C.blue}
        />
      ))}
      {eigenpairs(SADDLE).map((e) => (
        <EigenLine
          key={e.lambda}
          p={p}
          v={e.v}
          lambda={e.lambda}
          color={question ? C.ink : C.orange}
        />
      ))}
      <Origin p={p} />
    </g>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 1

function TimeToPlane({ locale }: FigureProps) {
  const tx = TEXT[locale].timePlane;
  const fmt = tick(locale);
  const run = orbit(SPRING, [2, 0], 0, 6, 600);
  const marks = springInstants();
  const pt1 = plot(
    300,
    210,
    { l: 36, r: 10, t: 14, b: 30 },
    [-0.3, 6],
    [-3.2, 2.4],
  );
  const pt2 = plot(
    300,
    210,
    { l: 30, r: 10, t: 22, b: 30 },
    [-1.6, 2.6],
    [-3.2, 2.2],
  );
  return (
    <div>
      <Comparison
        items={[
          {
            title: tx.time,
            svg: (
              <Svg w={300} h={210} label={tx.label}>
                <Axes
                  p={pt1}
                  xs={[0, 2, 4, 6]}
                  ys={[-2, 0, 2]}
                  xLabel="t (s)"
                  fmtX={fmt}
                  fmtY={fmt}
                />
                <path
                  d={pt1.line(run.map((s) => [s.t, s.u[0]] as const))}
                  fill="none"
                  stroke={C.blue}
                  strokeWidth={2.25}
                />
                <path
                  d={pt1.line(run.map((s) => [s.t, s.u[1]] as const))}
                  fill="none"
                  stroke={C.blue}
                  strokeWidth={1.75}
                  strokeDasharray="5 4"
                />
                {marks.map((m, i) => (
                  <Callout
                    key={i}
                    n={i + 1}
                    x={pt1.sx(m.t)}
                    y={pt1.sy(m.u[0])}
                  />
                ))}
              </Svg>
            ),
            text: tx.timeText,
          },
          {
            title: tx.plane,
            svg: (
              <Svg w={300} h={210} label={tx.label}>
                <Axes
                  p={pt2}
                  xs={[-1, 0, 1, 2]}
                  ys={[-2, 0, 2]}
                  xLabel="x"
                  yLabel="y"
                  fmtX={fmt}
                  fmtY={fmt}
                />
                <Trajectory
                  p={pt2}
                  points={run.map((s) => s.u)}
                  width={2.25}
                  heads={[0.08, 0.55]}
                />
                <Origin p={pt2} />
                {marks.map((m, i) => (
                  <Callout
                    key={i}
                    n={i + 1}
                    x={pt2.sx(m.u[0])}
                    y={pt2.sy(m.u[1])}
                  />
                ))}
              </Svg>
            ),
            text: tx.planeText,
          },
        ]}
      />
      <Legend
        items={[
          { label: tx.x, color: C.blue },
          { label: tx.y, color: C.blue, dash: true },
        ]}
      />
    </div>
  );
}

function DirectionField({ locale }: FigureProps) {
  const tx = TEXT[locale].field;
  const p = plot(360, 306, { l: 30, r: 12, t: 22, b: 28 }, [-3, 3], [-4, 4]);
  const fmt = tick(locale);
  const arrows: ReactNode[] = [];
  const len = 15;
  for (let i = 0; i <= 10; i++)
    for (let j = 0; j <= 7; j++) {
      const x = -2.5 + 0.5 * i;
      const y = -3.5 + j;
      if (
        (x === 0 && Math.abs(y) < 0.6) ||
        (Math.abs(x - 1) < 0.3 && Math.abs(y - 2) < 0.6)
      )
        continue;
      const v = [
        SPRING.a * x + SPRING.b * y,
        SPRING.c * x + SPRING.d * y,
      ] as const;
      // The arrow's direction on the page (y points down there), drawn at a fixed length.
      const d = [
        v[0] * (p.sx(1) - p.sx(0)),
        v[1] * (p.sy(1) - p.sy(0)),
      ] as const;
      const n = Math.hypot(d[0], d[1]);
      if (n === 0) continue;
      const cx = p.sx(x);
      const cy = p.sy(y);
      const half: Pt = [(d[0] / n) * (len / 2), (d[1] / n) * (len / 2)];
      arrows.push(
        <Arrow
          key={`${i}-${j}`}
          from={[cx - half[0], cy - half[1]]}
          to={[cx + half[0], cy + half[1]]}
          color={C.muted}
          width={1.2}
          head={5.5}
        />,
      );
    }
  const v = [2, -6] as const;
  const d = [v[0] * (p.sx(1) - p.sx(0)), v[1] * (p.sy(1) - p.sy(0))] as const;
  const n = Math.hypot(d[0], d[1]);
  const from: Pt = [p.sx(1), p.sy(2)];
  const to: Pt = [from[0] + (d[0] / n) * 30, from[1] + (d[1] / n) * 30];
  return (
    <Svg w={360} h={306} label={tx.label}>
      <Axes
        p={p}
        xs={[-2, 0, 2]}
        ys={[-4, -2, 0, 2, 4]}
        xLabel="x"
        yLabel="y"
        fmtX={fmt}
        fmtY={fmt}
      />
      {arrows}
      <Trajectory
        p={p}
        points={orbit(SPRING, [2, 0], 0, 9, 700).map((s) => s.u)}
        width={2.25}
        heads={[0.06, 0.3]}
      />
      <Origin p={p} />
      <Arrow from={from} to={to} color={C.ink} width={2.5} head={9} />
      <circle cx={f1(from[0])} cy={f1(from[1])} r={3.5} fill={C.ink} />
      <Text x={from[0] - 8} y={from[1] - 4} anchor="end" size={13}>
        {tx.at}
      </Text>
      <Text x={to[0] + 6} y={to[1] + 4} size={13} weight="bold">
        {tx.au}
      </Text>
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 2

function StraightLine({ locale }: FigureProps) {
  const tx = TEXT[locale].straight;
  const v: Vec = [2 / Math.sqrt(5), 1 / Math.sqrt(5)];
  const panel = (lambda: number) => {
    const p = plot(
      240,
      150,
      { l: 8, r: 8, t: 8, b: 8 },
      [-0.3, 2.3],
      [-0.25, 1.3],
    );
    const r0 = lambda > 0 ? 0.32 : 0.32 * Math.exp(0.45 * 4);
    const dots = [0, 1, 2, 3, 4].map((k) => {
      const r = r0 * Math.exp(lambda * k);
      return [p.sx(r * v[0]), p.sy(r * v[1])] as const;
    });
    return (
      <Svg
        w={240}
        h={150}
        label={`${lambda > 0 ? tx.out : tx.in}. ${lambda > 0 ? tx.outText : tx.inText}`}
        className="mx-auto max-w-xs"
      >
        <Cross p={p} />
        <EigenLine p={p} v={v} lambda={1} head={0} width={2} />
        {dots.slice(0, -1).map((a, k) => {
          const b = dots[k + 1]!;
          return (
            <Head
              key={k}
              at={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]}
              dir={[b[0] - a[0], b[1] - a[1]]}
              color={C.blue}
              size={8}
            />
          );
        })}
        {dots.map((q, k) => (
          <circle
            key={k}
            cx={f1(q[0])}
            cy={f1(q[1])}
            r={4.5}
            fill={C.blue}
            stroke={C.surface}
            strokeWidth={1.5}
          />
        ))}
        <Origin p={p} />
        <Text x={dots[0]![0] + 6} y={dots[0]![1] + 18} size={13}>
          {tx.start}
        </Text>
        <Text
          x={p.sx(2.15 * v[0])}
          y={p.sy(2.15 * v[1]) - 10}
          anchor="end"
          size={14}
          italic
          weight="bold"
          color={C.orangeText}
        >
          v
        </Text>
      </Svg>
    );
  };
  return (
    <Comparison
      items={[
        { title: tx.out, svg: panel(0.45), text: tx.outText },
        { title: tx.in, svg: panel(-0.45), text: tx.inText },
      ]}
    />
  );
}

function SaddlePortrait({ locale }: FigureProps) {
  const tx = TEXT[locale].saddle;
  // A band above the portrait for the two names, each over the end of its line.
  const p = plot(
    320,
    324,
    { l: 10, r: 10, t: 32, b: 10 },
    [-3.2, 3.2],
    [-3, 3],
  );
  return (
    <div>
      <Svg w={320} h={324} label={tx.label}>
        <Cross p={p} />
        {saddleDrawing(p)}
        <Text x={8} y={20} size={12.5} color={C.orangeText} weight="bold">
          {tx.in}
        </Text>
        <Text
          x={312}
          y={20}
          size={12.5}
          anchor="end"
          color={C.orangeText}
          weight="bold"
        >
          {tx.out}
        </Text>
      </Svg>
      <Legend
        items={[
          { label: tx.lines, color: C.orange },
          { label: tx.others, color: C.blue },
        ]}
      />
    </div>
  );
}

function FastSlow({ locale }: FigureProps) {
  const tx = TEXT[locale].fastSlow;
  const fmt = tick(locale);
  const split = nodeSplit();
  const x1 = formatFixed(split.slow(1) + split.fast(1), 3, decimalOf(locale));
  const pt1 = plot(300, 200, { l: 30, r: 10, t: 12, b: 30 }, [0, 3], [0, 2.5]);
  const pt2 = plot(
    300,
    200,
    { l: 10, r: 10, t: 10, b: 10 },
    [-0.45, 2.65],
    [-0.55, 1.45],
  );
  const ts = Array.from({ length: 301 }, (_, i) => (3 * i) / 300);
  return (
    <div>
      <Comparison
        items={[
          {
            title: tx.time,
            svg: (
              <Svg w={300} h={200} label={tx.label(x1)}>
                <Axes
                  p={pt1}
                  xs={[0, 1, 2, 3]}
                  ys={[0, 1, 2]}
                  xLabel="t"
                  fmtX={fmt}
                  fmtY={fmt}
                />
                <path
                  d={pt1.line(ts.map((t) => [t, split.slow(t)] as const))}
                  fill="none"
                  stroke={C.ink}
                  strokeWidth={1.5}
                  strokeDasharray="6 4"
                />
                <path
                  d={pt1.line(ts.map((t) => [t, split.fast(t)] as const))}
                  fill="none"
                  stroke={C.ink}
                  strokeWidth={1.75}
                  strokeDasharray="2 3"
                />
                <path
                  d={pt1.line(
                    ts.map((t) => [t, split.slow(t) + split.fast(t)] as const),
                  )}
                  fill="none"
                  stroke={C.blue}
                  strokeWidth={2.5}
                />
              </Svg>
            ),
            text: tx.timeText,
          },
          {
            title: tx.plane,
            svg: (
              <Svg w={300} h={200} label={tx.label(x1)}>
                <Cross p={pt2} />
                {eigenpairs(NODE).map((e) => (
                  <EigenLine key={e.lambda} p={pt2} v={e.v} lambda={e.lambda} />
                ))}
                <Trajectory
                  p={pt2}
                  points={orbit(NODE, [2.4, 0], 0, 6, 600).map((s) => s.u)}
                  width={2.5}
                  heads={[0.04, 0.12]}
                />
                <circle
                  cx={f1(pt2.sx(2.4))}
                  cy={f1(pt2.sy(0))}
                  r={4}
                  fill={C.blue}
                />
                <Origin p={pt2} />
                <Text
                  x={pt2.sx(1.25)}
                  y={pt2.sy(1.25) - 8}
                  anchor="end"
                  size={13}
                  color={C.orangeText}
                  weight="bold"
                >
                  {tx.v1}
                </Text>
                <Text
                  x={pt2.sx(0.27) + 8}
                  y={pt2.sy(-0.42)}
                  size={13}
                  color={C.orangeText}
                  weight="bold"
                >
                  {tx.v2}
                </Text>
              </Svg>
            ),
            text: tx.planeText,
          },
        ]}
      />
      <Legend
        items={[
          { label: tx.x, color: C.blue },
          { label: tx.slow, color: C.ink, dash: "6 4" },
          { label: tx.fast, color: C.ink, dash: "2 3" },
          { label: tx.lines, color: C.orange },
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 3

function RotationEnvelope({ locale }: FigureProps) {
  const tx = TEXT[locale].rotation;
  const p = plot(
    300,
    320,
    { l: 10, r: 10, t: 10, b: 10 },
    [-2.7, 2.7],
    [-4.6, 4.6],
  );
  const alpha = trace(SPRING) / 2;
  const beta = Math.sqrt(4 * det(SPRING) - trace(SPRING) ** 2) / 2;
  const u0: Vec = [2, 0];
  // N = A − αI, and Nu₀/β: the second vector of the ellipse.
  const w: Vec = [
    ((SPRING.a - alpha) * u0[0] + SPRING.b * u0[1]) / beta,
    (SPRING.c * u0[0] + (SPRING.d - alpha) * u0[1]) / beta,
  ];
  const ellipse = Array.from({ length: 241 }, (_, i) => {
    const s = (2 * Math.PI * i) / 240;
    return [
      Math.cos(s) * u0[0] + Math.sin(s) * w[0],
      Math.cos(s) * u0[1] + Math.sin(s) * w[1],
    ] as const;
  });
  const o: Pt = [p.sx(0), p.sy(0)];
  return (
    <div>
      <Svg w={300} h={320} label={tx.label} className="mx-auto max-w-sm">
        <Cross p={p} />
        <path
          d={polyline(screen(p, ellipse))}
          fill="none"
          stroke={C.muted}
          strokeWidth={1.75}
          strokeDasharray="6 4"
        />
        <Trajectory
          p={p}
          points={orbit(SPRING, u0, 0, 9, 800).map((s) => s.u)}
          width={2.25}
          heads={[0.05, 0.25]}
        />
        <Arrow
          from={o}
          to={[p.sx(u0[0]), p.sy(u0[1])]}
          color={C.ink}
          width={2}
          head={9}
        />
        <Arrow
          from={o}
          to={[p.sx(w[0]), p.sy(w[1])]}
          color={C.ink}
          width={2}
          head={9}
        />
        <Origin p={p} />
        <Text
          x={p.sx(1.2)}
          y={p.sy(0) - 9}
          anchor="middle"
          size={14}
          weight="bold"
        >
          {tx.u0}
        </Text>
        <Text x={p.sx(w[0] / 2) + 8} y={p.sy(w[1] / 2)} size={14} weight="bold">
          {tx.w}
        </Text>
      </Svg>
      <Legend
        items={[
          { label: tx.ellipse, color: C.muted, dash: "6 4" },
          { label: tx.spiral, color: C.blue },
        ]}
      />
    </div>
  );
}

/** Three small portraits side by side, each with a title above and a name below. */
function Triptych({
  label,
  titles,
  names,
  draw,
}: {
  label: string;
  titles: readonly string[];
  names: readonly string[];
  draw: (p: Plot, k: number) => ReactNode;
}) {
  const W = 360;
  const H = 168;
  const size = 104;
  return (
    <Svg w={W} h={H} label={label}>
      {[0, 1, 2].map((k) => {
        const x0 = 12 + k * (size + 16);
        const p = plot(
          W,
          H,
          { l: x0, r: W - x0 - size, t: 26, b: H - 26 - size },
          [-1.2, 1.2],
          [-1.2, 1.2],
        );
        return (
          <g key={k}>
            <rect
              x={x0}
              y={26}
              width={size}
              height={size}
              rx={8}
              fill="none"
              stroke={C.border}
            />
            {draw(p, k)}
            <Text
              x={x0 + size / 2}
              y={17}
              anchor="middle"
              size={13}
              weight="bold"
            >
              {titles[k]}
            </Text>
            <Text
              x={x0 + size / 2}
              y={26 + size + 19}
              anchor="middle"
              size={12.5}
            >
              {names[k]}
            </Text>
          </g>
        );
      })}
    </Svg>
  );
}

const inBox = (p: Plot) => (q: Vec) =>
  Math.abs(q[0]) <= p.x[1] * 0.97 && Math.abs(q[1]) <= p.y[1] * 0.97;

function SpiralCenter({ locale }: FigureProps) {
  const tx = TEXT[locale].spirals;
  const rot = (alpha: number): LinearParams => ({
    a: alpha,
    b: 2,
    c: -2,
    d: alpha,
  });
  return (
    <Triptych
      label={tx.label}
      titles={tx.titles}
      names={tx.names}
      draw={(p, k) => {
        const inside = inBox(p);
        if (k === 0)
          return (
            <>
              <Trajectory
                p={p}
                points={orbit(rot(-0.25), [1.05, 0], 0, 4 * Math.PI, 800).map(
                  (s) => s.u,
                )}
                inside={inside}
                heads={[0.04, 0.2]}
              />
              <Origin p={p} r={3} />
            </>
          );
        if (k === 1)
          return (
            <>
              {[0.55, 1].map((r) => (
                <Trajectory
                  key={r}
                  p={p}
                  points={orbit(rot(0), [r, 0], 0, Math.PI, 300).map(
                    (s) => s.u,
                  )}
                  inside={inside}
                  heads={[0.3]}
                />
              ))}
              <Origin p={p} r={3} />
            </>
          );
        return (
          <>
            <Trajectory
              p={p}
              points={orbit(rot(0.25), [0.07, 0], 0, 10.8, 900).map((s) => s.u)}
              inside={inside}
              heads={[0.75, 0.93]}
            />
            <Origin p={p} r={3} />
          </>
        );
      }}
    />
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 4

const MAP_TAU: Vec = [-6, 6];
const MAP_DELTA: Vec = [-4, 9];

/** The borders of the map: the τ axis, the upper Δ axis and the parabola Δ = τ²/4, in magenta. */
function MapBorders({ p, width = 2 }: { p: Plot; width?: number }) {
  const parabola = Array.from({ length: 241 }, (_, i) => {
    const t = MAP_TAU[0] + ((MAP_TAU[1] - MAP_TAU[0]) * i) / 240;
    return [t, (t * t) / 4] as const;
  });
  return (
    <g stroke={C.magenta} strokeWidth={width} fill="none">
      <line
        x1={f1(p.sx(MAP_TAU[0]))}
        x2={f1(p.sx(MAP_TAU[1]))}
        y1={f1(p.sy(0))}
        y2={f1(p.sy(0))}
      />
      <line
        x1={f1(p.sx(0))}
        x2={f1(p.sx(0))}
        y1={f1(p.sy(0))}
        y2={f1(p.sy(MAP_DELTA[1]))}
      />
      <path d={p.line(parabola)} />
    </g>
  );
}

function TraceDetMap({ locale }: FigureProps) {
  const tx = TEXT[locale].map;
  const fmt = tick(locale);
  const p = plot(360, 300, { l: 30, r: 12, t: 26, b: 30 }, MAP_TAU, MAP_DELTA);
  // The laboratory's presets, placed by their own matrices.
  const place = (name: "saddle" | "node" | "spiral" | "center") => {
    const A = linearPlane.presets[name]!.params as LinearParams;
    return { name: tx.presets[name], tau: trace(A), delta: det(A) };
  };
  const presets = [
    { ...place("saddle"), dx: 9, anchor: "start" as const, dy: 0 },
    { ...place("node"), dx: 0, anchor: "middle" as const, dy: -12 },
    { ...place("spiral"), dx: -8, anchor: "end" as const, dy: 0 },
    { ...place("center"), dx: 8, anchor: "start" as const, dy: 0 },
  ];
  const r = tx.regions;
  return (
    <div>
      <Svg w={360} h={300} label={tx.label}>
        <rect
          x={f1(p.sx(MAP_TAU[0]))}
          y={f1(p.sy(MAP_DELTA[1]))}
          width={f1(p.sx(0) - p.sx(MAP_TAU[0]))}
          height={f1(p.sy(0) - p.sy(MAP_DELTA[1]))}
          fill={C.ink}
          opacity={0.06}
        />
        <Axes
          p={p}
          xs={[-6, -4, -2, 0, 2, 4, 6]}
          ys={[-4, 0, 4, 8]}
          xLabel={tx.tau}
          yLabel={tx.delta}
          fmtX={fmt}
          fmtY={fmt}
          zero={false}
        />
        <MapBorders p={p} />
        <g>
          <Text
            x={p.sx(0)}
            y={p.sy(-2.2)}
            anchor="middle"
            size={13.5}
            weight="bold"
          >
            {r.saddles}
          </Text>
          <Text x={p.sx(-4.4)} y={p.sy(1.3)} anchor="middle" size={13}>
            {r.stableNodes}
          </Text>
          <Text x={p.sx(4.4)} y={p.sy(1.3)} anchor="middle" size={13}>
            {r.unstableNodes}
          </Text>
          <Text x={p.sx(-2.4)} y={p.sy(7.6)} anchor="middle" size={13}>
            {r.stableSpirals}
          </Text>
          <Text x={p.sx(2.4)} y={p.sy(7.6)} anchor="middle" size={13}>
            {r.unstableSpirals}
          </Text>
          <Text x={p.sx(0) + 6} y={p.sy(8.6)} size={12.5} color={C.magenta}>
            {r.centers}
          </Text>
        </g>
        {presets.map((q) => (
          <g key={q.name}>
            <circle
              cx={f1(p.sx(q.tau))}
              cy={f1(p.sy(q.delta))}
              r={4.5}
              fill={C.ink}
              stroke={C.surface}
              strokeWidth={1.5}
            />
            <Text
              x={p.sx(q.tau) + q.dx}
              y={p.sy(q.delta) + q.dy}
              anchor={q.anchor}
              baseline="middle"
              size={13}
              weight="bold"
            >
              {q.name}
            </Text>
          </g>
        ))}
      </Svg>
      <Legend
        items={[
          { label: r.stable, color: C.ink, area: true },
          { label: r.border, color: C.magenta },
        ]}
      />
    </div>
  );
}

function TwoPhase({ locale }: FigureProps) {
  const tx = TEXT[locale].twoPhase;
  const dec = decimalOf(locale);
  const ph = pkPhases();
  const half = (l: number, d: number) => formatFixed(Math.LN2 / -l, d, dec);
  const p = plot(360, 240, { l: 44, r: 14, t: 28, b: 32 }, [0, 24], [-2, 0.08]);
  const ts = Array.from({ length: 481 }, (_, i) => (24 * i) / 480);
  const log = (v: number) => Math.log10(v);
  const fastLine = ts
    .filter((t) => t <= 5)
    .map((t) => [t, log(ph.cFast * Math.exp(ph.fast * t))] as const)
    .filter((q) => q[1] >= -2);
  const slowLine = ts.map(
    (t) => [t, log(ph.cSlow * Math.exp(ph.slow * t))] as const,
  );
  const yTick = (v: number) => formatFixed(10 ** v, Math.max(0, -v), dec);
  return (
    <Svg w={360} h={240} label={tx.label(half(ph.fast, 2), half(ph.slow, 1))}>
      <Axes
        p={p}
        xs={[0, 6, 12, 18, 24]}
        ys={[-2, -1, 0]}
        xLabel={tx.t}
        yLabel={tx.b}
        fmtY={yTick}
        zero={false}
      />
      <path
        d={p.line(fastLine)}
        fill="none"
        stroke={C.ink}
        strokeWidth={1.5}
        strokeDasharray="6 4"
      />
      <path
        d={p.line(slowLine)}
        fill="none"
        stroke={C.ink}
        strokeWidth={1.5}
        strokeDasharray="6 4"
      />
      <path
        d={p.line(ts.map((t) => [t, log(ph.blood(t))] as const))}
        fill="none"
        stroke={C.blue}
        strokeWidth={2.5}
      />
      <Text x={p.sx(2.2)} y={p.sy(-0.3)} size={12.5}>
        {tx.fast(half(ph.fast, 2))}
      </Text>
      <Text
        x={p.sx(23.5)}
        y={p.sy(log(ph.cSlow * Math.exp(ph.slow * 23.5))) + 22}
        anchor="end"
        size={12.5}
      >
        {tx.slow(half(ph.slow, 1))}
      </Text>
    </Svg>
  );
}

function Borders({ locale }: FigureProps) {
  const tx = TEXT[locale].borders;
  return (
    <Triptych
      label={tx.label}
      titles={tx.titles}
      names={tx.names}
      draw={(p, k) => {
        const inside = inBox(p);
        if (k === 0) {
          // A = (−1, 0; 0, 0): every point of the y axis rests, and the rest move straight toward it.
          const A: LinearParams = { a: -1, b: 0, c: 0, d: 0 };
          return (
            <>
              <EigenLine p={p} v={[0, 1]} lambda={0} inside={inside} />
              {[-0.8, -0.4, 0.4, 0.8].flatMap((y) =>
                [1.12, -1.12].map((x) => (
                  <Trajectory
                    key={`${x}${y}`}
                    p={p}
                    points={orbit(A, [x, y], 0, 5, 40).map((s) => s.u)}
                    inside={inside}
                    heads={[0.3]}
                  />
                )),
              )}
            </>
          );
        }
        if (k === 1) {
          // A = (−1, 1; 0, −1): λ = −1 twice, a single eigen-direction (1, 0).
          const A: LinearParams = { a: -1, b: 1, c: 0, d: -1 };
          return (
            <>
              <EigenLine p={p} v={[1, 0]} lambda={-1} inside={inside} />
              {ring(1.12, 8, 0.4).map((u0, i) => (
                <Trajectory
                  key={i}
                  p={p}
                  points={orbit(A, u0, 0, 8, 120).map((s) => s.u)}
                  inside={inside}
                  heads={[0.12]}
                />
              ))}
              <Origin p={p} r={3} />
            </>
          );
        }
        const A: LinearParams = { a: -1, b: 0, c: 0, d: -1 };
        return (
          <>
            {ring(1.12, 8, Math.PI / 8).map((u0, i) => (
              <Trajectory
                key={i}
                p={p}
                points={orbit(A, u0, 0, 6, 40).map((s) => s.u)}
                inside={inside}
                heads={[0.12]}
              />
            ))}
            <Origin p={p} r={3} />
          </>
        );
      }}
    />
  );
}

// ---------------------------------------------------------------------------------------------------------
// Final assessment

function QuizSaddle({ locale }: FigureProps) {
  const tx = TEXT[locale].quiz;
  const fmt = tick(locale);
  const p = plot(320, 326, { l: 30, r: 12, t: 22, b: 28 }, [-3, 3], [-3, 3]);
  return (
    <Svg w={320} h={326} label={tx.label} className="mx-auto max-w-sm">
      <Axes
        p={p}
        xs={[-3, -2, -1, 0, 1, 2, 3]}
        ys={[-3, -2, -1, 0, 1, 2, 3]}
        xLabel="x"
        yLabel="y"
        fmtX={fmt}
        fmtY={fmt}
      />
      {saddleDrawing(p, true)}
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// The cover: the trace–determinant map with a small portrait in each region.

/** Six systems, one per region, each drawn from where its trajectories enter the disk or toward where they leave it. */
const MINI: readonly {
  A: LinearParams;
  tau: number;
  delta: number;
  starts: Vec[];
  t: readonly [number, number];
}[] = [
  // Saddle starts inside the four sectors between its lines, so that each draws one branch of a hyperbola.
  {
    A: SADDLE,
    tau: 0,
    delta: -2.3,
    starts: [0, 30, -30, 90, 180, 150, 210, 270].map(
      (d) =>
        [
          0.92 * Math.cos((d * Math.PI) / 180),
          0.92 * Math.sin((d * Math.PI) / 180),
        ] as const,
    ),
    t: [-3, 3],
  },
  { A: NODE, tau: -4.6, delta: 2.3, starts: ring(0.92, 10, 0.3), t: [0, 6] },
  {
    A: { a: 2, b: -1, c: -2, d: 3 },
    tau: 4.6,
    delta: 2.3,
    starts: ring(0.92, 10, 0.3),
    t: [-6, 0],
  },
  {
    A: { a: -0.35, b: 2, c: -2, d: -0.35 },
    tau: -2.5,
    delta: 6.5,
    starts: [
      [0.9, 0],
      [-0.9, 0],
    ],
    t: [0, 7],
  },
  {
    A: { a: 0, b: 2, c: -2, d: 0 },
    tau: 0,
    delta: 6.5,
    starts: [
      [0.45, 0],
      [0.85, 0],
    ],
    t: [0, Math.PI],
  },
  {
    A: { a: 0.35, b: 2, c: -2, d: 0.35 },
    tau: 2.5,
    delta: 6.5,
    starts: [
      [0.9, 0],
      [-0.9, 0],
    ],
    t: [-7, 0],
  },
];

export function LinearCoverDrawing({ label }: { label: string }) {
  const W = 360;
  const H = 230;
  const p = plot(W, H, { l: 14, r: 14, t: 10, b: 8 }, MAP_TAU, [-4.4, 9.2]);
  const R = 25;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={label}
      className="block h-auto w-full"
    >
      <rect
        x={f1(p.sx(MAP_TAU[0]))}
        y={f1(p.sy(9.2))}
        width={f1(p.sx(0) - p.sx(MAP_TAU[0]))}
        height={f1(p.sy(0) - p.sy(9.2))}
        fill={C.ink}
        opacity={0.05}
      />
      <MapBorders p={p} width={2.25} />
      <Text x={p.sx(MAP_TAU[1])} y={p.sy(0) + 16} anchor="end" size={14} italic>
        τ
      </Text>
      <Text x={p.sx(0) + 7} y={p.sy(9.2) + 12} size={14} italic>
        Δ
      </Text>
      {MINI.map((m, k) => {
        const cx = p.sx(m.tau);
        const cy = p.sy(m.delta);
        const q = plot(
          W,
          H,
          { l: cx - R, r: W - cx - R, t: cy - R, b: H - cy - R },
          [-1, 1],
          [-1, 1],
        );
        const inside = (u: Vec) => u[0] * u[0] + u[1] * u[1] <= 0.93;
        return (
          <g key={k}>
            <circle
              cx={f1(cx)}
              cy={f1(cy)}
              r={R + 2}
              fill={C.surface}
              stroke={C.border}
              strokeWidth={1.5}
            />
            {eigenpairs(m.A).map((e) => (
              <EigenLine
                key={e.lambda}
                p={q}
                v={e.v}
                lambda={e.lambda}
                width={1.75}
                head={6}
                inside={inside}
              />
            ))}
            {m.starts.map((u0, i) => (
              <Trajectory
                key={i}
                p={q}
                points={orbit(m.A, u0, m.t[0], m.t[1], 500).map((s) => s.u)}
                inside={inside}
                width={1.3}
                heads={[]}
              />
            ))}
            <circle cx={f1(cx)} cy={f1(cy)} r={2.5} fill={C.ink} />
          </g>
        );
      })}
    </svg>
  );
}

export const LINEAR_FIGURES = {
  "time-to-plane": TimeToPlane,
  "direction-field": DirectionField,
  "straight-line": StraightLine,
  "saddle-portrait": SaddlePortrait,
  "fast-slow": FastSlow,
  "rotation-envelope": RotationEnvelope,
  "spiral-center": SpiralCenter,
  "trace-det-map": TraceDetMap,
  "two-phase": TwoPhase,
  borders: Borders,
  "quiz-saddle": QuizSaddle,
} satisfies Record<string, (props: FigureProps) => ReactNode>;
