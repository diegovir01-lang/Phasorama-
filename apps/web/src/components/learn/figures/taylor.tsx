import { formatFixed, formatScientific } from "@phasorama/sim-core";
import type { ReactNode } from "react";
import { LN_TARGET } from "../../../content/learn/values";
import type { Locale } from "@/lib/learn/model";
import { Axes, C, Comparison, DataTable, decimalOf, f1, Legend, plot, type Plot, pt, type FigureProps, type Pt, sample, Sequence, Svg, Text, tick } from "./kit";
import {
  atanPoles,
  boundVsError,
  digitsPerTerm,
  flat,
  lagrangeBand,
  lnSteps,
  MATCH,
  nearestSingularities,
  partialSums,
  pessimistic,
  polynomial,
  powerDerivative,
  remainderXi,
  sine,
  tangentZoom,
  termSizes,
} from "./taylor-data";

/**
 * The Taylor unit's figures (ADR-033). Colors keep one meaning across the unit, as in its simulation: ink, the
 * function f and its derivatives; blue, the polynomial Tₙ, its error, and the interval (or disc) where its series
 * converges; orange, Lagrange's bound on the error; magenta, a series that diverges.
 */

const TEXT = {
  en: {
    sine: "sin x",
    zoom: {
      label: "Three views of sin x and its tangent line at 0, y = x, each window a quarter as wide as the one before. In the widest the curve bends away from the line; in the narrowest the two can hardly be told apart.",
      titles: ["±2", "×4", "×16"],
      text: (pct: string) => `Gap at the edge: ${pct} of the window.`,
      tangent: "T₁(x) = x, the tangent line",
      next: "Next window",
    },
    match: {
      label: "eˣ near x = 0 with its Taylor polynomials of order 0, 1 and 2. T₀ is the horizontal line y = 1, with the right value at 0; T₁ = 1 + x adds the right slope; T₂ = 1 + x + x²/2 adds the right bending, and follows the curve farthest.",
      orders: ["T₀: the value", "T₁: + the slope", "T₂: + the bending"],
    },
    diagonal: {
      label: "A table of the derivatives of (x − a)ᵏ for k = 0 to 3, each differentiated 0 to 3 times. Below the diagonal every entry still carries a factor x − a; above it every entry is 0; on the diagonal stand the constants 1, 1, 2 and 6, which are k!.",
      times: "times differentiated →",
      note: "At x = a only the diagonal is left: k!",
    },
    digits: {
      label: (list: string) => `The correct digits of the Taylor polynomials of sin x at x = 0.5, for the orders 1, 3, 5, 7 and 9: ${list}. Each new term adds more digits than the one before.`,
      y: "correct digits at x = 0.5",
      x: "order n",
      head: ["Order", "Error", "Correct digits"],
    },
    xi: {
      label: (mean: string, xi: string) =>
        `Two panels over t from 0 to 1, for eˣ about a = 0 at x = 1, with n = 2. Above, the third derivative eᵗ rises from 1 to e, and a dashed line marks its weighted average, ${mean}, which it reaches at ξ = ${xi}. Below, the weight (1 − t)²/2!: positive over the whole interval and heaviest near a, which pulls ξ toward a.`,
      derivative: "f‴(t) = eᵗ",
      mean: "f‴(ξ)",
      weight: "weight (1 − t)²/2!",
    },
    band: {
      label: "The error R₂(x) = eˣ − T₂(x) for x from −1.5 to 1.5, inside the band ±M|x|³/3!. Left of 0, M = 1 and the band is narrow; right of 0, M = eˣ and the band widens fast. The error never leaves the band.",
      error: "R₂(x) = eˣ − T₂(x)",
      bound: "Lagrange's bound, ±M|x|³/3!",
    },
    versus: {
      label: (e: string, b3: string, b4: string) =>
        `On a logarithmic scale, for x from 0 to 1.5: the true error of x − x³/6 as an approximation of sin x, and Lagrange's bound read as T₃, x⁴/4!, and as T₄, x⁵/5!. At x = 0.5 the error is ${e}, the bound as T₃ ${b3} and the bound as T₄ ${b4}: the second bound lies almost on the error.`,
      error: "True error, |sin x − (x − x³/6)|",
      asT3: "Bound as T₃: x⁴/4!",
      asT4: "Bound as T₄: x⁵/5!",
    },
    steps: {
      label: (n: string, target: string) =>
        `Lagrange's bound (1/2)ⁿ⁺¹/(n + 1) and the true error of Tₙ(1/2) as an approximation of ln 1.5, for the orders 0 to 19, on a logarithmic scale. Both fall by about half at each order. The bound first drops below the target, ${target}, at order ${n}, and the true error stays a little below the bound.`,
      bound: "Lagrange's bound",
      error: "True error",
      target: (t: string) => `target ${t}`,
      head: ["Order", "Bound", "True error"],
    },
    terms: {
      label: "The size of the k-th term of the series of ln(1 + x), |x|ᵏ/k, against k from 1 to 40, on a logarithmic scale, for |x| = 0.7, 0.95 and 1.1. For 0.7 and 0.95 the terms shrink, faster the smaller |x| is. For 1.1 they shrink at first, then grow without end.",
      y: "|x|ᵏ/k",
      cases: (x: string) => `|x| = ${x}`,
    },
    ends: {
      label: (s20: string) =>
        `Two panels of the partial sums of the series of ln(1 + x) against the number of terms, 1 to 40. At x = 1 they zigzag above and below ln 2 and close in on it slowly: 20 terms give ${s20}. At x = −1 they are minus the harmonic sums, and keep falling.`,
      rightText: (s20: string) => `The sums close in on ln 2, slowly: 20 terms give ${s20}.`,
      leftText: "Minus the harmonic series: the sums keep falling, without end.",
      terms: "terms",
    },
    disk: {
      label: "The complex plane, real part across and imaginary part up. The series of arctan about 0 converges inside the shaded disc of radius 1; its slice along the real axis, from −1 to 1, is the interval of convergence. On the circle sit i and −i, where 1/(1 + z²) is infinite. Along the real axis, arctan has no singularity at all.",
      interval: "interval of convergence",
      diverges: "diverges",
    },
    nearest: {
      label: (r1: string, r2: string, r3: string) =>
        `The complex plane around the center a = 0.5. The singularity of ln(1 + x) and √(1 + x), at −1, is ${r1} away; the pole of 1/(1 − x), at 1, is ${r2} away; the singularities of arctan, at ±i, are ${r3} away. Each distance is the radius of that function's series about 0.5.`,
    },
    pessimistic: {
      label: (b: string, e: string) =>
        `For ln(1 + x) about 0 at x = −0.6, the orders 0 to 20 on a logarithmic scale: Lagrange's bound grows with the order, to ${b} at order 20, while the true error shrinks, to ${e}.`,
      bound: "Lagrange's bound",
      error: "True error",
      head: ["Order", "Bound", "True error"],
    },
    flat: {
      label: "Two panels. Left: g(x) = e^(−1/x²) for x from −3 to 3, flat near 0 and rising toward 1 on both sides; every Taylor polynomial of g about 0 is the zero line. Right: on a logarithmic scale, for x from 0.12 to 0.6, g against x², x⁶ and x¹⁰: as x approaches 0, g falls below every one of them.",
      title1: "g and its Taylor polynomials",
      text1: "Every derivative of g at 0 is 0, so every Tₙ is the zero line.",
      title2: "Near 0, on a logarithmic scale",
      text2: "As x → 0, g falls below x², x⁶ and x¹⁰: below any power of x.",
    },
  },
  es: {
    sine: "sen x",
    zoom: {
      label: "Tres vistas de sen x y su recta tangente en 0, y = x, cada ventana con la cuarta parte del ancho de la anterior. En la más ancha la curva se aparta de la recta; en la más estrecha apenas se distinguen.",
      titles: ["±2", "×4", "×16"],
      text: (pct: string) => `Separación en el borde: ${pct} de la ventana.`,
      tangent: "T₁(x) = x, la recta tangente",
      next: "Ventana siguiente",
    },
    match: {
      label: "eˣ cerca de x = 0 con sus polinomios de Taylor de orden 0, 1 y 2. T₀ es la recta horizontal y = 1, con el valor correcto en 0; T₁ = 1 + x agrega la pendiente correcta; T₂ = 1 + x + x²/2 agrega la curvatura correcta, y es el que sigue a la curva más lejos.",
      orders: ["T₀: el valor", "T₁: + la pendiente", "T₂: + la curvatura"],
    },
    diagonal: {
      label: "Una tabla de las derivadas de (x − a)ᵏ para k = 0 a 3, cada una derivada de 0 a 3 veces. Debajo de la diagonal todas las entradas llevan todavía un factor x − a; encima, todas son 0; en la diagonal quedan las constantes 1, 1, 2 y 6, que son k!.",
      times: "veces derivada →",
      note: "En x = a solo queda la diagonal: k!",
    },
    digits: {
      label: (list: string) => `Los dígitos correctos de los polinomios de Taylor de sen x en x = 0,5, para los órdenes 1, 3, 5, 7 y 9: ${list}. Cada término nuevo agrega más dígitos que el anterior.`,
      y: "dígitos correctos en x = 0,5",
      x: "orden n",
      head: ["Orden", "Error", "Dígitos correctos"],
    },
    xi: {
      label: (mean: string, xi: string) =>
        `Dos paneles sobre t de 0 a 1, para eˣ alrededor de a = 0 en x = 1, con n = 2. Arriba, la tercera derivada eᵗ sube de 1 a e, y una línea discontinua marca su promedio ponderado, ${mean}, que alcanza en ξ = ${xi}. Abajo, el peso (1 − t)²/2!: positivo en todo el intervalo y mayor cerca de a, lo que acerca ξ a a.`,
      derivative: "f‴(t) = eᵗ",
      mean: "f‴(ξ)",
      weight: "peso (1 − t)²/2!",
    },
    band: {
      label: "El error R₂(x) = eˣ − T₂(x) para x de −1,5 a 1,5, dentro de la franja ±M|x|³/3!. A la izquierda de 0, M = 1 y la franja es estrecha; a la derecha, M = eˣ y la franja se ensancha rápido. El error nunca sale de la franja.",
      error: "R₂(x) = eˣ − T₂(x)",
      bound: "Cota de Lagrange, ±M|x|³/3!",
    },
    versus: {
      label: (e: string, b3: string, b4: string) =>
        `En escala logarítmica, para x de 0 a 1,5: el error real de x − x³/6 como aproximación de sen x, y la cota de Lagrange leída como T₃, x⁴/4!, y como T₄, x⁵/5!. En x = 0,5 el error es ${e}, la cota como T₃ ${b3} y la cota como T₄ ${b4}: la segunda cota queda casi sobre el error.`,
      error: "Error real, |sen x − (x − x³/6)|",
      asT3: "Cota como T₃: x⁴/4!",
      asT4: "Cota como T₄: x⁵/5!",
    },
    steps: {
      label: (n: string, target: string) =>
        `La cota de Lagrange (1/2)ⁿ⁺¹/(n + 1) y el error real de Tₙ(1/2) como aproximación de ln 1,5, para los órdenes 0 a 19, en escala logarítmica. Ambos bajan más o menos a la mitad en cada orden. La cota queda por primera vez debajo del objetivo, ${target}, en el orden ${n}, y el error real se mantiene un poco debajo de la cota.`,
      bound: "Cota de Lagrange",
      error: "Error real",
      target: (t: string) => `objetivo ${t}`,
      head: ["Orden", "Cota", "Error real"],
    },
    terms: {
      label: "El tamaño del k-ésimo término de la serie de ln(1 + x), |x|ᵏ/k, frente a k de 1 a 40, en escala logarítmica, para |x| = 0,7, 0,95 y 1,1. Para 0,7 y 0,95 los términos se achican, más rápido cuanto menor es |x|. Para 1,1 se achican al principio y luego crecen sin fin.",
      y: "|x|ᵏ/k",
      cases: (x: string) => `|x| = ${x}`,
    },
    ends: {
      label: (s20: string) =>
        `Dos paneles de las sumas parciales de la serie de ln(1 + x) frente al número de términos, de 1 a 40. En x = 1 zigzaguean por encima y por debajo de ln 2 y se le acercan despacio: 20 términos dan ${s20}. En x = −1 son menos las sumas armónicas, y no dejan de bajar.`,
      rightText: (s20: string) => `Las sumas se acercan a ln 2, despacio: 20 términos dan ${s20}.`,
      leftText: "Menos la serie armónica: las sumas no dejan de bajar.",
      terms: "términos",
    },
    disk: {
      label: "El plano complejo, con la parte real en horizontal y la imaginaria en vertical. La serie de arctan alrededor de 0 converge dentro del disco sombreado de radio 1; su corte con el eje real, de −1 a 1, es el intervalo de convergencia. Sobre la circunferencia están i y −i, donde 1/(1 + z²) es infinito. A lo largo del eje real, arctan no tiene ninguna singularidad.",
      interval: "intervalo de convergencia",
      diverges: "diverge",
    },
    nearest: {
      label: (r1: string, r2: string, r3: string) =>
        `El plano complejo alrededor del centro a = 0,5. La singularidad de ln(1 + x) y √(1 + x), en −1, está a ${r1}; el polo de 1/(1 − x), en 1, a ${r2}; las singularidades de arctan, en ±i, a ${r3}. Cada distancia es el radio de la serie de esa función alrededor de 0,5.`,
    },
    pessimistic: {
      label: (b: string, e: string) =>
        `Para ln(1 + x) alrededor de 0 en x = −0,6, los órdenes 0 a 20 en escala logarítmica: la cota de Lagrange crece con el orden, hasta ${b} en el orden 20, mientras que el error real se achica, hasta ${e}.`,
      bound: "Cota de Lagrange",
      error: "Error real",
      head: ["Orden", "Cota", "Error real"],
    },
    flat: {
      label: "Dos paneles. Izquierda: g(x) = e^(−1/x²) para x de −3 a 3, plana cerca de 0 y subiendo hacia 1 a ambos lados; todos los polinomios de Taylor de g alrededor de 0 son la recta cero. Derecha: en escala logarítmica, para x de 0,12 a 0,6, g frente a x², x⁶ y x¹⁰: al acercarse x a 0, g queda debajo de todas.",
      title1: "g y sus polinomios de Taylor",
      text1: "Todas las derivadas de g en 0 valen 0, así que todo Tₙ es la recta cero.",
      title2: "Cerca de 0, en escala logarítmica",
      text2: "Cuando x → 0, g queda debajo de x², x⁶ y x¹⁰: debajo de cualquier potencia de x.",
    },
  },
} as const;

const num = (v: number, digits: number, locale: Locale) => formatFixed(v, digits, decimalOf(locale));
const sci = (v: number, digits: number, locale: Locale) => formatScientific(v, digits, decimalOf(locale));
const SUPERSCRIPT = "⁰¹²³⁴⁵⁶⁷⁸⁹";
/** A tick of a logarithmic axis: 10ⁿ, with 1 for n = 0. */
const powerOfTen = (n: number) => (n === 0 ? "1" : `10${n < 0 ? "⁻" : ""}${String(Math.abs(n)).replace(/\d/g, (d) => SUPERSCRIPT[Number(d)]!)}`);
const percent = (fraction: number, locale: Locale) => {
  const v = fraction * 100;
  const s = num(v, v >= 10 ? 0 : v >= 1 ? 1 : 2, locale);
  return locale === "es" ? `${s}\u00a0%` : `${s}%`;
};

/**
 * A curve through data points, cut where it leaves the plot's y range: a polynomial that runs off the top
 * stops at the edge, and comes back in where it re-enters, instead of being flattened along the border.
 */
function clipped(p: Plot, points: readonly Pt[]): string {
  const [lo, hi] = p.y;
  const inside = (y: number) => Number.isFinite(y) && y >= lo && y <= hi;
  const cross = (a: Pt, b: Pt, edge: number): Pt => [a[0] + ((edge - a[1]) / (b[1] - a[1])) * (b[0] - a[0]), edge];
  const edgeOf = (y: number) => (y > hi ? hi : lo);
  const at = (q: Pt) => pt(p.sx(q[0]), p.sy(q[1]));
  let d = "";
  points.forEach((q, i) => {
    const prev = points[i - 1];
    const now = inside(q[1]);
    if (!prev) {
      if (now) d += `M${at(q)}`;
      return;
    }
    const before = inside(prev[1]);
    const finite = Number.isFinite(prev[1]) && Number.isFinite(q[1]);
    if (before && now) d += `L${at(q)}`;
    else if (before && finite) d += `L${at(cross(prev, q, edgeOf(q[1])))}`;
    else if (now) d += finite ? `M${at(cross(prev, q, edgeOf(prev[1])))}L${at(q)}` : `M${at(q)}`;
    else if (finite && edgeOf(prev[1]) !== edgeOf(q[1])) d += `M${at(cross(prev, q, edgeOf(prev[1])))}L${at(cross(prev, q, edgeOf(q[1])))}`;
  });
  return d;
}

/** A function drawn over the plot's x range. */
const curve = (p: Plot, fn: (x: number) => number, n = 160, from = p.x[0], to = p.x[1]) => clipped(p, sample(from, to, n, fn));

/** A plane with the same scale across and up, for the complex plane. */
function plane(w: number, u: readonly [number, number], v: readonly [number, number], pad = 10) {
  const scale = (w - 2 * pad) / (u[1] - u[0]);
  const h = Math.round((v[1] - v[0]) * scale + 2 * pad);
  return { w, h, u, v, sx: (x: number) => pad + (x - u[0]) * scale, sy: (y: number) => pad + (v[1] - y) * scale };
}
type Plane = ReturnType<typeof plane>;

function PlaneAxes({ q }: { q: Plane }) {
  return (
    <g>
      <line x1={f1(q.sx(q.u[0]))} x2={f1(q.sx(q.u[1]))} y1={f1(q.sy(0))} y2={f1(q.sy(0))} stroke={C.muted} strokeWidth={1} />
      <line x1={f1(q.sx(0))} x2={f1(q.sx(0))} y1={f1(q.sy(q.v[1]))} y2={f1(q.sy(q.v[0]))} stroke={C.muted} strokeWidth={1} />
      <Text x={q.sx(q.u[1])} y={q.sy(0) - 6} size={12} anchor="end" color={C.muted}>
        Re z
      </Text>
      <Text x={q.sx(0) + 5} y={q.sy(q.v[1]) + 10} size={12} color={C.muted}>
        Im z
      </Text>
    </g>
  );
}

/** A singularity: a cross, in ink, as the simulation marks it. */
function Cross({ x, y, size = 6 }: { x: number; y: number; size?: number }) {
  return (
    <g stroke={C.ink} strokeWidth={2.25} strokeLinecap="round">
      <line x1={f1(x - size)} y1={f1(y - size)} x2={f1(x + size)} y2={f1(y + size)} />
      <line x1={f1(x - size)} y1={f1(y + size)} x2={f1(x + size)} y2={f1(y - size)} />
    </g>
  );
}

/** One panel of a comparison, 280 × 170: the comparison's text, read by screen readers, describes it. */
function Panel({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 280 170" aria-hidden="true" className="mx-auto block h-auto w-full max-w-sm">
      {children}
    </svg>
  );
}

function Dot({ x, y, color, r = 3.5 }: { x: number; y: number; color: string; r?: number }) {
  return <circle cx={f1(x)} cy={f1(y)} r={r} fill={color} stroke={C.surface} strokeWidth={1.25} />;
}

/** Lesson 1: near its point, a smooth curve and its tangent line become hard to tell apart. */
function TangentZoom({ locale }: FigureProps) {
  const tx = TEXT[locale].zoom;
  const views = tangentZoom();
  return (
    <div>
      <Sequence
        label={tx.label}
        items={views.map((v, i) => {
          const p = plot(150, 150, { l: 5, r: 5, t: 5, b: 5 }, [-v.w, v.w], [-v.w, v.w]);
          const next = views[i + 1];
          const text = tx.text(percent(v.relative, locale));
          const edge = v.w * 0.96;
          return {
            title: tx.titles[i],
            text,
            svg: (
              <Svg w={150} h={150} label={`${tx.titles[i]}. ${text}`} className="mx-auto max-w-[11rem]">
                <line x1={p.sx(-v.w)} x2={p.sx(v.w)} y1={f1(p.sy(0))} y2={f1(p.sy(0))} stroke={C.border} strokeWidth={1.5} />
                <line x1={f1(p.sx(0))} x2={f1(p.sx(0))} y1={p.sy(v.w)} y2={p.sy(-v.w)} stroke={C.border} strokeWidth={1.5} />
                {next && (
                  <rect
                    x={f1(p.sx(-next.w))}
                    y={f1(p.sy(next.w))}
                    width={f1(p.sx(next.w) - p.sx(-next.w))}
                    height={f1(p.sy(-next.w) - p.sy(next.w))}
                    fill="none"
                    stroke={C.muted}
                    strokeWidth={1.25}
                    strokeDasharray="3 3"
                  />
                )}
                <path d={curve(p, (x) => x, 2)} fill="none" stroke={C.blue} strokeWidth={4.5} strokeLinecap="round" opacity={0.75} />
                <path d={curve(p, sine, 90)} fill="none" stroke={C.ink} strokeWidth={1.75} />
                <line x1={f1(p.sx(edge))} x2={f1(p.sx(edge))} y1={f1(p.sy(sine(edge)))} y2={f1(p.sy(edge))} stroke={C.ink} strokeWidth={1.25} />
              </Svg>
            ),
          };
        })}
      />
      <Legend
        items={[
          { label: TEXT[locale].sine, color: C.ink },
          { label: tx.tangent, color: C.blue },
          { label: tx.next, color: C.muted, dash: "3 3" },
        ]}
      />
    </div>
  );
}

const ORDER_DASH = ["2 4", "8 4", undefined] as const;

/** Lesson 1, step 1: each order matches one more derivative at a, and follows the curve farther. */
function DerivativeMatching({ locale }: FigureProps) {
  const tx = TEXT[locale].match;
  const p = plot(280, 210, { l: 26, r: 10, t: 12, b: 24 }, MATCH.x, [-1.4, 5.6]);
  const label = (n: number, x: number, y: number, anchor: "start" | "end" = "start") => (
    <Text x={p.sx(x)} y={p.sy(y)} size={13} anchor={anchor}>
      T{["₀", "₁", "₂"][n]}
    </Text>
  );
  return (
    <div>
      <Svg w={280} h={210} label={tx.label} className="mx-auto max-w-xs">
        <Axes p={p} xs={[-2, -1, 0, 1]} ys={[0, 2, 4]} fmtX={tick(locale)} />
        {MATCH.orders.map((n, i) => (
          <path key={n} d={curve(p, polynomial(MATCH.fn, MATCH.a, n))} fill="none" stroke={C.blue} strokeWidth={2.25} strokeDasharray={ORDER_DASH[i]} strokeLinecap="round" />
        ))}
        <path d={curve(p, Math.exp)} fill="none" stroke={C.ink} strokeWidth={2} />
        <circle cx={f1(p.sx(0))} cy={f1(p.sy(1))} r={4} fill={C.ink} stroke={C.surface} strokeWidth={1.5} />
        <Text x={p.sx(1.3)} y={p.sy(4.9)} size={13} anchor="end">
          eˣ
        </Text>
        {label(0, 1.6, 0.35, "end")}
        {label(1, -1.25, -0.95)}
        {label(2, -2.1, 1.85)}
      </Svg>
      <Legend items={MATCH.orders.map((n, i) => ({ label: tx.orders[i], color: C.blue, dash: ORDER_DASH[i] ?? false }))} />
    </div>
  );
}

/** Lesson 1, step 2: differentiating (x − a)ᵏ; at x = a only the diagonal, k!, is left. */
function FactorialDiagonal({ locale }: FigureProps) {
  const tx = TEXT[locale].diagonal;
  const SUP = ["", "", "²", "³"];
  const cw = 62;
  const ch = 32;
  const x0 = 16;
  const y0 = 44;
  const entry = (k: number, j: number) => {
    const { coefficient, power } = powerDerivative(k, j);
    if (coefficient === 0) return "0";
    if (power === 0) return String(coefficient);
    return `${coefficient === 1 ? "" : coefficient}(x−a)${SUP[power]}`;
  };
  return (
    <Svg w={280} h={226} label={tx.label} className="mx-auto max-w-xs">
      <Text x={x0 + 2 * cw} y={16} size={12.5} anchor="middle" color={C.muted}>
        {tx.times}
      </Text>
      {[0, 1, 2, 3].map((j) => (
        <text key={j} x={f1(x0 + (j + 0.5) * cw)} y={y0 - 9} textAnchor="middle" fontSize={13} fill={C.muted}>
          {j}
        </text>
      ))}
      {[0, 1, 2, 3].map((k) =>
        [0, 1, 2, 3].map((j) => {
          const diagonal = j === k;
          return (
            <g key={`${k}-${j}`}>
              <rect x={x0 + j * cw} y={y0 + k * ch} width={cw} height={ch} fill={diagonal ? C.blue : "none"} fillOpacity={diagonal ? 0.16 : undefined} stroke={C.border} strokeWidth={1.25} />
              <text
                x={f1(x0 + (j + 0.5) * cw)}
                y={f1(y0 + (k + 0.5) * ch)}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={diagonal ? 15 : 12.5}
                fontWeight={diagonal ? "bold" : undefined}
                fill={diagonal ? C.ink : C.muted}
              >
                {entry(k, j)}
              </text>
            </g>
          );
        }),
      )}
      <Text x={x0 + 2 * cw} y={y0 + 4 * ch + 24} size={13} anchor="middle">
        {tx.note}
      </Text>
    </Svg>
  );
}

/** Lesson 1, worked example: near the center each new term of sin x adds more correct digits than the last. */
function DigitsPerTerm({ locale }: FigureProps) {
  const tx = TEXT[locale].digits;
  const d = digitsPerTerm();
  const p = plot(360, 210, { l: 34, r: 14, t: 24, b: 32 }, [0, 10], [0, 12]);
  const points = d.orders.map((n, i) => [p.sx(n), p.sy(d.digits[i]!)] as const);
  const list = d.digits.map((v) => num(v, 1, locale)).join(", ");
  return (
    <div>
      <Svg w={360} h={210} label={tx.label(list)}>
        <Axes p={p} xs={d.orders} ys={[0, 4, 8, 12]} xLabel={tx.x} />
        <Text x={4} y={14} size={13} color={C.muted}>
          {tx.y}
        </Text>
        <path d={points.map(([x, y], i) => `${i ? "L" : "M"}${pt(x, y)}`).join("")} fill="none" stroke={C.blue} strokeWidth={2} />
        {points.map(([x, y], i) => (
          <Dot key={i} x={x} y={y} color={C.blue} r={4.5} />
        ))}
        {d.gains.map((g, i) => {
          const [ax, ay] = points[i]!;
          const [bx, by] = points[i + 1]!;
          return (
            <Text key={i} x={(ax + bx) / 2 - 6} y={(ay + by) / 2 - 6} size={13} anchor="end">
              +{num(g, 1, locale)}
            </Text>
          );
        })}
      </Svg>
      <DataTable head={tx.head} rows={d.orders.map((n, i) => [String(n), sci(d.errors[i]!, 1, locale), num(d.digits[i]!, 1, locale)])} />
    </div>
  );
}

/** Lesson 2, step 2: the weight keeps one sign, so f^(n+1) comes out of the integral at a mean value ξ. */
function RemainderXi({ locale }: FigureProps) {
  const tx = TEXT[locale].xi;
  const r = remainderXi();
  const top = plot(280, 250, { l: 30, r: 44, t: 16, b: 130 }, [0, 1], [0.8, 2.9]);
  const bottom = plot(280, 250, { l: 30, r: 44, t: 150, b: 26 }, [0, 1], [0, 0.6]);
  const area = `${curve(bottom, r.weight, 60)}L${pt(bottom.sx(1), bottom.sy(0))}L${pt(bottom.sx(0), bottom.sy(0))}Z`;
  return (
    <Svg w={280} h={250} label={tx.label(num(r.mean, 2, locale), num(r.xi, 2, locale))} className="mx-auto max-w-xs">
      <Axes p={top} xs={[]} ys={[1, 2]} />
      <Axes p={bottom} xs={[0, 0.5, 1]} ys={[0]} fmtX={tick(locale)} />
      <Text x={bottom.sx(1) + 12} y={bottom.sy(0) + 5} size={14} italic color={C.muted}>
        t
      </Text>
      <path d={area} fill={C.muted} fillOpacity={0.22} stroke={C.muted} strokeWidth={1.5} />
      <line x1={f1(top.sx(r.xi))} x2={f1(top.sx(r.xi))} y1={f1(top.sy(r.mean))} y2={f1(bottom.sy(0))} stroke={C.ink} strokeWidth={1.25} strokeDasharray="2 3" />
      <line x1={f1(top.sx(0))} x2={f1(top.sx(1))} y1={f1(top.sy(r.mean))} y2={f1(top.sy(r.mean))} stroke={C.ink} strokeWidth={1.5} strokeDasharray="7 4" />
      <path d={curve(top, Math.exp, 60)} fill="none" stroke={C.ink} strokeWidth={2.25} />
      <Dot x={top.sx(r.xi)} y={top.sy(r.mean)} color={C.ink} r={4.5} />
      <Text x={top.sx(1) + 5} y={top.sy(r.mean) + 5} size={13}>
        {tx.mean}
      </Text>
      <Text x={top.sx(0.04)} y={top.sy(2.55)} size={13}>
        {tx.derivative}
      </Text>
      <Text x={top.sx(r.xi) + 6} y={bottom.sy(0) - 8} size={14} italic>
        ξ
      </Text>
      <Text x={bottom.sx(0.42)} y={bottom.sy(0.4)} size={13}>
        {tx.weight}
      </Text>
    </Svg>
  );
}

/** Lesson 2, step 3: the error stays inside Lagrange's band, whose width follows M along the interval. */
function LagrangeBand({ locale }: FigureProps) {
  const tx = TEXT[locale].band;
  const rows = lagrangeBand();
  const p = plot(280, 214, { l: 28, r: 10, t: 12, b: 24 }, [-1.5, 1.5], [-2.7, 2.7]);
  const upper = rows.map((q) => `${pt(p.sx(q.x), p.sy(q.bound))}`);
  const lower = rows.map((q) => `${pt(p.sx(q.x), p.sy(-q.bound))}`).reverse();
  return (
    <div>
      <Svg w={280} h={214} label={tx.label} className="mx-auto max-w-xs">
        <Axes p={p} xs={[-1, 0, 1]} ys={[-2, 0, 2]} fmtX={tick(locale)} />
        <path d={`M${upper.join("L")}L${lower.join("L")}Z`} fill={C.orange} fillOpacity={0.14} />
        <path d={clipped(p, rows.map((q) => [q.x, q.bound]))} fill="none" stroke={C.orange} strokeWidth={1.75} />
        <path d={clipped(p, rows.map((q) => [q.x, -q.bound]))} fill="none" stroke={C.orange} strokeWidth={1.75} />
        <path d={clipped(p, rows.map((q) => [q.x, q.error]))} fill="none" stroke={C.blue} strokeWidth={2.5} />
        <Text x={p.sx(-0.85)} y={p.sy(-1.5)} size={13} anchor="middle">
          M = 1
        </Text>
        <Text x={p.sx(0.85)} y={p.sy(-1.5)} size={13} anchor="middle">
          M = eˣ
        </Text>
      </Svg>
      <Legend
        items={[
          { label: tx.error, color: C.blue },
          { label: tx.bound, color: C.orange, area: true },
        ]}
      />
    </div>
  );
}

/** Lesson 2, worked example: x − x³/6 read as T₃ and as T₄, and the true error. */
function BoundVsError({ locale }: FigureProps) {
  const tx = TEXT[locale].versus;
  const rows = boundVsError(0.04, 1.6);
  const p = plot(360, 224, { l: 44, r: 14, t: 22, b: 30 }, [0, 1.6], [-9, 0]);
  const log = (key: "error" | "asT3" | "asT4") => clipped(p, rows.map((q) => [q.x, Math.log10(q[key])]));
  const at = boundVsError(0.5, 0.5, 1)[0]!;
  return (
    <div>
      <Svg w={360} h={224} label={tx.label(sci(at.error, 2, locale), sci(at.asT3, 2, locale), sci(at.asT4, 2, locale))}>
        <Axes p={p} xs={[0, 0.5, 1, 1.5]} ys={[0, -3, -6, -9]} fmtX={tick(locale)} fmtY={powerOfTen} xLabel="x" />
        <line x1={f1(p.sx(0.5))} x2={f1(p.sx(0.5))} y1={p.m.t} y2={p.h - p.m.b} stroke={C.muted} strokeWidth={1.25} strokeDasharray="2 3" />
        <Text x={p.sx(0.5)} y={p.m.t - 7} size={12.5} anchor="middle" color={C.muted}>
          x = {num(0.5, 1, locale)}
        </Text>
        <path d={log("asT3")} fill="none" stroke={C.orange} strokeWidth={2} />
        <path d={log("error")} fill="none" stroke={C.blue} strokeWidth={4} />
        <path d={log("asT4")} fill="none" stroke={C.orange} strokeWidth={2} strokeDasharray="7 4" />
        <Dot x={p.sx(0.5)} y={p.sy(Math.log10(at.asT3))} color={C.orange} />
        <Dot x={p.sx(0.5)} y={p.sy(Math.log10(at.error))} color={C.blue} />
      </Svg>
      <Legend
        items={[
          { label: tx.error, color: C.blue },
          { label: tx.asT3, color: C.orange },
          { label: tx.asT4, color: C.orange, dash: "7 4" },
        ]}
      />
    </div>
  );
}

/** Lesson 2, worked example: the bound for ln 1.5 falls with the order until it passes the target. */
function LnBoundSteps({ locale }: FigureProps) {
  const tx = TEXT[locale].steps;
  const { rows, needed } = lnSteps(LN_TARGET);
  const p = plot(360, 224, { l: 44, r: 14, t: 22, b: 30 }, [-0.6, 19.6], [-8, 0]);
  const target = sci(LN_TARGET, 0, locale);
  const y = (v: number) => p.sy(Math.log10(v));
  const line = (key: "bound" | "error") => rows.map((r, i) => `${i ? "L" : "M"}${pt(p.sx(r.n), y(r[key]))}`).join("");
  return (
    <div>
      <Svg w={360} h={224} label={tx.label(String(needed), target)}>
        <Axes p={p} xs={[0, 4, 8, 12, 16]} ys={[0, -2, -4, -6, -8]} fmtY={powerOfTen} xLabel="n" />
        <line x1={f1(p.sx(needed))} x2={f1(p.sx(needed))} y1={p.m.t} y2={p.h - p.m.b} stroke={C.muted} strokeWidth={1.25} strokeDasharray="2 3" />
        <Text x={p.sx(needed)} y={p.m.t - 7} size={12.5} anchor="middle">
          n = {needed}
        </Text>
        <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(y(LN_TARGET))} y2={f1(y(LN_TARGET))} stroke={C.ink} strokeWidth={1.5} strokeDasharray="7 4" />
        <Text x={p.sx(0)} y={y(LN_TARGET) + 17} size={13}>
          {tx.target(target)}
        </Text>
        <path d={line("bound")} fill="none" stroke={C.orange} strokeWidth={1.5} />
        <path d={line("error")} fill="none" stroke={C.blue} strokeWidth={1.5} />
        {rows.map((r) => (
          <g key={r.n}>
            <Dot x={p.sx(r.n)} y={y(r.bound)} color={C.orange} />
            <Dot x={p.sx(r.n)} y={y(r.error)} color={C.blue} r={3} />
          </g>
        ))}
      </Svg>
      <Legend
        items={[
          { label: tx.bound, color: C.orange },
          { label: tx.error, color: C.blue },
        ]}
      />
      <DataTable head={tx.head} rows={rows.map((r) => [String(r.n), sci(r.bound, 2, locale), sci(r.error, 2, locale)])} />
    </div>
  );
}

const TERM_CASES = [
  { x: 0.7, color: C.blue, dash: undefined },
  { x: 0.95, color: C.blue, dash: "8 4" },
  { x: 1.1, color: C.magenta, dash: undefined },
] as const;

/** Lesson 3: the ratio test made visible: inside the interval the terms shrink, outside they end up growing. */
function TermRatio({ locale }: FigureProps) {
  const tx = TEXT[locale].terms;
  const p = plot(360, 224, { l: 44, r: 14, t: 22, b: 30 }, [0, 41], [-8, 1]);
  return (
    <div>
      <Svg w={360} h={224} label={tx.label}>
        <Axes p={p} xs={[1, 10, 20, 30, 40]} ys={[0, -2, -4, -6, -8]} fmtY={powerOfTen} xLabel="k" />
        <Text x={4} y={14} size={13} color={C.muted}>
          {tx.y}
        </Text>
        {TERM_CASES.map((c) => (
          <path key={c.x} d={clipped(p, termSizes(c.x).map((t) => [t.k, Math.log10(t.size)]))} fill="none" stroke={c.color} strokeWidth={2.25} strokeDasharray={c.dash} />
        ))}
        {TERM_CASES.map((c) => {
          // Above the line near its end, except the steepest, which is labelled below it, where it is alone.
          const steep = c.x < 0.9;
          const at = termSizes(c.x).at(steep ? 13 : -4)!;
          return (
            <Text key={c.x} x={p.sx(at.k)} y={p.sy(Math.log10(at.size)) + (steep ? 20 : -9)} size={13} anchor="end">
              {tx.cases(num(c.x, c.x === 0.95 ? 2 : 1, locale))}
            </Text>
          );
        })}
      </Svg>
      <Legend items={TERM_CASES.map((c) => ({ label: tx.cases(num(c.x, c.x === 0.95 ? 2 : 1, locale)), color: c.color, dash: c.dash ?? false }))} />
    </div>
  );
}

/** Lesson 3: the two ends of ln(1 + x)'s interval: at 1 the sums converge, slowly; at −1 they diverge. */
function IntervalEnds({ locale }: FigureProps) {
  const tx = TEXT[locale].ends;
  const right = partialSums(1);
  const left = partialSums(-1);
  const s20 = num(right[19]!.sum, 6, locale);
  const panel = (rows: { n: number; sum: number }[], y: readonly [number, number], ys: readonly number[], color: string, extra?: ReactNode) => {
    const p = plot(280, 170, { l: 40, r: 12, t: 12, b: 28 }, [0, 41], y);
    return (
      <Panel>
        <Axes p={p} xs={[1, 10, 20]} ys={ys} fmtY={tick(locale)} xLabel={tx.terms} />
        {extra && extra}
        <path d={clipped(p, rows.map((r) => [r.n, r.sum]))} fill="none" stroke={color} strokeWidth={1.5} />
        {rows.map((r) => (
          <Dot key={r.n} x={p.sx(r.n)} y={p.sy(r.sum)} color={color} r={2.6} />
        ))}
      </Panel>
    );
  };
  const lnTwo = plot(280, 170, { l: 40, r: 12, t: 12, b: 28 }, [0, 41], [0.45, 1.05]);
  return (
    <div>
      <p className="sr-only">{tx.label(s20)}</p>
      <Comparison
        items={[
          {
            title: "x = 1",
            text: tx.rightText(s20),
            svg: panel(
              right,
              [0.45, 1.05],
              [0.5, 0.7, 0.9],
              C.blue,
              <g>
                <line x1={lnTwo.m.l} x2={lnTwo.w - lnTwo.m.r} y1={f1(lnTwo.sy(Math.LN2))} y2={f1(lnTwo.sy(Math.LN2))} stroke={C.ink} strokeWidth={1.5} strokeDasharray="7 4" />
                <Text x={lnTwo.sx(40)} y={lnTwo.sy(Math.LN2) + 20} size={13} anchor="end">
                  ln 2
                </Text>
              </g>,
            ),
          },
          { title: "x = −1", text: tx.leftText, svg: panel(left, [-4.6, 0.2], [0, -2, -4], C.magenta) },
        ]}
      />
    </div>
  );
}

/** Lesson 3, step 2: arctan's series converges in the disc that reaches ±i; the real interval is its slice. */
function ComplexDisk({ locale }: FigureProps) {
  const tx = TEXT[locale].disk;
  const q = plane(280, [-2.1, 2.1], [-1.45, 1.45]);
  const { poles, radius } = atanPoles();
  const R = radius * (q.sx(1) - q.sx(0));
  const diag = Math.SQRT1_2 * radius;
  return (
    <Svg w={q.w} h={q.h} label={tx.label} className="mx-auto max-w-xs">
      <circle cx={f1(q.sx(0))} cy={f1(q.sy(0))} r={f1(R)} fill={C.blue} fillOpacity={0.12} stroke={C.blue} strokeWidth={1.75} />
      <PlaneAxes q={q} />
      <line x1={f1(q.sx(-radius))} x2={f1(q.sx(radius))} y1={f1(q.sy(0))} y2={f1(q.sy(0))} stroke={C.blue} strokeWidth={5} />
      <line x1={f1(q.sx(0))} y1={f1(q.sy(0))} x2={f1(q.sx(-diag))} y2={f1(q.sy(diag))} stroke={C.ink} strokeWidth={1.25} strokeDasharray="4 3" />
      <Text x={q.sx(-diag / 2) - 6} y={q.sy(diag / 2) - 4} size={13} anchor="end">
        R = 1
      </Text>
      {poles.map((s) => (
        <g key={s.im}>
          <Cross x={q.sx(s.re)} y={q.sy(s.im)} />
          <Text x={q.sx(s.re) + 11} y={q.sy(s.im) + 5} size={14} italic>
            {s.im > 0 ? "i" : "−i"}
          </Text>
        </g>
      ))}
      <Text x={q.sx(-1)} y={q.sy(0) + 17} size={12.5} anchor="middle">
        −1
      </Text>
      <Text x={q.sx(1)} y={q.sy(0) + 17} size={12.5} anchor="middle">
        1
      </Text>
      <Text x={q.sx(0)} y={q.sy(-0.62)} size={12.5} anchor="middle">
        {tx.interval}
      </Text>
      <Text x={q.sx(1.65)} y={q.sy(0.6)} size={12.5} anchor="middle" color={C.muted}>
        {tx.diverges}
      </Text>
    </Svg>
  );
}

/** Lesson 3, step 3: from one center, each function's radius is the distance to its nearest singularity. */
function NearestSingularity({ locale }: FigureProps) {
  const tx = TEXT[locale].nearest;
  const a = 0.5;
  const q = plane(280, [-1.35, 1.45], [-1.25, 1.25]);
  const [ln, geometric, atan] = nearestSingularities(a);
  const r = (v: number) => num(v, v === Math.round(v * 10) / 10 ? 1 : 2, locale);
  const segment = (re: number, im: number) => (
    <line key={`${re},${im}`} x1={f1(q.sx(a))} y1={f1(q.sy(0))} x2={f1(q.sx(re))} y2={f1(q.sy(im))} stroke={C.ink} strokeWidth={1.25} strokeDasharray="4 3" />
  );
  const all = [...ln!.singularities, ...geometric!.singularities, ...atan!.singularities];
  return (
    <Svg w={q.w} h={q.h} label={tx.label(r(ln!.radius), r(geometric!.radius), r(atan!.radius))} className="mx-auto max-w-xs">
      <PlaneAxes q={q} />
      {all.map((s) => segment(s.re, s.im))}
      {all.map((s) => (
        <Cross key={`${s.re},${s.im}`} x={q.sx(s.re)} y={q.sy(s.im)} />
      ))}
      <Dot x={q.sx(a)} y={q.sy(0)} color={C.ink} r={4.5} />
      <Text x={q.sx(a)} y={q.sy(0) + 19} size={14} anchor="middle" italic>
        a
      </Text>
      <Text x={q.sx(-0.25)} y={q.sy(0) - 7} size={13} anchor="middle">
        {r(ln!.radius)}
      </Text>
      <Text x={q.sx(0.75)} y={q.sy(0) - 7} size={13} anchor="middle">
        {r(geometric!.radius)}
      </Text>
      <Text x={q.sx(0.25) + 9} y={q.sy(0.5) + 2} size={13}>
        {r(atan!.radius)}
      </Text>
      <Text x={q.sx(-1)} y={q.sy(0) + 21} size={12.5} anchor="middle">
        ln(1 + x)
      </Text>
      <Text x={q.sx(-1)} y={q.sy(0) + 36} size={12.5} anchor="middle">
        √(1 + x)
      </Text>
      <Text x={q.sx(1.05)} y={q.sy(0) + 21} size={12.5} anchor="middle">
        1/(1 − x)
      </Text>
      {atan!.singularities.map((s) => (
        <Text key={s.im} x={q.sx(s.re) - 11} y={q.sy(s.im) + 5} size={12.5} anchor="end">
          arctan x
        </Text>
      ))}
    </Svg>
  );
}

/** Lesson 3: inside the interval, Lagrange's bound can grow with the order while the error shrinks. */
function PessimisticBound({ locale }: FigureProps) {
  const tx = TEXT[locale].pessimistic;
  const rows = pessimistic();
  const p = plot(360, 224, { l: 44, r: 14, t: 16, b: 30 }, [-0.6, 20.6], [-7, 3]);
  const y = (v: number) => p.sy(Math.log10(v));
  const line = (key: "bound" | "error") => rows.map((r, i) => `${i ? "L" : "M"}${pt(p.sx(r.n), y(r[key]))}`).join("");
  const last = rows.at(-1)!;
  return (
    <div>
      <Svg w={360} h={224} label={tx.label(num(last.bound, 0, locale), sci(last.error, 1, locale))}>
        <Axes p={p} xs={[0, 5, 10, 15, 20]} ys={[2, 0, -2, -4, -6]} fmtY={powerOfTen} xLabel="n" />
        <path d={line("bound")} fill="none" stroke={C.orange} strokeWidth={1.5} />
        <path d={line("error")} fill="none" stroke={C.blue} strokeWidth={1.5} />
        {rows.map((r) => (
          <g key={r.n}>
            <Dot x={p.sx(r.n)} y={y(r.bound)} color={C.orange} />
            <Dot x={p.sx(r.n)} y={y(r.error)} color={C.blue} />
          </g>
        ))}
      </Svg>
      <Legend
        items={[
          { label: tx.bound, color: C.orange },
          { label: tx.error, color: C.blue },
        ]}
      />
      <DataTable head={tx.head} rows={rows.map((r) => [String(r.n), sci(r.bound, 2, locale), sci(r.error, 2, locale)])} />
    </div>
  );
}

/** Lesson 3: e^(−1/x²) is smooth, its series about 0 is zero, and near 0 it is below every power of x. */
function FlatFunction({ locale }: FigureProps) {
  const tx = TEXT[locale].flat;
  const p = plot(280, 170, { l: 34, r: 12, t: 12, b: 26 }, [-3, 3], [-0.12, 1.05]);
  const z = plot(280, 170, { l: 44, r: 12, t: 12, b: 26 }, [0.15, 0.6], [-20, 0]);
  const POWERS = [2, 6, 10] as const;
  return (
    <div>
      <p className="sr-only">{tx.label}</p>
      <Comparison
        items={[
          {
            title: tx.title1,
            text: tx.text1,
            svg: (
              <Panel>
                <Axes p={p} xs={[-2, 0, 2]} ys={[0, 0.5, 1]} fmtX={tick(locale)} fmtY={tick(locale)} xLabel="x" />
                <line x1={f1(p.sx(-3))} x2={f1(p.sx(3))} y1={f1(p.sy(0))} y2={f1(p.sy(0))} stroke={C.blue} strokeWidth={4} opacity={0.75} />
                <path d={curve(p, flat, 240)} fill="none" stroke={C.ink} strokeWidth={2.25} />
                <Text x={p.sx(-2.6)} y={p.sy(0.98)} size={13}>
                  g(x)
                </Text>
                <Text x={p.sx(2.1)} y={p.sy(0) - 9} size={13} anchor="middle">
                  Tₙ(x) = 0
                </Text>
              </Panel>
            ),
          },
          {
            title: tx.title2,
            text: tx.text2,
            svg: (
              <Panel>
                <Axes p={z} xs={[0.2, 0.3, 0.4, 0.5]} ys={[0, -5, -10, -15, -20]} fmtX={tick(locale)} fmtY={powerOfTen} xLabel="x" />
                {POWERS.map((m) => (
                  <g key={m}>
                    <path d={curve(z, (x) => m * Math.log10(x), 60)} fill="none" stroke={C.muted} strokeWidth={1.75} strokeDasharray="5 3" />
                    <Text x={z.sx(0.155)} y={z.sy(m * Math.log10(0.155)) - 5} size={12.5}>
                      {`x${m === 2 ? "²" : m === 6 ? "⁶" : "¹⁰"}`}
                    </Text>
                  </g>
                ))}
                <path d={curve(z, (x) => Math.log10(flat(x)), 160)} fill="none" stroke={C.ink} strokeWidth={2.25} />
                <Text x={z.sx(0.2) + 8} y={z.sy(Math.log10(flat(0.2))) + 4} size={13}>
                  g(x)
                </Text>
              </Panel>
            ),
          },
        ]}
      />
    </div>
  );
}

/** The unit's cover: sin x and its Taylor polynomials about 0, each reaching a little farther. */
export function TaylorCoverDrawing({ label }: { label: string }): ReactNode {
  const p = plot(360, 210, { l: 6, r: 6, t: 8, b: 8 }, [-7.5, 7.5], [-2.3, 2.3]);
  const orders = [1, 3, 5, 7, 9, 11, 13, 15];
  return (
    <svg viewBox="0 0 360 210" role="img" aria-label={label} className="block h-auto w-full">
      <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(0))} y2={f1(p.sy(0))} stroke={C.border} />
      <line x1={f1(p.sx(0))} x2={f1(p.sx(0))} y1={p.m.t} y2={p.h - p.m.b} stroke={C.border} />
      {orders.map((n, i) => (
        <path key={n} d={curve(p, polynomial("sin", 0, n), 300)} fill="none" stroke={C.blue} strokeWidth={1.6} opacity={0.35 + (0.6 * i) / (orders.length - 1)} />
      ))}
      <path d={curve(p, sine, 300)} fill="none" stroke={C.ink} strokeWidth={2.25} />
    </svg>
  );
}

export const TAYLOR_FIGURES = {
  "tangent-zoom": TangentZoom,
  "derivative-matching": DerivativeMatching,
  "factorial-diagonal": FactorialDiagonal,
  "digits-per-term": DigitsPerTerm,
  "remainder-xi": RemainderXi,
  "lagrange-band": LagrangeBand,
  "bound-vs-error": BoundVsError,
  "ln-bound-steps": LnBoundSteps,
  "term-ratio": TermRatio,
  "interval-ends": IntervalEnds,
  "complex-disk": ComplexDisk,
  "nearest-singularity": NearestSingularity,
  "pessimistic-bound": PessimisticBound,
  "flat-function": FlatFunction,
} as const;
