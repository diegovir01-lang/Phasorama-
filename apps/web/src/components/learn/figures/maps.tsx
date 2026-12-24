import type { ReactNode } from "react";
import type { Locale } from "@/lib/learn/model";
import { Arrow, Axes, C, Comparison, f1, Legend, plot, type Plot, polyline, type FigureProps, Svg, Text, tick } from "./kit";
import {
  apply,
  AREA,
  areaPieces,
  columns,
  COLUMNS,
  COLUMNS_V,
  COVER,
  eigen,
  ellipse,
  FLAG,
  type Mat,
  MIRROR,
  mul,
  QUIZ,
  semiAxes,
  SHEAR,
  square,
  SYMMETRIC,
  TURN,
  TURNED,
  type Vec,
} from "./maps-data";

/**
 * The matrix unit's figures (ADR-033). Colors keep the meaning they have in the unit's simulation: blue, the image
 * of e₁, the first column; orange, the image of e₂, the second column; magenta, the image of the unit circle. Ink
 * draws the followed vector and the image of the unit square; gray, the moving grid, and dashed gray the
 * eigen-directions. Every arrow is also named at its tip, so no identity rests on color alone.
 */

const num = (locale: Locale) => (v: number) => {
  const a = Math.abs(v);
  const s = Number.isInteger(Math.round(a * 1e9) / 1e9) ? `${Math.round(a)}` : a.toFixed(1).replace(".", locale === "es" ? "," : ".");
  return v < -1e-9 ? `−${s}` : s;
};
const point = (locale: Locale) => ([x, y]: Vec) => `(${num(locale)(x)}${locale === "es" ? ";" : ","} ${num(locale)(y)})`;

const TEXT = {
  en: {
    columns: {
      label:
        "The map with columns (2, 1) and (−1, 1). Gray lines show where the square grid goes: a grid of identical slanted parallelograms, with the unit square's image shaded. A blue arrow from the origin ends at (2, 1), the image of e₁; an orange arrow ends at (−1, 1), the image of e₂. A black arrow ends at (3, 3), the image of v = (2, 1). Thin dashed arrows show how to reach it: two blue steps, to (4, 2), and one orange step back to (3, 3).",
    },
    area: {
      label:
        "A rectangle 4 wide and 3 tall, with corners at the origin and (4, 3). Inside it, a shaded parallelogram with corners at the origin, (3, 1), (4, 3) and (1, 2), on a blue arrow to (3, 1) and an orange arrow to (1, 2). The rest of the rectangle is shaded in gray: four right triangles along its sides, two with legs 3 and 1 and two with legs 1 and 2, and two small squares 1 by 1 at the bottom right and the top left. The bottom edge is marked a = 3 and b = 1, the left edge d = 2 and c = 1.",
      area: "ad − bc = 5",
    },
    orientation: {
      kept: "det > 0: orientation kept",
      flipped: "det = −1: orientation reversed",
      keptText: "From Ae₁ to Ae₂ the short way is still counterclockwise.",
      flippedText: "The mirror in y = x: from Ae₁ to Ae₂ the short way is now clockwise.",
      keptLabel:
        "A flag drawn dashed in the unit square, a pole up the left side with a pennant pointing right, and its image under a map that turns it a little counterclockwise and enlarges it, drawn solid. The blue arrow Ae₁ points right and slightly up, the orange arrow Ae₂ up and slightly left, and a curved arrow turns counterclockwise from the first to the second. The flag still points the same way around.",
      flippedLabel:
        "The same flag, dashed, and its image under the mirror in the line y = x, drawn solid: the pole now lies along the bottom and the pennant points up. The blue arrow Ae₁ points straight up and the orange arrow Ae₂ straight right, and a curved arrow turns clockwise from the first to the second. The flag is flipped over.",
    },
    ellipse: {
      label:
        "The unit circle, dashed, and its image under the map with rows (2, 1) and (1, 2): a magenta ellipse tilted at 45°, its long axis along the line y = x and its short axis along y = −x. Two ink segments from the origin mark the semi-axes: σ₁ = 3 along y = x and σ₂ = 1 along y = −x.",
      circle: "unit circle",
      image: "its image",
      long: "σ₁ = 3",
      short: "σ₂ = 1",
    },
    eigen: {
      label:
        "The map with rows (2, 1) and (1, 2), with its eigen-directions dashed: the lines y = x, marked λ₁ = 3, and y = −x, marked λ₂ = 1. Hollow circles mark where four vectors start: (1, 1), (1, −1), (1, 0) and (0, 1); arrows from the origin show where each one goes. (1, 1) slides out along its line to (3, 3), and (1, −1) stays where it is. (1, 0) goes to (2, 1), in blue, and (0, 1) to (1, 2), in orange: both turn toward the line y = x.",
      lines: "eigen-directions",
      starts: "where a vector starts",
    },
    composition: {
      rs: "RS: shear, then quarter turn",
      sr: "SR: quarter turn, then shear",
      rsText: "e₁ goes to (0, 1) and e₂ to (−1, 1).",
      srText: "e₁ goes to (1, 1) and e₂ to (−1, 0).",
      rsLabel:
        "The unit square, dashed, and its image under RS, shaded: a parallelogram with corners at the origin, (0, 1), (−1, 2) and (−1, 1), standing on its side. The blue arrow ends at (0, 1) and the orange one at (−1, 1).",
      srLabel:
        "The unit square, dashed, and its image under SR, shaded: a parallelogram with corners at the origin, (1, 1), (0, 1) and (−1, 0). The blue arrow ends at (1, 1) and the orange one at (−1, 0).",
    },
    quiz: {
      label:
        "Axes from −1 to 3 across and 0 to 3 up, with a grid of whole numbers. The unit square is dashed. Its image is a shaded parallelogram on two arrows from the origin: a blue arrow, labeled Ae₁, ending three to the right and one up, and an orange arrow, labeled Ae₂, ending one to the left and two up.",
    },
  },
  es: {
    columns: {
      label:
        "La transformación de columnas (2; 1) y (−1; 1). Líneas grises muestran a dónde va la cuadrícula cuadrada: una cuadrícula de paralelogramos inclinados idénticos, con la imagen del cuadrado unidad sombreada. Una flecha azul desde el origen termina en (2; 1), la imagen de e₁; una flecha naranja termina en (−1; 1), la imagen de e₂. Una flecha negra termina en (3; 3), la imagen de v = (2; 1). Flechas finas a trazos muestran cómo llegar: dos pasos azules, hasta (4; 2), y un paso naranja de vuelta a (3; 3).",
    },
    area: {
      label:
        "Un rectángulo de ancho 4 y altura 3, con vértices en el origen y en (4; 3). Dentro, un paralelogramo sombreado con vértices en el origen, (3; 1), (4; 3) y (1; 2), sobre una flecha azul a (3; 1) y una flecha naranja a (1; 2). El resto del rectángulo está sombreado en gris: cuatro triángulos rectángulos junto a sus lados, dos de catetos 3 y 1 y dos de catetos 1 y 2, y dos cuadrados pequeños de 1 por 1 abajo a la derecha y arriba a la izquierda. El lado inferior está marcado a = 3 y b = 1, el izquierdo d = 2 y c = 1.",
      area: "ad − bc = 5",
    },
    orientation: {
      kept: "det > 0: orientación conservada",
      flipped: "det = −1: orientación invertida",
      keptText: "De Ae₁ a Ae₂ por el camino corto sigue siendo antihorario.",
      flippedText: "El espejo en y = x: de Ae₁ a Ae₂ por el camino corto ahora es horario.",
      keptLabel:
        "Una bandera dibujada a trazos en el cuadrado unidad, un mástil por el lado izquierdo con un banderín hacia la derecha, y su imagen por una transformación que la gira un poco en sentido antihorario y la agranda, dibujada con trazo continuo. La flecha azul Ae₁ apunta a la derecha y un poco hacia arriba, la naranja Ae₂ hacia arriba y un poco a la izquierda, y una flecha curva gira en sentido antihorario de la primera a la segunda. La bandera conserva su sentido.",
      flippedLabel:
        "La misma bandera, a trazos, y su imagen por el espejo en la recta y = x, con trazo continuo: el mástil queda abajo, acostado, y el banderín apunta hacia arriba. La flecha azul Ae₁ apunta hacia arriba y la naranja Ae₂ hacia la derecha, y una flecha curva gira en sentido horario de la primera a la segunda. La bandera queda dada vuelta.",
    },
    ellipse: {
      label:
        "El círculo unidad, a trazos, y su imagen por la transformación de filas (2; 1) y (1; 2): una elipse magenta inclinada 45°, con el eje mayor sobre la recta y = x y el menor sobre y = −x. Dos segmentos en tinta desde el origen marcan los semiejes: σ₁ = 3 sobre y = x y σ₂ = 1 sobre y = −x.",
      circle: "círculo unidad",
      image: "su imagen",
      long: "σ₁ = 3",
      short: "σ₂ = 1",
    },
    eigen: {
      label:
        "La transformación de filas (2; 1) y (1; 2), con sus direcciones propias a trazos: las rectas y = x, marcada λ₁ = 3, e y = −x, marcada λ₂ = 1. Círculos huecos marcan dónde empiezan cuatro vectores: (1; 1), (1; −1), (1; 0) y (0; 1); flechas desde el origen muestran a dónde va cada uno. (1; 1) se desliza por su recta hasta (3; 3), y (1; −1) se queda donde está. (1; 0) va a (2; 1), en azul, y (0; 1) a (1; 2), en naranja: los dos giran hacia la recta y = x.",
      lines: "direcciones propias",
      starts: "dónde empieza un vector",
    },
    composition: {
      rs: "RS: cizalla, después cuarto de vuelta",
      sr: "SR: cuarto de vuelta, después cizalla",
      rsText: "e₁ va a (0; 1) y e₂ a (−1; 1).",
      srText: "e₁ va a (1; 1) y e₂ a (−1; 0).",
      rsLabel:
        "El cuadrado unidad, a trazos, y su imagen por RS, sombreada: un paralelogramo con vértices en el origen, (0; 1), (−1; 2) y (−1; 1), parado sobre un costado. La flecha azul termina en (0; 1) y la naranja en (−1; 1).",
      srLabel:
        "El cuadrado unidad, a trazos, y su imagen por SR, sombreada: un paralelogramo con vértices en el origen, (1; 1), (0; 1) y (−1; 0). La flecha azul termina en (1; 1) y la naranja en (−1; 0).",
    },
    quiz: {
      label:
        "Ejes de −1 a 3 en horizontal y de 0 a 3 en vertical, con una cuadrícula de números enteros. El cuadrado unidad está a trazos. Su imagen es un paralelogramo sombreado sobre dos flechas desde el origen: una flecha azul, marcada Ae₁, que termina tres a la derecha y una arriba, y una flecha naranja, marcada Ae₂, que termina una a la izquierda y dos arriba.",
    },
  },
} as const;

const EIGEN_DASH = "6 5";

/** A plot with the same scale on both axes: `unit` SVG units per unit of the plane. */
function view(x: readonly [number, number], y: readonly [number, number], unit: number, m = { l: 10, r: 10, t: 10, b: 10 }): Plot {
  return plot(m.l + m.r + unit * (x[1] - x[0]), m.t + m.b + unit * (y[1] - y[0]), m, x, y);
}
const on = (p: Plot) => ([x, y]: Vec) => [p.sx(x), p.sy(y)] as const;
const shape = (p: Plot, points: readonly Vec[]) => `${polyline(points.map(on(p)))}Z`;

/** The part of the segment from `a` to `b` inside the plot's window (Liang–Barsky), or null. */
function clipped(p: Plot, a: Vec, b: Vec): readonly [Vec, Vec] | null {
  const d = [b[0] - a[0], b[1] - a[1]] as const;
  let t0 = 0;
  let t1 = 1;
  const edges = [
    [-d[0], a[0] - p.x[0]],
    [d[0], p.x[1] - a[0]],
    [-d[1], a[1] - p.y[0]],
    [d[1], p.y[1] - a[1]],
  ] as const;
  for (const [q, r] of edges) {
    if (q === 0) {
      if (r < 0) return null;
      continue;
    }
    const t = r / q;
    if (q < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
    if (t0 > t1) return null;
  }
  return [
    [a[0] + t0 * d[0], a[1] + t0 * d[1]],
    [a[0] + t1 * d[0], a[1] + t1 * d[1]],
  ];
}

/** A line segment in plane coordinates, cut to the window. */
function Segment({ p, a, b, ...style }: { p: Plot; a: Vec; b: Vec; stroke: string; strokeWidth: number; strokeOpacity?: number; strokeDasharray?: string }) {
  const c = clipped(p, a, b);
  if (!c) return null;
  const [x1, y1] = on(p)(c[0]);
  const [x2, y2] = on(p)(c[1]);
  return <line x1={f1(x1)} y1={f1(y1)} x2={f1(x2)} y2={f1(y2)} {...style} />;
}

/** The axes through the origin, as in the simulation: no ticks, just the two lines. */
function Cross({ p }: { p: Plot }) {
  return (
    <g stroke={C.border} strokeWidth={1.5}>
      <line x1={p.m.l} x2={f1(p.w - p.m.r)} y1={f1(p.sy(0))} y2={f1(p.sy(0))} />
      <line x1={f1(p.sx(0))} x2={f1(p.sx(0))} y1={p.m.t} y2={f1(p.h - p.m.b)} />
    </g>
  );
}

/** Where the square grid goes: the lines x = k and y = k, mapped, with the images of the axes darker. */
function ImageGrid({ p, m, k = 8 }: { p: Plot; m: Mat; k?: number }) {
  const [c1, c2] = columns(m);
  const far = 40;
  const lines: { from: Vec; to: Vec; axis: boolean }[] = [];
  for (let i = -k; i <= k; i++) {
    lines.push({ from: [i * c2[0] - far * c1[0], i * c2[1] - far * c1[1]], to: [i * c2[0] + far * c1[0], i * c2[1] + far * c1[1]], axis: i === 0 });
    lines.push({ from: [i * c1[0] - far * c2[0], i * c1[1] - far * c2[1]], to: [i * c1[0] + far * c2[0], i * c1[1] + far * c2[1]], axis: i === 0 });
  }
  return (
    <g>
      {lines.map((l, i) => (
        <Segment key={i} p={p} a={l.from} b={l.to} stroke={C.muted} strokeOpacity={l.axis ? 0.8 : 0.3} strokeWidth={l.axis ? 1.5 : 1} />
      ))}
    </g>
  );
}

/** A line through the origin along `v`, dashed: an eigen-direction. */
function EigenLine({ p, v }: { p: Plot; v: Vec }) {
  return <Segment p={p} a={[-40 * v[0], -40 * v[1]]} b={[40 * v[0], 40 * v[1]]} stroke={C.muted} strokeWidth={1.5} strokeDasharray={EIGEN_DASH} />;
}

/** An arrow from the origin (or `from`) to `to`, in plane coordinates. */
function Vector({ p, to, from = [0, 0], color, width = 2.5, dashed = false }: { p: Plot; to: Vec; from?: Vec; color: string; width?: number; dashed?: boolean }) {
  return <Arrow from={on(p)(from)} to={on(p)(to)} color={color} width={width} dashed={dashed} />;
}

/** A label just past the tip of a vector from the origin, placed by the vector's direction. */
function TipLabel({ p, at, children, color = C.ink, gap = 12, size = 13.5 }: { p: Plot; at: Vec; children: ReactNode; color?: string; gap?: number; size?: number }) {
  const n = Math.hypot(at[0], at[1]) || 1;
  const [x, y] = on(p)(at);
  const ux = at[0] / n;
  const uy = -at[1] / n;
  const anchor = ux > 0.35 ? "start" : ux < -0.35 ? "end" : "middle";
  return (
    <Text x={x + gap * ux} y={y + gap * uy + (uy > 0.35 ? 10 : uy < -0.35 ? -2 : 4)} anchor={anchor} color={color} size={size}>
      {children}
    </Text>
  );
}

/** The turn from one vector's direction to another's, the short way, as a curved arrow. */
function Turn({ p, from, to, r }: { p: Plot; from: Vec; to: Vec; r: number }) {
  const a0 = Math.atan2(from[1], from[0]);
  let da = Math.atan2(to[1], to[0]) - a0;
  if (da > Math.PI) da -= 2 * Math.PI;
  if (da < -Math.PI) da += 2 * Math.PI;
  const pts = Array.from({ length: 25 }, (_, k) => on(p)([r * Math.cos(a0 + (da * k) / 24), r * Math.sin(a0 + (da * k) / 24)]));
  return (
    <g>
      <path d={polyline(pts.slice(0, -2))} fill="none" stroke={C.ink} strokeWidth={1.75} />
      <Arrow from={pts[pts.length - 4]!} to={pts[pts.length - 1]!} color={C.ink} width={1.75} head={8} />
    </g>
  );
}

function Columns({ locale }: FigureProps) {
  const tx = TEXT[locale].columns;
  const pp = point(locale);
  const p = view([-2.2, 4.6], [-1.2, 4.2], 50);
  const [c1, c2] = columns(COLUMNS);
  const av = apply(COLUMNS, COLUMNS_V);
  const twice: Vec = [2 * c1[0], 2 * c1[1]];
  const [sx, sy] = on(p)(twice);
  return (
    <Svg w={p.w} h={p.h} label={tx.label}>
      <Cross p={p} />
      <ImageGrid p={p} m={COLUMNS} />
      <path d={shape(p, square(COLUMNS))} fill={C.ink} fillOpacity={0.1} stroke={C.ink} strokeWidth={1.25} />
      <Vector p={p} from={c1} to={twice} color={C.blue} width={1.75} dashed />
      <Vector p={p} from={twice} to={av} color={C.orange} width={1.75} dashed />
      <circle cx={f1(sx)} cy={f1(sy)} r={3} fill={C.surface} stroke={C.muted} strokeWidth={1.5} />
      <Vector p={p} to={c1} color={C.blue} />
      <Vector p={p} to={c2} color={C.orange} />
      <Vector p={p} to={av} color={C.ink} width={3} />
      <Text x={p.sx(c1[0]) + 4} y={p.sy(c1[1]) + 20} color={C.blue}>
        {`Ae₁ = ${pp(c1)}`}
      </Text>
      <Text x={p.sx(c2[0])} y={p.sy(c2[1]) - 12} anchor="middle" color={C.orangeText}>
        {`Ae₂ = ${pp(c2)}`}
      </Text>
      <TipLabel p={p} at={av}>{`Av = ${pp(av)}`}</TipLabel>
    </Svg>
  );
}

function Area({ locale }: FigureProps) {
  const tx = TEXT[locale].area;
  const p = view([-1.2, 4.4], [-0.75, 3.35], 60);
  const pieces = areaPieces(AREA);
  const [a, b, c, d] = AREA;
  const [c1, c2] = columns(AREA);
  const [rw, rh] = pieces.rectangle;
  const below = p.sy(0) + 20;
  const left = p.sx(0) - 8;
  return (
    <Svg w={p.w} h={p.h} label={tx.label}>
      {pieces.triangles.map((t, i) => (
        <path key={`t${i}`} d={shape(p, t)} fill={C.muted} fillOpacity={0.16} stroke={C.muted} strokeOpacity={0.6} strokeWidth={1} />
      ))}
      {pieces.rectangles.map((r, i) => (
        <path key={`r${i}`} d={shape(p, r)} fill={C.muted} fillOpacity={0.34} stroke={C.muted} strokeOpacity={0.6} strokeWidth={1} />
      ))}
      <path d={shape(p, [[0, 0], [rw, 0], [rw, rh], [0, rh]])} fill="none" stroke={C.ink} strokeWidth={1.5} />
      <path d={shape(p, square(AREA))} fill={C.surface} stroke={C.ink} strokeWidth={1.75} />
      <Vector p={p} to={c1} color={C.blue} />
      <Vector p={p} to={c2} color={C.orange} />
      <Text x={p.sx((c1[0] + c2[0]) / 2)} y={p.sy((c1[1] + c2[1]) / 2) + 5} anchor="middle" weight="bold">
        {tx.area}
      </Text>
      <g>
        {[
          [a / 2, `a = ${a}`],
          [a + b / 2, `b = ${b}`],
        ].map(([x, s]) => (
          <Text key={String(s)} x={p.sx(Number(x))} y={below} anchor="middle" size={13}>
            {s}
          </Text>
        ))}
        {[
          [d / 2, `d = ${d}`],
          [d + c / 2, `c = ${c}`],
        ].map(([y, s]) => (
          <Text key={String(s)} x={left} y={p.sy(Number(y)) + 5} anchor="end" size={13}>
            {s}
          </Text>
        ))}
      </g>
      <g stroke={C.ink} strokeWidth={1.25}>
        {[0, a, a + b].map((x) => (
          <line key={`bx${x}`} x1={f1(p.sx(x))} x2={f1(p.sx(x))} y1={f1(p.sy(0) + 3)} y2={f1(p.sy(0) + 8)} />
        ))}
        {[0, d, d + c].map((y) => (
          <line key={`ly${y}`} x1={f1(p.sx(0) - 3)} x2={f1(p.sx(0) - 8)} y1={f1(p.sy(y))} y2={f1(p.sy(y))} />
        ))}
      </g>
    </Svg>
  );
}

function FlagPanel({ p, m, label }: { p: Plot; m: Mat; label: string }) {
  const [c1, c2] = columns(m);
  const pole = FLAG.pole.map((v) => apply(m, v));
  const pennant = FLAG.pennant.map((v) => apply(m, v));
  return (
    <Svg w={p.w} h={p.h} label={label} className="mx-auto max-w-xs">
      <Cross p={p} />
      <path d={shape(p, square([1, 0, 0, 1]))} fill="none" stroke={C.muted} strokeWidth={1} strokeDasharray="4 3" />
      <path d={polyline(FLAG.pole.map(on(p)))} stroke={C.muted} strokeWidth={1.5} strokeDasharray="4 3" fill="none" />
      <path d={shape(p, FLAG.pennant)} fill="none" stroke={C.muted} strokeWidth={1.5} strokeDasharray="4 3" />
      <path d={shape(p, square(m))} fill={C.ink} fillOpacity={0.07} stroke={C.ink} strokeOpacity={0.5} strokeWidth={1} />
      <path d={polyline(pole.map(on(p)))} stroke={C.ink} strokeWidth={2.5} fill="none" />
      <path d={shape(p, pennant)} fill={C.ink} fillOpacity={0.55} stroke={C.ink} strokeWidth={1.5} />
      <Vector p={p} to={c1} color={C.blue} />
      <Vector p={p} to={c2} color={C.orange} />
      <Turn p={p} from={c1} to={c2} r={0.42} />
      <TipLabel p={p} at={c1} color={C.blue}>
        Ae₁
      </TipLabel>
      <TipLabel p={p} at={c2} color={C.orangeText}>
        Ae₂
      </TipLabel>
    </Svg>
  );
}

function Orientation({ locale }: FigureProps) {
  const tx = TEXT[locale].orientation;
  const p = view([-0.9, 1.5], [-0.35, 1.55], 92);
  return (
    <Comparison
      items={[
        { title: tx.kept, svg: <FlagPanel p={p} m={TURNED} label={tx.keptLabel} />, text: tx.keptText },
        { title: tx.flipped, svg: <FlagPanel p={p} m={MIRROR} label={tx.flippedLabel} />, text: tx.flippedText },
      ]}
    />
  );
}

function Ellipse({ locale }: FigureProps) {
  const tx = TEXT[locale].ellipse;
  const p = view([-3.6, 3.6], [-2.6, 2.6], 47);
  const [s1, s2] = semiAxes(SYMMETRIC);
  const [e1, e2] = eigen(SYMMETRIC);
  const long: Vec = [s1 * e1!.vector[0], s1 * e1!.vector[1]];
  const short: Vec = [s2 * e2!.vector[0], s2 * e2!.vector[1]];
  return (
    <div>
      <Svg w={p.w} h={p.h} label={tx.label}>
        <Cross p={p} />
        <EigenLine p={p} v={e1!.vector} />
        <EigenLine p={p} v={e2!.vector} />
        <path d={shape(p, ellipse([1, 0, 0, 1]))} fill="none" stroke={C.ink} strokeWidth={1.5} strokeDasharray="4 3" />
        <path d={shape(p, ellipse(SYMMETRIC))} fill={C.magenta} fillOpacity={0.08} stroke={C.magenta} strokeWidth={2.5} />
        <g stroke={C.ink} strokeWidth={2.25}>
          {[long, short].map((v, i) => {
            const [x, y] = on(p)(v);
            return <line key={i} x1={f1(p.sx(0))} y1={f1(p.sy(0))} x2={f1(x)} y2={f1(y)} />;
          })}
        </g>
        <Text x={p.sx(long[0] / 2) - 8} y={p.sy(long[1] / 2) - 6} anchor="end" weight="bold">
          {tx.long}
        </Text>
        <Text x={p.sx(short[0]) + 8} y={p.sy(short[1]) + 14} anchor="start" weight="bold">
          {tx.short}
        </Text>
      </Svg>
      <Legend
        items={[
          { label: tx.circle, color: C.ink, dash: "4 3" },
          { label: tx.image, color: C.magenta },
        ]}
      />
    </div>
  );
}

function Eigen({ locale }: FigureProps) {
  const tx = TEXT[locale].eigen;
  const pp = point(locale);
  const p = view([-1.9, 3.9], [-1.5, 3.6], 56);
  const [l1, l2] = eigen(SYMMETRIC);
  const starts: { v: Vec; color: string; name?: string }[] = [
    { v: [1, 1], color: C.ink },
    { v: [1, -1], color: C.ink },
    { v: [1, 0], color: C.blue, name: "Ae₁" },
    { v: [0, 1], color: C.orange, name: "Ae₂" },
  ];
  const s = on(p);
  // Each eigenvalue is named on the far side of the origin from the vectors, where its line is free.
  const lineAt = (v: Vec, r: number) => s([r * v[0], r * v[1]]);
  const [t1x, t1y] = lineAt(l1!.vector, -1.55);
  const [t2x, t2y] = lineAt(l2!.vector, -1.75);
  return (
    <div>
      <Svg w={p.w} h={p.h} label={tx.label}>
        <Cross p={p} />
        <EigenLine p={p} v={l1!.vector} />
        <EigenLine p={p} v={l2!.vector} />
        <Text x={t1x + 10} y={t1y + 6} anchor="start" color={C.muted} size={13}>
          {`λ₁ = ${num(locale)(l1!.value)}`}
        </Text>
        <Text x={t2x + 10} y={t2y - 2} anchor="start" color={C.muted} size={13}>
          {`λ₂ = ${num(locale)(l2!.value)}`}
        </Text>
        {starts.map(({ v }, i) => {
          const [x0, y0] = s(v);
          const [x1, y1] = s(apply(SYMMETRIC, v));
          return <line key={i} x1={f1(x0)} y1={f1(y0)} x2={f1(x1)} y2={f1(y1)} stroke={C.muted} strokeWidth={1.25} strokeDasharray="2 3" />;
        })}
        {starts.map(({ v, color }, i) => (
          <Vector key={i} p={p} to={apply(SYMMETRIC, v)} color={color} width={i === 0 ? 3 : 2.5} />
        ))}
        {starts.map(({ v }, i) => {
          const [x, y] = s(v);
          return <circle key={i} cx={f1(x)} cy={f1(y)} r={4.5} fill={C.surface} stroke={C.ink} strokeWidth={1.75} />;
        })}
        {starts.map(({ v, color, name }, i) => {
          const end = apply(SYMMETRIC, v);
          const text = name ? `${name} = ${pp(end)}` : pp(end);
          return (
            <TipLabel key={i} p={p} at={end} color={color === C.orange ? C.orangeText : color} gap={i === 1 ? 14 : 12}>
              {text}
            </TipLabel>
          );
        })}
      </Svg>
      <Legend
        items={[
          { label: tx.lines, color: C.muted, dash: EIGEN_DASH },
          { label: tx.starts, color: C.ink, dash: "2 3" },
        ]}
      />
    </div>
  );
}

function ProductPanel({ p, m, label }: { p: Plot; m: Mat; label: string }) {
  const [c1, c2] = columns(m);
  return (
    <Svg w={p.w} h={p.h} label={label} className="mx-auto max-w-xs">
      <Cross p={p} />
      <path d={shape(p, square([1, 0, 0, 1]))} fill="none" stroke={C.muted} strokeWidth={1.5} strokeDasharray="4 3" />
      <path d={shape(p, square(m))} fill={C.ink} fillOpacity={0.12} stroke={C.ink} strokeWidth={1.5} />
      <Vector p={p} to={c1} color={C.blue} />
      <Vector p={p} to={c2} color={C.orange} />
    </Svg>
  );
}

function Composition({ locale }: FigureProps) {
  const tx = TEXT[locale].composition;
  const p = view([-1.6, 1.6], [-0.45, 2.3], 70);
  return (
    <Comparison
      items={[
        { title: tx.rs, svg: <ProductPanel p={p} m={mul(TURN, SHEAR)} label={tx.rsLabel} />, text: tx.rsText },
        { title: tx.sr, svg: <ProductPanel p={p} m={mul(SHEAR, TURN)} label={tx.srLabel} />, text: tx.srText },
      ]}
    />
  );
}

function QuizMaps({ locale }: FigureProps) {
  const tx = TEXT[locale].quiz;
  const unit = 62;
  const m = { l: 30, r: 12, t: 14, b: 26 };
  const p = view([-1.5, 3.5], [-0.5, 3.5], unit, m);
  const [c1, c2] = columns(QUIZ);
  return (
    <Svg w={p.w} h={p.h} label={tx.label}>
      <Axes p={p} xs={[-1, 0, 1, 2, 3]} ys={[0, 1, 2, 3]} fmtX={tick(locale)} fmtY={tick(locale)} />
      <path d={shape(p, square([1, 0, 0, 1]))} fill="none" stroke={C.muted} strokeWidth={1.5} strokeDasharray="4 3" />
      <path d={shape(p, square(QUIZ))} fill={C.ink} fillOpacity={0.1} stroke={C.ink} strokeWidth={1.5} />
      <Vector p={p} to={c1} color={C.blue} />
      <Vector p={p} to={c2} color={C.orange} />
      <TipLabel p={p} at={c1} color={C.blue}>
        Ae₁
      </TipLabel>
      <TipLabel p={p} at={c2} color={C.orangeText}>
        Ae₂
      </TipLabel>
    </Svg>
  );
}

/** The cover: one matrix moving the whole plane, with what the unit teaches to read in it. */
export function MapsCoverDrawing({ label }: { label: string }) {
  const p = view([-3.6, 3.6], [-2.2, 2.2], 47.2);
  const [c1, c2] = columns(COVER);
  const lines = eigen(COVER);
  return (
    <svg viewBox={`0 0 ${f1(p.w)} ${f1(p.h)}`} role="img" aria-label={label} className="block h-auto w-full">
      <Cross p={p} />
      <ImageGrid p={p} m={COVER} k={10} />
      {lines.map((l, i) => (
        <EigenLine key={i} p={p} v={l.vector} />
      ))}
      <path d={shape(p, ellipse([1, 0, 0, 1]))} fill="none" stroke={C.ink} strokeWidth={1.25} strokeDasharray="4 3" />
      <path d={shape(p, ellipse(COVER))} fill={C.magenta} fillOpacity={0.08} stroke={C.magenta} strokeWidth={2.5} />
      <path d={shape(p, square(COVER))} fill={C.ink} fillOpacity={0.12} stroke={C.ink} strokeWidth={1.5} />
      <Vector p={p} to={c1} color={C.blue} width={3} />
      <Vector p={p} to={c2} color={C.orange} width={3} />
    </svg>
  );
}

export const MAPS_FIGURES = {
  "maps-columns": Columns,
  "maps-area": Area,
  "maps-orientation": Orientation,
  "maps-ellipse": Ellipse,
  "maps-eigen": Eigen,
  "maps-composition": Composition,
  "quiz-maps": QuizMaps,
} satisfies Record<string, (props: FigureProps) => ReactNode>;
