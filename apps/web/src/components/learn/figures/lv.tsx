import type { ReactNode } from "react";
import { Arrow, Axes, C, Comparison, f1, Legend, plot, type Plot, type Pt, type FigureProps, Svg, Text, tick } from "./kit";
import { headOn, Trajectory } from "./linear";
import { closedOrbit, exampleV, lvRun, periodBySize, type Vec } from "./lv-data";
import { settledCycle, vdpRun } from "./vdp-data";

/**
 * The predator–prey unit's figures (ADR-033). Colors keep one meaning in every figure of the unit: blue, the prey
 * and the orbits of the phase plane, the path the two populations trace together; orange, the predators; magenta,
 * the nullclines, where one population stops changing, and the borders of the trace–determinant map. Ink draws
 * the equilibria, the theory's lines and the measurements. Over time, as in the simulation, the prey are solid
 * and the predators dashed.
 */

const TEXT = {
  en: {
    axes: { x: "x, prey", y: "y, predators", t: "t, years" },
    regions: {
      label:
        "The example's phase plane, prey x across from 0 to 10 and predators y up from 0 to 5. Two dashed magenta nullclines cross at the equilibrium (4, 2): the horizontal line y = 2, where the prey stop changing, and the vertical line x = 4, where the predators do. In each of the four regions an ink arrow shows which way both populations move: lower right, both grow; upper right, prey fall and predators grow; upper left, both fall; lower left, prey grow and predators fall. A blue closed orbit through (7, 2) turns counterclockwise around the equilibrium.",
      corners: [
        ["prey ↑", "predators ↑"],
        ["prey ↓", "predators ↑"],
        ["prey ↓", "predators ↓"],
        ["prey ↑", "predators ↓"],
      ],
      preySteady: "prey steady",
      predSteady: "x = 4: predators steady",
      orbit: "an orbit, through (7, 2)",
      nullclines: "nullclines",
    },
    lag: {
      label:
        "The example started at 10 prey and 2 predators, plotted against time for 14 years. The prey, a solid blue curve, start at their peak of 10, fall to about 1, and peak at 10 again after about 6.9 years. The predators, a dashed orange curve, rise from 2 to a peak of 5 about one year after each prey peak, then fall to about 0.5. A bracket marks the lag between the first prey peak and the first predator peak.",
      prey: "prey, x",
      predators: "predators, y",
      lag: "lag",
    },
    levels: {
      label:
        "Four nested blue closed curves around the equilibrium (4, 2), prey across from 0 to 15 and predators up from 0 to 7.5: the example's orbits through (5, 2), (7, 2), (10, 2) and (14, 2). Each is labeled at its top with its value of V, from the innermost to the outermost: about −0.05, 0.11, 0.50 and 1.17. An ink dot marks the equilibrium, where V is smallest.",
      orbits: "level curves of V",
      min: "minimum of V",
    },
    period: {
      label:
        "The period of the example's orbits against the largest number of prey on each, from 4.2 to 14. The ink dots, measured on the simulation, rise from 6.28 for the smallest orbit to about 7.65 for the orbit reaching 14 prey. A dashed ink line at 2π ≈ 6.28, the period of the linearization, runs along the bottom; the smallest orbits sit on it.",
      x: "largest number of prey",
      y: "period",
      measured: "measured on the simulation",
      linear: "T₀ = 2π, from the linearization",
    },
    mean: {
      label:
        "The predators on the orbit through (10, 2) over one period of about 6.9 years: a dashed orange curve that rises from 2 to a peak of 5 near the start, falls to about 0.5 and comes back to 2. A dashed ink line at 2 is the average; the orange shading between the curve and that line has the same area above it as below. A dotted gray line higher up, at about 2.77, is the middle of the swing.",
      y: "predators, one period",
      mean: "average, α/β = 2",
      mid: "middle of the swing",
    },
    fishing: {
      label:
        "The phase plane, prey across from 0 to 11 and predators up from 0 to 5.5. A solid blue closed orbit through (10, 2) without fishing goes around the equilibrium (4, 2). A dashed blue closed orbit through the same start, with f = 0.3, goes around the equilibrium (5.2, 1.4), lower and to the right. An ink arrow goes from the first equilibrium to the second.",
      none: "no fishing",
      fished: "fishing, f = 0.3",
      eq: "equilibrium = average",
    },
    map: {
      label:
        "The stable half of the trace–determinant map, τ across from −1.2 to 0.3 and Δ up, with its magenta borders: the τ axis, the upper Δ axis and the parabola Δ = τ²/4. The equilibrium of the example with logistic prey moves along a straight ink line, Δ = 1 + τ, from (−1, 0) at K = 4 toward (0, 1), the center, as K grows. It crosses the parabola near K = 4.8: below it, at K = 4.5, the equilibrium is a stable node; above it, at K = 10 and K = 40, a stable spiral.",
      tau: "τ",
      delta: "Δ",
      nodes: "nodes",
      spirals: "spirals",
      center: "K → ∞: center",
      path: "the equilibrium as K grows",
      border: "borders between kinds",
    },
    spiral: {
      label:
        "The phase plane with logistic prey and K = 10, prey across from 0 to 11 and predators up from 0 to 4. Two dashed magenta nullclines: the vertical line x = 4 and the prey's line, sloping down from (0, 2) to (10, 0). A blue trajectory starts at (10, 2), turns counterclockwise and spirals into the equilibrium (4, 1.2), where the nullclines cross. An open ink circle marks (10, 0), prey alone at their capacity.",
      traj: "the trajectory from (10, 2)",
      nullclines: "nullclines",
    },
    quiz: {
      label:
        "Three phase portraits in the positive quadrant, A, B and C, drawn in ink and gray. A: three nested closed loops around one equilibrium. B: one trajectory that turns around an equilibrium and spirals into it. C: one bold closed loop; a gray trajectory spirals out onto it from near the middle, and another spirals in onto it from outside.",
    },
  },
  es: {
    axes: { x: "x, presas", y: "y, depredadores", t: "t, años" },
    regions: {
      label:
        "El plano de fase del ejemplo, con las presas x en horizontal de 0 a 10 y los depredadores y en vertical de 0 a 5. Dos nulclinas magenta a trazos se cortan en el equilibrio (4, 2): la recta horizontal y = 2, donde las presas dejan de cambiar, y la vertical x = 4, donde lo hacen los depredadores. En cada una de las cuatro regiones una flecha en tinta muestra hacia dónde se mueven las dos poblaciones: abajo a la derecha, crecen las dos; arriba a la derecha, bajan las presas y crecen los depredadores; arriba a la izquierda, bajan las dos; abajo a la izquierda, crecen las presas y bajan los depredadores. Una órbita cerrada azul que pasa por (7, 2) gira en sentido antihorario alrededor del equilibrio.",
      corners: [
        ["presas ↑", "depredadores ↑"],
        ["presas ↓", "depredadores ↑"],
        ["presas ↓", "depredadores ↓"],
        ["presas ↑", "depredadores ↓"],
      ],
      preySteady: "presas fijas",
      predSteady: "x = 4: depredadores fijos",
      orbit: "una órbita, por (7, 2)",
      nullclines: "nulclinas",
    },
    lag: {
      label:
        "El ejemplo con inicio en 10 presas y 2 depredadores, frente al tiempo durante 14 años. Las presas, una curva azul continua, empiezan en su máximo de 10, bajan hasta cerca de 1 y vuelven a su máximo de 10 al cabo de unos 6,9 años. Los depredadores, una curva naranja a trazos, suben de 2 a un máximo de 5 cerca de un año después de cada máximo de presas, y luego bajan hasta cerca de 0,5. Un corchete marca el retraso entre el primer máximo de presas y el primero de depredadores.",
      prey: "presas, x",
      predators: "depredadores, y",
      lag: "retraso",
    },
    levels: {
      label:
        "Cuatro curvas cerradas azules, una dentro de otra, alrededor del equilibrio (4, 2), con las presas en horizontal de 0 a 15 y los depredadores en vertical de 0 a 7,5: las órbitas del ejemplo que pasan por (5, 2), (7, 2), (10, 2) y (14, 2). Cada una lleva arriba su valor de V, de la más interior a la más exterior: cerca de −0,05; 0,11; 0,50 y 1,17. Un punto en tinta marca el equilibrio, donde V es mínima.",
      orbits: "curvas de nivel de V",
      min: "mínimo de V",
    },
    period: {
      label:
        "El periodo de las órbitas del ejemplo frente al mayor número de presas en cada una, de 4,2 a 14. Los puntos en tinta, medidos en la simulación, suben de 6,28 en la órbita más pequeña a cerca de 7,65 en la que llega a 14 presas. Una línea de tinta a trazos en 2π ≈ 6,28, el periodo de la linealización, recorre la parte de abajo; las órbitas más pequeñas quedan sobre ella.",
      x: "mayor número de presas",
      y: "periodo",
      measured: "medido en la simulación",
      linear: "T₀ = 2π, de la linealización",
    },
    mean: {
      label:
        "Los depredadores de la órbita que pasa por (10, 2) durante un periodo de unos 6,9 años: una curva naranja a trazos que sube de 2 a un máximo de 5 cerca del inicio, baja hasta cerca de 0,5 y vuelve a 2. Una línea de tinta a trazos en 2 es el promedio; el sombreado naranja entre la curva y esa línea tiene la misma área por encima que por debajo. Una línea gris punteada más arriba, cerca de 2,77, es el centro de la oscilación.",
      y: "depredadores, un periodo",
      mean: "promedio, α/β = 2",
      mid: "centro de la oscilación",
    },
    fishing: {
      label:
        "El plano de fase, con las presas en horizontal de 0 a 11 y los depredadores en vertical de 0 a 5,5. Una órbita cerrada azul continua que pasa por (10, 2) sin pesca rodea el equilibrio (4, 2). Una órbita cerrada azul a trazos que pasa por el mismo inicio, con f = 0,3, rodea el equilibrio (5,2; 1,4), más abajo y a la derecha. Una flecha en tinta va del primer equilibrio al segundo.",
      none: "sin pesca",
      fished: "con pesca, f = 0,3",
      eq: "equilibrio = promedio",
    },
    map: {
      label:
        "La mitad estable del mapa traza–determinante, con τ en horizontal de −1,2 a 0,3 y Δ en vertical, y sus fronteras magenta: el eje τ, el semieje superior de Δ y la parábola Δ = τ²/4. El equilibrio del ejemplo con presas logísticas se mueve por una recta de tinta, Δ = 1 + τ, desde (−1, 0) con K = 4 hacia (0, 1), el centro, a medida que crece K. Cruza la parábola cerca de K = 4,8: por debajo, con K = 4,5, el equilibrio es un nodo estable; por encima, con K = 10 y K = 40, una espiral estable.",
      tau: "τ",
      delta: "Δ",
      nodes: "nodos",
      spirals: "espirales",
      center: "K → ∞: centro",
      path: "el equilibrio al crecer K",
      border: "fronteras entre tipos",
    },
    spiral: {
      label:
        "El plano de fase con presas logísticas y K = 10, con las presas en horizontal de 0 a 11 y los depredadores en vertical de 0 a 4. Dos nulclinas magenta a trazos: la recta vertical x = 4 y la recta de las presas, que baja de (0, 2) a (10, 0). Una trayectoria azul sale de (10, 2), gira en sentido antihorario y se cierra en espiral sobre el equilibrio (4; 1,2), donde se cortan las nulclinas. Un círculo de tinta hueco marca (10, 0), las presas solas en su capacidad.",
      traj: "la trayectoria desde (10, 2)",
      nullclines: "nulclinas",
    },
    quiz: {
      label:
        "Tres retratos de fase en el cuadrante positivo, A, B y C, dibujados en tinta y gris. A: tres lazos cerrados, uno dentro de otro, alrededor de un equilibrio. B: una trayectoria que gira alrededor de un equilibrio y se cierra en espiral sobre él. C: un lazo cerrado grueso; una trayectoria gris se abre en espiral hasta él desde cerca del centro, y otra se cierra en espiral sobre él desde fuera.",
    },
  },
} as const;

const NULL_DASH = "6 4";

/** A closed curve, drawn whole, with direction heads. */
function Loop({ p, points, color = C.blue, width = 2.25, heads = [0.15, 0.65], dash }: { p: Plot; points: readonly Vec[]; color?: string; width?: number; heads?: readonly number[]; dash?: string }) {
  const s = points.map(([x, y]) => [p.sx(x), p.sy(y)] as const);
  return (
    <g>
      <path d={p.line(points)} fill="none" stroke={color} strokeWidth={width} strokeLinejoin="round" strokeDasharray={dash} />
      {heads.map((h, k) => headOn(s, h, color, 9, k))}
    </g>
  );
}

/** A point of the plane: a filled ink dot, or an open one. */
function Dot({ p, at, open, r = 4.5 }: { p: Plot; at: Vec; open?: boolean; r?: number }) {
  return <circle cx={f1(p.sx(at[0]))} cy={f1(p.sy(at[1]))} r={r} fill={open ? C.surface : C.ink} stroke={open ? C.ink : C.surface} strokeWidth={open ? 2 : 1.5} />;
}

/** A dashed magenta line between two points of the plane. */
function Nullcline({ p, from, to }: { p: Plot; from: Vec; to: Vec }) {
  return <line x1={f1(p.sx(from[0]))} y1={f1(p.sy(from[1]))} x2={f1(p.sx(to[0]))} y2={f1(p.sy(to[1]))} stroke={C.magenta} strokeWidth={2} strokeDasharray={NULL_DASH} />;
}

/** The point `gap` pixels short of `to`, on the way from `from`. */
function short(p: Plot, from: Vec, to: Vec, gap: number): Pt {
  const [x0, y0, x1, y1] = [p.sx(from[0]), p.sy(from[1]), p.sx(to[0]), p.sy(to[1])];
  const d = Math.hypot(x1 - x0, y1 - y0);
  return [x1 - ((x1 - x0) * gap) / d, y1 - ((y1 - y0) * gap) / d];
}

/** One loop of an orbit that may not start at a prey maximum: the frames between its first two. */
function loopOf(start: Vec, params: Parameters<typeof lvRun>[2] = {}): Vec[] {
  const run = lvRun(start, 24, params);
  const [a, b] = run.cycle.preyTimes;
  const loop = run.points.filter((q) => q.t >= a! && q.t <= b!).map((q) => q.u);
  return [...loop, loop[0]!];
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 1

function FourRegions({ locale }: FigureProps) {
  const tx = TEXT[locale].regions;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const p = plot(360, 260, { l: 30, r: 12, t: 24, b: 30 }, [0, 10], [0, 5]);
  const orbit = closedOrbit([7, 2]).points;
  // Corners: lower right, upper right, upper left, lower left; the arrow shows the signs of ẋ and ẏ there.
  const corners: { at: Vec; dir: Pt; anchor: "start" | "end"; top: boolean }[] = [
    { at: [9.85, 0.95], dir: [1, -1], anchor: "end", top: false },
    { at: [9.85, 4.75], dir: [-1, -1], anchor: "end", top: true },
    { at: [0.2, 4.75], dir: [-1, 1], anchor: "start", top: true },
    { at: [0.2, 0.95], dir: [1, 1], anchor: "start", top: false },
  ];
  return (
    <div>
      <Svg w={360} h={260} label={tx.label}>
        <Axes p={p} xs={[0, 2, 4, 6, 8, 10]} ys={[0, 1, 2, 3, 4, 5]} xLabel={ax.x} yLabel={ax.y} fmtX={fmt} fmtY={fmt} />
        <Nullcline p={p} from={[0, 2]} to={[10, 2]} />
        <Nullcline p={p} from={[4, 0]} to={[4, 5]} />
        <Loop p={p} points={orbit} heads={[0.12, 0.37, 0.62, 0.87]} />
        <Dot p={p} at={[4, 2]} />
        {corners.map((c, i) => {
          const x = p.sx(c.at[0]);
          const y = p.sy(c.at[1]);
          // The arrow sits under the two lines of text at the top, over them at the bottom, toward the corner.
          const ax0 = c.anchor === "end" ? x - 16 : x + 16;
          const ay = c.top ? y + 35 : y - 25;
          const d = 11;
          return (
            <g key={i}>
              <Text x={x} y={y} anchor={c.anchor} size={12.5}>
                {tx.corners[i]![0]}
              </Text>
              <Text x={x} y={y + 16} anchor={c.anchor} size={12.5}>
                {tx.corners[i]![1]}
              </Text>
              <Arrow from={[ax0 - c.dir[0] * d, ay - c.dir[1] * d]} to={[ax0 + c.dir[0] * d, ay + c.dir[1] * d]} color={C.ink} width={2} head={8} />
            </g>
          );
        })}
        <Text x={p.sx(10)} y={p.sy(2) - 6} anchor="end" size={12}>
          {tx.preySteady}
        </Text>
        <Text x={p.sx(4) + 5} y={p.m.t - 8} size={12}>
          {tx.predSteady}
        </Text>
      </Svg>
      <Legend
        items={[
          { label: tx.orbit, color: C.blue },
          { label: tx.nullclines, color: C.magenta, dash: NULL_DASH },
        ]}
      />
    </div>
  );
}

function TimeLag({ locale }: FigureProps) {
  const tx = TEXT[locale].lag;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const run = lvRun([10, 2], 14, {}, 0.005, 4);
  const p = plot(360, 220, { l: 30, r: 12, t: 18, b: 30 }, [0, 14], [0, 11.5]);
  const lag = run.cycle.lag;
  const bracket = p.sy(11);
  return (
    <div>
      <Svg w={360} h={220} label={tx.label}>
        <Axes p={p} xs={[0, 2, 4, 6, 8, 10, 12, 14]} ys={[0, 2, 4, 6, 8, 10]} xLabel={ax.t} fmtX={fmt} fmtY={fmt} />
        <path d={p.line(run.points.map((q) => [q.t, q.u[0]] as const))} fill="none" stroke={C.blue} strokeWidth={2.5} />
        <path d={p.line(run.points.map((q) => [q.t, q.u[1]] as const))} fill="none" stroke={C.orange} strokeWidth={2.5} strokeDasharray="6 4" />
        <g stroke={C.muted} strokeWidth={1} strokeDasharray="2 3">
          <line x1={f1(p.sx(0))} x2={f1(p.sx(0))} y1={f1(bracket)} y2={f1(p.sy(10))} />
          <line x1={f1(p.sx(lag))} x2={f1(p.sx(lag))} y1={f1(bracket)} y2={f1(p.sy(5))} />
        </g>
        <line x1={f1(p.sx(0))} x2={f1(p.sx(lag))} y1={f1(bracket)} y2={f1(bracket)} stroke={C.ink} strokeWidth={1.75} />
        <Text x={p.sx(lag) + 6} y={bracket} baseline="middle" size={12.5}>
          {tx.lag}
        </Text>
      </Svg>
      <Legend
        items={[
          { label: tx.prey, color: C.blue },
          { label: tx.predators, color: C.orange, dash: "6 4" },
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 2

function VLevels({ locale }: FigureProps) {
  const tx = TEXT[locale].levels;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const p = plot(260, 236, { l: 26, r: 10, t: 22, b: 32 }, [0, 15.6], [0, 7.8]);
  const orbits = [5, 7, 10, 14].map((x0) => closedOrbit([x0, 2]).points);
  const two = (v: number) => v.toFixed(2).replace("-", "−").replace(".", locale === "es" ? "," : ".");
  return (
    <div>
      <Svg w={260} h={236} label={tx.label} className="mx-auto max-w-xs">
        <Axes p={p} xs={[0, 5, 10, 15]} ys={[0, 2, 4, 6]} xLabel={ax.x} yLabel={ax.y} fmtX={fmt} fmtY={fmt} />
        {orbits.map((o, i) => (
          <Loop key={i} p={p} points={o} width={2} heads={i === 3 ? [0.3] : []} />
        ))}
        {orbits.map((o, i) => {
          const top = Math.max(...o.map((q) => q[1]));
          return (
            <Text key={i} x={p.sx(4)} y={p.sy(top) - 5} anchor="middle" size={12}>
              {(i === 3 ? "V = " : "") + two(exampleV(o[0]![0], o[0]![1]))}
            </Text>
          );
        })}
        <Dot p={p} at={[4, 2]} r={4} />
      </Svg>
      <Legend
        items={[
          { label: tx.orbits, color: C.blue },
          { label: tx.min, color: C.ink, dot: true },
        ]}
      />
    </div>
  );
}

function PeriodSize({ locale }: FigureProps) {
  const tx = TEXT[locale].period;
  const fmt = tick(locale);
  const p = plot(360, 240, { l: 38, r: 14, t: 24, b: 32 }, [4, 14.5], [6, 8]);
  const dots = periodBySize([4.2, 4.4, 4.7, 5, 5.5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
  const t0 = 2 * Math.PI;
  return (
    <div>
      <Svg w={360} h={240} label={tx.label}>
        <Axes p={p} xs={[4, 6, 8, 10, 12, 14]} ys={[6, 6.5, 7, 7.5, 8]} xLabel={tx.x} yLabel={tx.y} fmtX={fmt} fmtY={fmt} zero={false} />
        <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(t0))} y2={f1(p.sy(t0))} stroke={C.ink} strokeWidth={1.75} strokeDasharray="7 4" />
        {dots.map((q) => (
          <circle key={q.x0} cx={f1(p.sx(q.x0))} cy={f1(p.sy(q.period))} r={4} fill={C.ink} stroke={C.surface} strokeWidth={1.25} />
        ))}
      </Svg>
      <Legend
        items={[
          { label: tx.measured, color: C.ink, dot: true },
          { label: tx.linear, color: C.ink, dash: "7 4" },
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 3

function MeanOrbit({ locale }: FigureProps) {
  const tx = TEXT[locale].mean;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const { run, period } = closedOrbit([10, 2]);
  const pts = run.points.filter((q) => q.t <= period).map((q) => [q.t, q.u[1]] as const);
  const ys = pts.map((q) => q[1]);
  const mid = (Math.min(...ys) + Math.max(...ys)) / 2;
  const p = plot(260, 214, { l: 26, r: 10, t: 22, b: 32 }, [0, period], [0, 5.5]);
  const area = `${p.line(pts)}L${f1(p.sx(period))} ${f1(p.sy(2))}L${f1(p.sx(0))} ${f1(p.sy(2))}Z`;
  return (
    <div>
      <Svg w={260} h={214} label={tx.label} className="mx-auto max-w-xs">
        <Axes p={p} xs={[0, 2, 4, 6]} ys={[0, 1, 2, 3, 4, 5]} xLabel={ax.t} yLabel={tx.y} fmtX={fmt} fmtY={fmt} />
        <path d={area} fill={C.orange} opacity={0.2} />
        <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(mid))} y2={f1(p.sy(mid))} stroke={C.muted} strokeWidth={1.5} strokeDasharray="2 3" />
        <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(2))} y2={f1(p.sy(2))} stroke={C.ink} strokeWidth={1.75} strokeDasharray="7 4" />
        <path d={p.line(pts)} fill="none" stroke={C.orange} strokeWidth={2.5} strokeDasharray="6 4" />
      </Svg>
      <Legend
        items={[
          { label: tx.mean, color: C.ink, dash: "7 4" },
          { label: tx.mid, color: C.muted, dash: "2 3" },
        ]}
      />
    </div>
  );
}

function FishingShift({ locale }: FigureProps) {
  const tx = TEXT[locale].fishing;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const p = plot(360, 250, { l: 30, r: 12, t: 22, b: 30 }, [0, 11], [0, 5.5]);
  const free = closedOrbit([10, 2]).points;
  const fished = loopOf([10, 2], { fishing: 0.3 });
  const a: Vec = [4, 2];
  const b: Vec = [5.2, 1.4];
  return (
    <div>
      <Svg w={360} h={250} label={tx.label}>
        <Axes p={p} xs={[0, 2, 4, 6, 8, 10]} ys={[0, 1, 2, 3, 4, 5]} xLabel={ax.x} yLabel={ax.y} fmtX={fmt} fmtY={fmt} />
        <Loop p={p} points={free} heads={[0.3]} />
        <Loop p={p} points={fished} dash="7 4" heads={[0.8]} />
        <Arrow from={short(p, b, a, 7)} to={short(p, a, b, 7)} color={C.ink} width={2} head={8} />
        <Dot p={p} at={a} />
        <Dot p={p} at={b} />
      </Svg>
      <Legend
        items={[
          { label: tx.none, color: C.blue },
          { label: tx.fished, color: C.blue, dash: "7 4" },
          { label: tx.eq, color: C.ink, dot: true },
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 4

function LimitedMap({ locale }: FigureProps) {
  const tx = TEXT[locale].map;
  const fmt = tick(locale);
  const T: Vec = [-1.45, 0.3];
  const D: Vec = [-0.12, 1.22];
  const p = plot(260, 230, { l: 30, r: 10, t: 20, b: 28 }, T, D);
  // The example with logistic prey: τ = −αx*/K and Δ = αγ(1 − x*/K), with x* = γ/δ = 4.
  const at = (K: number): Vec => [-4 / K, 1 - 4 / K];
  const parabola = Array.from({ length: 121 }, (_, i) => {
    const t = T[0] + ((T[1] - T[0]) * i) / 120;
    return [t, (t * t) / 4] as const;
  });
  const marks: { K: number; dx: number; dy: number; anchor: "start" | "end" }[] = [
    { K: 4.5, dx: -10, dy: 2, anchor: "end" },
    { K: 10, dx: 9, dy: 5, anchor: "start" },
    { K: 40, dx: -9, dy: -5, anchor: "end" },
  ];
  return (
    <div>
      <Svg w={260} h={230} label={tx.label} className="mx-auto max-w-xs">
        <Axes p={p} xs={[-1, -0.5, 0]} ys={[0, 0.5, 1]} xLabel={tx.tau} yLabel={tx.delta} fmtX={fmt} fmtY={fmt} zero={false} />
        <g stroke={C.magenta} strokeWidth={2} fill="none">
          <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(0))} y2={f1(p.sy(0))} />
          <line x1={f1(p.sx(0))} x2={f1(p.sx(0))} y1={f1(p.sy(0))} y2={p.m.t} />
          <path d={p.line(parabola)} />
        </g>
        <line x1={f1(p.sx(-1))} y1={f1(p.sy(0))} x2={f1(p.sx(0))} y2={f1(p.sy(1))} stroke={C.ink} strokeWidth={2.5} />
        <Text x={p.sx(-1.42)} y={p.sy(0.24)} size={12} color={C.muted}>
          {tx.nodes}
        </Text>
        <Text x={p.sx(-1.1)} y={p.sy(0.75)} size={12} color={C.muted}>
          {tx.spirals}
        </Text>
        <Dot p={p} at={[0, 1]} open />
        <Text x={p.sx(0) - 8} y={p.sy(1) - 12} anchor="end" size={12}>
          {tx.center}
        </Text>
        <Dot p={p} at={[-1, 0]} open />
        {marks.map((m) => {
          const [t, d] = at(m.K);
          return (
            <g key={m.K}>
              <Dot p={p} at={[t, d]} />
              <Text x={p.sx(t) + m.dx} y={p.sy(d) + m.dy} anchor={m.anchor} size={12}>
                {`K = ${fmt(m.K)}`}
              </Text>
            </g>
          );
        })}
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

function LimitedSpiral({ locale }: FigureProps) {
  const tx = TEXT[locale].spiral;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const p = plot(360, 240, { l: 30, r: 12, t: 22, b: 30 }, [0, 11], [0, 4]);
  const run = lvRun([10, 2], 40, { growth: "logistic", capacity: 10 }, 0.005, 2);
  return (
    <div>
      <Svg w={360} h={240} label={tx.label}>
        <Axes p={p} xs={[0, 2, 4, 6, 8, 10]} ys={[0, 1, 2, 3, 4]} xLabel={ax.x} yLabel={ax.y} fmtX={fmt} fmtY={fmt} />
        <Nullcline p={p} from={[4, 0]} to={[4, 4]} />
        <Nullcline p={p} from={[0, 2]} to={[10, 0]} />
        <Trajectory p={p} points={run.points.map((q) => q.u)} width={2} heads={[0.04, 0.12, 0.25]} />
        <circle cx={f1(p.sx(10))} cy={f1(p.sy(2))} r={4} fill={C.blue} />
        <Dot p={p} at={[4, 1.2]} />
        <Dot p={p} at={[10, 0]} open />
      </Svg>
      <Legend
        items={[
          { label: tx.traj, color: C.blue },
          { label: tx.nullclines, color: C.magenta, dash: NULL_DASH },
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Final assessment: drawn in ink and gray only, so color does not give the answer away.

function QuizPortraits({ locale }: FigureProps) {
  const tx = TEXT[locale].quiz;
  const panel = (which: "a" | "b" | "c") => {
    const p = plot(220, 170, { l: 8, r: 8, t: 8, b: 8 }, [0, 11], [0, 5.5]);
    const axes = (
      <g stroke={C.border} strokeWidth={1.25}>
        <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(0))} y2={f1(p.sy(0))} />
        <line x1={f1(p.sx(0))} x2={f1(p.sx(0))} y1={p.m.t} y2={p.h - p.m.b} />
      </g>
    );
    // A limit cycle placed in the quadrant: the Van der Pol cycle at μ = 1, turned to run counterclockwise.
    const place = ([u, v]: Vec): Vec => [4.6 + 1.7 * u, 2.4 - 0.72 * v];
    return (
      <Svg w={220} h={170} label={tx.label}>
        {axes}
        {which === "a" &&
          [5.5, 7.5, 10].map((x0) => <Loop key={x0} p={p} points={closedOrbit([x0, 2]).points} color={C.ink} width={1.75} heads={[0.37]} />)}
        {which === "b" && <Trajectory p={p} points={lvRun([10, 2], 40, { growth: "logistic", capacity: 10 }).points.map((q) => q.u)} color={C.ink} width={1.75} heads={[0.05, 0.2]} />}
        {which === "c" && (
          <g>
            <Loop p={p} points={settledCycle(1).points.map(place)} color={C.ink} width={3} heads={[]} />
            <Trajectory p={p} points={vdpRun(1, [0.05, 0], 22).points.map((q) => place(q.u))} color={C.muted} width={1.5} heads={[0.35, 0.6]} />
            <Trajectory p={p} points={vdpRun(1, [3.2, 0], 5).points.map((q) => place(q.u))} color={C.muted} width={1.5} heads={[0.15, 0.45]} />
          </g>
        )}
        {which !== "c" && <Dot p={p} at={which === "a" ? [4, 2] : [4, 1.2]} r={3.5} />}
      </Svg>
    );
  };
  return (
    <Comparison
      items={[
        { title: "A", svg: panel("a") },
        { title: "B", svg: panel("b") },
        { title: "C", svg: panel("c") },
      ]}
    />
  );
}

// ---------------------------------------------------------------------------------------------------------
// Cover

/** The unit's cover: the example's closed orbits around the equilibrium where both live, with its nullclines. */
export function LvCoverDrawing({ label }: { label: string }) {
  const W = 360;
  const H = 230;
  const p = plot(W, H, { l: 10, r: 10, t: 10, b: 10 }, [0, 15.4], [0, 8.2]);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="block h-auto w-full">
      <g stroke={C.border} strokeWidth={1.25}>
        <line x1={p.m.l} x2={W - p.m.r} y1={f1(p.sy(0))} y2={f1(p.sy(0))} />
        <line x1={f1(p.sx(0))} x2={f1(p.sx(0))} y1={p.m.t} y2={H - p.m.b} />
      </g>
      <Nullcline p={p} from={[0, 2]} to={[15.4, 2]} />
      <Nullcline p={p} from={[4, 0]} to={[4, 8.2]} />
      {[4.8, 6.5, 9, 12, 14.5].map((x0, i) => (
        <Loop key={x0} p={p} points={closedOrbit([x0, 2]).points} width={i === 2 ? 3 : 1.75} heads={i === 2 ? [0.15, 0.65] : [0.4]} />
      ))}
      <Dot p={p} at={[4, 2]} />
    </svg>
  );
}

export const LV_FIGURES = {
  "four-regions": FourRegions,
  "time-lag": TimeLag,
  "v-levels": VLevels,
  "period-size": PeriodSize,
  "mean-orbit": MeanOrbit,
  "fishing-shift": FishingShift,
  "limited-map": LimitedMap,
  "limited-spiral": LimitedSpiral,
  "quiz-portraits": QuizPortraits,
} satisfies Record<string, (props: FigureProps) => ReactNode>;
