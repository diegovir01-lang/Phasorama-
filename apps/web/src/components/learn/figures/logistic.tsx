import type { ReactNode } from "react";
import type { Locale } from "@/lib/learn/model";
import { Axes, C, Comparison, f1, Legend, plot, type Plot, polyline, type Pt, type FigureProps, sample, Svg, Text, tick } from "./kit";
import {
  BIFURCATION,
  bifurcationRuns,
  COBWEB,
  cobweb,
  COVER_BIFURCATION,
  logistic,
  LYAPUNOV,
  lyapunovCurve,
  MARKS,
  second,
  SECOND,
  SIDES,
  twins,
  TWINS,
} from "./logistic-data";

/**
 * The logistic map unit's figures (ADR-033). Colors keep one meaning in every figure of the unit, as in the
 * simulation: blue, the orbit of start A, its cobweb and its values; orange, start B, a hair away; magenta, the
 * map applied twice, f(f(x)). Ink draws the parabola, the fixed points, the bifurcation diagram and the Lyapunov
 * exponent; the diagonal y = x is dashed.
 */

const num = (locale: Locale) => (x: number, digits: number) => x.toFixed(digits).replace(".", locale === "es" ? "," : ".");
const signed = (locale: Locale) => (x: number, digits: number) => (x < 0 ? `−${num(locale)(-x, digits)}` : num(locale)(x, digits));

const TEXT = {
  en: {
    cobweb: {
      label: (x: string) =>
        `A square plot with x from 0 to 1 across and up. The parabola f(x) = 2.8 x (1 − x) rises from 0 to its top, 0.7 at x = 0.5, and falls back to 0; a dashed diagonal y = x runs from corner to corner. A blue staircase starts on the horizontal axis at x₀ = 0.2, goes up to the curve, across to the diagonal, up or down to the curve again and so on, winding inward in a shrinking square spiral to the point where the curve crosses the diagonal, at x = ${x}, marked with a dot.`,
      curve: "f(x) = 2.8 x (1 − x)",
      diagonal: "y = x",
      orbit: "cobweb from x₀ = 0.2",
    },
    sides: {
      title: (r: string, m: string) => `r = ${r}: multiplier ${m}`,
      label: (a: string, b: string) =>
        `Two cobwebs side by side, each on a square plot of the parabola f(x) = r x (1 − x) with the dashed diagonal y = x. Left, r = 1.8, from x₀ = 0.05: the blue path climbs a staircase of shrinking steps, always below the fixed point ${a}, where the parabola crosses the diagonal. Right, r = 2.8, from x₀ = 0.2: the blue path spirals inward, landing above and below the fixed point ${b} in turn.`,
      one: "from one side",
      both: "from alternate sides",
    },
    second: {
      label: (p: string, q: string) =>
        `A square plot with x from 0 to 1 across and up, for r = 3.2. The parabola f(x) is drawn in ink, the dashed diagonal y = x, and in magenta the map applied twice, f(f(x)), a curve with two humps and a dip between them. It crosses the diagonal four times: at 0, at the fixed point 1 − 1/r, both marked hollow, and at the two values of the cycle, p = ${p} and q = ${q}, marked with filled blue dots, where f(f(x)) is nearly flat.`,
      f: "f(x)",
      ff: "f(f(x))",
      diagonal: "y = x",
    },
    bifurcation: {
      label: (r2: string, rInf: string, onset: string) =>
        `The bifurcation diagram of the logistic map: r from 2.5 to 4 across, x from 0 to 1 up. From 2.5 a single ink curve rises; at r₁ = 3 it splits into two branches, at r₂ = ${r2} each splits again, and the splittings come faster and faster until r∞ = ${rInf}. Past r∞ the points fill dark bands that widen and merge until, at r = 4, they cover all of 0 to 1. The bands are broken by narrow white gaps; the widest, starting at 1 + √8 = ${onset}, shows three thin branches.`,
      x: "r",
      y: "x",
    },
    twins: {
      label: (apart: string) =>
        `x against the generation n from 0 to 80, for r = 3.7. A blue line joins the values of start A from x₀ = 0.2; an orange line, drawn under it, joins those of start B from 0.2 + 10⁻⁹. For more than forty generations the orange line is hidden under the blue one. From about generation 46 it shows beside the blue line; at generation ${apart}, marked with a dashed line, the two first differ by more than 0.1, come close again for a few generations, and from about generation 62 move independently, both between about 0.26 and 0.92.`,
      a: "start A, x₀ = 0.2",
      b: "start B, x₀ = 0.2 + 10⁻⁹",
      x: "n",
      apart: (n: string) => `n = ${n}`,
    },
    lyapunov: {
      label: (ln2: string) =>
        `The Lyapunov exponent λ against r from 2.5 to 4, in ink, with the line λ = 0 emphasized. Up to r = 3 the curve is negative, rising to touch 0 at r = 3. Between 3 and r∞ it stays below 0, touching 0 at each period doubling and plunging between them where a cycle passes through x = 1/2. Past r∞ it is mostly positive and jagged, rising toward ${ln2} at r = 4, with sharp downward spikes at the windows; the widest, below 0 from 1 + √8, is marked.`,
      x: "r",
      y: "λ",
      window: "period 3",
    },
  },
  es: {
    cobweb: {
      label: (x: string) =>
        `Una gráfica cuadrada con x de 0 a 1 en horizontal y en vertical. La parábola f(x) = 2,8 x (1 − x) sube desde 0 hasta su tope, 0,7 en x = 0,5, y vuelve a bajar a 0; una diagonal a trazos y = x va de esquina a esquina. Una escalera azul empieza en el eje horizontal en x₀ = 0,2, sube hasta la curva, va en horizontal a la diagonal, sube o baja de nuevo a la curva y así sucesivamente, enrollándose hacia adentro en una espiral cuadrada cada vez más chica hasta el punto donde la curva cruza la diagonal, en x = ${x}, marcado con un punto.`,
      curve: "f(x) = 2,8 x (1 − x)",
      diagonal: "y = x",
      orbit: "telaraña desde x₀ = 0,2",
    },
    sides: {
      title: (r: string, m: string) => `r = ${r}: multiplicador ${m}`,
      label: (a: string, b: string) =>
        `Dos telarañas lado a lado, cada una sobre una gráfica cuadrada de la parábola f(x) = r x (1 − x) con la diagonal a trazos y = x. A la izquierda, r = 1,8, desde x₀ = 0,05: el camino azul sube una escalera de escalones cada vez más chicos, siempre por debajo del punto fijo ${a}, donde la parábola cruza la diagonal. A la derecha, r = 2,8, desde x₀ = 0,2: el camino azul se enrolla hacia adentro, cayendo por turnos por encima y por debajo del punto fijo ${b}.`,
      one: "por un lado",
      both: "alternando lados",
    },
    second: {
      label: (p: string, q: string) =>
        `Una gráfica cuadrada con x de 0 a 1 en horizontal y en vertical, para r = 3,2. La parábola f(x) está dibujada en tinta, la diagonal y = x a trazos, y en magenta el mapa aplicado dos veces, f(f(x)), una curva con dos jorobas y un valle entre ellas. Cruza la diagonal cuatro veces: en 0, en el punto fijo 1 − 1/r, ambos marcados huecos, y en los dos valores del ciclo, p = ${p} y q = ${q}, marcados con puntos azules llenos, donde f(f(x)) es casi plana.`,
      f: "f(x)",
      ff: "f(f(x))",
      diagonal: "y = x",
    },
    bifurcation: {
      label: (r2: string, rInf: string, onset: string) =>
        `El diagrama de bifurcación del mapa logístico: r de 2,5 a 4 en horizontal, x de 0 a 1 en vertical. Desde 2,5 sube una sola curva en tinta; en r₁ = 3 se divide en dos ramas, en r₂ = ${r2} cada una se vuelve a dividir, y las divisiones llegan cada vez más rápido hasta r∞ = ${rInf}. Más allá de r∞ los puntos llenan bandas oscuras que se ensanchan y se juntan hasta que, en r = 4, cubren todo de 0 a 1. Las bandas están interrumpidas por estrechos huecos blancos; el más ancho, que empieza en 1 + √8 = ${onset}, muestra tres ramas delgadas.`,
      x: "r",
      y: "x",
    },
    twins: {
      label: (apart: string) =>
        `x en función de la generación n de 0 a 80, para r = 3,7. Una línea azul une los valores del inicio A desde x₀ = 0,2; una línea naranja, dibujada debajo, une los del inicio B desde 0,2 + 10⁻⁹. Durante más de cuarenta generaciones la línea naranja queda escondida bajo la azul. Desde cerca de la generación 46 se asoma junto a la azul; en la generación ${apart}, marcada con una línea a trazos, las dos difieren por primera vez en más de 0,1, vuelven a acercarse durante unas pocas generaciones, y desde cerca de la generación 62 se mueven por su cuenta, las dos entre cerca de 0,26 y 0,92.`,
      a: "inicio A, x₀ = 0,2",
      b: "inicio B, x₀ = 0,2 + 10⁻⁹",
      x: "n",
      apart: (n: string) => `n = ${n}`,
    },
    lyapunov: {
      label: (ln2: string) =>
        `El exponente de Lyapunov λ en función de r de 2,5 a 4, en tinta, con la recta λ = 0 resaltada. Hasta r = 3 la curva es negativa y sube hasta tocar 0 en r = 3. Entre 3 y r∞ se queda por debajo de 0, toca 0 en cada duplicación de periodo y se hunde entre ellas donde un ciclo pasa por x = 1/2. Más allá de r∞ es casi siempre positiva y dentada, sube hacia ${ln2} en r = 4, con picos agudos hacia abajo en las ventanas; la más ancha, bajo 0 desde 1 + √8, está marcada.`,
      x: "r",
      y: "λ",
      window: "periodo 3",
    },
  },
} as const;

/** The unit square of a map's graph, with the dashed diagonal. */
function Square({ p, locale }: { p: Plot; locale: Locale }) {
  return (
    <g>
      <Axes p={p} xs={[0, 0.5, 1]} ys={[0, 0.5, 1]} fmtX={tick(locale)} fmtY={tick(locale)} />
      <line x1={f1(p.sx(0))} y1={f1(p.sy(0))} x2={f1(p.sx(1))} y2={f1(p.sy(1))} stroke={C.muted} strokeWidth={1.5} strokeDasharray="5 4" />
    </g>
  );
}

/** A cobweb: the orbit's corners as one blue path, with x₀ hollow on the axis. */
function Web({ p, points }: { p: Plot; points: readonly (readonly [number, number])[] }) {
  return (
    <g>
      <path d={polyline(points.map(([x, y]) => [p.sx(x), p.sy(y)] as Pt))} fill="none" stroke={C.blue} strokeWidth={1.6} strokeLinejoin="round" />
      <circle cx={f1(p.sx(points[0]![0]))} cy={f1(p.sy(0))} r={3.5} fill={C.surface} stroke={C.blue} strokeWidth={1.75} />
    </g>
  );
}

const Dot = ({ p, x, y, hollow, color = C.ink }: { p: Plot; x: number; y: number; hollow?: boolean; color?: string }) => (
  <circle cx={f1(p.sx(x))} cy={f1(p.sy(y))} r={4} fill={hollow ? C.surface : color} stroke={color} strokeWidth={1.75} />
);

/** Lesson 1: the cobweb of r = 2.8 from x₀ = 0.2. */
function Cobweb({ locale }: FigureProps) {
  const t = TEXT[locale].cobweb;
  const { r, x0, n } = COBWEB;
  const fixed = 1 - 1 / r;
  const p = plot(300, 290, { l: 34, r: 12, t: 12, b: 26 }, [0, 1], [0, 1]);
  return (
    <div>
      <Svg w={300} h={290} label={t.label(num(locale)(fixed, 4))} className="mx-auto max-w-sm">
        <Square p={p} locale={locale} />
        <path d={p.line(sample(0, 1, 100, logistic(r)))} fill="none" stroke={C.ink} strokeWidth={2} />
        <Web p={p} points={cobweb(r, x0, n)} />
        <Dot p={p} x={fixed} y={fixed} />
      </Svg>
      <Legend
        items={[
          { label: t.curve, color: C.ink },
          { label: t.diagonal, color: C.muted, dash: true },
          { label: t.orbit, color: C.blue },
        ]}
      />
    </div>
  );
}

/** Lesson 2: a staircase at r = 1.8 beside a spiral at r = 2.8. */
function Sides({ locale }: FigureProps) {
  const t = TEXT[locale].sides;
  const v = num(locale);
  const items = SIDES.map(({ r, x0, n }) => {
    const fixed = 1 - 1 / r;
    const p = plot(200, 200, { l: 30, r: 10, t: 8, b: 24 }, [0, 1], [0, 1]);
    return {
      title: t.title(v(r, 1), signed(locale)(2 - r, 1)),
      text: 2 - r > 0 ? t.one : t.both,
      svg: (
        <Svg w={200} h={200} label={t.label(v(1 - 1 / 1.8, 4), v(1 - 1 / 2.8, 4))} className="mx-auto max-w-[15rem]">
          <Square p={p} locale={locale} />
          <path d={p.line(sample(0, 1, 80, logistic(r)))} fill="none" stroke={C.ink} strokeWidth={1.75} />
          <Web p={p} points={cobweb(r, x0, n)} />
          <Dot p={p} x={fixed} y={fixed} />
        </Svg>
      ),
    };
  });
  return <Comparison items={items} />;
}

/** Lesson 3: f and f(f(x)) at r = 3.2, crossing the diagonal at 0, the fixed point and the cycle. */
function Second({ locale, numbers }: FigureProps) {
  const t = TEXT[locale].second;
  const { r } = SECOND;
  const fixed = 1 - 1 / r;
  const p = plot(300, 290, { l: 34, r: 12, t: 12, b: 26 }, [0, 1], [0, 1]);
  const cp = numbers.cycle32P!;
  const cq = numbers.cycle32Q!;
  const v = (x: number) => num(locale)(x, 4);
  return (
    <div>
      <Svg w={300} h={290} label={t.label(v(cp), v(cq))} className="mx-auto max-w-sm">
        <Square p={p} locale={locale} />
        <path d={p.line(sample(0, 1, 100, logistic(r)))} fill="none" stroke={C.ink} strokeWidth={1.5} />
        <path d={p.line(sample(0, 1, 240, second(r)))} fill="none" stroke={C.magenta} strokeWidth={2.25} />
        <Dot p={p} x={0} y={0} hollow />
        <Dot p={p} x={fixed} y={fixed} hollow />
        <Dot p={p} x={cp} y={cp} color={C.blue} />
        <Dot p={p} x={cq} y={cq} color={C.blue} />
        <Text x={p.sx(cp) + 7} y={p.sy(cp) + 16} size={13} italic>
          p
        </Text>
        <Text x={p.sx(cq) + 2} y={p.sy(cq) + 19} size={13} italic>
          q
        </Text>
        <Text x={p.sx(fixed) - 22} y={p.sy(fixed) + 2} size={13} italic>
          x*
        </Text>
      </Svg>
      <Legend
        items={[
          { label: t.f, color: C.ink },
          { label: t.ff, color: C.magenta },
          { label: t.diagonal, color: C.muted, dash: true },
        ]}
      />
    </div>
  );
}

/** The diagram's runs as one path of short vertical strokes, one column wide. */
function Runs({ p, settings, color, opacity }: { p: Plot; settings: typeof BIFURCATION | typeof COVER_BIFURCATION; color: string; opacity: number }) {
  const { r0, r1, columns, rows, samples } = settings;
  const width = (p.sx(r1) - p.sx(r0)) / columns;
  const d = bifurcationRuns(r0, r1, columns, rows, samples)
    .map(({ r, x0, x1 }) => `M${f1(p.sx(r))} ${f1(p.sy(x0))}V${f1(Math.min(p.sy(x1), p.sy(x0) - 0.9))}`)
    .join("");
  return <path d={d} fill="none" stroke={color} strokeOpacity={opacity} strokeWidth={f1(width + 0.25)} />;
}

/** Lesson 3: the bifurcation diagram from r = 2.5 to 4, with the doublings and the period-3 window marked. */
function Bifurcation({ locale }: FigureProps) {
  const t = TEXT[locale].bifurcation;
  const v = num(locale);
  const p = plot(360, 280, { l: 34, r: 12, t: 30, b: 28 }, [BIFURCATION.r0, BIFURCATION.r1], [0, 1]);
  const marks: [number, string][] = [
    [MARKS.r1, "r₁"],
    [MARKS.r2, "r₂"],
    [MARKS.rInf, "r∞"],
    [MARKS.onset3, "1 + √8"],
  ];
  return (
    <div>
      <Svg w={360} h={280} label={t.label(v(MARKS.r2, 4), v(MARKS.rInf, 4), v(MARKS.onset3, 4))}>
        <Axes p={p} xs={[2.5, 3, 3.5, 4]} ys={[0, 0.5, 1]} fmtX={tick(locale)} fmtY={tick(locale)} xLabel={t.x} />
        <Runs p={p} settings={BIFURCATION} color={C.ink} opacity={0.8} />
        {marks.map(([r, name], i) => (
          <g key={name}>
            <line x1={f1(p.sx(r))} x2={f1(p.sx(r))} y1={p.m.t - 4} y2={p.h - p.m.b} stroke={C.blue} strokeWidth={1.25} strokeDasharray="3 3" />
            <Text x={p.sx(r) + (i === 2 ? 2 : 0)} y={p.m.t - 10} size={12.5} anchor={i === 2 ? "start" : "middle"} color={C.blue}>
              {name}
            </Text>
          </g>
        ))}
      </Svg>
    </div>
  );
}

/** Lesson 4: two orbits of r = 3.7 that start 10⁻⁹ apart, for 80 generations. */
function Twins({ locale, numbers }: FigureProps) {
  const t = TEXT[locale].twins;
  const { a, b } = twins();
  const apart = numbers.chaosApart9!;
  const p = plot(360, 232, { l: 34, r: 12, t: 24, b: 28 }, [0, TWINS.n], [0, 1]);
  const line = (xs: readonly number[]) => polyline(xs.map((x, n) => [p.sx(n), p.sy(x)] as Pt));
  return (
    <div>
      <Svg w={360} h={232} label={t.label(String(apart))}>
        <Axes p={p} xs={[0, 20, 40, 60, 80]} ys={[0, 0.5, 1]} fmtX={tick(locale)} fmtY={tick(locale)} xLabel={t.x} />
        <line x1={f1(p.sx(apart))} x2={f1(p.sx(apart))} y1={p.m.t - 6} y2={p.h - p.m.b} stroke={C.muted} strokeWidth={1.25} strokeDasharray="4 3" />
        <path d={line(b)} fill="none" stroke={C.orange} strokeWidth={2.5} strokeLinejoin="round" />
        <path d={line(a)} fill="none" stroke={C.blue} strokeWidth={1.5} strokeLinejoin="round" />
        <Text x={p.sx(apart)} y={p.m.t - 10} size={12.5} anchor="middle" color={C.muted}>
          {t.apart(String(apart))}
        </Text>
      </Svg>
      <Legend
        items={[
          { label: t.a, color: C.blue },
          { label: t.b, color: C.orange },
        ]}
      />
    </div>
  );
}

/** Lesson 4: the Lyapunov exponent against r, negative on the cascade and positive in chaos but for the windows. */
function Lyapunov({ locale, numbers }: FigureProps) {
  const t = TEXT[locale].lyapunov;
  const p = plot(360, 252, { l: 40, r: 12, t: 26, b: 28 }, [LYAPUNOV.r0, LYAPUNOV.r1], [-1.6, 0.8]);
  const pts = lyapunovCurve().map(({ r, lambda }) => [r, Math.max(lambda, -1.6)] as Pt);
  return (
    <div>
      <Svg w={360} h={252} label={t.label(num(locale)(numbers.ln2!, 3))}>
        <Axes p={p} xs={[2.5, 3, 3.5, 4]} ys={[-1.5, -1, -0.5, 0, 0.5]} fmtX={tick(locale)} fmtY={tick(locale)} xLabel={t.x} yLabel={t.y} />
        <path d={p.line(pts)} fill="none" stroke={C.ink} strokeWidth={1.5} strokeLinejoin="round" />
        <line x1={f1(p.sx(MARKS.onset3))} x2={f1(p.sx(MARKS.onset3))} y1={f1(p.sy(0.75))} y2={f1(p.sy(-1.6))} stroke={C.blue} strokeWidth={1.25} strokeDasharray="3 3" />
        <Text x={p.sx(MARKS.onset3) - 4} y={p.sy(0.62)} size={12.5} anchor="end" color={C.blue}>
          {t.window}
        </Text>
        <circle cx={f1(p.sx(4))} cy={f1(p.sy(numbers.ln2!))} r={3.5} fill={C.ink} />
      </Svg>
    </div>
  );
}

/** The unit's cover: the bifurcation diagram from r = 2.8 to 4, in the unit's blue. */
export function LogisticCoverDrawing({ label }: { label: string }) {
  const p = plot(360, 200, { l: 10, r: 10, t: 10, b: 10 }, [COVER_BIFURCATION.r0, COVER_BIFURCATION.r1], [0, 1]);
  return (
    <svg viewBox="0 0 360 200" role="img" aria-label={label} className="block h-auto w-full">
      <Runs p={p} settings={COVER_BIFURCATION} color={C.blue} opacity={0.9} />
    </svg>
  );
}

export const LOGISTIC_FIGURES = {
  "logistic-cobweb": Cobweb,
  "logistic-sides": Sides,
  "logistic-second": Second,
  "logistic-bifurcation": Bifurcation,
  "logistic-twins": Twins,
  "logistic-lyapunov": Lyapunov,
} satisfies Record<string, (props: FigureProps) => ReactNode>;
