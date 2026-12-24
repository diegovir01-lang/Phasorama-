import type { ReactNode } from "react";
import type { Locale } from "@/lib/learn/model";
import { evaluate } from "@phasorama/sims/riemann";
import { Axes, C, f1, Legend, plot, type Plot, type Pt, type FigureProps, sample, Svg, Text, tick } from "./kit";
import { BEND, COVER_STRIPS, levelStrips, LOGLOG_RULES, loglogErrors, loglogSlope, SIGNED_ROOT, type Strip } from "./riemann-data";

/**
 * The integration unit's figures (ADR-033). Colors keep one meaning in every figure of the unit, as in the
 * simulation: blue, strips and areas that add; orange, strips and areas below the axis, which subtract; magenta,
 * the chord, the trapezoid rule's straight top. Ink draws the curves, the points where a rule reads f and the
 * tangent; rules compared on the log-log plot are all ink and differ by dash and marker, each named at its end.
 */

const num = (locale: Locale) => (x: number, digits: number) => x.toFixed(digits).replace(".", locale === "es" ? "," : ".");
const signed = (locale: Locale) => (x: number, digits: number) => (x < 0 ? `−${num(locale)(-x, digits)}` : num(locale)(x, digits));

const TEXT = {
  en: {
    leftright: {
      label: (l: string, r: string) =>
        `Two panels, each showing the curve y = x² from 0 to 2 in ink with four blue rectangles of width 0.5 under it. In the left panel each rectangle takes the height of the curve at its left end, marked with a dot, so every rectangle lies under the curve: the left sum, ${l}. In the right panel each takes the height at its right end, so every rectangle pokes above the curve: the right sum, ${r}.`,
      left: (v: string) => `left sum: L₄ = ${v}`,
      right: (v: string) => `right sum: R₄ = ${v}`,
    },
    signed: {
      label:
        "The curve y = x³ − 3x from 0 to 2, in ink. It starts at 0, dips below the axis to −2 at x = 1 and comes back up through the axis at x = √3, near 1.73, ending at 2. The area between the curve and the axis from 0 to √3, below the axis, is shaded orange and marked −9/4; the small area from √3 to 2, above it, is shaded blue and marked +1/4.",
      below: "counts as negative",
      above: "counts as positive",
    },
    midpoint: {
      label:
        "One strip of a curve that bends upward, from xᵢ to xᵢ₊₁ with its middle mᵢ between them. A blue rectangle rises to the height of the curve at mᵢ, marked with a dot. A dashed ink line, the tangent at mᵢ, crosses the rectangle's top there: on the left half it lies below the top and on the right half above it, and the two small triangles between them, shaded, have the same area. A magenta chord joins the curve's two ends over the strip and lies above the curve everywhere inside it.",
      rect: "midpoint rectangle",
      tangent: "tangent at mᵢ",
      chord: "chord: the trapezoid's top",
      xs: ["xᵢ", "mᵢ", "xᵢ₊₁"],
    },
    loglog: {
      label: (l: string, m: string, s: string) =>
        `The errors of three rules for the work of the force 4/x² from 1 to 4, against the number of strips n from 1 to 256, both on logarithmic scales; the vertical axis runs from 10 down to 10⁻¹⁰. Each rule's points fall on a straight line: the left sum's, solid with filled circles, falls gently, with slope ${l}; the midpoint rule's, dashed with hollow circles, twice as steeply, slope ${m}; Simpson's rule's, dotted with squares, steepest, slope ${s}, reaching below 10⁻⁹ at n = 256.`,
      x: "n, strips",
      y: "|I − Sₙ|",
      names: { left: "left sum", midpoint: "midpoint", simpson: "Simpson" },
      slope: (v: string) => `slope ${v}`,
    },
  },
  es: {
    leftright: {
      label: (l: string, r: string) =>
        `Dos paneles, cada uno con la curva y = x² de 0 a 2 en tinta y cuatro rectángulos azules de ancho 0,5 bajo ella. En el panel izquierdo cada rectángulo toma la altura de la curva en su extremo izquierdo, marcado con un punto, así que cada rectángulo queda bajo la curva: la suma por la izquierda, ${l}. En el panel derecho cada uno toma la altura en su extremo derecho, así que cada rectángulo sobresale de la curva: la suma por la derecha, ${r}.`,
      left: (v: string) => `por la izquierda: L₄ = ${v}`,
      right: (v: string) => `por la derecha: R₄ = ${v}`,
    },
    signed: {
      label:
        "La curva y = x³ − 3x de 0 a 2, en tinta. Empieza en 0, baja bajo el eje hasta −2 en x = 1 y vuelve a subir cruzando el eje en x = √3, cerca de 1,73, hasta terminar en 2. El área entre la curva y el eje de 0 a √3, bajo el eje, está sombreada en naranja y marcada −9/4; la pequeña área de √3 a 2, sobre él, está sombreada en azul y marcada +1/4.",
      below: "cuenta como negativa",
      above: "cuenta como positiva",
    },
    midpoint: {
      label:
        "Una franja de una curva que se curva hacia arriba, de xᵢ a xᵢ₊₁ con su punto medio mᵢ entre ellos. Un rectángulo azul sube hasta la altura de la curva en mᵢ, marcada con un punto. Una recta discontinua de tinta, la tangente en mᵢ, cruza ahí el techo del rectángulo: en la mitad izquierda queda por debajo del techo y en la derecha por encima, y los dos triangulitos entre ellos, sombreados, tienen la misma área. Una cuerda magenta une los dos extremos de la curva sobre la franja y queda por encima de la curva en todo su interior.",
      rect: "rectángulo del punto medio",
      tangent: "tangente en mᵢ",
      chord: "cuerda: el techo del trapecio",
      xs: ["xᵢ", "mᵢ", "xᵢ₊₁"],
    },
    loglog: {
      label: (l: string, m: string, s: string) =>
        `Los errores de tres reglas para el trabajo de la fuerza 4/x² de 1 a 4, contra el número de franjas n de 1 a 256, ambos en escalas logarítmicas; el eje vertical va de 10 a 10⁻¹⁰. Los puntos de cada regla caen sobre una recta: la de la suma por la izquierda, continua con círculos llenos, baja suave, con pendiente ${l}; la de la regla del punto medio, discontinua con círculos huecos, el doble de empinada, pendiente ${m}; la de la regla de Simpson, punteada con cuadrados, la más empinada, pendiente ${s}, y llega por debajo de 10⁻⁹ en n = 256.`,
      x: "n, franjas",
      y: "|I − Sₙ|",
      names: { left: "izquierda", midpoint: "punto medio", simpson: "Simpson" },
      slope: (v: string) => `pendiente ${v}`,
    },
  },
} as const;

/** A rule's strips as rectangles from the axis, blue above it and orange below, with a dot where f was read. */
function Strips({ p, strips, dots = true }: { p: Plot; strips: readonly Strip[]; dots?: boolean }) {
  return (
    <g>
      {strips.map((s, i) => {
        const top = Math.max(s.height, 0);
        const bottom = Math.min(s.height, 0);
        const color = s.height >= 0 ? C.blue : C.orange;
        return (
          <rect
            key={i}
            x={f1(p.sx(s.x0))}
            y={f1(p.sy(top))}
            width={f1(p.sx(s.x1) - p.sx(s.x0))}
            height={f1(p.sy(bottom) - p.sy(top))}
            fill={color}
            fillOpacity={0.2}
            stroke={color}
            strokeWidth={1.25}
          />
        );
      })}
      {dots && strips.map((s, i) => <circle key={`d${i}`} cx={f1(p.sx(s.at))} cy={f1(p.sy(s.height))} r={3} fill={C.ink} />)}
    </g>
  );
}

/** Lesson 1: the left and right sums of x² on [0, 2] with four strips, side by side. */
function LeftRight({ locale, numbers }: FigureProps) {
  const t = TEXT[locale].leftright;
  const v = (x: number) => num(locale)(x, 2);
  const panel = (rule: "left" | "right") => {
    const p = plot(180, 200, { l: 26, r: 10, t: 30, b: 24 }, [0, 2.05], [0, 4.3]);
    return (
      <g>
        <Axes p={p} xs={[0, 1, 2]} ys={[0, 2, 4]} fmtX={tick(locale)} fmtY={tick(locale)} />
        <Strips p={p} strips={levelStrips("square", rule, 4)} />
        <path d={p.line(sample(0, 2, 80, (x) => x * x))} fill="none" stroke={C.ink} strokeWidth={2} />
        <Text x={p.m.l + 2} y={16} size={13}>
          {rule === "left" ? t.left(v(numbers.left4!)) : t.right(v(numbers.right4!))}
        </Text>
      </g>
    );
  };
  return (
    <Svg w={360} h={200} label={t.label(v(numbers.left4!), v(numbers.right4!))}>
      {panel("left")}
      <g transform="translate(180,0)">{panel("right")}</g>
    </Svg>
  );
}

/** Lesson 1: the signed area of x³ − 3x on [0, 2]. */
function Signed({ locale }: FigureProps) {
  const t = TEXT[locale].signed;
  const f = (x: number) => x * x * x - 3 * x;
  const p = plot(360, 210, { l: 34, r: 14, t: 14, b: 26 }, [0, 2.1], [-2.3, 2.3]);
  const region = (a: number, b: number) => {
    const curve = sample(a, b, 60, f).map(([x, y]) => [p.sx(x), p.sy(y)] as Pt);
    const pts: Pt[] = [[p.sx(a), p.sy(0)], ...curve, [p.sx(b), p.sy(0)]];
    return pts.map(([x, y], i) => `${i ? "L" : "M"}${f1(x)} ${f1(y)}`).join("") + "Z";
  };
  return (
    <div>
      <Svg w={360} h={210} label={t.label}>
        <Axes p={p} xs={[0, 1, 2]} ys={[-2, 0, 2]} fmtX={tick(locale)} fmtY={tick(locale)} />
        <path d={region(0, SIGNED_ROOT)} fill={C.orange} fillOpacity={0.3} stroke="none" />
        <path d={region(SIGNED_ROOT, 2)} fill={C.blue} fillOpacity={0.35} stroke="none" />
        <path d={p.line(sample(0, 2, 120, f))} fill="none" stroke={C.ink} strokeWidth={2} />
        <line x1={f1(p.sx(SIGNED_ROOT))} x2={f1(p.sx(SIGNED_ROOT))} y1={f1(p.sy(0) - 4)} y2={f1(p.sy(0) + 4)} stroke={C.ink} strokeWidth={1.5} />
        <Text x={p.sx(SIGNED_ROOT) + 4} y={p.sy(0) + 17} size={13}>
          √3
        </Text>
        <Text x={p.sx(0.95)} y={p.sy(-0.95)} anchor="middle">
          −9/4
        </Text>
        <line x1={f1(p.sx(1.56))} y1={f1(p.sy(1.05))} x2={f1(p.sx(1.88))} y2={f1(p.sy(0.4))} stroke={C.ink} strokeWidth={1} />
        <Text x={p.sx(1.53)} y={p.sy(1.2)} anchor="end">
          +1/4
        </Text>
      </Svg>
      <Legend
        items={[
          { label: t.above, color: C.blue, area: true },
          { label: t.below, color: C.orange, area: true },
        ]}
      />
    </div>
  );
}

/** Lesson 2: one strip, its midpoint rectangle, the tangent at the middle and the chord. */
function Midpoint({ locale }: FigureProps) {
  const t = TEXT[locale].midpoint;
  const { f, slope, x0, x1 } = BEND;
  const m = (x0 + x1) / 2;
  const fm = f(m);
  const tangent = (x: number) => fm + slope(m) * (x - m);
  const p = plot(360, 220, { l: 14, r: 14, t: 12, b: 26 }, [0.2, 1.8], [0, 3.1]);
  const tri = (pts: readonly Pt[]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${f1(p.sx(x))} ${f1(p.sy(y))}`).join("") + "Z";
  return (
    <div>
      <Svg w={360} h={220} label={t.label}>
        <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(0))} y2={f1(p.sy(0))} stroke={C.ink} strokeWidth={1.25} />
        <rect x={f1(p.sx(x0))} y={f1(p.sy(fm))} width={f1(p.sx(x1) - p.sx(x0))} height={f1(p.sy(0) - p.sy(fm))} fill={C.blue} fillOpacity={0.18} stroke={C.blue} strokeWidth={1.5} />
        <path d={tri([[x0, fm], [m, fm], [x0, tangent(x0)]])} fill={C.blue} fillOpacity={0.55} stroke="none" />
        <path d={tri([[m, fm], [x1, fm], [x1, tangent(x1)]])} fill={C.blue} fillOpacity={0.55} stroke="none" />
        <path d={p.line(sample(0.25, 1.68, 100, f))} fill="none" stroke={C.ink} strokeWidth={2} />
        <line x1={f1(p.sx(x0 - 0.12))} y1={f1(p.sy(tangent(x0 - 0.12)))} x2={f1(p.sx(x1 + 0.12))} y2={f1(p.sy(tangent(x1 + 0.12)))} stroke={C.ink} strokeWidth={1.5} strokeDasharray="5 3" />
        <line x1={f1(p.sx(x0))} y1={f1(p.sy(f(x0)))} x2={f1(p.sx(x1))} y2={f1(p.sy(f(x1)))} stroke={C.magenta} strokeWidth={2.25} />
        <circle cx={f1(p.sx(m))} cy={f1(p.sy(fm))} r={3.5} fill={C.ink} />
        {[x0, m, x1].map((x, i) => (
          <g key={i}>
            <line x1={f1(p.sx(x))} x2={f1(p.sx(x))} y1={f1(p.sy(0))} y2={f1(p.sy(0) + 4)} stroke={C.ink} strokeWidth={1.25} />
            <Text x={p.sx(x)} y={p.sy(0) + 18} anchor="middle" size={13} italic>
              {t.xs[i]}
            </Text>
          </g>
        ))}
      </Svg>
      <Legend
        items={[
          { label: t.rect, color: C.blue, area: true },
          { label: t.tangent, color: C.ink, dash: true },
          { label: t.chord, color: C.magenta },
        ]}
      />
    </div>
  );
}

const POWER = ["⁰", "¹", "²", "³", "⁴", "⁵", "⁶", "⁷", "⁸", "⁹"];
const powerOf10 = (k: number) => `10${k < 0 ? "⁻" : ""}${String(Math.abs(k))
  .split("")
  .map((d) => POWER[Number(d)])
  .join("")}`;
const DASH = { left: undefined, midpoint: "6 3", simpson: "2 3" } as const;

/** Lesson 3: the errors of the left sum, the midpoint rule and Simpson's rule for the force, on log-log scales. */
function LogLog({ locale }: FigureProps) {
  const t = TEXT[locale].loglog;
  const p = plot(360, 262, { l: 42, r: 102, t: 26, b: 34 }, [-0.08, Math.log10(256) + 0.08], [-10.3, 1.3]);
  const ns = [1, 4, 16, 64, 256];
  const slope = (rule: (typeof LOGLOG_RULES)[number]) => signed(locale)(loglogSlope(rule), 2);
  return (
    <div>
      <Svg w={360} h={262} label={t.label(slope("left"), slope("midpoint"), slope("simpson"))}>
        <g fontSize={12.5} fill={C.muted}>
          {[0, -3, -6, -9].map((k) => (
            <g key={k}>
              <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(k))} y2={f1(p.sy(k))} stroke={C.border} />
              <text x={p.m.l - 6} y={f1(p.sy(k))} textAnchor="end" dominantBaseline="middle" className="font-mono">
                {powerOf10(k)}
              </text>
            </g>
          ))}
          {ns.map((n) => (
            <g key={n}>
              <line x1={f1(p.sx(Math.log10(n)))} x2={f1(p.sx(Math.log10(n)))} y1={p.m.t} y2={p.h - p.m.b} stroke={C.border} />
              <text x={f1(p.sx(Math.log10(n)))} y={p.h - p.m.b + 16} textAnchor="middle" className="font-mono">
                {n}
              </text>
            </g>
          ))}
          <text x={p.w - p.m.r} y={p.h - 3} textAnchor="end" fontSize={13}>
            {t.x}
          </text>
        </g>
        {LOGLOG_RULES.map((rule) => {
          const pts = loglogErrors(rule).map(({ n, error }) => [p.sx(Math.log10(n)), p.sy(Math.log10(error))] as Pt);
          const last = pts.at(-1)!;
          return (
            <g key={rule}>
              <path d={pts.map(([x, y], i) => `${i ? "L" : "M"}${f1(x)} ${f1(y)}`).join("")} fill="none" stroke={C.ink} strokeWidth={1.75} strokeDasharray={DASH[rule]} />
              {pts.map(([x, y], i) =>
                rule === "simpson" ? (
                  <rect key={i} x={f1(x - 3.25)} y={f1(y - 3.25)} width={6.5} height={6.5} fill={C.surface} stroke={C.ink} strokeWidth={1.5} />
                ) : (
                  <circle key={i} cx={f1(x)} cy={f1(y)} r={3.5} fill={rule === "left" ? C.ink : C.surface} stroke={C.ink} strokeWidth={1.5} />
                ),
              )}
              <Text x={last[0] + 8} y={last[1] - 7} size={12.5}>
                {t.names[rule]}
              </Text>
              <Text x={last[0] + 8} y={last[1] + 8} size={12} color={C.muted}>
                {t.slope(slope(rule))}
              </Text>
            </g>
          );
        })}
        <Text x={4} y={14} size={13} color={C.muted}>
          {t.y}
        </Text>
      </Svg>
    </div>
  );
}

/** The unit's cover: x³ − 3x with sixteen midpoint strips, blue where they add and orange where they subtract. */
export function RiemannCoverDrawing({ label }: { label: string }) {
  const p = plot(360, 200, { l: 12, r: 12, t: 12, b: 12 }, [-0.05, 2.05], [-2.25, 2.25]);
  return (
    <svg viewBox="0 0 360 200" role="img" aria-label={label} className="block h-auto w-full">
      <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(0))} y2={f1(p.sy(0))} stroke={C.ink} strokeWidth={1.25} />
      <Strips p={p} strips={COVER_STRIPS} dots={false} />
      <path d={p.line(sample(0, 2, 160, (x) => evaluate("cubic", x)))} fill="none" stroke={C.ink} strokeWidth={2.5} />
    </svg>
  );
}

export const RIEMANN_FIGURES = {
  "riemann-leftright": LeftRight,
  "riemann-signed": Signed,
  "riemann-midpoint": Midpoint,
  "riemann-loglog": LogLog,
} satisfies Record<string, (props: FigureProps) => ReactNode>;
