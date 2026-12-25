import type { ReactNode } from "react";
import type { Locale } from "@/lib/learn/model";
import { Arrow, Axes, C, DataTable, f1, type FigureProps, Legend, plot, type Plot, polyline, Svg, Text, tick } from "./kit";
import {
  CANNON,
  cannonball,
  cometArc,
  cometCover,
  family,
  familyParabola,
  farSide,
  INNER,
  KEPLER_PLANETS,
  MOUNTAIN,
  PLANET,
  potentialAt,
  potentialEnergies,
  presetEllipse,
  speedOf,
  SWEEP,
  turningPoints,
  type Vec,
  wellBottom,
} from "./orbit-data";

/**
 * The orbits unit's figures (ADR-033). Colors keep one meaning in every figure of the unit, as in the simulation:
 * blue, the paths of planets and the areas they sweep; orange, the star; magenta, the star's pull. Ink draws
 * velocities, the geometry of the ellipse and the effective potential; dashed curves are open orbits, or energies.
 */

const num = (locale: Locale) => (x: number, digits: number) =>
  (x < 0 ? "−" : "") +
  Math.abs(x)
    .toFixed(digits)
    .replace(".", locale === "es" ? "," : ".");

const TEXT = {
  en: {
    cannon: {
      label:
        "A round planet with a tall mountain on top and a cannon at its summit, firing to the right. Three blue paths, for balls at 0.6, 0.8 and 0.9 times the circular speed, curve down and land on the planet, each farther around than the last. A fourth, at the circular speed, goes all the way around on a circle just above the mountain's top. A fifth, at 1.1 times the circular speed, swings out on a larger oval below the planet and comes back to the mountain.",
      circle: "circular speed",
      faster: "1.1 × circular",
    },
    planets: {
      label: (v: string, e: string, m: string) =>
        `Three circles to scale around the Sun, an orange disk at the center: the orbits of Venus at 0.723 AU, the Earth at 1 AU and Mars at 1.524 AU. Each planet is a blue dot with an ink arrow along its circle, longest for Venus and shortest for Mars: Venus moves at ${v} AU per year, the Earth at ${e} and Mars at ${m}.`,
      unit: "AU/yr",
    },
    family: {
      label:
        "Five closed blue orbits through one start, 1 AU to the right of an orange Sun, with an ink arrow pointing straight up from the start. The orbit at the circular speed is a circle around the Sun. The two faster ones, 1.1 and 1.2, are ellipses that reach out to the left, past the circle; the two slower ones, 0.85 and 0.7, are smaller ellipses that dip in toward the Sun on its left. A dashed ink curve, at √2 times the circular speed, opens to the left and leaves the picture.",
      start: "start",
      escape: "√2: escapes",
    },
    ellipse: {
      label: (q: string, Q: string) =>
        `An ellipse drawn in blue, longer than it is wide, with its long axis across. The orange Sun sits at the focus F, to the right of the center; the empty focus F′ is the same distance to the left of the center, drawn hollow. From the center, an ink segment b rises to the top of the ellipse, and a segment c runs along the axis to F; a segment a joins F to the top of the ellipse. From F, a segment p drops straight down to the ellipse. Under the ellipse, two dimension lines: Q, ${Q} AU, from the far left end to F, and q, ${q} AU, from F to the right end.`,
      center: "center",
    },
    sweep: {
      label:
        "The orange star at the lower left and a blue arc of the planet's path to the upper right. An ink arrow r goes from the star to the planet; from the planet, a second ink arrow, v dt, points along the path. The thin triangle between the star, the planet and the tip of v dt is shaded blue and labeled dA: the area swept in the time dt.",
      star: "star",
    },
    thirdLaw: {
      label:
        "Period T in years against semi-major axis a in AU, both on logarithmic scales, a from 0.3 to 12 and T from 0.15 to 45. A straight ink line is T = a^(3/2). Six blue dots, from the lower left to the upper right, are Mercury, Venus, the Earth, Mars, Jupiter and Saturn, and every one lies on the line.",
      a: "a (AU)",
      T: "T (years)",
      line: "T = a^(3/2)",
      head: ["planet", "a (AU)", "T measured (years)", "a^(3/2)"],
    },
    potential: {
      label: (umin: string, e: string, q: string, Q: string) =>
        `The effective potential U(r) for L = 7.5 AU²/yr, in ink, r across from 0.3 to 6 AU and U up from −16 to 12. The curve comes down steeply from the top left, reaches its lowest point, ${umin}, at r = 1.425, and rises slowly toward zero on the right. A blue dot at the bottom marks the circle. A dashed blue line at E = ${e} meets the curve at q = ${q} and Q = ${Q}: the ellipse. Dashed blue lines at E = 0, the parabola, and E = 6, the hyperbola, start where they meet the curve on the left and run off to the right.`,
      r: "r (AU)",
      U: "U",
      circle: "circle",
      ellipse: "ellipse",
      parabola: "parabola",
      hyperbola: "hyperbola",
      curve: "U(r)",
      energy: "energy E",
    },
  },
  es: {
    cannon: {
      label:
        "Un planeta redondo con una montaña alta encima y un cañón en su cima, disparando hacia la derecha. Tres caminos azules, de balas a 0,6, 0,8 y 0,9 veces la rapidez circular, se curvan hacia abajo y caen sobre el planeta, cada uno más lejos que el anterior. Un cuarto, a la rapidez circular, da toda la vuelta en una circunferencia justo por encima de la cima. Un quinto, a 1,1 veces la rapidez circular, se aleja en un óvalo más grande por debajo del planeta y regresa a la montaña.",
      circle: "rapidez circular",
      faster: "1,1 × circular",
    },
    planets: {
      label: (v: string, e: string, m: string) =>
        `Tres circunferencias a escala alrededor del Sol, un disco naranja en el centro: las órbitas de Venus a 0,723 UA, la Tierra a 1 UA y Marte a 1,524 UA. Cada planeta es un punto azul con una flecha en tinta a lo largo de su circunferencia, la más larga para Venus y la más corta para Marte: Venus se mueve a ${v} UA por año, la Tierra a ${e} y Marte a ${m}.`,
      unit: "UA/año",
    },
    family: {
      label:
        "Cinco órbitas cerradas azules que pasan por un mismo inicio, a 1 UA a la derecha de un Sol naranja, con una flecha en tinta que apunta hacia arriba desde el inicio. La órbita a la rapidez circular es una circunferencia alrededor del Sol. Las dos más rápidas, 1,1 y 1,2, son elipses que se extienden hacia la izquierda, más allá de la circunferencia; las dos más lentas, 0,85 y 0,7, son elipses más pequeñas que se meten hacia el Sol por su izquierda. Una curva discontinua en tinta, a √2 veces la rapidez circular, se abre hacia la izquierda y sale de la imagen.",
      start: "inicio",
      escape: "√2: escapa",
    },
    ellipse: {
      label: (q: string, Q: string) =>
        `Una elipse en azul, más larga que ancha, con su eje largo en horizontal. El Sol naranja está en el foco F, a la derecha del centro; el foco vacío F′ está a la misma distancia a la izquierda del centro, hueco. Desde el centro, un segmento en tinta b sube hasta lo alto de la elipse, y un segmento c va por el eje hasta F; un segmento a une F con lo alto de la elipse. Desde F, un segmento p baja en vertical hasta la elipse. Debajo de la elipse, dos líneas de cota: Q, ${Q} UA, del extremo izquierdo a F, y q, ${q} UA, de F al extremo derecho.`,
      center: "centro",
    },
    sweep: {
      label:
        "La estrella naranja abajo a la izquierda y un arco azul del camino del planeta arriba a la derecha. Una flecha en tinta r va de la estrella al planeta; desde el planeta, una segunda flecha en tinta, v dt, apunta a lo largo del camino. El triángulo delgado entre la estrella, el planeta y la punta de v dt está sombreado en azul y rotulado dA: el área barrida en el tiempo dt.",
      star: "estrella",
    },
    thirdLaw: {
      label:
        "El periodo T en años frente al semieje mayor a en UA, ambos en escalas logarítmicas, a de 0,3 a 12 y T de 0,15 a 45. Una recta en tinta es T = a^(3/2). Seis puntos azules, de abajo a la izquierda hasta arriba a la derecha, son Mercurio, Venus, la Tierra, Marte, Júpiter y Saturno, y todos caen sobre la recta.",
      a: "a (UA)",
      T: "T (años)",
      line: "T = a^(3/2)",
      head: ["planeta", "a (UA)", "T medido (años)", "a^(3/2)"],
    },
    potential: {
      label: (umin: string, e: string, q: string, Q: string) =>
        `El potencial efectivo U(r) para L = 7,5 UA²/año, en tinta, con r en horizontal de 0,3 a 6 UA y U en vertical de −16 a 12. La curva baja abruptamente desde arriba a la izquierda, llega a su punto más bajo, ${umin}, en r = 1,425, y sube despacio hacia cero a la derecha. Un punto azul en el fondo marca la circunferencia. Una recta azul discontinua en E = ${e} corta la curva en q = ${q} y Q = ${Q}: la elipse. Rectas azules discontinuas en E = 0, la parábola, y E = 6, la hipérbola, empiezan donde cortan la curva a la izquierda y siguen hacia la derecha.`,
      r: "r (UA)",
      U: "U",
      circle: "circunferencia",
      ellipse: "elipse",
      parabola: "parábola",
      hyperbola: "hipérbola",
      curve: "U(r)",
      energy: "energía E",
    },
  },
} as const;

// --- Shared pieces -------------------------------------------------------------------------------------------

const screen = (p: Plot, points: readonly Vec[]) => points.map(([x, y]) => [p.sx(x), p.sy(y)] as const);
/** A plot whose x and y units are drawn the same size, as an orbit must be. */
function square(w: number, m: Plot["m"], x: readonly [number, number], y: readonly [number, number]): Plot {
  const h = Math.round(m.t + m.b + ((w - m.l - m.r) * (y[1] - y[0])) / (x[1] - x[0]));
  return plot(w, h, m, x, y);
}

function Path({
  p,
  points,
  color,
  width = 2.25,
  dash,
  clip,
}: {
  p: Plot;
  points: readonly Vec[];
  color: string;
  width?: number;
  dash?: string;
  clip?: string;
}) {
  return (
    <path
      d={polyline(screen(p, points))}
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeLinejoin="round"
      strokeLinecap="round"
      strokeDasharray={dash}
      clipPath={clip ? `url(#${clip})` : undefined}
    />
  );
}

function Clip({ id, p }: { id: string; p: Plot }) {
  return (
    <defs>
      <clipPath id={id}>
        <rect x={p.m.l} y={p.m.t} width={p.w - p.m.l - p.m.r} height={p.h - p.m.t - p.m.b} />
      </clipPath>
    </defs>
  );
}

/** The star: an orange disk with a thin ink rim, so it reads on both themes. */
function Star({ p, at = [0, 0], r = 7 }: { p: Plot; at?: Vec; r?: number }) {
  return <circle cx={f1(p.sx(at[0]))} cy={f1(p.sy(at[1]))} r={r} fill={C.orange} stroke={C.ink} strokeWidth={1} />;
}

function Dot({ p, at, color = C.blue, r = 4.5, hollow }: { p: Plot; at: Vec; color?: string; r?: number; hollow?: boolean }) {
  return <circle cx={f1(p.sx(at[0]))} cy={f1(p.sy(at[1]))} r={r} fill={hollow ? C.surface : color} stroke={color} strokeWidth={hollow ? 1.75 : 1.25} />;
}

/** A segment with a label at its middle, offset to one side in screen units. */
function Segment({
  p,
  from,
  to,
  label,
  dx = 0,
  dy = 0,
  dash,
  color = C.ink,
}: {
  p: Plot;
  from: Vec;
  to: Vec;
  label: ReactNode;
  dx?: number;
  dy?: number;
  dash?: string;
  color?: string;
}) {
  const mx = (p.sx(from[0]) + p.sx(to[0])) / 2;
  const my = (p.sy(from[1]) + p.sy(to[1])) / 2;
  return (
    <g>
      <line x1={f1(p.sx(from[0]))} y1={f1(p.sy(from[1]))} x2={f1(p.sx(to[0]))} y2={f1(p.sy(to[1]))} stroke={color} strokeWidth={1.75} strokeDasharray={dash} />
      <Text x={mx + dx} y={my + dy} anchor="middle" baseline="middle" italic>
        {label}
      </Text>
    </g>
  );
}

/** A dimension line between two points on a horizontal line, with end ticks and its label underneath. */
function Dimension({ p, x0, x1, y, label }: { p: Plot; x0: number; x1: number; y: number; label: ReactNode }) {
  const [a, b, v] = [p.sx(x0), p.sx(x1), p.sy(y)];
  return (
    <g>
      <line x1={f1(a)} x2={f1(b)} y1={f1(v)} y2={f1(v)} stroke={C.ink} strokeWidth={1.25} />
      <line x1={f1(a)} x2={f1(a)} y1={f1(v - 5)} y2={f1(v + 5)} stroke={C.ink} strokeWidth={1.25} />
      <line x1={f1(b)} x2={f1(b)} y1={f1(v - 5)} y2={f1(v + 5)} stroke={C.ink} strokeWidth={1.25} />
      <Text x={(a + b) / 2} y={v + 17} anchor="middle" size={13}>
        {label}
      </Text>
    </g>
  );
}

// --- Lesson 1 ---------------------------------------------------------------------------------------------

/** Newton's cannon, integrated: three balls land, one goes around on the circle, one swings out and comes back. */
function Cannon({ locale }: FigureProps) {
  const tx = TEXT[locale].cannon;
  const n = num(locale);
  const p = square(330, { l: 8, r: 8, t: 8, b: 8 }, [-1.68, 1.68], [-2.02, 1.42]);
  const balls = CANNON.map((f) => ({ f, ...cannonball(f) }));
  const mountain: Vec[] = [
    [-0.2, Math.sqrt(PLANET * PLANET - 0.04)],
    [-0.03, MOUNTAIN],
    [0.03, MOUNTAIN],
    [0.2, Math.sqrt(PLANET * PLANET - 0.04)],
  ];
  return (
    <Svg w={p.w} h={p.h} label={tx.label} className="mx-auto max-w-sm">
      <circle cx={f1(p.sx(0))} cy={f1(p.sy(0))} r={f1(p.sx(PLANET) - p.sx(0))} fill={C.border} stroke={C.muted} strokeWidth={1.25} />
      <path d={`${polyline(screen(p, mountain))}Z`} fill={C.muted} />
      <rect x={f1(p.sx(-0.02))} y={f1(p.sy(MOUNTAIN) - 7)} width={14} height={6} rx={1.5} fill={C.ink} />
      {balls.map(({ f, points }) => (
        <Path key={f} p={p} points={points} color={C.blue} width={f === 1 ? 2.5 : 2} />
      ))}
      {balls
        .filter((b) => b.lands)
        .map(({ f, points }) => {
          const [x, y] = points[points.length - 1]!;
          const r = Math.hypot(x, y);
          return (
            <Text key={f} x={p.sx(x) - (x / r) * 15} y={p.sy(y) + (y / r) * 15} anchor="middle" baseline="middle" size={13}>
              {n(f, 1)}
            </Text>
          );
        })}
      <Text x={p.sx(0)} y={p.sy(-1.4)} anchor="middle" size={13} baseline="middle">
        {tx.circle}
      </Text>
      <Text x={p.sx(0)} y={p.sy(-1.76)} anchor="middle" size={13} baseline="middle">
        {tx.faster}
      </Text>
    </Svg>
  );
}

/** Venus, the Earth and Mars on circles to scale, each with its velocity: the inner, the faster. */
function Planets({ locale }: FigureProps) {
  const tx = TEXT[locale].planets;
  const n = num(locale);
  const p = square(330, { l: 6, r: 6, t: 6, b: 6 }, [-1.82, 1.82], [-1.82, 1.82]);
  const scale = 0.065;
  return (
    <Svg w={p.w} h={p.h} label={tx.label(n(speedOf(0.723), 2), n(speedOf(1), 2), n(speedOf(1.524), 2))} className="mx-auto max-w-sm">
      {INNER.map((pl) => (
        <circle key={pl.r} cx={f1(p.sx(0))} cy={f1(p.sy(0))} r={f1(p.sx(pl.r) - p.sx(0))} fill="none" stroke={C.blue} strokeWidth={1.5} />
      ))}
      <Star p={p} r={9} />
      {INNER.map((pl) => {
        const a = (pl.angle * Math.PI) / 180;
        const at: Vec = [pl.r * Math.cos(a), pl.r * Math.sin(a)];
        const v = speedOf(pl.r) * scale;
        const tip: Vec = [at[0] - v * Math.sin(a), at[1] + v * Math.cos(a)];
        // The label sits outside the circle, on the side away from the star.
        const out = 24;
        const lx = p.sx(at[0]) + Math.cos(a) * out;
        const ly = p.sy(at[1]) - Math.sin(a) * out;
        const anchor = Math.cos(a) > 0.3 ? "start" : Math.cos(a) < -0.3 ? "end" : "middle";
        return (
          <g key={pl.r}>
            <Arrow from={[p.sx(at[0]), p.sy(at[1])]} to={[p.sx(tip[0]), p.sy(tip[1])]} color={C.ink} width={2} head={8} />
            <Dot p={p} at={at} r={5} />
            <Text x={lx} y={ly - 7} anchor={anchor} size={13} weight="bold">
              {pl.name[locale]}
            </Text>
            <Text x={lx} y={ly + 9} anchor={anchor} size={12.5}>
              {`${n(speedOf(pl.r), 2)} ${tx.unit}`}
            </Text>
          </g>
        );
      })}
    </Svg>
  );
}

// --- Lesson 2 ---------------------------------------------------------------------------------------------

/** One start straight across at five speeds: faster reaches out, slower dips in; at √2 the orbit opens. */
function Family({ locale }: FigureProps) {
  const tx = TEXT[locale].family;
  const n = num(locale);
  const p = square(360, { l: 6, r: 6, t: 6, b: 6 }, [-2.78, 1.62], [-1.86, 1.86]);
  const orbits = family();
  const parabola = familyParabola();
  return (
    <Svg w={p.w} h={p.h} label={tx.label}>
      <Clip id="orbit-family-clip" p={p} />
      <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(0))} y2={f1(p.sy(0))} stroke={C.border} />
      <Path p={p} points={parabola.points} color={C.ink} width={1.75} dash="6 4" clip="orbit-family-clip" />
      {orbits.map((o) => (
        <Path key={o.f} p={p} points={o.points} color={C.blue} width={o.f === 1 ? 2.5 : 1.9} />
      ))}
      <Star p={p} />
      {orbits.map((o, k) => {
        const x = farSide(o.orbit);
        const above = k % 2 === 1;
        return (
          <g key={o.f}>
            <circle cx={f1(p.sx(x))} cy={f1(p.sy(0))} r={2.5} fill={C.blue} />
            <Text x={p.sx(x)} y={p.sy(0) + (above ? -11 : 13)} anchor="middle" baseline="middle" size={12.5}>
              {n(o.f, o.f === 1 ? 0 : o.f === 0.85 ? 2 : 1)}
            </Text>
          </g>
        );
      })}
      <Arrow from={[p.sx(1), p.sy(0)]} to={[p.sx(1), p.sy(0.62)]} color={C.ink} width={2} head={8} />
      <Dot p={p} at={[1, 0]} color={C.ink} r={4} />
      <Text x={p.sx(1) + 8} y={p.sy(0) + 14} size={13} baseline="middle">
        {tx.start}
      </Text>
      <Text x={p.sx(0.5)} y={p.sy(1.7)} size={13} baseline="middle">
        {tx.escape}
      </Text>
    </Svg>
  );
}

/** The preset's ellipse with its foci, axes, focal distances and semi-latus rectum. */
function Ellipse({ locale }: FigureProps) {
  const tx = TEXT[locale].ellipse;
  const n = num(locale);
  const { points, b, c, q, Q, p: semiLatus } = presetEllipse();
  const p = square(360, { l: 8, r: 8, t: 8, b: 8 }, [-Q - 0.25, q + 0.3], [-b - 0.72, b + 0.22]);
  const center: Vec = [-c, 0];
  const top: Vec = [-c, b];
  const yDim = -b - 0.33;
  return (
    <Svg w={p.w} h={p.h} label={tx.label(n(q, 0), n(Q, 3))}>
      <line x1={f1(p.sx(-Q))} x2={f1(p.sx(q))} y1={f1(p.sy(0))} y2={f1(p.sy(0))} stroke={C.muted} strokeWidth={1} />
      <Path p={p} points={points} color={C.blue} width={2.5} />
      <Segment p={p} from={center} to={top} label="b" dx={-11} dash="5 3" />
      <Segment p={p} from={center} to={[0, 0]} label="c" dy={12} />
      <Segment p={p} from={[0, 0]} to={top} label="a" dx={10} dy={-4} />
      <Segment p={p} from={[0, 0]} to={[0, -semiLatus]} label="p" dx={10} dash="5 3" />
      <line x1={f1(p.sx(-Q))} x2={f1(p.sx(-Q))} y1={f1(p.sy(0))} y2={f1(p.sy(yDim))} stroke={C.border} strokeDasharray="3 3" />
      <line x1={f1(p.sx(q))} x2={f1(p.sx(q))} y1={f1(p.sy(0))} y2={f1(p.sy(yDim))} stroke={C.border} strokeDasharray="3 3" />
      <line x1={f1(p.sx(0))} x2={f1(p.sx(0))} y1={f1(p.sy(-semiLatus))} y2={f1(p.sy(yDim))} stroke={C.border} strokeDasharray="3 3" />
      <Dimension p={p} x0={-Q} x1={0} y={yDim} label={<tspan fontStyle="italic">Q</tspan>} />
      <Dimension p={p} x0={0} x1={q} y={yDim} label={<tspan fontStyle="italic">q</tspan>} />
      <circle cx={f1(p.sx(center[0]))} cy={f1(p.sy(0))} r={2.5} fill={C.ink} />
      <Text x={p.sx(center[0]) - 6} y={p.sy(0) + 15} anchor="end" size={12}>
        {tx.center}
      </Text>
      <Dot p={p} at={[-2 * c, 0]} color={C.ink} r={4} hollow />
      <Text x={p.sx(-2 * c)} y={p.sy(0) - 11} anchor="middle" size={13}>
        F′
      </Text>
      <Star p={p} r={6.5} />
      <Text x={p.sx(0) + 9} y={p.sy(0) - 10} size={13}>
        F
      </Text>
    </Svg>
  );
}

// --- Lesson 3 ---------------------------------------------------------------------------------------------

/** The thin triangle swept in a time dt: sides r and v dt, area half their cross product. */
function Sweep({ locale }: FigureProps) {
  const tx = TEXT[locale].sweep;
  const p = square(300, { l: 8, r: 8, t: 8, b: 8 }, [-0.35, 3.45], [-0.4, 2.45]);
  const { r, v } = SWEEP;
  const len = Math.hypot(...r);
  const inward: Vec = [-r[0] / len, -r[1] / len];
  const path = Array.from({ length: 41 }, (_, i) => {
    const s = -0.9 + (2.25 * i) / 40;
    return [r[0] + s * v[0] + 0.14 * s * s * inward[0], r[1] + s * v[1] + 0.14 * s * s * inward[1]] as Vec;
  });
  const tip: Vec = [r[0] + v[0], r[1] + v[1]];
  const triangle = screen(p, [[0, 0], r, tip]);
  const mid = [(triangle[0]![0] + triangle[1]![0] + triangle[2]![0]) / 3, (triangle[0]![1] + triangle[1]![1] + triangle[2]![1]) / 3] as const;
  return (
    <Svg w={p.w} h={p.h} label={tx.label} className="mx-auto max-w-sm">
      <path d={`${polyline(triangle)}Z`} fill={C.blue} fillOpacity={0.2} stroke="none" />
      <Path p={p} points={path} color={C.blue} width={2.25} />
      <line x1={f1(p.sx(0))} y1={f1(p.sy(0))} x2={f1(p.sx(tip[0]))} y2={f1(p.sy(tip[1]))} stroke={C.muted} strokeWidth={1} strokeDasharray="4 3" />
      <Arrow from={[p.sx(0), p.sy(0)]} to={[p.sx(r[0]), p.sy(r[1])]} color={C.ink} width={2} head={8} />
      <Arrow from={[p.sx(r[0]), p.sy(r[1])]} to={[p.sx(tip[0]), p.sy(tip[1])]} color={C.ink} width={2} head={8} />
      <Dot p={p} at={r} r={5} />
      <Star p={p} />
      <Text x={p.sx(r[0] / 2) + 6} y={p.sy(r[1] / 2) + 14} italic size={14}>
        r
      </Text>
      <Text x={p.sx(r[0] + v[0] / 2) + 10} y={p.sy(r[1] + v[1] / 2)} size={14} baseline="middle">
        <tspan fontStyle="italic">v</tspan> d<tspan fontStyle="italic">t</tspan>
      </Text>
      <Text x={mid[0] + 6} y={mid[1]} anchor="middle" baseline="middle" size={14}>
        d<tspan fontStyle="italic">A</tspan>
      </Text>
      <Text x={p.sx(0)} y={p.sy(0) + 19} anchor="middle" size={12.5}>
        {tx.star}
      </Text>
    </Svg>
  );
}

// --- Lesson 4 ---------------------------------------------------------------------------------------------

/** The six planets Kepler knew on log–log axes: every one on the line T = a^(3/2). */
function ThirdLaw({ locale }: FigureProps) {
  const tx = TEXT[locale].thirdLaw;
  const n = num(locale);
  const lg = Math.log10;
  const p = plot(360, 250, { l: 44, r: 14, t: 22, b: 36 }, [lg(0.3), lg(12)], [lg(0.15), lg(45)]);
  const fmt = (v: number) => tick(locale)(Number((10 ** v).toPrecision(2)));
  return (
    <div>
      <Svg w={p.w} h={p.h} label={tx.label}>
        <Axes p={p} xs={[0.5, 1, 2, 5, 10].map(lg)} ys={[0.3, 1, 3, 10, 30].map(lg)} xLabel={tx.a} yLabel={tx.T} fmtX={fmt} fmtY={fmt} zero={false} />
        <path d={p.line([lg(0.3), lg(12)].map((x) => [x, 1.5 * x] as const))} fill="none" stroke={C.ink} strokeWidth={1.75} />
        <Text x={p.sx(lg(2.6))} y={p.sy(1.5 * lg(2.6)) - 14} anchor="end" size={13}>
          {tx.line}
        </Text>
        {KEPLER_PLANETS.map((pl, k) => {
          const x = p.sx(lg(pl.a));
          const y = p.sy(lg(pl.T));
          const left = k === KEPLER_PLANETS.length - 1;
          return (
            <g key={pl.a}>
              <circle cx={f1(x)} cy={f1(y)} r={5} fill={C.blue} stroke={C.surface} strokeWidth={2} />
              <Text x={x + (left ? -10 : 10)} y={y + 13} anchor={left ? "end" : "start"} size={12.5}>
                {pl.name[locale]}
              </Text>
            </g>
          );
        })}
      </Svg>
      <DataTable head={tx.head} rows={KEPLER_PLANETS.map((pl) => [pl.name[locale], n(pl.a, 3), n(pl.T, 4), n(pl.a ** 1.5, 4)])} />
    </div>
  );
}

/** The effective potential of the preset's angular momentum, with the energies of the four kinds of orbit. */
function Potential({ locale }: FigureProps) {
  const tx = TEXT[locale].potential;
  const n = num(locale);
  const p = plot(360, 260, { l: 40, r: 12, t: 22, b: 34 }, [0.3, 6], [-16, 12]);
  const curve = Array.from({ length: 241 }, (_, i) => {
    const r = 0.36 + ((6 - 0.36) * i) / 240;
    return [r, potentialAt(r)] as const;
  });
  const bottom = wellBottom();
  const E = potentialEnergies();
  const [q, Q] = turningPoints(E.ellipse) as [number, number];
  const open = [
    { E: E.parabola, label: tx.parabola, from: turningPoints(E.parabola)[0]! },
    {
      E: E.hyperbola,
      label: tx.hyperbola,
      from: turningPoints(E.hyperbola)[0]!,
    },
  ];
  return (
    <div>
      <Svg w={p.w} h={p.h} label={tx.label(n(bottom.U, 2), n(E.ellipse, 2), n(q, 0), n(Q, 3))}>
        <Clip id="orbit-potential-clip" p={p} />
        <Axes p={p} xs={[1, 2, 3, 4, 5, 6]} ys={[-15, -10, -5, 0, 5, 10]} xLabel={tx.r} yLabel={tx.U} fmtX={tick(locale)} fmtY={tick(locale)} />
        <path d={p.line(curve)} fill="none" stroke={C.ink} strokeWidth={2.25} clipPath="url(#orbit-potential-clip)" />
        <line x1={f1(p.sx(q))} x2={f1(p.sx(Q))} y1={f1(p.sy(E.ellipse))} y2={f1(p.sy(E.ellipse))} stroke={C.blue} strokeWidth={2} strokeDasharray="6 4" />
        <Dot p={p} at={[q, E.ellipse]} r={3.5} />
        <Dot p={p} at={[Q, E.ellipse]} r={3.5} />
        <Text x={p.sx(q) - 6} y={p.sy(E.ellipse) + 14} anchor="end" italic size={13}>
          q
        </Text>
        <Text x={p.sx(Q) + 6} y={p.sy(E.ellipse) + 14} italic size={13}>
          Q
        </Text>
        <Text x={p.sx((q + Q) / 2)} y={p.sy(E.ellipse) - 9} anchor="middle" size={13}>
          {tx.ellipse}
        </Text>
        <Dot p={p} at={[bottom.r, bottom.U]} r={4.5} />
        <Text x={p.sx(bottom.r)} y={p.sy(bottom.U) + 17} anchor="middle" size={13}>
          {tx.circle}
        </Text>
        {open.map((o) => (
          <g key={o.label}>
            <line x1={f1(p.sx(o.from))} x2={f1(p.sx(6))} y1={f1(p.sy(o.E))} y2={f1(p.sy(o.E))} stroke={C.blue} strokeWidth={2} strokeDasharray="6 4" />
            <Dot p={p} at={[o.from, o.E]} r={3.5} />
            <Text x={p.sx(5.9)} y={p.sy(o.E) - 9} anchor="end" size={13}>
              {o.label}
            </Text>
          </g>
        ))}
      </Svg>
      <Legend
        items={[
          { label: tx.curve, color: C.ink },
          { label: tx.energy, color: C.blue, dash: "6 4" },
        ]}
      />
    </div>
  );
}

// --- The cover --------------------------------------------------------------------------------------------

/** A comet's ellipse through the inner planets' orbits, with the twelve sectors it sweeps in twelve equal times. */
export function OrbitCoverDrawing({ label }: { label: string }) {
  const W = 360;
  const p = square(W, { l: 6, r: 6, t: 6, b: 6 }, [-5.8, 1.75], [-1.62, 1.62]);
  const { orbit, points, steps } = cometCover();
  const T = orbit.period;
  return (
    <svg viewBox={`0 0 ${W} ${p.h}`} role="img" aria-label={label} className="block h-auto w-full">
      {INNER.map((pl) => (
        <circle key={pl.r} cx={f1(p.sx(0))} cy={f1(p.sy(0))} r={f1(p.sx(pl.r) - p.sx(0))} fill="none" stroke={C.muted} strokeWidth={1} />
      ))}
      {steps.slice(0, 12).map((_, k) => {
        const arc = cometArc((k * T) / 12, ((k + 1) * T) / 12);
        return <path key={k} d={`${polyline(screen(p, [[0, 0], ...arc]))}Z`} fill={C.blue} fillOpacity={k % 2 ? 0.14 : 0.3} stroke="none" />;
      })}
      <Path p={p} points={points} color={C.blue} width={2.25} />
      {steps.slice(0, 12).map((s, k) => (
        <circle key={k} cx={f1(p.sx(s[0]))} cy={f1(p.sy(s[1]))} r={2.25} fill={C.blue} />
      ))}
      <Star p={p} r={6} />
    </svg>
  );
}

export const ORBIT_FIGURES = {
  "orbit-cannon": Cannon,
  "orbit-planets": Planets,
  "orbit-family": Family,
  "orbit-ellipse": Ellipse,
  "orbit-sweep": Sweep,
  "orbit-third-law": ThirdLaw,
  "orbit-potential": Potential,
} satisfies Record<string, (props: FigureProps) => ReactNode>;
