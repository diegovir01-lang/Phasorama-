import type { ReactNode } from "react";
import { Arrow, Axes, C, f1, Legend, plot, type Plot, type Pt, type FigureProps, Svg, Text, tick } from "./kit";
import { DAMPED, energyLeft, GUITAR, halvesAt, HALVES_TIME, IMAGES_TIME, mode, OFFCENTER, partialSum, PLUCK, BUMP, PULSE_TIMES, samples, sharesOf, stringAt } from "./string-data";

/**
 * The waves-on-a-string unit's figures (ADR-033). Colors keep one meaning in every figure of the unit, as in the
 * simulation: blue, the string itself (and its harmonics' bars); orange, the half moving right; magenta, the half moving
 * left; ink, forces and the theory (sums of harmonics, the exponential); gray, the start and guides. Each half also has
 * its own dash, orange dashed and magenta dotted, so the two never rest on color alone.
 */

const TEXT = {
  en: {
    axes: { x: "x, m", ycm: "y, cm", t: "t, s" },
    pulse: {
      label:
        "Five rows, one for each moment, with the position x along the string across, from 0 to 1 m. At t = 0 a single blue bump 5 cm high sits in the middle. At t = 0.25 s it has split into two bumps half as high, at 0.25 and 0.75 m, with arrows showing them moving apart. At t = 0.45 s each has reached an end and is partly cancelled there by its own upside-down reflection. At t = 0.75 s both are back at 0.25 and 0.75 m, now upside down and moving toward each other. At t = 1 s they overlap in the middle as one bump 5 cm deep, upside down.",
    },
    element: {
      label:
        "A curved string, blue, bending upward like a valley, with a short piece from x to x + Δx drawn thicker and labeled μΔx. At each end of the piece an ink arrow labeled T points away from the piece along the string: up and to the left at the left end, where the string is less steep, and more steeply up and to the right at the right end. A third arrow from the middle of the piece, labeled net force, points almost straight up.",
      net: "net force",
    },
    halves: {
      label:
        "The string from x = 0 to 1 m across and the displacement y from 0 to 5 cm up, at t = 0.05 s. A dashed gray bump 5 cm high centered at 0.3 m is the start. A dashed orange bump 2.5 cm high centered at 0.35 m is the half moving right, and a dotted magenta bump of the same size centered at 0.25 m is the half moving left. The blue string, their sum, is flat at 2.5 cm from 0.25 to 0.35 m, where the two halves overlap, and follows one half alone on either side.",
      start: "start",
      right: "half moving right",
      left: "half moving left",
      string: "string, their sum",
    },
    images: {
      label:
        "The string between its ends at x = 0 and x = L = 1 m, at t = 0.25 s, with its start continued beyond both ends in shaded strips and the displacement y in cm up. The dashed orange copy moving right has a bump 2.5 cm high at 0.55 m and upside-down bumps at −0.05 m and 1.95 m; the dotted magenta copy moving left has a bump at 0.05 m and upside-down bumps at −0.55 m and 1.45 m. At the left end the magenta bump and the upside-down orange one overlap and cancel exactly at x = 0. The blue string, drawn only between the ends, is their sum: a bump at 0.55 m, and at the left end the magenta bump with its near side cancelled.",
      ghost: "beyond the end",
    },
    modes: {
      label:
        "Four rows, harmonics n = 1 to 4 from top to bottom, with x from 0 to 1 m across. Each row draws the shape sin(nπx/L) as a solid blue curve and its opposite extreme as a dashed blue curve. Row 1 is one arch with no node between the ends; row 2 two arches with a node at 0.5 m; row 3 three arches with nodes at 1/3 and 2/3 m; row 4 four arches with nodes at 0.25, 0.5 and 0.75 m. Beside each row is its frequency: f₁, 2f₁, 3f₁ and 4f₁.",
    },
    pluckSum: {
      label:
        "Three rows with x from 0 to 1 m across. In each, a dashed gray triangle is the pluck: it rises from 0 at x = 0 to 5 cm at 0.2 m and falls back to 0 at 1 m. A solid ink curve is the sum of its first harmonics: in the top row one, a single arch 3.7 cm high at 0.5 m; in the middle row three, which bends toward the triangle; in the bottom row ten, which follows it closely except at the corner, rounded to 4.7 cm instead of 5.",
      terms: ["1 harmonic", "3 harmonics", "10 harmonics"],
      start: "the pluck",
      sum: "sum of harmonics",
    },
    spectrum: {
      label:
        "Two bar charts of the share of the energy, in percent, in harmonics n = 1 to 10. Top, plucked in the middle: 81% in the first, 9.0% in the third, 3.2% in the fifth, 1.7% in the seventh and 1.0% in the ninth, and none in any even harmonic. Bottom, plucked at x₀ = 0.2 m: 43.8%, 28.6%, 12.7% and 2.7% in the first four, none in the fifth, 1.2%, 2.3%, 1.8% and 0.5% in the sixth to ninth, and none in the tenth.",
      y: "share, %",
      middle: "plucked in the middle, x₀ = 0.5 m",
      guitar: "plucked at x₀ = 0.2 m",
      n: "n",
    },
    fade: {
      label:
        "The energy of the damped pluck as a fraction of its start, E/E₀, against time t from 0 to 10 s. Blue dots every half second, the laboratory's run, lie on a solid ink curve, e^(−γt) with γ = 0.4 s⁻¹, which falls from 1 to about 0.45 at 2 s, 0.14 at 5 s and 0.018 at 10 s.",
      y: "E/E₀",
      run: "the laboratory's run",
      theory: "e^(−γt)",
      end: (v: string) => `${v} left at 10 s`,
    },
  },
  es: {
    axes: { x: "x, m", ycm: "y, cm", t: "t, s" },
    pulse: {
      label:
        "Cinco filas, una por cada momento, con la posición x a lo largo de la cuerda en horizontal, de 0 a 1 m. En t = 0 hay un solo bulto azul de 5 cm de alto en el centro. En t = 0,25 s se ha dividido en dos bultos de la mitad de alto, en 0,25 y 0,75 m, con flechas que muestran que se separan. En t = 0,45 s cada uno ha llegado a un extremo y ahí lo cancela en parte su propia reflexión invertida. En t = 0,75 s los dos están de nuevo en 0,25 y 0,75 m, ahora invertidos y acercándose. En t = 1 s se superponen en el centro como un solo bulto de 5 cm de profundidad, invertido.",
    },
    element: {
      label:
        "Una cuerda curvada, azul, que se dobla hacia arriba como un valle, con un trozo corto de x a x + Δx dibujado más grueso y rotulado μΔx. En cada extremo del trozo una flecha en tinta rotulada T apunta hacia fuera del trozo a lo largo de la cuerda: hacia arriba y a la izquierda en el extremo izquierdo, donde la cuerda está menos inclinada, y más empinada hacia arriba y a la derecha en el extremo derecho. Una tercera flecha desde el medio del trozo, rotulada fuerza neta, apunta casi en vertical hacia arriba.",
      net: "fuerza neta",
    },
    halves: {
      label:
        "La cuerda de x = 0 a 1 m en horizontal y el desplazamiento y de 0 a 5 cm en vertical, en t = 0,05 s. Un bulto gris a trazos de 5 cm de alto centrado en 0,3 m es la forma inicial. Un bulto naranja a trazos de 2,5 cm de alto centrado en 0,35 m es la mitad que va hacia la derecha, y un bulto magenta punteado del mismo tamaño centrado en 0,25 m es la mitad que va hacia la izquierda. La cuerda azul, su suma, es plana a 2,5 cm entre 0,25 y 0,35 m, donde las dos mitades se superponen, y a cada lado sigue a una sola mitad.",
      start: "forma inicial",
      right: "mitad hacia la derecha",
      left: "mitad hacia la izquierda",
      string: "cuerda, su suma",
    },
    images: {
      label:
        "La cuerda entre sus extremos en x = 0 y x = L = 1 m, en t = 0,25 s, con su forma inicial prolongada más allá de los dos extremos en franjas sombreadas y el desplazamiento y en cm en vertical. La copia naranja a trazos que va hacia la derecha tiene un bulto de 2,5 cm de alto en 0,55 m y bultos invertidos en −0,05 m y 1,95 m; la copia magenta punteada que va hacia la izquierda tiene un bulto en 0,05 m y bultos invertidos en −0,55 m y 1,45 m. En el extremo izquierdo el bulto magenta y el naranja invertido se superponen y se cancelan exactamente en x = 0. La cuerda azul, dibujada solo entre los extremos, es su suma: un bulto en 0,55 m y, en el extremo izquierdo, el bulto magenta con su lado cercano cancelado.",
      ghost: "más allá del extremo",
    },
    modes: {
      label:
        "Cuatro filas, los armónicos n = 1 a 4 de arriba abajo, con x de 0 a 1 m en horizontal. Cada fila dibuja la forma sen(nπx/L) como una curva azul continua y su extremo opuesto como una curva azul a trazos. La fila 1 es un arco sin nodos entre los extremos; la fila 2, dos arcos con un nodo en 0,5 m; la fila 3, tres arcos con nodos en 1/3 y 2/3 m; la fila 4, cuatro arcos con nodos en 0,25, 0,5 y 0,75 m. Junto a cada fila está su frecuencia: f₁, 2f₁, 3f₁ y 4f₁.",
    },
    pluckSum: {
      label:
        "Tres filas con x de 0 a 1 m en horizontal. En cada una, un triángulo gris a trazos es la pulsación: sube de 0 en x = 0 a 5 cm en 0,2 m y vuelve a 0 en 1 m. Una curva continua en tinta es la suma de sus primeros armónicos: en la fila de arriba uno, un solo arco de 3,7 cm de alto en 0,5 m; en la del medio tres, que se dobla hacia el triángulo; en la de abajo diez, que lo sigue de cerca salvo en el vértice, redondeado a 4,7 cm en lugar de 5.",
      terms: ["1 armónico", "3 armónicos", "10 armónicos"],
      start: "la pulsación",
      sum: "suma de armónicos",
    },
    spectrum: {
      label:
        "Dos gráficas de barras de la fracción de la energía, en porcentaje, en los armónicos n = 1 a 10. Arriba, pulsada en el centro: 81 % en el primero, 9,0 % en el tercero, 3,2 % en el quinto, 1,7 % en el séptimo y 1,0 % en el noveno, y nada en ningún armónico par. Abajo, pulsada en x₀ = 0,2 m: 43,8 %, 28,6 %, 12,7 % y 2,7 % en los cuatro primeros, nada en el quinto, 1,2 %, 2,3 %, 1,8 % y 0,5 % del sexto al noveno, y nada en el décimo.",
      y: "fracción, %",
      middle: "pulsada en el centro, x₀ = 0,5 m",
      guitar: "pulsada en x₀ = 0,2 m",
      n: "n",
    },
    fade: {
      label:
        "La energía de la pulsación amortiguada como fracción de la inicial, E/E₀, en función del tiempo t de 0 a 10 s. Puntos azules cada medio segundo, la simulación del laboratorio, caen sobre una curva continua en tinta, e^(−γt) con γ = 0,4 s⁻¹, que baja de 1 a cerca de 0,45 en 2 s, 0,14 en 5 s y 0,018 en 10 s.",
      y: "E/E₀",
      run: "la simulación del laboratorio",
      theory: "e^(−γt)",
      end: (v: string) => `queda el ${v} en 10 s`,
    },
  },
} as const;

/** A share in percent, in the reader's decimal mark (a no-break space before % in Spanish). */
const percent = (v: number, digits: number, locale: "en" | "es") => (locale === "es" ? `${v.toFixed(digits).replace(".", ",")}\u00a0%` : `${v.toFixed(digits)}%`);

/** The string's fixed ends: a short post at each end, x = 0 and x = L, through the rest line at screen height y. */
function Ends({ p, y, half = 12 }: { p: Plot; y: number; half?: number }) {
  return (
    <g stroke={C.muted} strokeWidth={1.75}>
      {[0, 1].map((x) => (
        <line key={x} x1={f1(p.sx(x))} x2={f1(p.sx(x))} y1={f1(y - half)} y2={f1(y + half)} />
      ))}
    </g>
  );
}

/** Dots at the two ends of the string, on its rest line. */
function EndDots({ p, y }: { p: Plot; y: number }) {
  return (
    <g fill={C.ink} stroke="var(--surface)" strokeWidth={1.5}>
      <circle cx={f1(p.sx(0))} cy={f1(y)} r={3.5} />
      <circle cx={f1(p.sx(1))} cy={f1(y)} r={3.5} />
    </g>
  );
}

const cm = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => [x, 100 * y] as const);

const DASH_RIGHT = "6 3";
const DASH_LEFT = "1.5 2.5";
const DASH_START = "4 3";

// ---------------------------------------------------------------------------------------------------------
// Lesson 1

function Pulse({ locale }: FigureProps) {
  const tx = TEXT[locale].pulse;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const RH = 46;
  const H = PULSE_TIMES.length * RH + 8 + 30;
  const P = plot(360, H, { l: 70, r: 14, t: 8, b: 30 }, [0, 1], [0, 1]);
  const scale = (RH / 2 - 5) / 0.055;
  const mid = (k: number) => P.m.t + k * RH + RH / 2;
  const at = (k: number, y: number) => mid(k) - y * scale;
  // The two halves' centers while they are inside the string: [center, direction, upright].
  const centers = (t: number): [number, 1 | -1, boolean][] => {
    if (t === 0 || t >= 1 - 1e-9) return [];
    const r: [number, 1 | -1, boolean] = t < 0.5 ? [0.5 + t, 1, true] : [1.5 - t, -1, false];
    const l: [number, 1 | -1, boolean] = t < 0.5 ? [0.5 - t, -1, true] : [t - 0.5, 1, false];
    return [r, l].filter(([c]) => c > 0.15 && c < 0.85);
  };
  return (
    <Svg w={360} h={H} label={tx.label}>
      <Axes p={P} xs={[0, 0.25, 0.5, 0.75, 1]} ys={[]} xLabel={ax.x} fmtX={fmt} />
      {PULSE_TIMES.map((t, k) => {
        const pts = stringAt(BUMP, t);
        return (
          <g key={t}>
            <line x1={f1(P.sx(0))} x2={f1(P.sx(1))} y1={f1(mid(k))} y2={f1(mid(k))} stroke={C.border} strokeWidth={1.25} />
            <Text x={6} y={mid(k)} baseline="middle" size={12.5}>
              {`t = ${t === 0 ? "0" : fmt(t)} s`}
            </Text>
            <path d={pts.map(([x, y], i) => `${i ? "L" : "M"}${f1(P.sx(x))} ${f1(at(k, y))}`).join("")} fill="none" stroke={C.blue} strokeWidth={2.25} />
            {centers(t).map(([c, dir, up]) => {
              const y = up ? at(k, 0.025) - 7 : at(k, -0.025) + 7;
              return <Arrow key={c} from={[P.sx(c) - dir * 13, y]} to={[P.sx(c) + dir * 13, y]} color={C.ink} width={1.5} head={6} />;
            })}
            <EndDots p={P} y={mid(k)} />
          </g>
        );
      })}
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 2

function Element({ locale }: FigureProps) {
  const tx = TEXT[locale].element;
  // Equal scales across and up, so the arrows point along the string's true slope.
  const m = { l: 16, r: 16, t: 16, b: 44 };
  const W = 360;
  const H = 186;
  const unit = (W - m.l - m.r) / 2.9;
  const p = plot(W, H, m, [-1.3, 1.6], [-0.12, -0.12 + (H - m.t - m.b) / unit]);
  const y = (x: number) => 0.4 * x * x;
  const slope = (x: number) => 0.8 * x;
  const [a, b] = [-0.4375, 0.75];
  const len = 72;
  // The pull at each end, a unit vector along the string away from the piece (data axes, y up).
  const pull = (x: number, side: -1 | 1): Pt => {
    const s = slope(x);
    const n = Math.hypot(1, s);
    return [side / n, (side * s) / n];
  };
  const [pa, pb] = [pull(a, -1), pull(b, 1)];
  const net: Pt = [pa[0] + pb[0], pa[1] + pb[1]];
  const c = (a + b) / 2;
  const S = (x: number, yy: number): Pt => [p.sx(x), p.sy(yy)];
  const tip = (x: number, d: Pt): Pt => [p.sx(x) + len * d[0], p.sy(y(x)) - len * d[1]];
  const line = (pts: readonly Pt[]) => p.line(pts);
  return (
    <Svg w={W} h={H} label={tx.label}>
      <path d={line(samples(-1.25, 1.55, 200, y))} fill="none" stroke={C.blue} strokeWidth={1.5} />
      <path d={line(samples(a, b, 100, y))} fill="none" stroke={C.blue} strokeWidth={4.5} strokeLinecap="round" />
      {[a, b].map((x) => (
        <line key={x} x1={f1(p.sx(x))} x2={f1(p.sx(x))} y1={f1(p.sy(y(x)) + 4)} y2={f1(H - m.b + 4)} stroke={C.muted} strokeWidth={1.25} strokeDasharray="2 3" />
      ))}
      <Text x={p.sx(a)} y={H - m.b + 20} anchor="middle" size={13.5} italic>
        x
      </Text>
      <Text x={p.sx(b)} y={H - m.b + 20} anchor="middle" size={13.5} italic>
        x + Δx
      </Text>
      <Text x={p.sx(c)} y={p.sy(y(c)) + 30} anchor="middle" size={13} italic color={C.blue}>
        μΔx
      </Text>
      <Arrow from={S(a, y(a))} to={tip(a, pa)} color={C.ink} width={1.75} head={8} />
      <Arrow from={S(b, y(b))} to={tip(b, pb)} color={C.ink} width={1.75} head={8} />
      <Text x={tip(a, pa)[0] + 6} y={tip(a, pa)[1] + 20} anchor="middle" size={14} italic>
        T
      </Text>
      <Text x={tip(b, pb)[0] - 2} y={tip(b, pb)[1] + 22} anchor="middle" size={14} italic>
        T
      </Text>
      <Arrow from={S(c, y(c))} to={tip(c, net)} color={C.ink} width={2.25} head={9} />
      <Text x={tip(c, net)[0] + 8} y={tip(c, net)[1] + 4} size={13}>
        {tx.net}
      </Text>
    </Svg>
  );
}

function Halves({ locale }: FigureProps) {
  const tx = TEXT[locale].halves;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const p = plot(360, 200, { l: 36, r: 14, t: 22, b: 30 }, [0, 1], [-0.6, 5.6]);
  const [right, left] = halvesAt(OFFCENTER, HALVES_TIME);
  return (
    <div>
      <Svg w={360} h={200} label={tx.label}>
        <Axes p={p} xs={[0, 0.25, 0.5, 0.75, 1]} ys={[0, 2.5, 5]} xLabel={ax.x} yLabel={ax.ycm} fmtX={fmt} fmtY={fmt} />
        <path d={p.line(cm(stringAt(OFFCENTER, 0)))} fill="none" stroke={C.muted} strokeWidth={1.5} strokeDasharray={DASH_START} />
        <path d={p.line(cm(stringAt(OFFCENTER, HALVES_TIME)))} fill="none" stroke={C.blue} strokeWidth={3} />
        <path d={p.line(cm(right))} fill="none" stroke={C.orange} strokeWidth={2} strokeDasharray={DASH_RIGHT} />
        <path d={p.line(cm(left))} fill="none" stroke={C.magenta} strokeWidth={2.25} strokeDasharray={DASH_LEFT} />
        <EndDots p={p} y={p.sy(0)} />
      </Svg>
      <Legend
        items={[
          { label: tx.start, color: C.muted, dash: DASH_START },
          { label: tx.right, color: C.orange, dash: DASH_RIGHT },
          { label: tx.left, color: C.magenta, dash: DASH_LEFT },
          { label: tx.string, color: C.blue },
        ]}
      />
    </div>
  );
}

function Images({ locale }: FigureProps) {
  const tx = TEXT[locale].images;
  const h = TEXT[locale].halves;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const p = plot(360, 196, { l: 36, r: 12, t: 30, b: 30 }, [-1, 2], [-3.2, 3.2]);
  const [right, left] = halvesAt(OFFCENTER, IMAGES_TIME, -1, 2, 900);
  const top = p.m.t;
  const bottom = p.h - p.m.b;
  return (
    <div>
      <Svg w={360} h={196} label={tx.label}>
        <rect x={p.m.l} y={top} width={f1(p.sx(0) - p.m.l)} height={bottom - top} fill={C.border} opacity={0.45} />
        <rect x={f1(p.sx(1))} y={top} width={f1(p.w - p.m.r - p.sx(1))} height={bottom - top} fill={C.border} opacity={0.45} />
        <Axes p={p} xs={[-1, -0.5, 0, 0.5, 1, 1.5, 2]} ys={[-2.5, 0, 2.5]} xLabel={ax.x} yLabel={ax.ycm} fmtX={fmt} fmtY={fmt} />
        <Text x={(p.m.l + p.sx(0)) / 2} y={top + 14} anchor="middle" size={12} color={C.muted}>
          {tx.ghost}
        </Text>
        <Text x={(p.sx(1) + p.w - p.m.r) / 2} y={top + 14} anchor="middle" size={12} color={C.muted}>
          {tx.ghost}
        </Text>
        <Text x={p.sx(0)} y={top - 8} anchor="middle" size={13} italic>
          x = 0
        </Text>
        <Text x={p.sx(1)} y={top - 8} anchor="middle" size={13} italic>
          x = L
        </Text>
        <Ends p={p} y={p.sy(0)} half={16} />
        <path d={p.line(cm(stringAt(OFFCENTER, IMAGES_TIME)))} fill="none" stroke={C.blue} strokeWidth={3} />
        <path d={p.line(cm(right))} fill="none" stroke={C.orange} strokeWidth={2} strokeDasharray={DASH_RIGHT} />
        <path d={p.line(cm(left))} fill="none" stroke={C.magenta} strokeWidth={2.25} strokeDasharray={DASH_LEFT} />
        <EndDots p={p} y={p.sy(0)} />
      </Svg>
      <Legend
        items={[
          { label: h.right, color: C.orange, dash: DASH_RIGHT },
          { label: h.left, color: C.magenta, dash: DASH_LEFT },
          { label: h.string, color: C.blue },
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 3

function Modes({ locale }: FigureProps) {
  const tx = TEXT[locale].modes;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const RH = 52;
  const H = 4 * RH + 8 + 30;
  const P = plot(360, H, { l: 52, r: 44, t: 8, b: 30 }, [0, 1], [0, 1]);
  const amp = RH / 2 - 8;
  const mid = (k: number) => P.m.t + k * RH + RH / 2;
  return (
    <Svg w={360} h={H} label={tx.label}>
      <Axes p={P} xs={[0, 0.25, 0.5, 0.75, 1]} ys={[]} xLabel={ax.x} fmtX={fmt} />
      {[1, 2, 3, 4].map((n, k) => {
        const curve = (sign: 1 | -1) => samples(0, 1, 200, (x) => sign * mode(n, x)).map(([x, s], i) => `${i ? "L" : "M"}${f1(P.sx(x))} ${f1(mid(k) - amp * s)}`).join("");
        return (
          <g key={n}>
            <line x1={f1(P.sx(0))} x2={f1(P.sx(1))} y1={f1(mid(k))} y2={f1(mid(k))} stroke={C.border} strokeWidth={1.25} />
            <Text x={6} y={mid(k)} baseline="middle" size={13} italic>
              {`n = ${n}`}
            </Text>
            <Text x={354} y={mid(k)} baseline="middle" anchor="end" size={13} italic>
              {n === 1 ? "f₁" : `${n}f₁`}
            </Text>
            <path d={curve(-1)} fill="none" stroke={C.blue} strokeWidth={1.5} strokeDasharray="5 3" />
            <path d={curve(1)} fill="none" stroke={C.blue} strokeWidth={2.25} />
            {Array.from({ length: n - 1 }, (_, j) => (
              <circle key={j} cx={f1(P.sx((j + 1) / n))} cy={f1(mid(k))} r={3.75} fill={C.ink} stroke="var(--surface)" strokeWidth={1.5} />
            ))}
            <g fill={C.muted}>
              <circle cx={f1(P.sx(0))} cy={f1(mid(k))} r={3} />
              <circle cx={f1(P.sx(1))} cy={f1(mid(k))} r={3} />
            </g>
          </g>
        );
      })}
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 4

function PluckSum({ locale }: FigureProps) {
  const tx = TEXT[locale].pluckSum;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const RH = 70;
  const H = 3 * RH + 30;
  const start = cm(stringAt(GUITAR, 0, 200));
  return (
    <div>
      <Svg w={360} h={H} label={tx.label}>
        {[1, 3, 10].map((terms, k) => {
          const last = k === 2;
          const p = plot(360, RH + (last ? 30 : 0), { l: 36, r: 14, t: 18, b: last ? 30 : 4 }, [0, 1], [-0.6, 5.6]);
          return (
            <g key={terms} transform={k ? `translate(0 ${k * RH})` : undefined}>
              <Axes p={p} xs={[0, 0.25, 0.5, 0.75, 1]} ys={[0, 5]} {...(last ? { xLabel: ax.x } : {})} fmtX={last ? fmt : () => ""} fmtY={fmt} />
              <Text x={p.w - p.m.r} y={p.m.t - 5} anchor="end" size={12.5}>
                {tx.terms[k]!}
              </Text>
              {k === 0 && (
                <Text x={3} y={p.m.t - 5} size={12.5} color={C.muted}>
                  {ax.ycm}
                </Text>
              )}
              <path d={p.line(start)} fill="none" stroke={C.muted} strokeWidth={1.5} strokeDasharray={DASH_START} />
              <path d={p.line(samples(0, 1, 400, (x) => 100 * partialSum(GUITAR, terms, x)))} fill="none" stroke={C.ink} strokeWidth={2} />
            </g>
          );
        })}
      </Svg>
      <Legend
        items={[
          { label: tx.start, color: C.muted, dash: DASH_START },
          { label: tx.sum, color: C.ink },
        ]}
      />
    </div>
  );
}

function Spectrum({ locale }: FigureProps) {
  const tx = TEXT[locale].spectrum;
  const fmt = tick(locale);
  const PH = 132;
  const panel = (shares: readonly number[], title: string, k: number) => {
    const p = plot(360, PH, { l: 36, r: 10, t: 28, b: 22 }, [0.5, 10.5], [0, 92]);
    const bw = (p.sx(1) - p.sx(0)) * 0.6;
    return (
      <g key={title} transform={k ? `translate(0 ${k * PH})` : undefined}>
        <Axes p={p} xs={[]} ys={[0, 40, 80]} {...(k === 0 ? { yLabel: tx.y } : {})} fmtY={fmt} />
        <Text x={p.w - p.m.r} y={p.m.t - 12} anchor="end" size={12.5}>
          {title}
        </Text>
        {shares.map((s, i) => {
          const n = i + 1;
          const x = p.sx(n);
          const top = p.sy(s);
          return (
            <g key={n}>
              {s > 0.05 ? (
                <rect x={f1(x - bw / 2)} y={f1(top)} width={f1(bw)} height={f1(p.sy(0) - top)} rx={2} fill={C.blue} />
              ) : (
                <text x={f1(x)} y={f1(p.sy(0) - 4)} textAnchor="middle" fontSize={11.5} fill={C.muted}>
                  0
                </text>
              )}
              {s >= 2 && (
                <Text x={x} y={top - 4} anchor="middle" size={11.5}>
                  {fmt(Math.round(s))}
                </Text>
              )}
              <text x={f1(x)} y={f1(p.h - p.m.b + 15)} textAnchor="middle" fontSize={12} fill={C.muted} className="font-mono">
                {n}
              </text>
            </g>
          );
        })}
      </g>
    );
  };
  return (
    <Svg w={360} h={2 * PH + 14} label={tx.label}>
      {panel(sharesOf(PLUCK), tx.middle, 0)}
      {panel(sharesOf(GUITAR), tx.guitar, 1)}
      <text x={354} y={2 * PH + 10} textAnchor="end" fontSize={13} fill={C.muted} fontStyle="italic">
        {tx.n}
      </text>
    </Svg>
  );
}

function Fade({ locale, numbers }: FigureProps) {
  const tx = TEXT[locale].fade;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const p = plot(360, 210, { l: 36, r: 14, t: 22, b: 30 }, [0, 10], [0, 1.05]);
  const dots = energyLeft(DAMPED, 10, 0.5);
  const last = dots[dots.length - 1]!;
  return (
    <div>
      <Svg w={360} h={210} label={tx.label}>
        <Axes p={p} xs={[0, 2, 4, 6, 8, 10]} ys={[0, 0.5, 1]} xLabel={ax.t} yLabel={tx.y} fmtX={fmt} fmtY={fmt} />
        <path d={p.line(samples(0, 10, 300, (t) => Math.exp(-DAMPED.gamma * t)))} fill="none" stroke={C.ink} strokeWidth={2} />
        {dots.map(([t, e]) => (
          <circle key={t} cx={f1(p.sx(t))} cy={f1(p.sy(e))} r={3.75} fill={C.blue} stroke="var(--surface)" strokeWidth={1.5} />
        ))}
        <Text x={p.sx(last[0])} y={p.sy(last[1]) - 34} anchor="end" size={12.5}>
          {tx.end(percent(numbers.dampedLeft ?? 100 * last[1], 1, locale))}
        </Text>
      </Svg>
      <Legend
        items={[
          { label: tx.run, color: C.blue, dot: true },
          { label: tx.theory, color: C.ink },
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Cover

/** The unit's cover: a plucked string a moment after release, its two halves running apart, above its harmonics. */
export function StringCoverDrawing({ label }: { label: string }) {
  const W = 360;
  const H = 230;
  const t = 0.3;
  const top = plot(W, 140, { l: 14, r: 14, t: 16, b: 10 }, [0, 1], [-3, 5.4]);
  const bars = plot(W, 90, { l: 60, r: 60, t: 8, b: 14 }, [0.5, 10.5], [0, 48]);
  const [right, left] = halvesAt(GUITAR, t);
  const shares = sharesOf(GUITAR);
  const bw = (bars.sx(1) - bars.sx(0)) * 0.62;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="block h-auto w-full">
      <line x1={f1(top.sx(0))} x2={f1(top.sx(1))} y1={f1(top.sy(0))} y2={f1(top.sy(0))} stroke={C.border} strokeWidth={1.25} />
      <path d={top.line(cm(stringAt(GUITAR, 0, 200)))} fill="none" stroke={C.muted} strokeWidth={1.5} strokeDasharray={DASH_START} />
      <path d={top.line(cm(right))} fill="none" stroke={C.orange} strokeWidth={2} strokeDasharray={DASH_RIGHT} />
      <path d={top.line(cm(left))} fill="none" stroke={C.magenta} strokeWidth={2.25} strokeDasharray={DASH_LEFT} />
      <path d={top.line(cm(stringAt(GUITAR, t)))} fill="none" stroke={C.blue} strokeWidth={3} />
      <EndDots p={top} y={top.sy(0)} />
      <g transform="translate(0 140)">
        <line x1={bars.m.l - 6} x2={W - bars.m.r + 6} y1={f1(bars.sy(0))} y2={f1(bars.sy(0))} stroke={C.border} strokeWidth={1.25} />
        {shares.map((s, i) =>
          s > 0.05 ? (
            <rect key={i} x={f1(bars.sx(i + 1) - bw / 2)} y={f1(bars.sy(s))} width={f1(bw)} height={f1(bars.sy(0) - bars.sy(s))} rx={2} fill={C.blue} />
          ) : (
            <circle key={i} cx={f1(bars.sx(i + 1))} cy={f1(bars.sy(0) - 4)} r={2.5} fill={C.muted} />
          ),
        )}
      </g>
    </svg>
  );
}

export const STRING_FIGURES = {
  "string-pulse": Pulse,
  "string-element": Element,
  "string-halves": Halves,
  "string-images": Images,
  "string-modes": Modes,
  "string-pluck-sum": PluckSum,
  "string-spectrum": Spectrum,
  "string-fade": Fade,
} satisfies Record<string, (props: FigureProps) => ReactNode>;
