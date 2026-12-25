import type { ReactNode } from "react";
import type { Locale } from "@/lib/learn/model";
import { CRITICAL_FORCE, type WellEquilibrium } from "@phasorama/sims/double-well";
import { Arrow, Axes, C, Comparison, f1, type FigureProps, Legend, plot, type Plot, type Pt, Svg, Text, tick } from "./kit";
import { headOn } from "./linear";
import {
  basins,
  BASIN_ROWS,
  COVER_STARTS,
  energyCurve,
  foldBranches,
  landscape,
  NULLCLINE_RUN,
  polar,
  separatrices,
  TRACE_DET,
  type Vec,
  wellRun,
  ZOOM_START,
  ZOOMS,
  zoomPair,
} from "./well-data";

/**
 * The double-well unit's figures (ADR-033). Colors keep one meaning in every figure of the unit, as in the
 * simulation: blue, the trajectories; orange, the separatrices of the saddle (solid where trajectories come in,
 * dashed where they leave); magenta, the nullclines, dashed. Ink draws the landscape, the equilibria and the
 * linearization; an equilibrium is filled when it attracts, half filled for a saddle and hollow otherwise.
 */

const num = (locale: Locale) => (x: number, digits: number) => (x < 0 ? "−" : "") + Math.abs(x).toFixed(digits).replace(".", locale === "es" ? "," : ".");

const TEXT = {
  en: {
    landscape: {
      label: (a: string, b: string, c: string) =>
        `Two plots of the landscape V(x), x across from −1.85 to 1.85. Left, without the push: a symmetric curve with two valleys of equal depth, at x = −1 and x = 1, each marked with a filled dot, and the top of a hump at x = 0, marked half filled. Right, with F = 0.3: the right valley is deeper and the left one shallower, and the three flat points have moved to x = ${a}, ${b} and ${c}.`,
      title: (f: string) => `F = ${f}`,
      flat: (xs: string) => `flat at x = ${xs}`,
    },
    nullclines: {
      label:
        "The plane of position x, across from −2 to 2, and velocity y, up from −1.6 to 1.6, for γ = 0.3 and F = 0. Two dashed magenta curves: the horizontal axis y = 0, and the curve y = (x − x³)/0.3, which rises to the left of the origin's hump and falls on the right, wavelike. They cross at three points: the valleys at x = −1 and x = 1, filled, and the hump at the origin, half filled. A blue trajectory starts at (−1.7, 1), moves right across the plane, crosses the axis vertically and the curve horizontally, and winds inward around the right valley.",
      xDot: "ẋ = 0",
      yDot: "ẏ = 0",
      trajectory: "trajectory from (−1.7, 1)",
      nullclines: "nullclines",
    },
    zoom: {
      label: (a: string, b: string, c: string) =>
        `Three small plots, each a window around the right valley at (1, 0), smaller each time. In each, a blue curve, a trajectory of the double well from rest at x₀ = ${a}, ${b} and ${c}, spirals into the center, and a dashed ink curve, the trajectory of the linearization from the same start, spirals beside it. In the first, the two curves are visibly different, the blue one lopsided toward the hump; in the second they nearly coincide; in the third they cannot be told apart.`,
      title: (x: string) => `x₀ = ${x}`,
      texts: ["the curves part", "nearly together", "the same curve"] as const,
      nonlinear: "double well",
      linear: "linearization",
    },
    traceDet: {
      label:
        "The trace–determinant plane: trace τ across from −3.6 to 1.6, determinant Δ up from −1.6 to 3.2. A dashed parabola Δ = τ²/4 opens upward from the origin. Below the horizontal axis the region is labeled saddles; above it, inside the parabola, stable spirals on the left and unstable spirals on the right, with centers on the vertical axis between them; outside the parabola on the left, stable nodes. Three filled dots on the line Δ = 2 mark the valleys of the double well for γ = 0.3, near the vertical axis, and for γ = 2√2 and γ = 3, on and just past the parabola, with an arrow pointing left labeled γ grows. Two half-filled dots on the line Δ = −1 mark the hump for γ = 0.3 and γ = 3.",
      saddles: "saddles",
      stableSpirals: "stable spirals",
      unstableSpirals: "unstable spirals",
      stableNodes: "stable nodes",
      centers: "centers",
      grows: "γ grows",
      valleys: "valleys",
      hump: "hump",
    },
    borderline: {
      label:
        "Two square plots around the origin. Left, titled ṙ = −r³: a blue spiral starts on a dashed ink circle of radius 1 and winds inward, its turns crowding closer together as it nears the origin. Right, titled ṙ = r³: a blue spiral starts on a dashed ink circle of radius 0.3 and winds outward, its turns spreading farther apart until it leaves the plot.",
      texts: ["spirals in, slowly", "spirals out, fast"] as const,
      start: "the linearization's orbit",
    },
    fold: {
      label:
        "The equilibria x* of the double well against the push F, from −0.5 to 0.5 across, x* from −1.4 to 1.4 up. A solid ink curve, the left valley, comes from the lower left and ends at F = 2/(3√3), x* = −0.577, where it turns back into a dashed curve, the hump, which crosses the middle and turns, at F = −2/(3√3), x* = 0.577, into the second solid curve, the right valley, which goes on to the upper right. The two turning points are marked with hollow dots.",
      left: "left valley",
      right: "right valley",
      hump: "hump",
      fold: "2/(3√3)",
    },
    energy: {
      label: (t: string) =>
        `The energy E of the ball against time t, from 0 to 12 across, E from −0.35 to 1.25 up. A blue curve starts at 1.14 and falls in steps, steeply where the ball moves fast and flat at its turning points, crossing a dashed line at E = 0, the top of the hump, at t = ${t}, and settling toward a dotted line at −0.25, the bottom of the valley.`,
      hump: "top of the hump",
      bottom: "bottom of the valley",
      trapped: (t: string) => `trapped at t = ${t}`,
    },
    basins: {
      label:
        "Two plots of the plane, x from −2 to 2 across and y from −1.6 to 1.6 up, without the push. Left, γ = 0.3: a shaded region, the starts that end in the right valley, and a clear one, those that end in the left, wound around each other in a spiral of two arms around the valleys, bounded by solid orange curves through the hump at the origin. Right, γ = 0.15: the same picture with thinner bands that wind more times.",
      title: (g: string) => `γ = ${g}`,
      right: "ends in the right valley",
      separatrices: "separatrices",
    },
  },
  es: {
    landscape: {
      label: (a: string, b: string, c: string) =>
        `Dos gráficas del paisaje V(x), x en horizontal de −1,85 a 1,85. A la izquierda, sin el empuje: una curva simétrica con dos valles de la misma profundidad, en x = −1 y x = 1, cada uno marcado con un punto lleno, y la cima de una loma en x = 0, marcada medio llena. A la derecha, con F = 0,3: el valle derecho es más hondo y el izquierdo menos, y los tres puntos planos se han movido a x = ${a}, ${b} y ${c}.`,
      title: (f: string) => `F = ${f}`,
      flat: (xs: string) => `plano en x = ${xs}`,
    },
    nullclines: {
      label:
        "El plano de la posición x, en horizontal de −2 a 2, y la velocidad y, en vertical de −1,6 a 1,6, para γ = 0,3 y F = 0. Dos curvas magenta a trazos: el eje horizontal y = 0, y la curva y = (x − x³)/0,3, que sube a la izquierda de la loma del origen y baja a la derecha, como una ola. Se cruzan en tres puntos: los valles en x = −1 y x = 1, llenos, y la loma en el origen, medio llena. Una trayectoria azul parte de (−1,7; 1), recorre el plano hacia la derecha, cruza el eje en vertical y la curva en horizontal, y se enrolla alrededor del valle derecho.",
      xDot: "ẋ = 0",
      yDot: "ẏ = 0",
      trajectory: "trayectoria desde (−1,7; 1)",
      nullclines: "nulclinas",
    },
    zoom: {
      label: (a: string, b: string, c: string) =>
        `Tres gráficas pequeñas, cada una una ventana alrededor del valle derecho en (1, 0), cada vez más pequeña. En cada una, una curva azul, una trayectoria del pozo doble desde el reposo en x₀ = ${a}, ${b} y ${c}, entra en espiral al centro, y una curva en tinta a trazos, la trayectoria de la linealización desde el mismo inicio, gira a su lado. En la primera las dos curvas se ven distintas, la azul cargada hacia la loma; en la segunda casi coinciden; en la tercera no se distinguen.`,
      title: (x: string) => `x₀ = ${x}`,
      texts: ["las curvas se separan", "casi juntas", "la misma curva"] as const,
      nonlinear: "pozo doble",
      linear: "linealización",
    },
    traceDet: {
      label:
        "El plano traza–determinante: la traza τ en horizontal de −3,6 a 1,6, el determinante Δ en vertical de −1,6 a 3,2. Una parábola a trazos Δ = τ²/4 se abre hacia arriba desde el origen. Bajo el eje horizontal la región se rotula puntos de silla; por encima, dentro de la parábola, espirales estables a la izquierda y espirales inestables a la derecha, con los centros sobre el eje vertical entre ellas; fuera de la parábola a la izquierda, nodos estables. Tres puntos llenos sobre la recta Δ = 2 marcan los valles del pozo doble para γ = 0,3, cerca del eje vertical, y para γ = 2√2 y γ = 3, sobre la parábola y justo pasándola, con una flecha hacia la izquierda rotulada γ crece. Dos puntos medio llenos sobre la recta Δ = −1 marcan la loma para γ = 0,3 y γ = 3.",
      saddles: "puntos de silla",
      stableSpirals: "espirales estables",
      unstableSpirals: "espirales inestables",
      stableNodes: "nodos estables",
      centers: "centros",
      grows: "γ crece",
      valleys: "valles",
      hump: "loma",
    },
    borderline: {
      label:
        "Dos gráficas cuadradas alrededor del origen. A la izquierda, titulada ṙ = −r³: una espiral azul parte de un círculo en tinta a trazos de radio 1 y se enrolla hacia dentro, con vueltas cada vez más juntas cerca del origen. A la derecha, titulada ṙ = r³: una espiral azul parte de un círculo en tinta a trazos de radio 0,3 y se enrolla hacia fuera, con vueltas cada vez más separadas hasta salir de la gráfica.",
      texts: ["entra en espiral, despacio", "sale en espiral, deprisa"] as const,
      start: "la órbita de la linealización",
    },
    fold: {
      label:
        "Los equilibrios x* del pozo doble en función del empuje F, de −0,5 a 0,5 en horizontal, x* de −1,4 a 1,4 en vertical. Una curva continua en tinta, el valle izquierdo, viene de abajo a la izquierda y termina en F = 2/(3√3), x* = −0,577, donde se dobla en una curva a trazos, la loma, que cruza el centro y se dobla, en F = −2/(3√3), x* = 0,577, en la segunda curva continua, el valle derecho, que sigue hacia arriba a la derecha. Los dos puntos de giro van marcados con puntos huecos.",
      left: "valle izquierdo",
      right: "valle derecho",
      hump: "loma",
      fold: "2/(3√3)",
    },
    energy: {
      label: (t: string) =>
        `La energía E de la bola en función del tiempo t, de 0 a 12 en horizontal, E de −0,35 a 1,25 en vertical. Una curva azul parte de 1,14 y baja por escalones, con pendiente fuerte donde la bola va deprisa y plana en sus puntos de retorno, cruza una línea a trazos en E = 0, la cima de la loma, en t = ${t}, y se acerca a una línea punteada en −0,25, el fondo del valle.`,
      hump: "cima de la loma",
      bottom: "fondo del valle",
      trapped: (t: string) => `atrapada en t = ${t}`,
    },
    basins: {
      label:
        "Dos gráficas del plano, x de −2 a 2 en horizontal e y de −1,6 a 1,6 en vertical, sin el empuje. A la izquierda, γ = 0,3: una región sombreada, los inicios que terminan en el valle derecho, y una clara, los que terminan en el izquierdo, enrolladas una alrededor de la otra en una espiral de dos brazos alrededor de los valles, limitadas por curvas naranjas continuas que pasan por la loma en el origen. A la derecha, γ = 0,15: la misma imagen con bandas más delgadas que dan más vueltas.",
      title: (g: string) => `γ = ${g}`,
      right: "termina en el valle derecho",
      separatrices: "separatrices",
    },
  },
} as const;

const NULL_DASH = "6 4";
const UNSTABLE_DASH = "7 5";

/** An equilibrium: filled when it attracts, half filled for a saddle, hollow otherwise. */
function Marker({ p, at, kind, r = 4.75 }: { p: Plot; at: Vec; kind: "stable" | "saddle" | "open"; r?: number }) {
  const [x, y] = [p.sx(at[0]), p.sy(at[1])];
  if (kind === "stable") return <circle cx={f1(x)} cy={f1(y)} r={r} fill={C.ink} stroke={C.surface} strokeWidth={1.5} />;
  return (
    <g>
      <circle cx={f1(x)} cy={f1(y)} r={r} fill={C.surface} stroke={C.ink} strokeWidth={1.75} />
      {kind === "saddle" && <path d={`M${f1(x)} ${f1(y - r)}A${r} ${r} 0 0 0 ${f1(x)} ${f1(y + r)}Z`} fill={C.ink} />}
    </g>
  );
}

const kindOf = (e: WellEquilibrium): "stable" | "saddle" | "open" => (e.role === "hump" ? "saddle" : e.classification.stable ? "stable" : "open");

/** A polyline of the plane in screen units, without clipping (clip with a clipPath where it leaves the plot). */
const screen = (p: Plot, points: readonly Vec[]): Pt[] => points.map(([x, y]) => [p.sx(x), p.sy(y)] as const);
const path = (points: readonly Pt[]) => points.map(([x, y], i) => `${i ? "L" : "M"}${f1(x)} ${f1(y)}`).join("");

function Curve({ p, points, color, width = 2.25, dash, heads = [], clip }: { p: Plot; points: readonly Vec[]; color: string; width?: number; dash?: string; heads?: readonly number[]; clip?: string }) {
  const s = screen(p, points);
  return (
    <g clipPath={clip ? `url(#${clip})` : undefined}>
      <path d={path(s)} fill="none" stroke={color} strokeWidth={width} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={dash} />
      {heads.map((h, k) => headOn(s, h, color, 8.5, k))}
    </g>
  );
}

/** The clip rectangle of a plot's data area. */
function Clip({ id, p }: { id: string; p: Plot }) {
  return (
    <defs>
      <clipPath id={id}>
        <rect x={p.m.l} y={p.m.t} width={p.w - p.m.l - p.m.r} height={p.h - p.m.t - p.m.b} />
      </clipPath>
    </defs>
  );
}

/** A frame around a plot's data area, with the axes through the origin when it is inside. */
function Frame({ p, axes = true }: { p: Plot; axes?: boolean }) {
  const inside = (v: number, r: readonly [number, number]) => v > r[0] && v < r[1];
  return (
    <g stroke={C.border} strokeWidth={1.25} fill="none">
      <rect x={p.m.l} y={p.m.t} width={p.w - p.m.l - p.m.r} height={p.h - p.m.t - p.m.b} />
      {axes && inside(0, p.y) && <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(0))} y2={f1(p.sy(0))} />}
      {axes && inside(0, p.x) && <line x1={f1(p.sx(0))} x2={f1(p.sx(0))} y1={p.m.t} y2={p.h - p.m.b} />}
    </g>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 1

function Landscape({ locale, numbers }: FigureProps) {
  const t = TEXT[locale].landscape;
  const v = num(locale);
  const fmt = tick(locale);
  const items = [0, 0.3].map((force) => {
    const { curve, equilibria } = landscape(force);
    const p = plot(260, 190, { l: 36, r: 10, t: 22, b: 26 }, [-1.85, 1.85], [-0.75, 0.75]);
    return {
      title: t.title(v(force, force ? 1 : 0)),
      text: t.flat(equilibria.map((e) => v(e.x, force ? 3 : 0)).join(", ")),
      svg: (
        <Svg w={260} h={190} label="" className="mx-auto max-w-[18rem]">
          <Axes p={p} xs={[-1, 0, 1]} ys={[-0.5, 0, 0.5]} xLabel="x" yLabel="V" fmtX={fmt} fmtY={fmt} />
          <path d={p.line(curve.filter(([, V]) => V <= 0.75))} fill="none" stroke={C.ink} strokeWidth={2.25} strokeLinejoin="round" />
          {equilibria.map((e) => (
            <Marker key={e.role} p={p} at={[e.x, e.energy]} kind={kindOf(e)} />
          ))}
        </Svg>
      ),
    };
  });
  return (
    <div role="img" aria-label={t.label(v(numbers.tiltLeft!, 3), v(numbers.tiltHump!, 3), v(numbers.tiltRight!, 3))}>
      <div aria-hidden="true">
        <Comparison items={items} />
      </div>
    </div>
  );
}

function Nullclines({ locale }: FigureProps) {
  const t = TEXT[locale].nullclines;
  const fmt = tick(locale);
  const { gamma, start, duration } = NULLCLINE_RUN;
  const p = plot(360, 300, { l: 34, r: 12, t: 22, b: 28 }, [-2, 2], [-1.6, 1.6]);
  const curve: Vec[] = [];
  for (let i = 0; i <= 240; i++) {
    const x = -1.4 + (2.8 * i) / 240;
    const y = (x - x * x * x) / gamma;
    if (Math.abs(y) <= 1.62) curve.push([x, y]);
  }
  const run = wellRun(start, duration, { gamma, force: 0 });
  const eqs = run.scene.equilibria;
  return (
    <div>
      <Svg w={360} h={300} label={t.label}>
        <Clip id="well-nullclines-clip" p={p} />
        <Axes p={p} xs={[-2, -1, 0, 1, 2]} ys={[-1, 0, 1]} xLabel="x" yLabel="y" fmtX={fmt} fmtY={fmt} />
        <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(0))} y2={f1(p.sy(0))} stroke={C.magenta} strokeWidth={2} strokeDasharray={NULL_DASH} />
        <Curve p={p} points={curve} color={C.magenta} width={2} dash={NULL_DASH} />
        <Curve p={p} points={run.points.map((q) => q.u)} color={C.blue} width={2.25} heads={[0.03, 0.09, 0.2]} clip="well-nullclines-clip" />
        {eqs.map((e) => (
          <Marker key={e.role} p={p} at={[e.x, 0]} kind={kindOf(e)} />
        ))}
        <Text x={p.sx(1.95)} y={p.sy(0) - 7} anchor="end" size={13} color={C.ink}>
          {t.xDot}
        </Text>
        <Text x={p.sx(-0.42)} y={p.sy(-1.3) + 4} size={13} color={C.ink}>
          {t.yDot}
        </Text>
      </Svg>
      <Legend
        items={[
          { label: t.trajectory, color: C.blue },
          { label: t.nullclines, color: C.magenta, dash: NULL_DASH },
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 2

function Zoom({ locale }: FigureProps) {
  const t = TEXT[locale].zoom;
  const v = num(locale);
  const W = 160;
  const H = 190;
  const starts = ZOOMS.map((h) => v(1 + ZOOM_START * h, 3).replace(/0+$/, ""));
  const items = ZOOMS.map((half, i) => {
    const { nonlinear, linear } = zoomPair(half);
    // A window around the valley that holds both curves, padded, in the panel's proportions.
    const all = [...nonlinear, ...linear];
    let [x0, x1, y0, y1] = [Math.min(...all.map((q) => q[0])), Math.max(...all.map((q) => q[0])), Math.min(...all.map((q) => q[1])), Math.max(...all.map((q) => q[1]))];
    const pad = 0.08;
    [x0, x1, y0, y1] = [x0 - pad * (x1 - x0), x1 + pad * (x1 - x0), y0 - pad * (y1 - y0), y1 + pad * (y1 - y0)];
    const m = { l: 4, r: 4, t: 4, b: 4 };
    const aspect = (W - m.l - m.r) / (H - m.t - m.b);
    if ((x1 - x0) / (y1 - y0) < aspect) {
      const c = (x0 + x1) / 2;
      const w = (y1 - y0) * aspect;
      [x0, x1] = [c - w / 2, c + w / 2];
    } else {
      const c = (y0 + y1) / 2;
      const h = (x1 - x0) / aspect;
      [y0, y1] = [c - h / 2, c + h / 2];
    }
    const p = plot(W, H, m, [x0, x1], [y0, y1]);
    return {
      title: t.title(starts[i]!),
      text: t.texts[i],
      svg: (
        <Svg w={W} h={H} label="" className="mx-auto max-w-[11rem]">
          <rect x={m.l} y={m.t} width={W - m.l - m.r} height={H - m.t - m.b} fill="none" stroke={C.border} strokeWidth={1.25} />
          <Curve p={p} points={nonlinear} color={C.blue} width={2.25} heads={[0.04]} />
          <Curve p={p} points={linear} color={C.ink} width={1.6} dash="4 3" />
          <Marker p={p} at={[1, 0]} kind="stable" r={3.75} />
        </Svg>
      ),
    };
  });
  return (
    <div role="img" aria-label={t.label(starts[0]!, starts[1]!, starts[2]!)}>
      <div aria-hidden="true">
        {/* Three panels in a row from sm up; on a phone, one per row, the drawing beside its title, so no spiral is shrunk to a thumbnail. */}
        <ol className="grid gap-2 sm:grid-cols-3 sm:gap-3">
          {items.map((it, i) => (
            <li key={i} className="grid grid-cols-[8.5rem_minmax(0,1fr)] content-center items-center gap-x-3 rounded-xl border border-border bg-ground p-2.5 sm:flex sm:flex-col sm:items-stretch">
              <p className="col-start-2 row-start-1 flex items-baseline gap-1.5 self-end text-sm font-bold">
                <span className="font-mono text-xs text-muted">{i + 1}</span>
                {it.title}
              </p>
              <div className="col-start-1 row-span-2 row-start-1 sm:mt-1">{it.svg}</div>
              <p className="col-start-2 row-start-2 mt-1 self-start text-xs leading-relaxed text-muted">{it.text}</p>
            </li>
          ))}
        </ol>
        <Legend
          items={[
            { label: t.nonlinear, color: C.blue },
            { label: t.linear, color: C.ink, dash: "4 3" },
          ]}
        />
      </div>
    </div>
  );
}

function TraceDet({ locale }: FigureProps) {
  const t = TEXT[locale].traceDet;
  const fmt = tick(locale);
  const p = plot(360, 280, { l: 34, r: 12, t: 22, b: 28 }, [-3.6, 1.6], [-1.6, 3.2]);
  const parabola: Vec[] = [];
  for (let i = 0; i <= 120; i++) {
    const tau = -3.6 + (5.2 * i) / 120;
    parabola.push([tau, (tau * tau) / 4]);
  }
  const g = num(locale);
  return (
    <Svg w={360} h={280} label={t.label}>
      <Axes p={p} xs={[-3, -2, -1, 0, 1]} ys={[-1, 0, 1, 2, 3]} xLabel="τ" yLabel="Δ" fmtX={fmt} fmtY={fmt} />
      <Curve p={p} points={parabola.filter(([, d]) => d <= 3.25)} color={C.ink} width={1.75} dash="6 4" />
      <line x1={f1(p.sx(0))} x2={f1(p.sx(0))} y1={f1(p.sy(0))} y2={p.m.t} stroke={C.ink} strokeWidth={1.75} />
      <Text x={p.sx(-1.05)} y={p.sy(-0.45)} anchor="middle" size={12.5} color={C.muted}>
        {t.saddles}
      </Text>
      <Text x={p.sx(-1.2)} y={p.sy(2.85)} anchor="middle" size={12.5} color={C.muted}>
        {t.stableSpirals}
      </Text>
      <Text x={p.sx(0.85)} y={p.sy(1.6)} anchor="middle" size={12.5} color={C.muted}>
        {t.unstableSpirals}
      </Text>
      <Text x={p.sx(-2.85)} y={p.sy(0.75)} anchor="middle" size={12.5} color={C.muted}>
        {t.stableNodes}
      </Text>
      <Text x={p.sx(0) + 5} y={p.m.t + 4} size={12.5} color={C.muted} baseline="hanging">
        {t.centers}
      </Text>
      <line x1={f1(p.sx(-0.3))} x2={f1(p.sx(-3))} y1={f1(p.sy(2))} y2={f1(p.sy(2))} stroke={C.ink} strokeWidth={1.25} />
      {TRACE_DET.valleys.map((gamma) => (
        <Marker key={gamma} p={p} at={[-gamma, 2]} kind="stable" r={4.25} />
      ))}
      <Text x={p.sx(-0.3)} y={p.sy(2) - 10} anchor="middle" size={12.5}>
        {`γ = ${g(0.3, 1)}`}
      </Text>
      <Text x={p.sx(-2.83) + 6} y={p.sy(2) - 10} size={12.5}>
        γ = 2√2
      </Text>
      <Text x={p.sx(-3) - 5} y={p.sy(2) + 19} anchor="end" size={12.5}>
        γ = 3
      </Text>
      <Text x={p.sx(-1.3)} y={p.sy(2) - 10} anchor="middle" size={12.5}>
        {t.grows}
      </Text>
      <Arrow from={[p.sx(-0.8), p.sy(2) + 14]} to={[p.sx(-2.3), p.sy(2) + 14]} color={C.ink} width={1.5} head={8} />
      {TRACE_DET.humps.map((gamma) => (
        <Marker key={gamma} p={p} at={[-gamma, -1]} kind="saddle" r={4.25} />
      ))}
      <Text x={p.sx(-0.3) + 8} y={p.sy(-1) + 4} size={12.5}>
        {`${t.hump}, γ = ${g(0.3, 1)}`}
      </Text>
      <Text x={p.sx(-3) + 8} y={p.sy(-1) + 4} size={12.5}>
        γ = 3
      </Text>
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 3

function Borderline({ locale }: FigureProps) {
  const t = TEXT[locale].borderline;
  const items = ([-1, 1] as const).map((a, i) => {
    const { r0, points } = polar(a);
    const p = plot(220, 220, { l: 6, r: 6, t: 6, b: 6 }, [-1.25, 1.25], [-1.25, 1.25]);
    const id = `well-borderline-clip-${i}`;
    return {
      title: a < 0 ? "ṙ = −r³" : "ṙ = r³",
      text: t.texts[i],
      svg: (
        <Svg w={220} h={220} label="" className="mx-auto max-w-[15rem]">
          <Clip id={id} p={p} />
          <Frame p={p} />
          <circle cx={f1(p.sx(0))} cy={f1(p.sy(0))} r={f1(p.sx(r0) - p.sx(0))} fill="none" stroke={C.ink} strokeWidth={1.5} strokeDasharray="4 3" />
          <Curve p={p} points={points} color={C.blue} width={1.9} heads={a < 0 ? [0.02, 0.2] : [0.3, 0.8]} clip={id} />
          <Marker p={p} at={[0, 0]} kind="open" r={3.5} />
        </Svg>
      ),
    };
  });
  return (
    <div role="img" aria-label={t.label}>
      <div aria-hidden="true">
        <Comparison items={items} />
        <Legend items={[{ label: t.start, color: C.ink, dash: "4 3" }]} />
      </div>
    </div>
  );
}

function Fold({ locale }: FigureProps) {
  const t = TEXT[locale].fold;
  const fmt = tick(locale);
  const p = plot(360, 260, { l: 40, r: 12, t: 22, b: 28 }, [-0.5, 0.5], [-1.4, 1.4]);
  const { left, hump, right } = foldBranches();
  const s = 1 / Math.sqrt(3);
  return (
    <Svg w={360} h={260} label={t.label}>
      <Axes p={p} xs={[-0.4, -0.2, 0, 0.2, 0.4]} ys={[-1, 0, 1]} xLabel="F" yLabel="x*" fmtX={fmt} fmtY={fmt} />
      <Curve p={p} points={left} color={C.ink} width={2.5} />
      <Curve p={p} points={right} color={C.ink} width={2.5} />
      <Curve p={p} points={hump} color={C.ink} width={2} dash="6 4" />
      <Marker p={p} at={[CRITICAL_FORCE, -s]} kind="open" />
      <Marker p={p} at={[-CRITICAL_FORCE, s]} kind="open" />
      <Text x={p.sx(-0.47)} y={p.sy(-0.92)} size={12.5}>
        {t.left}
      </Text>
      <Text x={p.sx(0.47)} y={p.sy(0.92) + 10} anchor="end" size={12.5}>
        {t.right}
      </Text>
      <Text x={p.sx(0.04)} y={p.sy(0.2)} size={12.5}>
        {t.hump}
      </Text>
      <Text x={p.sx(CRITICAL_FORCE) - 9} y={p.sy(-s) + 4} anchor="end" size={12.5}>
        {t.fold}
      </Text>
      <Text x={p.sx(-CRITICAL_FORCE) + 9} y={p.sy(s) + 4} size={12.5}>
        {`−${t.fold}`}
      </Text>
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 4

function Energy({ locale }: FigureProps) {
  const t = TEXT[locale].energy;
  const fmt = tick(locale);
  const { curve, trapped } = energyCurve();
  const p = plot(360, 230, { l: 40, r: 12, t: 22, b: 28 }, [0, 12], [-0.35, 1.25]);
  const tt = num(locale)(trapped, 2);
  return (
    <Svg w={360} h={230} label={t.label(tt)}>
      <Axes p={p} xs={[0, 2, 4, 6, 8, 10, 12]} ys={[0, 0.5, 1]} xLabel="t" yLabel="E" fmtX={fmt} fmtY={fmt} zero={false} />
      <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(0))} y2={f1(p.sy(0))} stroke={C.ink} strokeWidth={1.5} strokeDasharray="6 4" />
      <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(-0.25))} y2={f1(p.sy(-0.25))} stroke={C.ink} strokeWidth={1.25} strokeDasharray="1.5 3" />
      <line x1={f1(p.sx(trapped))} x2={f1(p.sx(trapped))} y1={f1(p.sy(0.8))} y2={f1(p.sy(0))} stroke={C.muted} strokeWidth={1.25} />
      <path d={p.line(curve)} fill="none" stroke={C.blue} strokeWidth={2.25} strokeLinejoin="round" />
      <Text x={p.w - p.m.r - 2} y={p.sy(0) - 7} anchor="end" size={12.5}>
        {t.hump}
      </Text>
      <Text x={p.sx(0.15)} y={p.sy(-0.25) - 6} size={12.5}>
        {t.bottom}
      </Text>
      <Text x={p.sx(trapped) + 6} y={p.sy(0.8) + 10} size={12.5}>
        {t.trapped(tt)}
      </Text>
    </Svg>
  );
}

function Basins({ locale }: FigureProps) {
  const t = TEXT[locale].basins;
  const v = num(locale);
  const items = [0.3, 0.15].map((gamma, i) => {
    const p = plot(260, 214, { l: 6, r: 6, t: 6, b: 6 }, [-2, 2], [-1.6, 1.6]);
    const rows = basins(gamma);
    const dy = 3.2 / BASIN_ROWS;
    const { stable, equilibria } = separatrices(gamma);
    const id = `well-basins-clip-${i}`;
    return {
      title: t.title(v(gamma, gamma === 0.3 ? 1 : 2)),
      svg: (
        <Svg w={260} h={214} label="" className="mx-auto max-w-[18rem]">
          <Clip id={id} p={p} />
          <g fill={C.ink} fillOpacity={0.16} shapeRendering="crispEdges">
            {rows.flatMap((row, r) => {
              // Rows share their rounded edges, so no seam shows between them.
              const top = Number(f1(p.sy(row.y + dy / 2)));
              const bottom = Number(f1(p.sy(row.y - dy / 2)));
              return row.spans.map(([a, b], k) => <rect key={`${r}-${k}`} x={f1(p.sx(a))} y={f1(top)} width={f1(p.sx(b) - p.sx(a))} height={f1(bottom - top)} />);
            })}
          </g>
          <Frame p={p} />
          {stable.map((branch, k) => (
            <Curve key={k} p={p} points={branch} color={C.orange} width={2} clip={id} />
          ))}
          {equilibria.map((e) => (
            <Marker key={e.role} p={p} at={[e.x, 0]} kind={kindOf(e)} r={4} />
          ))}
        </Svg>
      ),
    };
  });
  return (
    <div role="img" aria-label={t.label}>
      <div aria-hidden="true">
        <Comparison items={items} />
        <Legend
          items={[
            { label: t.right, color: C.ink, area: true },
            { label: t.separatrices, color: C.orange },
          ]}
        />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Cover

/** The unit's cover: trajectories settling in the two valleys, and the separatrices of the saddle between them. */
export function WellCoverDrawing({ label }: { label: string }) {
  const W = 360;
  const H = 230;
  const p = plot(W, H, { l: 8, r: 8, t: 8, b: 8 }, [-2.1, 2.1], [-1.35, 1.35]);
  const { stable, unstable, equilibria } = separatrices(0.3);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="block h-auto w-full">
      <Clip id="well-cover-clip" p={p} />
      <Frame p={p} />
      {stable.map((b, k) => (
        <Curve key={`s${k}`} p={p} points={b} color={C.orange} width={2.25} clip="well-cover-clip" />
      ))}
      {unstable.map((b, k) => (
        <Curve key={`u${k}`} p={p} points={b} color={C.orange} width={1.75} dash={UNSTABLE_DASH} clip="well-cover-clip" />
      ))}
      {COVER_STARTS.map((s, k) => (
        <Curve key={`t${k}`} p={p} points={wellRun(s, 30).points.map((q) => q.u)} color={C.blue} width={k ? 1.75 : 2.5} heads={[0.04]} clip="well-cover-clip" />
      ))}
      {equilibria.map((e) => (
        <Marker key={e.role} p={p} at={[e.x, 0]} kind={kindOf(e)} />
      ))}
    </svg>
  );
}

export const WELL_FIGURES = {
  "well-landscape": Landscape,
  "well-nullclines": Nullclines,
  "well-zoom": Zoom,
  "well-trace-det": TraceDet,
  "well-borderline": Borderline,
  "well-fold": Fold,
  "well-energy": Energy,
  "well-basins": Basins,
} satisfies Record<string, (props: FigureProps) => ReactNode>;
