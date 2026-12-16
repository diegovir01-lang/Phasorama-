import { formatFixed } from "@phasorama/sim-core";
import type { ReactNode } from "react";
import type { Locale } from "@/lib/learn/model";
import { Annotated, Arrow, Axes, C, Callout, Comparison, DataTable, decimalOf, f1, Legend, plot, type Plot, polyline, pt, type FigureProps, type Pt, Sequence, Svg, Text } from "./kit";
import {
  attractor,
  branches,
  CLASSIC,
  cEigenvalues,
  cloud,
  cubic,
  LINEAR_CASES,
  linear2,
  mirror,
  originEigenvalues,
  positiveStretch,
  projectedCrossing,
  RHO_H,
  separationFit,
  transient,
  type Vec3,
} from "./lorenz-data";

/**
 * The Lorenz unit's figures (ADR-033). Colors keep one meaning across the unit, as in its simulation:
 * blue, start A (and a family of trajectories); orange, start B; magenta, heat (warm fluid, temperature).
 * Ink marks the equilibria, as the simulation does, and draws eigenvalues, measurements and fits.
 */

const TEXT = {
  en: {
    layer: { hot: "hot", cold: "cold" },
    convection: {
      label: "Two panels of a fluid layer between a hot plate below and a cold plate above. Heated gently, the fluid stays still and heat rises straight through it. Heated harder, the fluid turns in two rolls: warm fluid rises between them and cool fluid sinks at the sides.",
      still: "Heated gently: conduction",
      stillText: "The fluid stays still; heat climbs through it from molecule to molecule.",
      rolls: "Heated harder: convection",
      rollsText: "Warm fluid rises in the middle and cool fluid sinks at the sides: the layer turns in rolls.",
    },
    xyz: {
      label: "Left, a fluid layer turning in two rolls between a hot plate and a cold plate, with warm fluid rising between them. Right, the temperature from the bottom of the layer to the top: a straight line with conduction alone, and with convection a curve that changes steeply near the plates and little in the middle.",
      notes: [
        <>
          <i>x</i>: how fast the rolls turn. Its sign gives the direction: with <i>x</i> &lt; 0 every roll turns the other way.
        </>,
        <>
          <i>y</i>: how much warmer the rising current is than the sinking one.
        </>,
        <>
          <i>z</i>: how far the temperature from bottom to top departs from the straight line of conduction. Convection mixes the middle of the layer, and the steep changes crowd near the plates.
        </>,
      ],
      height: "height",
      temperature: "temperature",
      linear: "Temperature with conduction alone",
      curved: "Temperature with convection",
    },
    mirror: {
      label: "The Lorenz attractor seen from the side, x across and z up, drawn faintly, with the equilibria O, C₊ and C₋. One visit of a trajectory to the right wing is drawn solid; its mirror image through the z axis, drawn dashed, runs along the left wing: it is a trajectory too.",
      solid: "A stretch of a trajectory, (x, y, z)",
      dashed: "Its mirror image, (−x, −y, z)",
      axis: "z axis",
    },
    stretch: {
      label: "A ball of 240 starting states on the Lorenz attractor, seen from the side, at four moments.",
      title: (t: string) => (t === "0" ? "t = 0" : `t = ${t} s`),
      texts: (volume: string) => [
        "240 starts in a ball of radius 1.",
        "Stretched along the wing into a long, thin thread.",
        "The thread is longer than a wing: part of it goes to each.",
        `Folded over both wings in thin layers. Its volume is now about ${volume} of the ball's.`,
      ],
      starts: "Starting states",
      attractor: "The attractor",
    },
    crossing: {
      label: (a: string, b: string) =>
        `One trajectory of the Lorenz system from 2 s to 7 s, seen from the side, x across and z up. The curve crosses itself in this view; at the circled crossing the first pass has ${a} and the second ${b}, so in three dimensions the two passes miss each other.`,
      pass: (n: 1 | 2, y: string, t: string) => `The ${n === 1 ? "first" : "second"} pass, at t = ${t} s: ${y}.`,
      gap: (d: string) => `In the side view the two passes meet at the circle; in three dimensions they are ${d} apart in y, and never touch.`,
    },
    rolls: {
      label: "Three panels of the fluid layer, one for each equilibrium. O: the fluid is still. C₊: two steady rolls with warm fluid rising between them. C₋: the same rolls turning the other way, with warm fluid rising at the sides.",
      texts: [
        <>
          <i>x</i> = <i>y</i> = <i>z</i> = 0: no motion; heat crosses the still fluid by conduction.
        </>,
        <>
          <i>x</i> = <i>y</i> &gt; 0: steady rolls, warm fluid rising between them, and a bent temperature profile, <i>z</i> = ρ − 1.
        </>,
        <>
          <i>x</i> = <i>y</i> &lt; 0: the mirror image, the same rolls turning the other way.
        </>,
      ],
    },
    eigen: {
      label: "Four small phase portraits of linear systems in a plane, around an equilibrium at the center.",
      titles: ["λ₁, λ₂ < 0", "λ₁ > 0 > λ₂", "a ± ib, a < 0", "a ± ib, a > 0"],
      texts: [
        "Stable: every displacement dies out.",
        "Unstable: displacements grow along one direction and decay along another.",
        "Stable: displacements turn and die out.",
        "Unstable: displacements turn and grow.",
      ],
    },
    origin: {
      label: "The three eigenvalues of J at the origin against ρ from 0 to 3, with σ = 10 and β = 8/3. One stays at −β; λ₋ falls from −10; λ₊ rises from −1, crosses zero at ρ = 1 and is positive after it.",
      y: "eigenvalue",
      stable: "stable",
      saddle: "saddle",
      zero: "λ₊ = 0",
    },
    hopf: {
      label: (merge: string, third: string) =>
        `The eigenvalues at C₊ in the complex plane as ρ grows from 1 to 40, real part across and imaginary part up. At ρ = 1 two real eigenvalues sit at 0 and −2.67; they meet near ρ = ${merge} and become a complex pair, which moves right and crosses the imaginary axis at ρ_H. The third eigenvalue stays real and far to the left, ${third}.`,
      stable: "stable",
      unstable: "unstable",
      third: (a: string, b: string) => `third: real, ${a} to ${b}`,
    },
    routh: {
      label: "The products a₁a₂ and a₀ of the cubic's coefficients against ρ from 1 to 40, with σ = 10 and β = 8/3: two straight lines. a₁a₂ starts higher, a₀ grows faster, and they cross at ρ_H. To the left a₁a₂ > a₀, and C± are stable.",
      stable: "a₁a₂ > a₀: stable",
    },
    branches: {
      label: "The x coordinate of each equilibrium against ρ from 0 to 30, with σ = 10 and β = 8/3. The origin, x = 0, is stable up to ρ = 1 and unstable after it. C₊ and C₋, born at ρ = 1 at x = ±√(β(ρ − 1)), are stable up to ρ_H and unstable after it. At ρ = 28 every equilibrium is unstable.",
      stable: "Stable",
      unstable: "Unstable",
    },
    transient: {
      label: (last: string, c: string, wing: string) =>
        `x against time for 40 s at ρ = 20, from the butterfly preset's start. x jumps between positive and negative values, switching wings, the last time at ${last} s; then it settles, in shrinking oscillations, onto x = ${c}, the center ${wing}.`,
      last: (t: string) => `last switch, ${t} s`,
    },
    separation: {
      label: (rate: string) =>
        `ln|δ| against time for the butterfly preset's two starts over 40 s. It rises from −20.7 roughly along a straight line, with bumps, and levels off near 3 once the separation is as large as the attractor. A straight line fitted from 2 s until |δ| reaches 10⁻³ has slope λ = ${rate} s⁻¹.`,
      measured: "ln|δ|, from the simulation",
      fit: "Fitted line",
      slope: "slope λ",
      flat: "as large as the attractor",
    },
    horizon: {
      label: (t: string) =>
        `The rise of ln|δ| idealized as a straight line of slope λ from ln|δ₀| at t = 0. It reaches the tolerance ln Δ, here Δ = 1, at t* ≈ ${t} s: the rise ln(Δ/|δ₀|) divided by the slope. The measured curve is drawn faintly behind it.`,
    },
    prediction: {
      label: "Scatter plot: for two starts 10⁻¹ to 10⁻¹² apart, the time at which their separation first reaches 1, against the number of digits of the starting separation, with a straight line fitted to the points. A table with the same data follows.",
      x: "digits d (the starts are 10⁻ᵈ apart)",
      y: "time until |δ| = 1 (s)",
      points: "Measured on the simulation",
      line: "Fitted straight line",
      digits: "Digits d",
      time: "Time (s)",
    },
  },
  es: {
    layer: { hot: "caliente", cold: "fría" },
    convection: {
      label: "Dos paneles de una capa de fluido entre una placa caliente abajo y una placa fría arriba. Con calentamiento suave, el fluido queda quieto y el calor lo atraviesa hacia arriba. Con más calor, el fluido gira en dos rollos: el fluido caliente sube entre ellos y el frío baja por los lados.",
      still: "Calor suave: conducción",
      stillText: "El fluido queda quieto; el calor sube a través de él de molécula en molécula.",
      rolls: "Más calor: convección",
      rollsText: "El fluido caliente sube por el centro y el frío baja por los lados: la capa gira en rollos.",
    },
    xyz: {
      label: "A la izquierda, una capa de fluido que gira en dos rollos entre una placa caliente y una fría, con el fluido caliente subiendo entre ellos. A la derecha, la temperatura desde el fondo de la capa hasta arriba: una recta con conducción sola, y con convección una curva que cambia mucho cerca de las placas y poco en el medio.",
      notes: [
        <>
          <i>x</i>: qué tan rápido giran los rollos. Su signo da el sentido: con <i>x</i> &lt; 0 cada rollo gira al revés.
        </>,
        <>
          <i>y</i>: cuánto más caliente está la corriente que sube que la que baja.
        </>,
        <>
          <i>z</i>: cuánto se aparta la temperatura, de abajo arriba, de la recta de la conducción. La convección mezcla el medio de la capa, y los cambios bruscos se acumulan cerca de las placas.
        </>,
      ],
      height: "altura",
      temperature: "temperatura",
      linear: "Temperatura con conducción sola",
      curved: "Temperatura con convección",
    },
    mirror: {
      label: "El atractor de Lorenz visto de lado, con x en horizontal y z en vertical, en trazo tenue, con los equilibrios O, C₊ y C₋. Una visita de una trayectoria al ala derecha va en trazo continuo; su imagen especular respecto al eje z, en trazo discontinuo, recorre el ala izquierda: también es una trayectoria.",
      solid: "Un tramo de una trayectoria, (x, y, z)",
      dashed: "Su imagen especular, (−x, −y, z)",
      axis: "eje z",
    },
    stretch: {
      label: "Una bola de 240 estados iniciales sobre el atractor de Lorenz, vista de lado, en cuatro momentos.",
      title: (t: string) => (t === "0" ? "t = 0" : `t = ${t} s`),
      texts: (volume: string) => [
        "240 inicios en una bola de radio 1.",
        "Estirada a lo largo del ala en un hilo largo y fino.",
        "El hilo es más largo que un ala: una parte va a cada una.",
        `Plegada sobre las dos alas en capas finas. Su volumen es ahora unas ${volume} veces el de la bola.`,
      ],
      starts: "Estados iniciales",
      attractor: "El atractor",
    },
    crossing: {
      label: (a: string, b: string) =>
        `Una trayectoria del sistema de Lorenz de 2 s a 7 s, vista de lado, con x en horizontal y z en vertical. En esta vista la curva se cruza consigo misma; en el cruce marcado con un círculo la primera pasada tiene ${a} y la segunda ${b}, así que en tres dimensiones las dos pasadas no se tocan.`,
      pass: (n: 1 | 2, y: string, t: string) => `La ${n === 1 ? "primera" : "segunda"} pasada, en t = ${t} s: ${y}.`,
      gap: (d: string) => `En la vista lateral las dos pasadas se encuentran en el círculo; en tres dimensiones están a ${d} de distancia en y, y nunca se tocan.`,
    },
    rolls: {
      label: "Tres paneles de la capa de fluido, uno por equilibrio. O: el fluido está quieto. C₊: dos rollos estacionarios con el fluido caliente subiendo entre ellos. C₋: los mismos rollos girando al revés, con el fluido caliente subiendo por los lados.",
      texts: [
        <>
          <i>x</i> = <i>y</i> = <i>z</i> = 0: sin movimiento; el calor cruza el fluido quieto por conducción.
        </>,
        <>
          <i>x</i> = <i>y</i> &gt; 0: rollos estacionarios, con el fluido caliente subiendo entre ellos, y un perfil de temperatura curvado, <i>z</i> = ρ − 1.
        </>,
        <>
          <i>x</i> = <i>y</i> &lt; 0: la imagen especular, los mismos rollos girando al revés.
        </>,
      ],
    },
    eigen: {
      label: "Cuatro pequeños retratos de fase de sistemas lineales en un plano, alrededor de un equilibrio en el centro.",
      titles: ["λ₁, λ₂ < 0", "λ₁ > 0 > λ₂", "a ± ib, a < 0", "a ± ib, a > 0"],
      texts: [
        "Estable: todo desplazamiento se extingue.",
        "Inestable: los desplazamientos crecen en una dirección y decaen en otra.",
        "Estable: los desplazamientos giran y se extinguen.",
        "Inestable: los desplazamientos giran y crecen.",
      ],
    },
    origin: {
      label: "Los tres valores propios de J en el origen en función de ρ, de 0 a 3, con σ = 10 y β = 8/3. Uno se queda en −β; λ₋ baja desde −10; λ₊ sube desde −1, cruza el cero en ρ = 1 y después es positivo.",
      y: "valor propio",
      stable: "estable",
      saddle: "silla",
      zero: "λ₊ = 0",
    },
    hopf: {
      label: (merge: string, third: string) =>
        `Los valores propios en C₊ en el plano complejo mientras ρ crece de 1 a 40, con la parte real en horizontal y la imaginaria en vertical. En ρ = 1 hay dos valores propios reales, en 0 y en −2,67; se juntan cerca de ρ = ${merge} y se vuelven un par complejo, que se mueve a la derecha y cruza el eje imaginario en ρ_H. El tercer valor propio sigue siendo real y queda muy a la izquierda, ${third}.`,
      stable: "estable",
      unstable: "inestable",
      third: (a: string, b: string) => `el tercero: real, de ${a} a ${b}`,
    },
    routh: {
      label: "Los productos a₁a₂ y a₀ de los coeficientes de la cúbica en función de ρ, de 1 a 40, con σ = 10 y β = 8/3: dos rectas. a₁a₂ empieza más arriba, a₀ crece más rápido, y se cruzan en ρ_H. A la izquierda a₁a₂ > a₀, y C± son estables.",
      stable: "a₁a₂ > a₀: estable",
    },
    branches: {
      label: "La coordenada x de cada equilibrio en función de ρ, de 0 a 30, con σ = 10 y β = 8/3. El origen, x = 0, es estable hasta ρ = 1 e inestable después. C₊ y C₋, que nacen en ρ = 1 en x = ±√(β(ρ − 1)), son estables hasta ρ_H e inestables después. En ρ = 28 todos los equilibrios son inestables.",
      stable: "Estable",
      unstable: "Inestable",
    },
    transient: {
      label: (last: string, c: string, wing: string) =>
        `x en función del tiempo durante 40 s con ρ = 20, desde el inicio del preajuste mariposa. x salta entre valores positivos y negativos, cambiando de ala, la última vez a los ${last} s; después se asienta, con oscilaciones cada vez menores, en x = ${c}, el centro ${wing}.`,
      last: (t: string) => `último cambio, ${t} s`,
    },
    separation: {
      label: (rate: string) =>
        `ln|δ| en función del tiempo para los dos inicios del preajuste mariposa durante 40 s. Sube desde −20,7 más o menos en línea recta, con altibajos, y se aplana cerca de 3 cuando la separación es tan grande como el atractor. Una recta ajustada desde 2 s hasta que |δ| llega a 10⁻³ tiene pendiente λ = ${rate} s⁻¹.`,
      measured: "ln|δ|, de la simulación",
      fit: "Recta ajustada",
      slope: "pendiente λ",
      flat: "tan grande como el atractor",
    },
    horizon: {
      label: (t: string) =>
        `La subida de ln|δ| idealizada como una recta de pendiente λ que parte de ln|δ₀| en t = 0. Llega a la tolerancia ln Δ, aquí Δ = 1, en t* ≈ ${t} s: la subida ln(Δ/|δ₀|) dividida entre la pendiente. Detrás, en trazo tenue, la curva medida.`,
    },
    prediction: {
      label: "Gráfica de puntos: para dos inicios separados de 10⁻¹ a 10⁻¹², el instante en que su separación llega por primera vez a 1, en función del número de cifras de la separación inicial, con una recta ajustada a los puntos. Sigue una tabla con los mismos datos.",
      x: "cifras d (los inicios están a 10⁻ᵈ)",
      y: "tiempo hasta |δ| = 1 (s)",
      points: "Medido en la simulación",
      line: "Recta ajustada",
      digits: "Cifras d",
      time: "Tiempo (s)",
    },
  },
} as const;

const num = (v: number, digits: number, locale: Locale) => formatFixed(v, digits, decimalOf(locale));
const SUPERSCRIPT = "⁰¹²³⁴⁵⁶⁷⁸⁹";
/** 10ⁿ with a superscript exponent, as text. */
const powerOfTen = (n: number) => `10${n < 0 ? "⁻" : ""}${String(Math.abs(n)).replace(/\d/g, (d) => SUPERSCRIPT[Number(d)]!)}`;

/** A path through screen points that skips points closer than `min` to the last one kept: the same line, a lighter page. */
function thinPath(points: readonly Pt[], min = 1): string {
  const kept: Pt[] = [];
  for (const q of points) {
    const last = kept[kept.length - 1];
    if (!last || Math.hypot(q[0] - last[0], q[1] - last[1]) >= min) kept.push(q);
  }
  const end = points[points.length - 1];
  if (end && kept[kept.length - 1] !== end) kept.push(end);
  return polyline(kept);
}

/** The side view of the state space: x across, z up. */
const sideView = (w: number, h: number, m: Plot["m"]) => plot(w, h, m, [-21, 21], [-2, 49]);
const side = (p: Plot, points: readonly Vec3[], min = 1) => thinPath(points.map((q) => [p.sx(q[0]), p.sy(q[2])] as const), min);

let background: Vec3[] | undefined;
/** A long trajectory on the attractor, drawn faintly behind the figures that follow a few states over it. */
const attractorBackground = () => (background ??= attractor(20));

/** An arrowhead at a point, pointing along a direction on the page. */
function Head({ at, dir, color, size = 8 }: { at: Pt; dir: Pt; color: string; size?: number }) {
  const a = Math.atan2(dir[1], dir[0]);
  const tip: Pt = [at[0] + size * 0.5 * Math.cos(a), at[1] + size * 0.5 * Math.sin(a)];
  const l: Pt = [tip[0] - size * Math.cos(a - 0.45), tip[1] - size * Math.sin(a - 0.45)];
  const r: Pt = [tip[0] - size * Math.cos(a + 0.45), tip[1] - size * Math.sin(a + 0.45)];
  return <polygon points={`${pt(...tip)} ${pt(...l)} ${pt(...r)}`} fill={color} />;
}

/** A head on a screen polyline at fraction `at` of its points, pointing along it. */
function headOn(points: readonly Pt[], at: number, color: string, size = 8) {
  const i = Math.min(points.length - 2, Math.max(1, Math.round(at * (points.length - 1))));
  const [a, b] = [points[i - 1]!, points[i + 1]!];
  return <Head at={points[i]!} dir={[b[0] - a[0], b[1] - a[1]]} color={color} size={size} />;
}

/** The equilibria of the classic system in the side view: O, and C± at (±√(β(ρ − 1)), ρ − 1). */
function Equilibria({ p, labels = true }: { p: Plot; labels?: boolean }) {
  const c = Math.sqrt(CLASSIC.beta * (CLASSIC.rho - 1));
  const z = CLASSIC.rho - 1;
  const marks = [
    { name: "O", x: 0, z: 0, dx: 9, anchor: "start" as const },
    { name: "C₊", x: c, z, dx: 9, anchor: "start" as const },
    { name: "C₋", x: -c, z, dx: -9, anchor: "end" as const },
  ];
  return (
    <g>
      {marks.map((m) => (
        <g key={m.name}>
          <circle cx={f1(p.sx(m.x))} cy={f1(p.sy(m.z))} r={4.5} fill={C.ink} stroke={C.surface} strokeWidth={2} />
          {labels && (
            <Text x={p.sx(m.x) + m.dx} y={p.sy(m.z)} size={14} anchor={m.anchor} baseline="middle" weight="bold">
              {m.name}
            </Text>
          )}
        </g>
      ))}
    </g>
  );
}

/**
 * A fluid layer between a cold plate (above) and a hot plate (below): still (turn 0), with heat passing up
 * through it, or turning in two rolls, warm fluid rising between them (turn 1) or at the sides (turn −1).
 * Magenta is temperature; the motion is drawn in ink.
 */
function Layer({ w, h, turn, id, locale }: { w: number; h: number; turn: 0 | 1 | -1; id: string; locale: Locale }) {
  const tx = TEXT[locale].layer;
  const plate = 15;
  const top = plate;
  const bottom = h - plate;
  const mid = (top + bottom) / 2;
  const rx = w / 4 - 12;
  const ry = (bottom - top) / 2 - 12;
  const plume = 20;
  return (
    <g>
      <defs>
        <linearGradient id={id} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={C.magenta} stopOpacity={0.3} />
          <stop offset="1" stopColor={C.magenta} stopOpacity={0} />
        </linearGradient>
      </defs>
      <rect x={0} y={top} width={w} height={bottom - top} fill={`url(#${id})`} />
      {turn === 1 && <rect x={w / 2 - plume} y={top} width={2 * plume} height={bottom - top} fill={C.magenta} opacity={0.2} />}
      {turn === -1 && (
        <>
          <rect x={0} y={top} width={plume} height={bottom - top} fill={C.magenta} opacity={0.2} />
          <rect x={w - plume} y={top} width={plume} height={bottom - top} fill={C.magenta} opacity={0.2} />
        </>
      )}
      {turn === 0 &&
        [0, 1, 2, 3, 4].map((k) => {
          const x = (w * (k + 0.5)) / 5;
          return <Arrow key={k} from={[x, bottom - 6]} to={[x, top + 8]} color={C.magenta} width={1.75} head={8} dashed />;
        })}
      {turn !== 0 &&
        [0, 1].map((i) => {
          const cx = w / 4 + (i * w) / 2;
          // The rolls turn so that fluid rises where the plume is: between them for turn 1, at the sides for −1.
          const across = turn * (i === 0 ? -1 : 1);
          return (
            <g key={i}>
              <ellipse cx={f1(cx)} cy={f1(mid)} rx={f1(rx)} ry={f1(ry)} fill="none" stroke={C.ink} strokeWidth={1.75} />
              <Head at={[cx, mid - ry]} dir={[across, 0]} color={C.ink} />
              <Head at={[cx, mid + ry]} dir={[-across, 0]} color={C.ink} />
              <Head at={[cx + rx, mid]} dir={[0, across]} color={C.ink} />
              <Head at={[cx - rx, mid]} dir={[0, -across]} color={C.ink} />
            </g>
          );
        })}
      <rect x={0} y={0} width={w} height={plate} fill={C.border} stroke={C.muted} strokeWidth={1} />
      <rect x={0} y={bottom} width={w} height={plate} fill={C.magenta} />
      <text x={f1(w / 2)} y={f1(plate / 2 + 0.5)} textAnchor="middle" dominantBaseline="central" fontSize={11.5} fill={C.ink}>
        {tx.cold}
      </text>
      <text x={f1(w / 2)} y={f1(bottom + plate / 2 + 0.5)} textAnchor="middle" dominantBaseline="central" fontSize={11.5} fill={C.surface} fontWeight="bold">
        {tx.hot}
      </text>
    </g>
  );
}

/** Lesson 1: below the critical heating the layer conducts; above it, it rolls. */
function Convection({ locale }: FigureProps) {
  const tx = TEXT[locale].convection;
  const panel = (turn: 0 | 1) => (
    <svg viewBox="0 0 300 140" aria-hidden="true" className="block h-auto w-full">
      <Layer w={300} h={140} turn={turn} id={`cv-${turn}-${locale}`} locale={locale} />
    </svg>
  );
  return (
    <div>
      <p className="sr-only">{tx.label}</p>
      <Comparison
        items={[
          { title: tx.still, text: tx.stillText, svg: panel(0) },
          { title: tx.rolls, text: tx.rollsText, svg: panel(1) },
        ]}
      />
    </div>
  );
}

/** The temperature from the bottom (h = 0) to the top (h = 1) of the layer: linear, and bent by convection. */
const profile = (h: number, bend: number) => 1 - h - bend * Math.sin(2 * Math.PI * h);

/** Lesson 1: what x, y and z measure in the layer. */
function LorenzXyz({ locale }: FigureProps) {
  const tx = TEXT[locale].xyz;
  const w = 236;
  const h = 150;
  // The profile plot shares the layer's height: from the hot plate (h = 0) to the cold one (h = 1).
  const left = 264;
  const right = 352;
  const top = 15;
  const bottom = h - 15;
  const sx = (temp: number) => left + 4 + temp * (right - left - 8);
  const sy = (height: number) => bottom - height * (bottom - top);
  const curve = (bend: number) => polyline(Array.from({ length: 61 }, (_, i) => i / 60).map((s) => [sx(profile(s, bend)), sy(s)] as const));
  return (
    <Annotated notes={tx.notes}>
      <Svg w={360} h={170} label={tx.label} className="mx-auto max-w-lg">
        <Layer w={w} h={h} turn={1} id={`xyz-${locale}`} locale={locale} />
        <line x1={left} x2={left} y1={top} y2={bottom} stroke={C.muted} />
        <line x1={left} x2={right} y1={bottom} y2={bottom} stroke={C.muted} />
        <path d={curve(0)} fill="none" stroke={C.muted} strokeWidth={1.75} strokeDasharray="5 4" />
        <path d={curve(0.14)} fill="none" stroke={C.magenta} strokeWidth={2.5} />
        <Text x={left + 3} y={top - 4} size={11.5} color={C.muted}>
          {tx.height}
        </Text>
        <Text x={right} y={bottom + 16} size={11.5} color={C.muted} anchor="end">
          {tx.temperature}
        </Text>
        <Callout n={1} x={w / 4} y={h / 2} />
        <Callout n={2} x={w / 2} y={h / 2} />
        <Callout n={3} x={sx(0.5) - 2} y={sy(0.28)} />
      </Svg>
      <Legend
        items={[
          { label: tx.linear, color: C.muted, dash: true },
          { label: tx.curved, color: C.magenta },
        ]}
      />
    </Annotated>
  );
}

/** Lesson 1: the mirror image of a trajectory is a trajectory. */
function MirrorSymmetry({ locale }: FigureProps) {
  const tx = TEXT[locale].mirror;
  const p = sideView(360, 250, { l: 12, r: 12, t: 14, b: 12 });
  const stretch = positiveStretch().points;
  const solid = stretch.map((q) => [p.sx(q[0]), p.sy(q[2])] as const);
  const dashed = stretch.map(mirror).map((q) => [p.sx(q[0]), p.sy(q[2])] as const);
  return (
    <div>
      <Svg w={360} h={250} label={tx.label}>
        <path d={side(p, attractorBackground(), 1.2)} fill="none" stroke={C.muted} strokeWidth={0.8} opacity={0.35} />
        <line x1={f1(p.sx(0))} x2={f1(p.sx(0))} y1={p.m.t} y2={p.h - p.m.b} stroke={C.ink} strokeWidth={1.25} strokeDasharray="2 4" />
        <Text x={p.sx(0) + 5} y={p.m.t + 10} size={12.5} color={C.muted}>
          {tx.axis}
        </Text>
        <path d={thinPath(solid)} fill="none" stroke={C.blue} strokeWidth={2.5} />
        <path d={thinPath(dashed)} fill="none" stroke={C.blue} strokeWidth={2.5} strokeDasharray="6 4" />
        {headOn(solid, 0.3, C.blue, 10)}
        {headOn(dashed, 0.3, C.blue, 10)}
        <Equilibria p={p} />
      </Svg>
      <Legend
        items={[
          { label: tx.solid, color: C.blue },
          { label: tx.dashed, color: C.blue, dash: true },
        ]}
      />
    </div>
  );
}

const STRETCH_TIMES = [0, 0.5, 2, 3] as const;

/** Lesson 1: a ball of starts is stretched, squeezed and folded, and its volume shrinks. */
function StretchFold({ locale }: FigureProps) {
  const tx = TEXT[locale].stretch;
  const { frames } = cloud(STRETCH_TIMES);
  const rate = CLASSIC.sigma + 1 + CLASSIC.beta;
  const volume = powerOfTen(Math.round((-rate * STRETCH_TIMES[3]) / Math.LN10));
  const texts = tx.texts(volume);
  const p = sideView(160, 150, { l: 4, r: 4, t: 4, b: 4 });
  const bg = side(p, attractorBackground(), 1.4);
  return (
    <div>
      <Sequence
        label={tx.label}
        items={STRETCH_TIMES.map((t, i) => {
          const title = tx.title(num(t, t % 1 ? 1 : 0, locale));
          const points = frames[i]!;
          const cx = points.reduce((a, q) => a + q[0], 0) / points.length;
          const cz = points.reduce((a, q) => a + q[2], 0) / points.length;
          return {
            title,
            text: texts[i],
            svg: (
              <Svg w={160} h={150} label={`${title}. ${texts[i]}`} className="mx-auto max-w-[11rem]">
                <path d={bg} fill="none" stroke={C.muted} strokeWidth={0.7} opacity={0.35} />
                {i === 0 && <circle cx={f1(p.sx(cx))} cy={f1(p.sy(cz))} r={11} fill="none" stroke={C.ink} strokeWidth={1.25} strokeDasharray="3 3" />}
                {points.map((q, k) => (
                  <circle key={k} cx={f1(p.sx(q[0]))} cy={f1(p.sy(q[2]))} r={1.3} fill={C.blue} />
                ))}
              </Svg>
            ),
          };
        })}
      />
      <Legend
        items={[
          { label: tx.starts, color: C.blue, dot: true },
          { label: tx.attractor, color: C.muted },
        ]}
      />
    </div>
  );
}

/** Lesson 1: a side view can cross itself; the trajectory in three dimensions does not. */
function ProjectionCrossing({ locale }: FigureProps) {
  const tx = TEXT[locale].crossing;
  const p = sideView(360, 250, { l: 12, r: 12, t: 14, b: 12 });
  const { points, t, first, second, times } = projectedCrossing();
  const at: Pt = [p.sx(first[0]), p.sy(first[2])];
  const yOf = (q: Vec3) => `y = ${num(q[1], 1, locale)}`;
  const screen = (q: Vec3) => [p.sx(q[0]), p.sy(q[2])] as const;
  // The two passes through the crossing, a short stretch of each, with their direction of travel.
  const passes = times.map((when) => points.filter((_, k) => Math.abs(t[k]! - when) < 0.05).map(screen));
  // Each pass's number sits beside it a little before the crossing, off the line.
  const marks = times.map((when) => {
    const k = t.findIndex((s) => s >= when - 0.05);
    const [a, b] = [screen(points[k - 1]!), screen(points[k + 1]!)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [x, y] = screen(points[k]!);
    return [x - ((b[1] - a[1]) / len) * 14, y + ((b[0] - a[0]) / len) * 14] as const;
  });
  const notes = [tx.pass(1, yOf(first), num(times[0], 1, locale)), tx.pass(2, yOf(second), num(times[1], 1, locale)), tx.gap(num(Math.abs(second[1] - first[1]), 1, locale))];
  return (
    <Annotated notes={notes}>
      <Svg w={360} h={250} label={tx.label(yOf(first), yOf(second))}>
        <path d={side(p, points)} fill="none" stroke={C.blue} strokeWidth={1.5} opacity={0.8} />
        {passes.map((pass, i) => (
          <g key={i}>
            <path d={polyline(pass)} fill="none" stroke={C.ink} strokeWidth={3} />
            {headOn(pass, 0.85, C.ink, 10)}
          </g>
        ))}
        <circle cx={f1(at[0])} cy={f1(at[1])} r={9} fill="none" stroke={C.ink} strokeWidth={2} />
        <Equilibria p={p} />
        {marks.map(([x, y], i) => (
          <Callout key={i} n={i + 1} x={x} y={y} />
        ))}
        <Callout n={3} x={at[0] + 4} y={at[1] + 24} />
      </Svg>
    </Annotated>
  );
}

/** Lesson 2: the equilibria as states of the fluid. */
function EquilibriaRolls({ locale }: FigureProps) {
  const tx = TEXT[locale].rolls;
  const panel = (turn: 0 | 1 | -1) => (
    <svg viewBox="0 0 240 110" aria-hidden="true" className="block h-auto w-full">
      <Layer w={240} h={110} turn={turn} id={`eq-${turn}-${locale}`} locale={locale} />
    </svg>
  );
  return (
    <div>
      <p className="sr-only">{tx.label}</p>
      <Comparison
        items={[
          { title: "O", text: tx.texts[0], svg: panel(0) },
          { title: "C₊", text: tx.texts[1], svg: panel(1) },
          { title: "C₋", text: tx.texts[2], svg: panel(-1) },
        ]}
      />
    </div>
  );
}

/** Lesson 2: what the eigenvalues say about the motion near an equilibrium, in four linear systems. */
function EigenBehaviors({ locale }: FigureProps) {
  const tx = TEXT[locale].eigen;
  const p = plot(150, 150, { l: 6, r: 6, t: 6, b: 6 }, [-1.25, 1.25], [-1.25, 1.25]);
  const inside = ([x, y]: readonly [number, number]) => Math.abs(x) <= 1.25 && Math.abs(y) <= 1.25;
  return (
    <Sequence
      label={tx.label}
      items={LINEAR_CASES.map((c, i) => ({
        title: tx.titles[i],
        text: tx.texts[i],
        svg: (
          <Svg w={150} h={150} label={`${tx.titles[i]}. ${tx.texts[i]}`} className="mx-auto max-w-[10rem]">
            {c.axes && (
              <g stroke={C.muted} strokeDasharray="2 4">
                <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(0))} y2={f1(p.sy(0))} />
                <line x1={f1(p.sx(0))} x2={f1(p.sx(0))} y1={p.m.t} y2={p.h - p.m.b} />
              </g>
            )}
            {c.starts.map((u0, k) => {
              const run = linear2(c.a, u0, c.seconds);
              const end = run.findIndex((u) => !inside(u));
              const kept = (end < 0 ? run : run.slice(0, end)).map(([x, y]) => [p.sx(x), p.sy(y)] as const);
              return (
                <g key={k}>
                  <path d={thinPath(kept, 0.8)} fill="none" stroke={C.blue} strokeWidth={1.75} />
                  {kept.length > 4 && headOn(kept, i === 3 ? 0.7 : 0.35, C.blue, 8)}
                </g>
              );
            })}
            <circle cx={f1(p.sx(0))} cy={f1(p.sy(0))} r={4} fill={C.ink} stroke={C.surface} strokeWidth={1.5} />
          </Svg>
        ),
      }))}
    />
  );
}

/** Lesson 2, the origin: its three eigenvalues against ρ; one crosses zero at ρ = 1. */
function OriginEigenvalues({ locale }: FigureProps) {
  const tx = TEXT[locale].origin;
  const p = plot(360, 230, { l: 40, r: 40, t: 26, b: 34 }, [0, 3], [-14, 4]);
  const rhos = Array.from({ length: 121 }, (_, i) => (3 * i) / 120);
  const eigs = rhos.map((r) => originEigenvalues(r));
  const curve = (j: number) => p.line(rhos.map((r, i) => [r, eigs[i]![j]!] as const));
  const end = eigs[eigs.length - 1]!;
  const names = ["λ₊", "−β", "λ₋"];
  return (
    <Svg w={360} h={230} label={tx.label}>
      <Axes p={p} xs={[0, 1, 2, 3]} ys={[-12, -8, -4, 0, 4]} xLabel="ρ" />
      <Text x={4} y={14} size={13} color={C.muted}>
        {tx.y}
      </Text>
      <line x1={f1(p.sx(1))} x2={f1(p.sx(1))} y1={p.m.t} y2={p.h - p.m.b} stroke={C.muted} strokeDasharray="4 4" />
      <Text x={p.sx(0.5)} y={p.sy(2.6)} size={13} anchor="middle" color={C.muted}>
        {tx.stable}
      </Text>
      <Text x={p.sx(2)} y={p.sy(2.6)} size={13} anchor="middle" color={C.muted}>
        {tx.saddle}
      </Text>
      {[0, 1, 2].map((j) => (
        <path key={j} d={curve(j)} fill="none" stroke={C.ink} strokeWidth={j === 1 ? 1.75 : 2.5} strokeDasharray={j === 1 ? "6 4" : undefined} />
      ))}
      {[0, 1, 2].map((j) => (
        <Text key={j} x={p.sx(3) + 6} y={p.sy(end[j]!)} size={14} baseline="middle">
          {names[j]}
        </Text>
      ))}
      <circle cx={f1(p.sx(1))} cy={f1(p.sy(0))} r={5} fill={C.ink} stroke={C.surface} strokeWidth={2} />
      <Text x={p.sx(1) - 8} y={p.sy(0) - 10} size={13} anchor="end">
        {tx.zero}
      </Text>
    </Svg>
  );
}

/** Where the two eigenvalues of C₊ nearest the imaginary axis are, for ρ from just above 1 to 40. */
function hopfPath() {
  const rhos = Array.from({ length: 401 }, (_, i) => 1 + 1e-4 + 39 * (i / 400) ** 2);
  const real: [number, number][][] = [[], []];
  const upper: [number, number][] = [];
  let merge = Number.NaN;
  for (const rho of rhos) {
    const [a, b] = cEigenvalues(rho);
    if (Math.abs(a!.im) < 1e-9) {
      real[0]!.push([a!.re, 0]);
      real[1]!.push([b!.re, 0]);
    } else {
      if (Number.isNaN(merge)) merge = rho;
      upper.push([a!.re, Math.abs(a!.im)]);
    }
  }
  const third = [cEigenvalues(1 + 1e-4)[2]!.re, cEigenvalues(40)[2]!.re] as const;
  return { real, upper, merge, third };
}

/** Lesson 2, the Hopf value, step 1: the eigenvalues of C₊ move as ρ grows, and the pair crosses the imaginary axis. */
function HopfCrossing({ locale }: FigureProps) {
  const tx = TEXT[locale].hopf;
  const p = plot(280, 250, { l: 34, r: 12, t: 22, b: 34 }, [-3, 0.6], [-13.5, 13.5]);
  const { real, upper, merge, third } = hopfPath();
  const lower = upper.map(([x, y]) => [x, -y] as const);
  const mark = (rho: number) => {
    const z = cEigenvalues(rho)[0]!;
    return [p.sx(z.re), p.sy(Math.abs(z.im))] as const;
  };
  const f = (v: number) => num(v, 1, locale);
  const thirdText = tx.third(f(third[0]), f(third[1]));
  const upperScreen = upper.map(([x, y]) => [p.sx(x), p.sy(y)] as const);
  const lowerScreen = lower.map(([x, y]) => [p.sx(x), p.sy(y)] as const);
  const points = [
    { rho: 10, label: "ρ = 10", anchor: "end" as const, dx: -9 },
    { rho: RHO_H, label: "ρ_H", anchor: "end" as const, dx: -9 },
    { rho: 28, label: "ρ = 28", anchor: "start" as const, dx: 9 },
  ];
  return (
    <Svg w={280} h={250} label={tx.label(num(merge, 2, locale), thirdText)} className="mx-auto max-w-xs">
      <rect x={p.m.l} y={p.m.t} width={f1(p.sx(0) - p.m.l)} height={p.h - p.m.t - p.m.b} fill={C.border} opacity={0.5} />
      <Axes p={p} xs={[-3, -2, -1, 0]} ys={[-12, -6, 0, 6, 12]} xLabel="Re λ" zero={false} />
      <Text x={4} y={14} size={13} color={C.muted}>
        Im λ
      </Text>
      <line x1={f1(p.sx(0))} x2={f1(p.sx(0))} y1={p.m.t} y2={p.h - p.m.b} stroke={C.ink} strokeWidth={1.5} />
      <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(0))} y2={f1(p.sy(0))} stroke={C.muted} />
      <Text x={p.sx(-1.5)} y={p.m.t + 12} size={12.5} anchor="middle" color={C.muted}>
        {tx.stable}
      </Text>
      <Text x={p.w - p.m.r} y={p.m.t - 8} size={12.5} anchor="end" color={C.muted}>
        {tx.unstable} →
      </Text>
      {real.map((r, i) => (
        <path key={i} d={p.line(r)} fill="none" stroke={C.ink} strokeWidth={2.5} />
      ))}
      <path d={thinPath(upperScreen)} fill="none" stroke={C.ink} strokeWidth={2.5} />
      <path d={thinPath(lowerScreen)} fill="none" stroke={C.ink} strokeWidth={2.5} />
      {headOn(upperScreen, 0.985, C.ink, 9)}
      {headOn(lowerScreen, 0.985, C.ink, 9)}
      {[real[0]![0]!, real[1]![0]!].map(([x], i) => (
        <circle key={i} cx={f1(p.sx(x))} cy={f1(p.sy(0))} r={4} fill={C.surface} stroke={C.ink} strokeWidth={2} />
      ))}
      <Text x={p.sx(real[1]![0]![0])} y={p.sy(0) + 17} size={12.5} anchor="middle">
        ρ = 1
      </Text>
      <Text x={p.sx(0) - 7} y={p.sy(0) - 10} size={12.5} anchor="end">
        ρ = 1
      </Text>
      {points.map((m) => {
        const [x, y] = mark(m.rho);
        return (
          <g key={m.label}>
            <circle cx={f1(x)} cy={f1(y)} r={4} fill={C.ink} stroke={C.surface} strokeWidth={1.5} />
            <Text x={x + m.dx} y={y + (m.rho === 28 ? -3 : 4)} size={12.5} anchor={m.anchor} baseline="middle">
              {m.label}
            </Text>
          </g>
        );
      })}
      <Arrow from={[p.sx(-1.25), p.sy(-9.6)]} to={[p.m.l + 2, p.sy(-9.6)]} color={C.muted} width={1.5} head={7} />
      <Text x={p.m.l + 4} y={p.sy(-11.9)} size={12} color={C.muted}>
        {thirdText}
      </Text>
    </Svg>
  );
}

/** Lesson 2, the Hopf value, step 3: a₁a₂ and a₀ against ρ, crossing at ρ_H. */
function RouthHurwitz({ locale }: FigureProps) {
  const tx = TEXT[locale].routh;
  const p = plot(280, 220, { l: 42, r: 26, t: 24, b: 34 }, [0, 40], [0, 2200]);
  const rhos = [1, 40];
  const prod = (r: number) => cubic(r).a1 * cubic(r).a2;
  const a0 = (r: number) => cubic(r).a0;
  const region = `M${f1(p.sx(1))} ${f1(p.sy(prod(1)))}L${f1(p.sx(RHO_H))} ${f1(p.sy(prod(RHO_H)))}L${f1(p.sx(1))} ${f1(p.sy(a0(1)))}Z`;
  return (
    <Svg w={280} h={220} label={tx.label} className="mx-auto max-w-xs">
      <Axes p={p} xs={[0, 10, 20, 30, 40]} ys={[0, 1000, 2000]} xLabel="ρ" />
      <path d={region} fill={C.border} opacity={0.8} />
      <path d={p.line(rhos.map((r) => [r, prod(r)] as const))} fill="none" stroke={C.ink} strokeWidth={2.5} />
      <path d={p.line(rhos.map((r) => [r, a0(r)] as const))} fill="none" stroke={C.ink} strokeWidth={2.5} strokeDasharray="7 5" />
      <Text x={p.sx(40) + 4} y={p.sy(prod(40)) + 4} size={13} baseline="middle">
        a₁a₂
      </Text>
      <Text x={p.sx(40) + 4} y={p.sy(a0(40)) - 4} size={13} baseline="middle">
        a₀
      </Text>
      <line x1={f1(p.sx(RHO_H))} x2={f1(p.sx(RHO_H))} y1={p.m.t} y2={p.h - p.m.b} stroke={C.muted} strokeDasharray="4 4" />
      <circle cx={f1(p.sx(RHO_H))} cy={f1(p.sy(a0(RHO_H)))} r={5} fill={C.ink} stroke={C.surface} strokeWidth={2} />
      <Text x={p.sx(RHO_H)} y={p.m.t - 8} size={13} anchor="middle">
        ρ_H
      </Text>
      <Text x={p.sx(4)} y={p.sy(1500)} size={12.5}>
        {tx.stable}
      </Text>
    </Svg>
  );
}

/** Runs of consecutive points that share a flag, each with the point where the next run starts. */
function runs<T>(items: readonly T[], flag: (t: T) => boolean): { on: boolean; items: T[] }[] {
  const out: { on: boolean; items: T[] }[] = [];
  for (const it of items) {
    const f = flag(it);
    const last = out[out.length - 1];
    if (last && last.on === f) last.items.push(it);
    else {
      if (last) last.items.push(it);
      out.push({ on: f, items: [it] });
    }
  }
  return out;
}

/** Lesson 2: where the equilibria are, and whether they attract, against ρ. */
function EquilibriaBranches({ locale }: FigureProps) {
  const tx = TEXT[locale].branches;
  const p = plot(360, 240, { l: 34, r: 34, t: 24, b: 34 }, [0, 30], [-11, 11]);
  const data = branches(Array.from({ length: 601 }, (_, i) => (30 * i) / 600));
  const line = (pts: readonly (readonly [number, number])[], stable: boolean, key: string) => (
    <path key={key} d={p.line(pts)} fill="none" stroke={C.ink} strokeWidth={2.5} strokeDasharray={stable ? undefined : "7 5"} />
  );
  const withC = data.filter((d) => d.c);
  const last = withC[withC.length - 1]!;
  return (
    <div>
      <Svg w={360} h={240} label={tx.label}>
        <Axes p={p} xs={[0, 10, 20, 30]} ys={[-10, -5, 0, 5, 10]} xLabel="ρ" zero={false} />
        <Text x={4} y={14} size={13} color={C.muted}>
          x
        </Text>
        {[1, RHO_H].map((r) => (
          <line key={r} x1={f1(p.sx(r))} x2={f1(p.sx(r))} y1={p.m.t} y2={p.h - p.m.b} stroke={C.muted} strokeDasharray="2 4" />
        ))}
        <Text x={p.sx(1)} y={p.m.t - 8} size={13} anchor="middle">
          ρ = 1
        </Text>
        <Text x={p.sx(RHO_H)} y={p.m.t - 8} size={13} anchor="middle">
          ρ_H
        </Text>
        {runs(data, (d) => d.origin.stable).map((r, i) => line(r.items.map((d) => [d.rho, 0] as const), r.on, `o${i}`))}
        {runs(withC, (d) => d.c!.stable).flatMap((r, i) => [
          line(r.items.map((d) => [d.rho, d.c!.x] as const), r.on, `p${i}`),
          line(r.items.map((d) => [d.rho, -d.c!.x] as const), r.on, `m${i}`),
        ])}
        <Text x={p.sx(30) + 5} y={p.sy(0)} size={14} baseline="middle" weight="bold">
          O
        </Text>
        <Text x={p.sx(30) + 5} y={p.sy(last.c!.x)} size={14} baseline="middle" weight="bold">
          C₊
        </Text>
        <Text x={p.sx(30) + 5} y={p.sy(-last.c!.x)} size={14} baseline="middle" weight="bold">
          C₋
        </Text>
      </Svg>
      <Legend
        items={[
          { label: tx.stable, color: C.ink },
          { label: tx.unstable, color: C.ink, dash: true },
        ]}
      />
    </div>
  );
}

/** Lesson 2: below ρ_H a far start wanders between the wings before it is caught. */
function Transient({ locale }: FigureProps) {
  const tx = TEXT[locale].transient;
  const p = plot(360, 210, { l: 36, r: 30, t: 24, b: 34 }, [0, 40], [-20, 20]);
  const { t, x, last, c } = transient();
  const screen = t.map((s, k) => [p.sx(s), p.sy(x[k]!)] as const);
  const wing = x[x.length - 1]! > 0 ? "C₊" : "C₋";
  const end = x[x.length - 1]! > 0 ? c : -c;
  return (
    <Svg w={360} h={210} label={tx.label(num(last, 1, locale), num(end, 2, locale), wing)}>
      <Axes p={p} xs={[0, 10, 20, 30, 40]} ys={[-20, -10, 0, 10, 20]} xLabel="t (s)" />
      <Text x={4} y={14} size={13} color={C.muted}>
        x
      </Text>
      {[c, -c].map((v) => (
        <line key={v} x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(v))} y2={f1(p.sy(v))} stroke={C.ink} strokeWidth={1.25} strokeDasharray="5 4" />
      ))}
      <path d={thinPath(screen, 0.8)} fill="none" stroke={C.blue} strokeWidth={1.5} />
      <line x1={f1(p.sx(last))} x2={f1(p.sx(last))} y1={p.m.t} y2={p.h - p.m.b} stroke={C.muted} strokeDasharray="2 4" />
      <Text x={p.sx(last) + 4} y={p.m.t - 8} size={13}>
        {tx.last(num(last, 1, locale))}
      </Text>
      <Text x={p.sx(40) + 4} y={p.sy(c)} size={13} baseline="middle" weight="bold">
        C₊
      </Text>
      <Text x={p.sx(40) + 4} y={p.sy(-c)} size={13} baseline="middle" weight="bold">
        C₋
      </Text>
    </Svg>
  );
}

/** The plot of ln|δ| against time shared by the two steps of lesson 3's derivation. */
const separationPlot = () => plot(280, 220, { l: 34, r: 12, t: 22, b: 34 }, [0, 40], [-22, 6]);

/** Lesson 3, step 1: ln|δ| rises along a line of slope λ, then levels off. */
function LogSeparation({ locale, numbers }: FigureProps) {
  const tx = TEXT[locale].separation;
  const p = separationPlot();
  const fit = separationFit();
  const screen = fit.t.map((s, k) => [p.sx(s), p.sy(fit.ln[k]!)] as const);
  const line = (s: number) => fit.intercept + fit.slope * s;
  const [a, b] = [5, 11];
  const rate = num(numbers.rate ?? fit.slope, 2, locale);
  return (
    <div>
      <Svg w={280} h={220} label={tx.label(rate)} className="mx-auto max-w-xs">
        <Axes p={p} xs={[0, 10, 20, 30, 40]} ys={[-20, -10, 0]} xLabel="t (s)" />
        <Text x={4} y={14} size={13} color={C.muted}>
          ln|δ|
        </Text>
        <path d={thinPath(screen, 0.8)} fill="none" stroke={C.muted} strokeWidth={1.5} />
        <line x1={f1(p.sx(0))} y1={f1(p.sy(line(0)))} x2={f1(p.sx(fit.to + 2))} y2={f1(p.sy(line(fit.to + 2)))} stroke={C.ink} strokeWidth={2.25} strokeDasharray="7 5" />
        <path d={`M${pt(p.sx(a), p.sy(line(a)))}L${pt(p.sx(b), p.sy(line(a)))}L${pt(p.sx(b), p.sy(line(b)))}`} fill="none" stroke={C.ink} strokeWidth={1.25} />
        <Text x={p.sx(b) + 5} y={p.sy((line(a) + line(b)) / 2) + 4} size={13}>
          {tx.slope}
        </Text>
        <Text x={p.sx(39)} y={p.sy(3.5) - 8} size={12} anchor="end" color={C.muted}>
          {tx.flat}
        </Text>
      </Svg>
      <Legend
        items={[
          { label: tx.measured, color: C.muted },
          { label: tx.fit, color: C.ink, dash: true },
        ]}
      />
    </div>
  );
}

/** Lesson 3, step 2: the horizon is the rise ln(Δ/|δ₀|) divided by the slope λ. */
function LogHorizon({ locale, numbers }: FigureProps) {
  const tx = TEXT[locale].horizon;
  const p = separationPlot();
  const fit = separationFit();
  const rate = numbers.rate ?? fit.slope;
  const start = fit.ln[0]!;
  const tStar = -start / rate;
  const screen = fit.t.map((s, k) => [p.sx(s), p.sy(fit.ln[k]!)] as const);
  return (
    <Svg w={280} h={220} label={tx.label(num(tStar, 1, locale))} className="mx-auto max-w-xs">
      <Axes p={p} xs={[0, 10, 20, 30, 40]} ys={[-20, -10, 0]} xLabel="t (s)" zero={false} />
      <Text x={4} y={14} size={13} color={C.muted}>
        ln|δ|
      </Text>
      <path d={thinPath(screen, 0.8)} fill="none" stroke={C.muted} strokeWidth={1.25} opacity={0.5} />
      <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(0))} y2={f1(p.sy(0))} stroke={C.ink} strokeWidth={1.25} strokeDasharray="2 3" />
      <Text x={p.sx(39)} y={p.sy(0) - 6} size={13} anchor="end">
        ln Δ
      </Text>
      <line x1={f1(p.sx(0))} y1={f1(p.sy(start))} x2={f1(p.sx(tStar))} y2={f1(p.sy(0))} stroke={C.muted} strokeWidth={2.25} strokeDasharray="7 5" />
      <line x1={f1(p.sx(0))} y1={f1(p.sy(start))} x2={f1(p.sx(tStar))} y2={f1(p.sy(start))} stroke={C.ink} strokeWidth={1.5} />
      <line x1={f1(p.sx(tStar))} y1={f1(p.sy(start))} x2={f1(p.sx(tStar))} y2={f1(p.sy(0))} stroke={C.ink} strokeWidth={1.5} />
      <circle cx={f1(p.sx(0))} cy={f1(p.sy(start))} r={4} fill={C.ink} stroke={C.surface} strokeWidth={1.5} />
      <Text x={p.sx(0) + 6} y={p.sy(start) - 8} size={13}>
        ln|δ₀|
      </Text>
      <Text x={p.sx(tStar * 0.62)} y={p.sy(start) - 7} size={14} anchor="middle" italic>
        t*
      </Text>
      <Text x={p.sx(tStar) + 5} y={p.sy(start / 2)} size={13} baseline="middle">
        ln(Δ/|δ₀|)
      </Text>
      <Text x={p.sx(tStar / 2) - 6} y={p.sy(start / 2) - 6} size={13} anchor="end">
        λ
      </Text>
    </Svg>
  );
}

/**
 * Lesson 3: the prediction horizon. For starts 10⁻¹ to 10⁻¹² apart, when |δ| first reaches 1 (values.ts runs
 * the butterfly preset for each), and the least-squares line through the points.
 */
function PredictionHorizon({ locale, numbers }: FigureProps) {
  const tx = TEXT[locale].prediction;
  const d = decimalOf(locale);
  const digits = Array.from({ length: 12 }, (_, i) => i + 1);
  const points = digits.map((k) => [k, numbers[`reach${k}`]!] as const);
  const p = plot(360, 240, { l: 36, r: 12, t: 26, b: 40 }, [0.5, 12.5], [0, 30]);
  const line = (k: number) => numbers.perDigitIntercept! + numbers.perDigit! * k;
  return (
    <div>
      <Svg w={360} h={240} label={tx.label}>
        <Axes p={p} xs={digits} ys={[0, 10, 20, 30]} zero={false} />
        <Text x={4} y={14} size={13} color={C.muted}>
          {tx.y}
        </Text>
        <Text x={p.w - p.m.r} y={p.h - 3} size={13} color={C.muted} anchor="end">
          {tx.x}
        </Text>
        <line x1={f1(p.sx(1))} y1={f1(p.sy(line(1)))} x2={f1(p.sx(12))} y2={f1(p.sy(line(12)))} stroke={C.muted} strokeWidth={2} strokeDasharray="7 5" />
        {points.map(([k, t]) => (
          <circle key={k} cx={f1(p.sx(k))} cy={f1(p.sy(t))} r={5} fill={C.ink} stroke={C.surface} strokeWidth={2} />
        ))}
      </Svg>
      <Legend
        items={[
          { label: tx.points, color: C.ink, dot: true },
          { label: tx.line, color: C.muted, dash: true },
        ]}
      />
      <DataTable head={[tx.digits, tx.time]} rows={points.map(([k, t]) => [`${k}`, formatFixed(t, 1, d)])} />
    </div>
  );
}

/** The cover's drawing: the attractor from the side with its equilibria (covers.tsx adds the caption). */
export function LorenzCoverDrawing({ label }: { label: string }): ReactNode {
  const p = sideView(360, 240, { l: 8, r: 8, t: 8, b: 8 });
  return (
    <svg viewBox="0 0 360 240" role="img" aria-label={label} className="block h-auto w-full">
      <path d={side(p, attractor(30), 0.9)} fill="none" stroke={C.blue} strokeWidth={0.9} opacity={0.85} />
      <Equilibria p={p} />
    </svg>
  );
}

export const LORENZ_FIGURES = {
  convection: Convection,
  "lorenz-xyz": LorenzXyz,
  "mirror-symmetry": MirrorSymmetry,
  "stretch-fold": StretchFold,
  "projection-crossing": ProjectionCrossing,
  "equilibria-rolls": EquilibriaRolls,
  "eigen-behaviors": EigenBehaviors,
  "origin-eigenvalues": OriginEigenvalues,
  "hopf-crossing": HopfCrossing,
  "routh-hurwitz": RouthHurwitz,
  "equilibria-branches": EquilibriaBranches,
  transient: Transient,
  "log-separation": LogSeparation,
  "log-horizon": LogHorizon,
  "prediction-horizon": PredictionHorizon,
} as const;

