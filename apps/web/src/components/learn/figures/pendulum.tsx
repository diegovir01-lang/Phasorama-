import { formatFixed } from "@phasorama/sim-core";
import { swingPeriod } from "@phasorama/sims";
import type { ReactNode } from "react";
import { Annotated, Arrow, Axes, C, Callout, Comparison, DEG, decimalOf, f1, Legend, plot, polyline, type FigureProps, type Pt, sample, Sequence, Svg, Text, tick } from "./kit";
import { cycleSnapshots, EARTH, ellipticIntegrand, energyExchange, linearPortrait, portrait, quarterIntegrand, speedAt, swing, tensionRatio } from "./pendulum-data";

/**
 * The pendulum unit's figures (ADR-033). Colors keep one meaning across the unit:
 * blue, the pendulum's motion (its angle, its velocity, its kinetic energy, the exact model);
 * orange, the small-angle model (θ in place of sin θ, its period T₀, the twin);
 * magenta, gravity (the weight and its parts, the potential energy).
 * Ink is geometry and the tension; muted and ink also draw figures that must not give an answer away.
 */

const TEXT = {
  en: {
    reading2: { label: "Graph of an angle against time: a cosine curve that starts at its maximum.", t: "t (s)", theta: "θ (°)" },
    comparison: {
      label: "Two curves of angle against time, A and B, both starting at the same angle at rest. Curve A completes its swings sooner than curve B.",
      t: "t (s)",
      theta: "θ (°)",
      a: "Curve A",
      b: "Curve B",
    },
    cycle: {
      label: "A pendulum released from 30°, drawn at the start and after each quarter of its period, with its pull toward the bottom and its velocity.",
      titles: ["Released", "At the bottom", "On the other side", "Back at the bottom"],
      texts: [
        "The pull is at its largest; the speed is zero.",
        "No pull, but the largest speed: inertia carries it past.",
        "The pull, now the other way, has slowed it to a stop.",
        "No pull again, at full speed, the other way.",
      ],
      pull: "Pull toward the bottom",
      velocity: "Velocity",
    },
    anatomy: {
      label: "Graph of an oscillation's angle against time, θ = A cos(2πt/T), with the pendulum drawn above it at the start, after a quarter, half and three quarters of a period, and after one period.",
      notes: [
        <>The center line is the equilibrium, θ = 0: the string hangs straight down.</>,
        <>The amplitude A is measured from the center line to a maximum.</>,
        <>The period T runs from one maximum to the next: back in the same place, moving the same way.</>,
        <>At T/4 and 3T/4 the pendulum passes the bottom at its greatest speed; at T/2 it is at the other end, still for an instant.</>,
      ],
      t: "t (s)",
      theta: "θ (°)",
    },
    reading: {
      label: "Two copies of the same oscillation. In the first, the period is marked from one maximum to the next and the amplitude from the center line. In the second, a half period is marked from a maximum to a minimum, and twice the amplitude from a minimum to a maximum.",
      right: "✓ Measured this way",
      wrong: "✗ Not this way",
      rightText: "Period from one maximum to the next; amplitude from the center line.",
      wrongText: "From a maximum to the next minimum is half a period; from a minimum to a maximum is twice the amplitude.",
    },
    iso: {
      label: "Two harmonic oscillations of the same period, one of amplitude 20° and one of 8°. They cross the center line at the same instants and reach their maxima together.",
      wide: "Wide swing, A = 20°",
      narrow: "Narrow swing, A = 8°",
      t: "t (s)",
      theta: "θ (°)",
    },
    arc: {
      label: "A pendulum displaced by one radian: the string of length L, the angle θ from the vertical, and the arc s the bob has traveled from the bottom, which here is exactly as long as the string.",
      notes: [
        <>The string&apos;s length L is the radius of the circle the bob moves on.</>,
        <>The angle θ, measured from the vertical in radians.</>,
        <>The arc traveled from the bottom, s = Lθ. Here θ = 1 rad, and the arc is exactly as long as the string: that is what one radian means.</>,
      ],
    },
    forces: {
      label: "Free-body diagram of a pendulum displaced by an angle θ: the tension T along the string, the weight mg straight down, and the weight split into mg sin θ along the path, toward the bottom, and mg cos θ along the string. The angle between the weight and the string's extension is θ as well.",
      sin: "mg sin θ",
      cos: "mg cos θ",
      arc: "path",
    },
    tension: {
      label: "A swing from rest at 60°, with the tension drawn at seven points of the path: shortest at the ends, half the weight, and longest at the bottom, twice the weight.",
    },
    energy: {
      label: "Over one period of a swing from 60°, the kinetic energy K and the potential energy U as fractions of the total: they trade places twice per period, and their sum E stays at 1.",
      K: "Kinetic energy K",
      U: "Potential energy U",
      E: "Total E = K + U",
      x: "time",
      y: "fraction of E",
    },
    lever: {
      label: "The pendulum as a rotation about the pivot: the weight mg pulls straight down, along a line that passes at a distance L sin θ from the pivot. That distance is the lever arm, so the weight's torque is mgL sin θ, turning the pendulum back toward the vertical.",
      arm: "L sin θ",
      torque: "τ = −mgL sin θ",
    },
    phasor: {
      label: "A point turning on a circle of radius A, and its height plotted against time: the height is A cos(ω₀t + φ), a cosine that repeats each time the point completes a turn.",
      notes: [
        <>The point turns at the angular speed ω₀; the angle it has turned from the top is ω₀t + φ.</>,
        <>Its height is A cos(ω₀t + φ): that is θ(t). The curve on the right follows it in time.</>,
        <>A full turn is 2π radians, so the curve repeats every T₀ = 2π/ω₀.</>,
      ],
    },
    pull: {
      label: "The pull back toward the bottom against the angle, in units of g/L: sin θ for the real pendulum and θ for its small-angle twin. The two agree near zero; the real pull is weaker everywhere else, peaks at 90° and falls to zero at 180°, while the twin's keeps growing.",
      notes: [
        <>At every angle the real pendulum gets a smaller pull back than its twin (sin θ is less than θ), so it takes longer to come back.</>,
        <>At 90° the real pull is as large as it gets; beyond that it weakens.</>,
        <>At 180°, upside down, the pull is zero: the pendulum can balance there, or pass over the top.</>,
        <>The twin&apos;s pull grows without limit: it always brings the twin back, however hard the push.</>,
      ],
      real: "Real pendulum: sin θ",
      twin: "Small-angle twin: θ",
      y: "pull ÷ (g/L)",
    },
    speed: { label: "The angular speed against the angle on a swing from rest at 120°: largest at the bottom, zero at the turning point.", y: "dθ/dt (rad/s)" },
    integrand: {
      label: "The integrand 1/√(cos θ − cos θ₀) from the bottom to the turning point θ₀ = 120°. It shoots up at the turning point, where the pendulum stops, but the area under it stays finite: that area, times √(L/2g), is a quarter of the period.",
      area: "area × √(L/2g) = T/4",
    },
    elliptic: {
      label: "The same quarter swing after the substitution, against the new variable φ from 0 to 90°, for θ₀ = 120°. The integrand 1/√(1 − m sin²φ) now stays between 1 and 2, and the area under it is K(m). A tiny swing gives the flat line at 1, with area π/2: the difference between the two areas is how much longer the real period is.",
      area: "area = K(m)",
      small: "small swing: π/2",
    },
    portrait: {
      label: "Two phase planes, angle across and angular velocity up. The real pendulum's orbits are closed loops for swings, wavy lines above and below for spins, and the separatrix between them through the upside-down position. The small-angle twin's orbits are only ellipses.",
      real: "Real pendulum",
      twin: "Small-angle twin",
      realText: "Three kinds of motion, divided by the separatrix.",
      twinText: "Only ellipses: every motion is a swing.",
      notes: [
        <>A closed loop: a swing, back and forth.</>,
        <>The separatrix: just enough energy to creep up to the top, without ever arriving.</>,
        <>A wavy line: a spin, over the top and around, again and again.</>,
        <>Upside down, at ±180°, with no speed: a balance that the slightest nudge breaks.</>,
      ],
    },
    point: {
      label: "A pendulum at 35° swinging toward the bottom, and the same state as one point of the phase plane, angle across and angular velocity up, on its loop of constant energy.",
      notes: [
        <>The angle θ places the point across.</>,
        <>The angular velocity ω = dθ/dt places it up or down: here it is negative, because θ is decreasing.</>,
        <>As time passes the point runs around its loop of constant energy, clockwise.</>,
      ],
    },
  },
  es: {
    reading2: { label: "Gráfica de un ángulo en función del tiempo: una curva coseno que empieza en su máximo.", t: "t (s)", theta: "θ (°)" },
    comparison: {
      label: "Dos curvas del ángulo en función del tiempo, A y B, que parten del mismo ángulo en reposo. La curva A completa sus oscilaciones antes que la curva B.",
      t: "t (s)",
      theta: "θ (°)",
      a: "Curva A",
      b: "Curva B",
    },
    cycle: {
      label: "Un péndulo soltado a 30°, dibujado al empezar y después de cada cuarto de su período, con su tirón hacia abajo y su velocidad.",
      titles: ["Soltado", "Abajo", "Al otro lado", "De vuelta abajo"],
      texts: [
        "El tirón es máximo; la rapidez, cero.",
        "Sin tirón, pero con la máxima rapidez: la inercia lo lleva más allá.",
        "El tirón, ahora hacia el otro lado, lo frenó hasta detenerlo.",
        "Otra vez sin tirón y a toda rapidez, en sentido contrario.",
      ],
      pull: "Tirón hacia abajo",
      velocity: "Velocidad",
    },
    anatomy: {
      label: "Gráfica del ángulo de una oscilación en función del tiempo, θ = A cos(2πt/T), con el péndulo dibujado encima al empezar, a un cuarto, a la mitad y a tres cuartos del período, y al completar un período.",
      notes: [
        <>La línea central es el equilibrio, θ = 0: el hilo cuelga vertical.</>,
        <>La amplitud A se mide desde la línea central hasta un máximo.</>,
        <>El período T va de un máximo al siguiente: de vuelta en el mismo lugar, moviéndose en el mismo sentido.</>,
        <>En T/4 y 3T/4 el péndulo pasa por abajo con la mayor rapidez; en T/2 está en el otro extremo, quieto un instante.</>,
      ],
      t: "t (s)",
      theta: "θ (°)",
    },
    reading: {
      label: "Dos copias de la misma oscilación. En la primera, el período está marcado de un máximo al siguiente y la amplitud desde la línea central. En la segunda, medio período está marcado de un máximo a un mínimo, y el doble de la amplitud de un mínimo a un máximo.",
      right: "✓ Así se mide",
      wrong: "✗ Así no",
      rightText: "El período, de un máximo al siguiente; la amplitud, desde la línea central.",
      wrongText: "De un máximo al mínimo siguiente es medio período; de un mínimo a un máximo, el doble de la amplitud.",
    },
    iso: {
      label: "Dos oscilaciones armónicas del mismo período, una de amplitud 20° y otra de 8°. Cruzan la línea central en los mismos instantes y llegan juntas a sus máximos.",
      wide: "Oscilación amplia, A = 20°",
      narrow: "Oscilación estrecha, A = 8°",
      t: "t (s)",
      theta: "θ (°)",
    },
    arc: {
      label: "Un péndulo desplazado un radián: el hilo de longitud L, el ángulo θ desde la vertical, y el arco s que la masa ha recorrido desde abajo, que aquí mide exactamente lo mismo que el hilo.",
      notes: [
        <>La longitud del hilo, L, es el radio del círculo sobre el que se mueve la masa.</>,
        <>El ángulo θ, medido desde la vertical en radianes.</>,
        <>El arco recorrido desde abajo, s = Lθ. Aquí θ = 1 rad, y el arco mide exactamente lo mismo que el hilo: eso es un radián.</>,
      ],
    },
    forces: {
      label: "Diagrama de cuerpo libre de un péndulo desplazado un ángulo θ: la tensión T a lo largo del hilo, el peso mg hacia abajo, y el peso descompuesto en mg sen θ a lo largo de la trayectoria, hacia abajo, y mg cos θ a lo largo del hilo. El ángulo entre el peso y la prolongación del hilo también es θ.",
      sin: "mg sen θ",
      cos: "mg cos θ",
      arc: "trayectoria",
    },
    tension: {
      label: "Una oscilación desde el reposo a 60°, con la tensión dibujada en siete puntos de la trayectoria: la más corta en los extremos, la mitad del peso, y la más larga abajo, el doble del peso.",
    },
    energy: {
      label: "Durante un período de una oscilación desde 60°, la energía cinética K y la energía potencial U como fracciones del total: se intercambian dos veces por período, y su suma E se mantiene en 1.",
      K: "Energía cinética K",
      U: "Energía potencial U",
      E: "Total E = K + U",
      x: "tiempo",
      y: "fracción de E",
    },
    lever: {
      label: "El péndulo como una rotación alrededor del punto de suspensión: el peso mg tira hacia abajo, a lo largo de una línea que pasa a una distancia L sen θ del punto de suspensión. Esa distancia es el brazo de palanca, así que el momento del peso es mgL sen θ, y hace girar el péndulo de vuelta hacia la vertical.",
      arm: "L sen θ",
      torque: "τ = −mgL sen θ",
    },
    phasor: {
      label: "Un punto que gira en un círculo de radio A, y su altura en función del tiempo: la altura es A cos(ω₀t + φ), un coseno que se repite cada vez que el punto completa una vuelta.",
      notes: [
        <>El punto gira con rapidez angular ω₀; el ángulo que ha girado desde arriba es ω₀t + φ.</>,
        <>Su altura es A cos(ω₀t + φ): eso es θ(t). La curva de la derecha la sigue en el tiempo.</>,
        <>Una vuelta completa son 2π radianes, así que la curva se repite cada T₀ = 2π/ω₀.</>,
      ],
    },
    pull: {
      label: "El tirón de vuelta hacia abajo en función del ángulo, en unidades de g/L: sen θ para el péndulo real y θ para su gemelo de ángulo pequeño. Coinciden cerca de cero; en todo lo demás el tirón real es menor, llega a su máximo a 90° y cae a cero a 180°, mientras que el del gemelo sigue creciendo.",
      notes: [
        <>En cada ángulo el péndulo real recibe un tirón de vuelta menor que su gemelo (sen θ es menor que θ), así que tarda más en volver.</>,
        <>A 90° el tirón real es el mayor posible; más allá se debilita.</>,
        <>A 180°, cabeza abajo, el tirón es cero: el péndulo puede quedarse ahí en equilibrio, o pasar por arriba.</>,
        <>El tirón del gemelo crece sin límite: siempre lo devuelve, por fuerte que sea el impulso.</>,
      ],
      real: "Péndulo real: sen θ",
      twin: "Gemelo de ángulo pequeño: θ",
      y: "tirón ÷ (g/L)",
    },
    speed: { label: "La rapidez angular en función del ángulo en una oscilación desde el reposo a 120°: máxima abajo, cero en el punto de retorno.", y: "dθ/dt (rad/s)" },
    integrand: {
      label: "El integrando 1/√(cos θ − cos θ₀) desde abajo hasta el punto de retorno θ₀ = 120°. Se dispara en el punto de retorno, donde el péndulo se detiene, pero el área bajo él es finita: esa área, por √(L/2g), es un cuarto del período.",
      area: "área × √(L/2g) = T/4",
    },
    elliptic: {
      label: "El mismo cuarto de oscilación después del cambio de variable, en función de la nueva variable φ de 0 a 90°, para θ₀ = 120°. El integrando 1/√(1 − m sen²φ) queda ahora entre 1 y 2, y el área bajo él es K(m). Una oscilación muy pequeña da la línea plana en 1, con área π/2: la diferencia entre las dos áreas es cuánto más largo es el período real.",
      area: "área = K(m)",
      small: "oscilación pequeña: π/2",
    },
    portrait: {
      label: "Dos planos de fase, con el ángulo en horizontal y la velocidad angular en vertical. Las órbitas del péndulo real son lazos cerrados para las oscilaciones, líneas onduladas arriba y abajo para las vueltas, y entre ellas la separatriz, que pasa por la posición cabeza abajo. Las del gemelo de ángulo pequeño son solo elipses.",
      real: "Péndulo real",
      twin: "Gemelo de ángulo pequeño",
      realText: "Tres tipos de movimiento, separados por la separatriz.",
      twinText: "Solo elipses: todo movimiento es una oscilación.",
      notes: [
        <>Un lazo cerrado: una oscilación, de ida y vuelta.</>,
        <>La separatriz: la energía justa para acercarse a la parte de arriba sin llegar nunca.</>,
        <>Una línea ondulada: una vuelta completa, por arriba, una y otra vez.</>,
        <>Cabeza abajo, a ±180°, sin rapidez: un equilibrio que el menor empujón rompe.</>,
      ],
    },
    point: {
      label: "Un péndulo a 35° que baja hacia el centro, y el mismo estado como un punto del plano de fase, con el ángulo en horizontal y la velocidad angular en vertical, sobre su lazo de energía constante.",
      notes: [
        <>El ángulo θ fija la posición horizontal del punto.</>,
        <>La velocidad angular ω = dθ/dt fija su altura: aquí es negativa, porque θ está disminuyendo.</>,
        <>Con el paso del tiempo, el punto recorre su lazo de energía constante en el sentido de las agujas del reloj.</>,
      ],
    },
  },
} as const;

/** A small pendulum: pivot bar, string and bob. */
function Bob({ pivot, len, theta, r = 7, string = C.ink }: { pivot: Pt; len: number; theta: number; r?: number; string?: string }) {
  const bob: Pt = [pivot[0] + len * Math.sin(theta), pivot[1] + len * Math.cos(theta)];
  return (
    <g>
      <line x1={f1(pivot[0] - 16)} x2={f1(pivot[0] + 16)} y1={f1(pivot[1])} y2={f1(pivot[1])} stroke={C.ink} strokeWidth={2.5} />
      <line x1={f1(pivot[0])} y1={f1(pivot[1])} x2={f1(bob[0])} y2={f1(bob[1])} stroke={string} strokeWidth={1.75} />
      <circle cx={f1(bob[0])} cy={f1(bob[1])} r={r} fill={C.surface} stroke={C.ink} strokeWidth={2} />
    </g>
  );
}

/** An arc of radius r around a center, between two angles measured from straight down (positive to the right). */
const arcFromDown = (c: Pt, r: number, a0: number, a1: number) => {
  const p = (a: number): Pt => [c[0] + r * Math.sin(a), c[1] + r * Math.cos(a)];
  const [x0, y0] = p(a0);
  const [x1, y1] = p(a1);
  return `M${f1(x0)} ${f1(y0)}A${r} ${r} 0 ${Math.abs(a1 - a0) > Math.PI ? 1 : 0} ${a1 < a0 ? 1 : 0} ${f1(x1)} ${f1(y1)}`;
};

/** Lesson 1: why an oscillation overshoots. A 30° swing at each quarter of its period, from the simulation. */
function RestoringCycle({ locale }: FigureProps) {
  const tx = TEXT[locale].cycle;
  const snaps = cycleSnapshots(30);
  const pivot: Pt = [80, 16];
  const len = 96;
  return (
    <div>
      <Sequence
        label={tx.label}
        items={snaps.map((s, i) => {
          const bob: Pt = [pivot[0] + len * Math.sin(s.theta), pivot[1] + len * Math.cos(s.theta)];
          // Along the path toward larger θ, on the page: (cos θ, −sin θ) with y pointing down.
          const tan: Pt = [Math.cos(s.theta), -Math.sin(s.theta)];
          const pull = s.pull * 9; // 9 units per m/s²
          const vel = s.speed * 28; // 28 units per m/s
          return {
            title: tx.titles[i],
            text: tx.texts[i],
            svg: (
              <Svg w={160} h={140} label={`${tx.titles[i]}. ${tx.texts[i]}`} className="mx-auto max-w-[11rem]">
                <line x1={pivot[0]} y1={pivot[1]} x2={pivot[0]} y2={pivot[1] + len + 14} stroke={C.muted} strokeDasharray="3 4" />
                <path d={arcFromDown(pivot, len, -36 * DEG, 36 * DEG)} fill="none" stroke={C.muted} strokeDasharray="2 4" />
                <Bob pivot={pivot} len={len} theta={s.theta} />
                {Math.abs(pull) > 4 && <Arrow from={bob} to={[bob[0] + tan[0] * pull, bob[1] + tan[1] * pull]} color={C.magenta} width={3} />}
                {Math.abs(vel) > 4 && <Arrow from={bob} to={[bob[0] + tan[0] * vel, bob[1] + tan[1] * vel]} color={C.blue} width={2.5} dashed />}
              </Svg>
            ),
          };
        })}
      />
      <Legend
        items={[
          { label: tx.pull, color: C.magenta },
          { label: tx.velocity, color: C.blue, dash: true },
        ]}
      />
    </div>
  );
}

/** A cosine of amplitude A (°) and period T (s) on [0, tMax]. */
const cosine = (A: number, T: number, tMax: number, phase = 0) => sample(0, tMax, 300, (t) => A * Math.cos((2 * Math.PI * t) / T + phase));

/** Lesson 1: the parts of an oscillation, tied to where the pendulum is. */
function OscillationAnatomy({ locale }: FigureProps) {
  const tx = TEXT[locale].anatomy;
  const A = 20;
  const T = 2;
  const p = plot(360, 270, { l: 38, r: 14, t: 108, b: 34 }, [0, 2.5], [-27, 27]);
  const instants = [0, 0.5, 1, 1.5, 2];
  return (
    <Annotated notes={tx.notes}>
      <Svg w={360} h={270} label={tx.label}>
        <Axes p={p} xs={[0, 0.5, 1, 1.5, 2, 2.5]} ys={[-20, 0, 20]} xLabel={tx.t} fmtX={tick(locale)} />
        <Text x={4} y={p.sy(27) - 4} size={13} color={C.muted}>
          {tx.theta}
        </Text>
        {instants.map((t) => {
          const th = A * Math.cos((2 * Math.PI * t) / T);
          return (
            <g key={t}>
              <line x1={f1(p.sx(t))} x2={f1(p.sx(t))} y1={72} y2={f1(p.sy(th))} stroke={C.muted} strokeDasharray="1.5 3" />
              <Bob pivot={[p.sx(t), 10]} len={52} theta={th * DEG} r={5.5} />
            </g>
          );
        })}
        <path d={p.line(cosine(A, T, 2.5))} fill="none" stroke={C.blue} strokeWidth={2.5} />
        {/* The period: from the first maximum to the next. */}
        <line x1={f1(p.sx(0))} x2={f1(p.sx(T))} y1={f1(p.sy(A) - 9)} y2={f1(p.sy(A) - 9)} stroke={C.ink} strokeWidth={1.5} markerStart="url(#pa-l)" markerEnd="url(#pa-r)" />
        <Text x={p.sx(1)} y={p.sy(A) - 14} anchor="middle" size={14} italic>
          T
        </Text>
        {/* The amplitude: from the center line up to the second maximum. */}
        <line x1={f1(p.sx(2.12))} x2={f1(p.sx(2.12))} y1={f1(p.sy(0))} y2={f1(p.sy(A))} stroke={C.ink} strokeWidth={1.5} markerStart="url(#pa-d)" markerEnd="url(#pa-u)" />
        <Text x={p.sx(2.12) + 6} y={p.sy(A / 2)} size={14} italic baseline="middle">
          A
        </Text>
        <defs>
          <marker id="pa-r" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0 0L8 4L0 8z" fill={C.ink} />
          </marker>
          <marker id="pa-l" viewBox="0 0 8 8" refX="1" refY="4" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M8 0L0 4L8 8z" fill={C.ink} />
          </marker>
          <marker id="pa-u" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0 0L8 4L0 8z" fill={C.ink} />
          </marker>
          <marker id="pa-d" viewBox="0 0 8 8" refX="1" refY="4" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M8 0L0 4L8 8z" fill={C.ink} />
          </marker>
        </defs>
        <Callout n={1} x={p.sx(0.2)} y={p.sy(0)} />
        <Callout n={2} x={p.sx(2.36)} y={p.sy(A / 2)} />
        <Callout n={3} x={p.sx(1) + 22} y={p.sy(A) - 18} />
        <Callout n={4} x={p.sx(0.5) + 16} y={p.sy(0) + 16} />
      </Svg>
    </Annotated>
  );
}

/** A two-headed measuring arrow between two points. */
function Measure({ from, to, label, labelAt, id }: { from: Pt; to: Pt; label: ReactNode; labelAt: Pt; id: string }) {
  return (
    <g>
      <defs>
        <marker id={`${id}-e`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0L8 4L0 8z" fill={C.ink} />
        </marker>
      </defs>
      <line x1={f1(from[0])} y1={f1(from[1])} x2={f1(to[0])} y2={f1(to[1])} stroke={C.ink} strokeWidth={1.5} markerStart={`url(#${id}-e)`} markerEnd={`url(#${id}-e)`} />
      <Text x={labelAt[0]} y={labelAt[1]} anchor="middle" size={14} italic>
        {label}
      </Text>
    </g>
  );
}

/** Lesson 1: reading the period and the amplitude, the right way and the two usual wrong ways. */
function ReadingMistakes({ locale }: FigureProps) {
  const tx = TEXT[locale].reading;
  const p = plot(300, 170, { l: 14, r: 14, t: 30, b: 14 }, [0, 2.3], [-24, 24]);
  const base = (
    <>
      <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(0))} y2={f1(p.sy(0))} stroke={C.border} strokeWidth={1.6} />
      <path d={p.line(cosine(18, 2, 2.3))} fill="none" stroke={C.blue} strokeWidth={2.5} />
    </>
  );
  return (
    <div>
      <p className="sr-only">{tx.label}</p>
      <Comparison
        items={[
          {
            title: tx.right,
            text: tx.rightText,
            svg: (
              <svg viewBox="0 0 300 170" aria-hidden="true" className="block h-auto w-full">
                {base}
                <Measure id={`rm-a-${locale}`} from={[p.sx(0), p.sy(18) - 10]} to={[p.sx(2), p.sy(18) - 10]} label="T" labelAt={[p.sx(1), p.sy(18) - 15]} />
                <Measure id={`rm-b-${locale}`} from={[p.sx(2.17), p.sy(0)]} to={[p.sx(2.17), p.sy(18)]} label="A" labelAt={[p.sx(2.17) - 10, p.sy(9) + 5]} />
              </svg>
            ),
          },
          {
            title: tx.wrong,
            text: tx.wrongText,
            svg: (
              <svg viewBox="0 0 300 170" aria-hidden="true" className="block h-auto w-full">
                {base}
                <Measure id={`rm-c-${locale}`} from={[p.sx(0), p.sy(18) - 10]} to={[p.sx(1), p.sy(18) - 10]} label="T/2" labelAt={[p.sx(0.5), p.sy(18) - 15]} />
                <Measure id={`rm-d-${locale}`} from={[p.sx(1.5), p.sy(-18)]} to={[p.sx(1.5), p.sy(18)]} label="2A" labelAt={[p.sx(1.5) + 16, p.sy(4)]} />
              </svg>
            ),
          },
        ]}
      />
    </div>
  );
}

/** Lesson 1: isochronism, two amplitudes keeping the same time. */
function Isochronism({ locale }: FigureProps) {
  const tx = TEXT[locale].iso;
  const p = plot(360, 200, { l: 38, r: 12, t: 22, b: 34 }, [0, 4], [-24, 24]);
  const crossings = [0.5, 1.5, 2.5, 3.5];
  return (
    <div>
      <Svg w={360} h={200} label={tx.label}>
        <Axes p={p} xs={[0, 1, 2, 3, 4]} ys={[-20, -10, 0, 10, 20]} xLabel={tx.t} fmtX={tick(locale)} />
        <Text x={4} y={14} size={13} color={C.muted}>
          {tx.theta}
        </Text>
        {crossings.map((t) => (
          <circle key={t} cx={f1(p.sx(t))} cy={f1(p.sy(0))} r={4} fill={C.surface} stroke={C.ink} strokeWidth={1.5} />
        ))}
        <path d={p.line(cosine(20, 2, 4))} fill="none" stroke={C.blue} strokeWidth={2.5} />
        <path d={p.line(cosine(8, 2, 4))} fill="none" stroke={C.blue} strokeWidth={2.5} strokeDasharray="6 4" />
      </Svg>
      <Legend
        items={[
          { label: tx.wide, color: C.blue },
          { label: tx.narrow, color: C.blue, dash: true },
        ]}
      />
    </div>
  );
}

/** Lesson 2: the arc length s = Lθ, drawn at θ = 1 rad so the arc is as long as the string. */
function ArcLength({ locale }: FigureProps) {
  const tx = TEXT[locale].arc;
  const pivot: Pt = [120, 22];
  const L = 170;
  const theta = 1;
  const bob: Pt = [pivot[0] + L * Math.sin(theta), pivot[1] + L * Math.cos(theta)];
  return (
    <Annotated notes={tx.notes}>
      <Svg w={360} h={225} label={tx.label}>
        <line x1={pivot[0] - 30} x2={pivot[0] + 30} y1={pivot[1]} y2={pivot[1]} stroke={C.ink} strokeWidth={3} />
        <line x1={pivot[0]} y1={pivot[1]} x2={pivot[0]} y2={pivot[1] + L + 14} stroke={C.muted} strokeDasharray="4 5" />
        <path d={arcFromDown(pivot, L, -0.45, 1.2)} fill="none" stroke={C.muted} strokeDasharray="2 5" />
        <path d={arcFromDown(pivot, L, 0, theta)} fill="none" stroke={C.blue} strokeWidth={4} strokeLinecap="round" />
        <path d={arcFromDown(pivot, 46, 0, theta)} fill="none" stroke={C.ink} strokeWidth={1.5} />
        <line x1={pivot[0]} y1={pivot[1]} x2={f1(bob[0])} y2={f1(bob[1])} stroke={C.ink} strokeWidth={2} />
        <circle cx={f1(bob[0])} cy={f1(bob[1])} r={11} fill={C.surface} stroke={C.ink} strokeWidth={2} />
        <Text x={pivot[0] + 14} y={pivot[1] + 66} size={16} italic>
          θ
        </Text>
        <Text x={(pivot[0] + bob[0]) / 2 + 10} y={(pivot[1] + bob[1]) / 2 - 4} size={16} italic>
          L
        </Text>
        <Text x={pivot[0] + 74} y={pivot[1] + L + 6} size={16} italic color={C.ink}>
          s = Lθ
        </Text>
        <Callout n={1} x={(pivot[0] + bob[0]) / 2 + 34} y={(pivot[1] + bob[1]) / 2 - 10} />
        <Callout n={2} x={pivot[0] + 46} y={pivot[1] + 56} />
        <Callout n={3} x={pivot[0] + 140} y={pivot[1] + L - 6} />
      </Svg>
    </Annotated>
  );
}

/** Lesson 2: the free-body diagram, with the weight split along and across the path. */
function PendulumForces({ locale }: FigureProps) {
  const tx = TEXT[locale].forces;
  const theta = 30 * DEG;
  const pivot: Pt = [150, 30];
  const L = 200;
  const bob: Pt = [pivot[0] + L * Math.sin(theta), pivot[1] + L * Math.cos(theta)];
  const W = 92; // the weight's length on the page
  const down: Pt = [bob[0], bob[1] + W];
  // Along the path, toward smaller θ: (−cos θ, sin θ); along the string, away from the pivot: (sin θ, cos θ).
  const along: Pt = [bob[0] - W * Math.sin(theta) * Math.cos(theta), bob[1] + W * Math.sin(theta) * Math.sin(theta)];
  const across: Pt = [bob[0] + W * Math.cos(theta) * Math.sin(theta), bob[1] + W * Math.cos(theta) * Math.cos(theta)];
  const tension: Pt = [bob[0] - 80 * Math.sin(theta), bob[1] - 80 * Math.cos(theta)];
  const ext: Pt = [bob[0] + 118 * Math.sin(theta), bob[1] + 118 * Math.cos(theta)];
  return (
    <Svg w={360} h={360} label={tx.label}>
      <line x1={pivot[0] - 40} y1={pivot[1]} x2={pivot[0] + 40} y2={pivot[1]} stroke={C.ink} strokeWidth={3} />
      <line x1={pivot[0]} y1={pivot[1]} x2={pivot[0]} y2={pivot[1] + L + 20} stroke={C.muted} strokeDasharray="4 5" />
      <path d={arcFromDown(pivot, L, 34 * DEG, -32 * DEG)} fill="none" stroke={C.muted} strokeDasharray="2 5" />
      <Text x={pivot[0] - L * Math.sin(32 * DEG) - 14} y={pivot[1] + L * Math.cos(32 * DEG) + 20} size={13} color={C.muted}>
        {tx.arc}
      </Text>
      <path d={arcFromDown(pivot, 54, 0, theta)} fill="none" stroke={C.ink} />
      <Text x={pivot[0] + 10} y={pivot[1] + 74} size={15} italic>
        θ
      </Text>
      <line x1={pivot[0]} y1={pivot[1]} x2={f1(bob[0])} y2={f1(bob[1])} stroke={C.ink} strokeWidth={2} />
      {/* The string's extension past the bob, and the same angle θ between it and the weight. */}
      <line x1={f1(bob[0])} y1={f1(bob[1])} x2={f1(ext[0])} y2={f1(ext[1])} stroke={C.muted} strokeDasharray="4 4" />
      <path d={arcFromDown(bob, 58, 0, theta)} fill="none" stroke={C.ink} />
      <Text x={bob[0] + 9} y={bob[1] + 74} size={15} italic>
        θ
      </Text>
      <Text x={(pivot[0] + bob[0]) / 2 + 10} y={(pivot[1] + bob[1]) / 2} size={15} italic>
        L
      </Text>
      <line x1={f1(down[0])} y1={f1(down[1])} x2={f1(along[0])} y2={f1(along[1])} stroke={C.magenta} strokeDasharray="3 4" />
      <line x1={f1(down[0])} y1={f1(down[1])} x2={f1(across[0])} y2={f1(across[1])} stroke={C.magenta} strokeDasharray="3 4" />
      <Arrow from={bob} to={along} color={C.magenta} width={2} />
      <Arrow from={bob} to={across} color={C.magenta} width={2} />
      <Arrow from={bob} to={down} color={C.magenta} width={3} />
      <Arrow from={bob} to={tension} color={C.ink} width={3} />
      <circle cx={f1(bob[0])} cy={f1(bob[1])} r={11} fill={C.surface} stroke={C.ink} strokeWidth={2} />
      <Text x={tension[0] - 20} y={tension[1] + 4} size={15} weight="bold">
        T
      </Text>
      <Text x={down[0] - 8} y={down[1] + 20} size={15} weight="bold" anchor="end">
        mg
      </Text>
      <Text x={along[0] - 6} y={along[1] + 6} size={14} anchor="end">
        {tx.sin}
      </Text>
      <Text x={across[0] + 8} y={across[1] + 14} size={14}>
        {tx.cos}
      </Text>
    </Svg>
  );
}

/** Lesson 2: the tension around a swing from 60°, T/mg = 3 cos θ − 2 cos θ₀. */
function TensionSwing({ locale }: FigureProps) {
  const tx = TEXT[locale].tension;
  const d = decimalOf(locale);
  const theta0 = 60 * DEG;
  const pivot: Pt = [180, 16];
  const L = 150;
  const scale = 42; // units per mg
  const angles = [-60, -40, -20, 0, 20, 40, 60].map((a) => a * DEG);
  const bottom = tensionRatio(0, theta0);
  const end = tensionRatio(theta0, theta0);
  return (
    <Svg w={360} h={225} label={tx.label}>
      <line x1={pivot[0] - 26} x2={pivot[0] + 26} y1={pivot[1]} y2={pivot[1]} stroke={C.ink} strokeWidth={3} />
      <path d={arcFromDown(pivot, L, -64 * DEG, 64 * DEG)} fill="none" stroke={C.muted} strokeDasharray="2 5" />
      {angles.map((a) => {
        const bob: Pt = [pivot[0] + L * Math.sin(a), pivot[1] + L * Math.cos(a)];
        const len = scale * tensionRatio(a, theta0);
        return (
          <g key={a}>
            <line x1={pivot[0]} y1={pivot[1]} x2={f1(bob[0])} y2={f1(bob[1])} stroke={C.border} strokeWidth={1.25} />
            <Arrow from={bob} to={[bob[0] - len * Math.sin(a), bob[1] - len * Math.cos(a)]} color={C.ink} width={2.5} />
            <circle cx={f1(bob[0])} cy={f1(bob[1])} r={6} fill={C.surface} stroke={C.ink} strokeWidth={1.75} />
          </g>
        );
      })}
      {/* The weight at the bottom, for scale. */}
      <Arrow from={[pivot[0], pivot[1] + L]} to={[pivot[0], pivot[1] + L + scale]} color={C.magenta} width={2.5} />
      <Text x={pivot[0] + 8} y={pivot[1] + L + scale - 4} size={14} weight="bold">
        mg
      </Text>
      <Text x={pivot[0] - 12} y={pivot[1] + L + 16} size={14} anchor="end">
        {`T = ${formatFixed(bottom, 1, d)} mg`}
      </Text>
      <Text x={pivot[0] + L * Math.sin(theta0)} y={pivot[1] + L * Math.cos(theta0) + 24} size={14} anchor="middle">
        {`${formatFixed(end, 1, d)} mg`}
      </Text>
    </Svg>
  );
}

/** Lesson 2: kinetic and potential energy trading places over one period of a 60° swing, from the simulation. */
function EnergyExchange({ locale }: FigureProps) {
  const tx = TEXT[locale].energy;
  const data = energyExchange(60);
  const p = plot(360, 210, { l: 40, r: 12, t: 24, b: 34 }, [0, 1], [0, 1.1]);
  const quarter = ["0", "T/4", "T/2", "3T/4", "T"];
  const U = data.map((r) => [r.phase, r.U] as const);
  const KU = data.map((r) => [r.phase, r.U + r.K] as const);
  const area = (top: readonly Pt[], bottom: readonly Pt[]) =>
    `${polyline(top.map(([x, y]) => [p.sx(x), p.sy(y)] as const))}L${[...bottom]
      .reverse()
      .map(([x, y]) => `${f1(p.sx(x))} ${f1(p.sy(y))}`)
      .join("L")}Z`;
  const zero = data.map((r) => [r.phase, 0] as const);
  return (
    <div>
      <Svg w={360} h={210} label={tx.label}>
        <Axes p={p} xs={[0, 0.25, 0.5, 0.75, 1]} ys={[0, 0.5, 1]} fmtX={(v) => quarter[Math.round(v * 4)]!} fmtY={(v) => formatFixed(v, 1, decimalOf(locale))} />
        <Text x={4} y={14} size={13} color={C.muted}>
          {tx.y}
        </Text>
        <path d={area(U, zero)} fill={C.magenta} opacity={0.3} />
        <path d={area(KU, U)} fill={C.blue} opacity={0.3} />
        <path d={p.line(U)} fill="none" stroke={C.magenta} strokeWidth={2} />
        <path d={p.line(KU)} fill="none" stroke={C.ink} strokeWidth={2.25} />
        <Text x={p.sx(0.06)} y={p.sy(0.45)} size={15} weight="bold">
          U
        </Text>
        <Text x={p.sx(0.25)} y={p.sy(0.5)} size={15} weight="bold" anchor="middle">
          K
        </Text>
        <Text x={p.sx(0.5)} y={p.sy(0.45)} size={15} weight="bold" anchor="middle">
          U
        </Text>
        <Text x={p.sx(0.75)} y={p.sy(0.5)} size={15} weight="bold" anchor="middle">
          K
        </Text>
        <Text x={p.sx(0.94)} y={p.sy(0.45)} size={15} weight="bold" anchor="middle">
          U
        </Text>
      </Svg>
      <Legend
        items={[
          { label: tx.K, color: C.blue, area: true },
          { label: tx.U, color: C.magenta, area: true },
          { label: tx.E, color: C.ink },
        ]}
      />
    </div>
  );
}

/** Lesson 3: the same equation as a rotation, with the weight's lever arm L sin θ. */
function LeverArm({ locale }: FigureProps) {
  const tx = TEXT[locale].lever;
  const theta = 35 * DEG;
  const pivot: Pt = [110, 50];
  const L = 170;
  const bob: Pt = [pivot[0] + L * Math.sin(theta), pivot[1] + L * Math.cos(theta)];
  const down: Pt = [bob[0], bob[1] + 58];
  const R = L + 20;
  const on = (a: number): Pt => [pivot[0] + R * Math.sin(a), pivot[1] + R * Math.cos(a)];
  return (
    <Svg w={360} h={270} label={tx.label}>
      <line x1={pivot[0]} y1={pivot[1]} x2={pivot[0]} y2={pivot[1] + L + 30} stroke={C.muted} strokeDasharray="4 5" />
      <path d={arcFromDown(pivot, 46, 0, theta)} fill="none" stroke={C.ink} />
      <Text x={pivot[0] + 9} y={pivot[1] + 64} size={15} italic>
        θ
      </Text>
      <line x1={pivot[0]} y1={pivot[1]} x2={f1(bob[0])} y2={f1(bob[1])} stroke={C.ink} strokeWidth={2} />
      <Text x={(pivot[0] + bob[0]) / 2 + 12} y={(pivot[1] + bob[1]) / 2 + 4} size={15} italic>
        L
      </Text>
      {/* The weight's line of action, up to the pivot's height, and the lever arm square to it. */}
      <line x1={f1(bob[0])} y1={f1(bob[1])} x2={f1(bob[0])} y2={pivot[1]} stroke={C.magenta} strokeDasharray="4 4" />
      <line x1={pivot[0]} y1={pivot[1]} x2={f1(bob[0])} y2={pivot[1]} stroke={C.ink} strokeWidth={2.5} />
      <path d={`M${f1(bob[0] - 10)} ${pivot[1]}V${pivot[1] + 10}H${f1(bob[0])}`} fill="none" stroke={C.ink} />
      <Text x={(pivot[0] + bob[0]) / 2} y={pivot[1] - 12} size={14} anchor="middle">
        {tx.arm}
      </Text>
      <Arrow from={bob} to={down} color={C.magenta} width={3} />
      <circle cx={f1(bob[0])} cy={f1(bob[1])} r={11} fill={C.surface} stroke={C.ink} strokeWidth={2} />
      <Text x={down[0] + 10} y={down[1] - 4} size={15} weight="bold">
        mg
      </Text>
      {/* The torque turns the pendulum back toward the vertical. */}
      <path d={arcFromDown(pivot, R, theta - 6 * DEG, 18 * DEG)} fill="none" stroke={C.magenta} strokeWidth={2} />
      <Arrow from={on(19.5 * DEG)} to={on(15 * DEG)} color={C.magenta} width={2} />
      <Text x={on(15 * DEG)[0] - 12} y={on(15 * DEG)[1] + 10} size={14} anchor="end">
        {tx.torque}
      </Text>
      <circle cx={pivot[0]} cy={pivot[1]} r={5} fill={C.ink} />
    </Svg>
  );
}

/** Lesson 3: a turning point projects onto the cosine; a full turn is one period. */
function Phasor({ locale }: FigureProps) {
  const tx = TEXT[locale].phasor;
  const c: Pt = [72, 104];
  const R = 62;
  const alpha = 50 * DEG; // ω₀t + φ, measured from the top, clockwise
  const P: Pt = [c[0] + R * Math.sin(alpha), c[1] - R * Math.cos(alpha)];
  const x0 = 168;
  const x1 = 348;
  const tx_ = (a: number) => x0 + (a / (2 * Math.PI)) * (x1 - x0);
  const curve = sample(0, 2 * Math.PI, 200, (a) => c[1] - R * Math.cos(a)).map(([a, y]) => [tx_(a), y] as const);
  const arcTop = (r: number) => `M${f1(c[0])} ${f1(c[1] - r)}A${r} ${r} 0 0 1 ${f1(c[0] + r * Math.sin(alpha))} ${f1(c[1] - r * Math.cos(alpha))}`;
  return (
    <Annotated notes={tx.notes}>
      <Svg w={360} h={210} label={tx.label}>
        <circle cx={c[0]} cy={c[1]} r={R} fill="none" stroke={C.border} strokeWidth={1.5} />
        <line x1={c[0]} y1={c[1] - R - 10} x2={c[0]} y2={c[1] + R + 10} stroke={C.border} />
        <line x1={c[0] - R - 8} y1={c[1]} x2={x1} y2={c[1]} stroke={C.border} strokeWidth={1.5} />
        <line x1={x0} y1={c[1] - R - 10} x2={x0} y2={c[1] + R + 10} stroke={C.border} />
        <path d={arcTop(24)} fill="none" stroke={C.ink} strokeWidth={1.5} />
        <line x1={c[0]} y1={c[1]} x2={f1(P[0])} y2={f1(P[1])} stroke={C.orange} strokeWidth={2.5} />
        <line x1={f1(P[0])} y1={f1(P[1])} x2={f1(tx_(alpha))} y2={f1(P[1])} stroke={C.muted} strokeDasharray="3 4" />
        <path d={polyline(curve)} fill="none" stroke={C.orange} strokeWidth={2.5} />
        <circle cx={f1(P[0])} cy={f1(P[1])} r={5.5} fill={C.orange} stroke={C.surface} strokeWidth={2} />
        <circle cx={f1(tx_(alpha))} cy={f1(P[1])} r={5.5} fill={C.orange} stroke={C.surface} strokeWidth={2} />
        <Text x={c[0] - R - 4} y={c[1] - R - 4} size={13} color={C.muted}>
          A
        </Text>
        <Text x={x0 - 5} y={c[1] - R + 4} size={13} color={C.muted} anchor="end">
          A
        </Text>
        <Text x={x0 - 5} y={c[1] + R + 4} size={13} color={C.muted} anchor="end">
          −A
        </Text>
        <Text x={x0 + 2} y={c[1] + R + 26} size={13} color={C.muted}>
          0
        </Text>
        <Text x={x1} y={c[1] + R + 26} size={13} color={C.muted} anchor="end">
          T₀
        </Text>
        <line x1={x0} x2={x1} y1={c[1] + R + 10} y2={c[1] + R + 10} stroke={C.ink} strokeWidth={1.25} />
        <Text x={(x0 + x1) / 2} y={c[1] + R + 26} size={13} anchor="middle" italic>
          t
        </Text>
        <Callout n={1} x={c[0] + 4} y={c[1] - 44} />
        <Callout n={2} x={tx_(alpha) + 18} y={P[1] - 14} />
        <Callout n={3} x={(x0 + x1) / 2 + 26} y={c[1] + R + 20} />
      </Svg>
    </Annotated>
  );
}

/** Lesson 4: the pull back, sin θ against θ, from 0 to 180°. */
function RestoringForce({ locale }: FigureProps) {
  const tx = TEXT[locale].pull;
  const p = plot(360, 230, { l: 34, r: 14, t: 26, b: 34 }, [0, 180], [0, 2.4]);
  const real = sample(0, 180, 180, (d) => Math.sin(d * DEG));
  const twin = sample(0, 180, 2, (d) => d * DEG);
  const gap = `${polyline(twin.map(([x, y]) => [p.sx(x), p.sy(Math.min(y, 2.4))] as const))}L${[...real]
    .reverse()
    .map(([x, y]) => `${f1(p.sx(x))} ${f1(p.sy(y))}`)
    .join("L")}Z`;
  return (
    <Annotated notes={tx.notes}>
      <Svg w={360} h={230} label={tx.label}>
        <Axes p={p} xs={[0, 45, 90, 135, 180]} ys={[0, 1, 2]} fmtX={(v) => `${v}°`} />
        <Text x={4} y={14} size={13} color={C.muted}>
          {tx.y}
        </Text>
        <path d={gap} fill={C.muted} opacity={0.12} />
        <path d={p.line(twin)} fill="none" stroke={C.orange} strokeWidth={2.5} strokeDasharray="7 5" />
        <path d={p.line(real)} fill="none" stroke={C.blue} strokeWidth={2.5} />
        <Callout n={1} x={p.sx(60)} y={p.sy(0.98)} />
        <Callout n={2} x={p.sx(90)} y={p.sy(1) - 16} />
        <Callout n={3} x={p.sx(180) - 14} y={p.sy(0) - 16} />
        <Callout n={4} x={p.sx(130)} y={p.sy(2.27) + 2} />
      </Svg>
      <Legend
        items={[
          { label: tx.real, color: C.blue },
          { label: tx.twin, color: C.orange, dash: true },
        ]}
      />
    </Annotated>
  );
}

/** Lesson 4, step 1: dθ/dt against θ on a swing from 120°. */
function SpeedAngle({ locale }: FigureProps) {
  const tx = TEXT[locale].speed;
  const theta0 = 120;
  const p = plot(280, 180, { l: 34, r: 14, t: 26, b: 34 }, [0, 130], [0, 8]);
  const curve = sample(0, theta0, 240, (d) => speedAt(d * DEG, theta0 * DEG));
  return (
    <Svg w={280} h={180} label={tx.label} className="mx-auto max-w-xs">
      <Axes p={p} xs={[0, 60, 120]} ys={[0, 4, 8]} fmtX={(v) => `${v}°`} xLabel="θ" />
      <Text x={4} y={14} size={13} color={C.muted}>
        {tx.y}
      </Text>
      <path d={p.line(curve)} fill="none" stroke={C.blue} strokeWidth={2.5} />
      <line x1={f1(p.sx(theta0))} x2={f1(p.sx(theta0))} y1={p.m.t} y2={p.h - p.m.b} stroke={C.ink} strokeDasharray="4 4" />
      <Text x={p.sx(theta0) - 5} y={p.m.t + 12} size={14} anchor="end" italic>
        θ₀
      </Text>
    </Svg>
  );
}

/** Lesson 4, step 2: the quarter-period integrand, finite area under a spike. */
function QuarterIntegrand({ locale }: FigureProps) {
  const tx = TEXT[locale].integrand;
  const theta0 = 120;
  const yMax = 4;
  const p = plot(280, 190, { l: 34, r: 14, t: 26, b: 34 }, [0, 130], [0, yMax]);
  // Stop where the curve leaves the plot: it rises without limit at θ₀.
  const curve = sample(0, theta0 - 0.05, 600, (d) => quarterIntegrand(d * DEG, theta0 * DEG)).filter(([, y]) => y <= yMax * 1.02);
  const last = curve[curve.length - 1]!;
  const area = `${polyline(curve.map(([x, y]) => [p.sx(x), p.sy(y)] as const))}L${f1(p.sx(last[0]))} ${f1(p.sy(yMax))}L${f1(p.sx(theta0))} ${f1(p.sy(yMax))}L${f1(p.sx(theta0))} ${f1(p.sy(0))}L${f1(p.sx(0))} ${f1(p.sy(0))}Z`;
  return (
    <Svg w={280} h={190} label={tx.label} className="mx-auto max-w-xs">
      <Axes p={p} xs={[0, 60, 120]} ys={[0, 2, 4]} fmtX={(v) => `${v}°`} xLabel="θ" />
      <path d={area} fill={C.blue} opacity={0.18} />
      <path d={p.line(curve)} fill="none" stroke={C.blue} strokeWidth={2.5} />
      <line x1={f1(p.sx(theta0))} x2={f1(p.sx(theta0))} y1={p.m.t} y2={p.h - p.m.b} stroke={C.ink} strokeDasharray="4 4" />
      <Text x={p.sx(theta0) + 4} y={p.m.t - 8} size={14} italic anchor="middle">
        θ₀
      </Text>
      <Text x={p.sx(56)} y={p.sy(0.42)} size={13} anchor="middle">
        {tx.area}
      </Text>
    </Svg>
  );
}

/** Lesson 4, step 3: after the substitution the integrand is bounded, with the same y scale as step 2. */
function EllipticIntegrand({ locale }: FigureProps) {
  const tx = TEXT[locale].elliptic;
  const theta0 = 120;
  const m = Math.sin((theta0 * DEG) / 2) ** 2;
  const yMax = 4;
  const p = plot(280, 190, { l: 34, r: 14, t: 26, b: 34 }, [0, 97.5], [0, yMax]);
  const curve = sample(0, 90, 200, (d) => ellipticIntegrand(d * DEG, m));
  const area = `${polyline(curve.map(([x, y]) => [p.sx(x), p.sy(y)] as const))}L${f1(p.sx(90))} ${f1(p.sy(0))}L${f1(p.sx(0))} ${f1(p.sy(0))}Z`;
  return (
    <Svg w={280} h={190} label={tx.label} className="mx-auto max-w-xs">
      <Axes p={p} xs={[0, 45, 90]} ys={[0, 2, 4]} fmtX={(v) => `${v}°`} xLabel="φ" />
      <path d={area} fill={C.blue} opacity={0.18} />
      <path d={p.line(curve)} fill="none" stroke={C.blue} strokeWidth={2.5} />
      <line x1={f1(p.sx(0))} x2={f1(p.sx(90))} y1={f1(p.sy(1))} y2={f1(p.sy(1))} stroke={C.orange} strokeWidth={2} strokeDasharray="6 4" />
      <line x1={f1(p.sx(90))} x2={f1(p.sx(90))} y1={p.m.t} y2={p.h - p.m.b} stroke={C.ink} strokeDasharray="4 4" />
      <Text x={p.sx(45)} y={p.sy(0.5)} size={13} anchor="middle">
        {tx.area}
      </Text>
      {/* A legend entry inside the plot for the dashed line. */}
      <line x1={f1(p.sx(3))} x2={f1(p.sx(13))} y1={f1(p.sy(3.45))} y2={f1(p.sy(3.45))} stroke={C.orange} strokeWidth={2} strokeDasharray="6 4" />
      <Text x={p.sx(16)} y={p.sy(3.45)} size={13} baseline="middle" color={C.orangeText}>
        {tx.small}
      </Text>
    </Svg>
  );
}

/** Points [θ (rad), ω (rad/s)] to an SVG path in degrees across. */
const phaseLine = (p: ReturnType<typeof plot>, pts: readonly Pt[]) => p.line(pts.map(([th, w]) => [th / DEG, w] as const));

/** Lesson 4: the phase portraits of the real pendulum and of its twin, side by side. */
function PhasePortrait({ locale }: FigureProps) {
  const tx = TEXT[locale].portrait;
  const fractions = [0.12, 0.42, 0.78, 1, 1.3];
  const real = portrait(fractions);
  const twin = linearPortrait(fractions);
  const mk = () => plot(300, 220, { l: 30, r: 18, t: 12, b: 30 }, [-180, 180], [-8.5, 8.5]);
  const p = mk();
  // Where the callouts sit: on the separatrix, and on the spin's upper line.
  const separatrixOmega = (th: number) => Math.sqrt(2 * (2 * EARTH.g * EARTH.L - EARTH.g * EARTH.L * (1 - Math.cos(th)))) / EARTH.L;
  const spinOmega = (th: number) => Math.sqrt(2 * (1.3 * 2 * EARTH.g * EARTH.L - EARTH.g * EARTH.L * (1 - Math.cos(th)))) / EARTH.L;
  const axes = <Axes p={p} xs={[-180, -90, 0, 90, 180]} ys={[-6, 0, 6]} fmtX={(v) => `${minusDeg(v)}`} />;
  return (
    <div>
      <p className="sr-only">{tx.label}</p>
      <Annotated notes={tx.notes}>
        <Comparison
          items={[
            {
              title: tx.real,
              text: tx.realText,
              svg: (
                <svg viewBox="0 0 300 220" aria-hidden="true" className="block h-auto w-full">
                  {axes}
                  {real.map((o) =>
                    o.lines.map((line, i) => (
                      <path key={`${o.fraction}-${i}`} d={phaseLine(p, line)} fill="none" stroke={o.kind === "separatrix" ? C.ink : C.blue} strokeWidth={o.kind === "separatrix" ? 2.75 : 1.75} />
                    )),
                  )}
                  <circle cx={f1(p.sx(-180))} cy={f1(p.sy(0))} r={4.5} fill={C.surface} stroke={C.ink} strokeWidth={2} />
                  <circle cx={f1(p.sx(180))} cy={f1(p.sy(0))} r={4.5} fill={C.surface} stroke={C.ink} strokeWidth={2} />
                  <Callout n={1} x={p.sx(0)} y={p.sy(2.6)} />
                  <Callout n={2} x={p.sx(-104)} y={p.sy(separatrixOmega(-104 * DEG))} />
                  <Callout n={3} x={p.sx(60)} y={p.sy(spinOmega(60 * DEG))} />
                  <Callout n={4} x={p.sx(160)} y={p.sy(-1.9)} />
                </svg>
              ),
            },
            {
              title: tx.twin,
              text: tx.twinText,
              svg: (
                <svg viewBox="0 0 300 220" aria-hidden="true" className="block h-auto w-full">
                  {axes}
                  {twin.map((o) => (
                    <path key={o.fraction} d={phaseLine(p, o.points)} fill="none" stroke={C.orange} strokeWidth={1.75} strokeDasharray="6 4" />
                  ))}
                </svg>
              ),
            },
          ]}
        />
      </Annotated>
    </div>
  );
}
const minusDeg = (v: number) => (v < 0 ? `−${-v}°` : `${v}°`);

/** Lesson 5: one state of the pendulum is one point of the phase plane. */
function PhasePoint({ locale }: FigureProps) {
  const tx = TEXT[locale].point;
  const theta0 = 50 * DEG;
  const theta = 35 * DEG;
  const omega = -speedAt(theta, theta0);
  const pivot: Pt = [66, 22];
  const len = 120;
  const bob: Pt = [pivot[0] + len * Math.sin(theta), pivot[1] + len * Math.cos(theta)];
  const tan: Pt = [Math.cos(theta), -Math.sin(theta)];
  const v = omega * 18;
  const p = plot(360, 210, { l: 190, r: 14, t: 18, b: 30 }, [-60, 60], [-4, 4]);
  const loop = portrait([(EARTH.g * EARTH.L * (1 - Math.cos(theta0))) / (2 * EARTH.g * EARTH.L)])[0]!.lines[0]!;
  return (
    <Annotated notes={tx.notes}>
      <Svg w={360} h={210} label={tx.label}>
        <line x1={pivot[0]} y1={pivot[1]} x2={pivot[0]} y2={pivot[1] + len + 16} stroke={C.muted} strokeDasharray="3 4" />
        <path d={arcFromDown(pivot, 38, 0, theta)} fill="none" stroke={C.ink} />
        <Text x={pivot[0] + 8} y={pivot[1] + 56} size={15} italic>
          θ
        </Text>
        <Bob pivot={pivot} len={len} theta={theta} r={9} />
        <Arrow from={bob} to={[bob[0] + tan[0] * v, bob[1] + tan[1] * v]} color={C.blue} width={2.5} dashed />
        <Text x={bob[0] + tan[0] * v - 6} y={bob[1] + tan[1] * v + 18} size={15} italic anchor="middle">
          ω
        </Text>
        <Axes p={p} xs={[-60, 0, 60]} ys={[-4, 0, 4]} fmtX={(x) => minusDeg(x)} />
        <Text x={p.w - p.m.r} y={p.sy(0) - 6} size={14} italic anchor="end">
          θ
        </Text>
        <Text x={p.sx(0) + 6} y={p.m.t + 10} size={14} italic>
          ω
        </Text>
        <path d={phaseLine(p, loop)} fill="none" stroke={C.blue} strokeWidth={1.75} strokeDasharray="3 4" />
        {/* At the top of the loop θ grows: the point runs clockwise. */}
        <Arrow from={[p.sx(-9), p.sy(speedAt(0, theta0))]} to={[p.sx(9), p.sy(speedAt(0, theta0))]} color={C.blue} width={2} />
        <line x1={f1(p.sx(theta / DEG))} x2={f1(p.sx(theta / DEG))} y1={f1(p.sy(0))} y2={f1(p.sy(omega))} stroke={C.muted} strokeDasharray="2 3" />
        <line x1={f1(p.sx(0))} x2={f1(p.sx(theta / DEG))} y1={f1(p.sy(omega))} y2={f1(p.sy(omega))} stroke={C.muted} strokeDasharray="2 3" />
        <circle cx={f1(p.sx(theta / DEG))} cy={f1(p.sy(omega))} r={6} fill={C.blue} stroke={C.surface} strokeWidth={2} />
        <Callout n={1} x={p.sx(theta / DEG)} y={p.sy(0) - 14} />
        <Callout n={2} x={p.sx(0) - 14} y={p.sy(omega)} />
        <Callout n={3} x={p.sx(-44)} y={p.sy(3.1)} />
      </Svg>
    </Annotated>
  );
}

/** Lesson 1's question: θ(t) = A cos(2πt/T) on a grid fine enough to read A and T (readAmplitude, readPeriod). */
function OscillationReading({ locale, numbers }: FigureProps) {
  const tx = TEXT[locale].reading2;
  const A = numbers.readAmplitude!;
  const T = numbers.readPeriod!;
  const p = plot(360, 230, { l: 34, r: 12, t: 24, b: 34 }, [0, 4], [-20, 20]);
  const ts = Array.from({ length: 11 }, (_, i) => Math.round(i * 4) / 10);
  return (
    <Svg w={360} h={230} label={tx.label} className="mx-auto max-w-lg">
      <Axes p={p} xs={ts} ys={[-20, -15, -10, -5, 0, 5, 10, 15, 20]} xLabel={tx.t} fmtX={(v) => (Math.round(v * 10) % 8 === 0 ? formatFixed(v, 1, decimalOf(locale)) : "")} />
      <Text x={4} y={14} size={13} color={C.muted}>
        {tx.theta}
      </Text>
      <path d={p.line(cosine(A, T, 4))} fill="none" stroke={C.blue} strokeWidth={2.5} />
    </Svg>
  );
}

/**
 * The final assessment's comparison: the exact pendulum and its small-angle twin released from rest at the
 * unit's comparisonAmplitude, as the simulation computes them. Curve A is the twin, curve B the pendulum; the
 * question asks which is which, so they are drawn in ink and muted, not in the unit's model colors.
 */
function AmplitudeComparison({ locale, numbers }: FigureProps) {
  const tx = TEXT[locale].comparison;
  const theta0 = numbers.comparisonAmplitude!;
  const params = { g: numbers.g!, L: numbers.L! };
  const s = swing(theta0, 6 / swingPeriod(params, theta0 * DEG), params);
  const p = plot(360, 240, { l: 40, r: 12, t: 24, b: 34 }, [0, 6], [-140, 140]);
  const pick = (arr: number[]) => s.t.flatMap((t, k) => (t <= 6 && k % 4 === 0 ? [[t, arr[k]! / DEG] as const] : []));
  const curves = [
    { d: p.line(pick(s.thetaLin)), color: C.ink, dash: false, name: tx.a, letter: "A", period: numbers.T0! },
    { d: p.line(pick(s.theta)), color: C.muted, dash: true, name: tx.b, letter: "B", period: numbers.T0! * numbers.ratio120! },
  ];
  return (
    <div>
      <Svg w={360} h={240} label={tx.label} className="mx-auto max-w-lg">
        <Axes p={p} xs={[0, 1, 2, 3, 4, 5, 6]} ys={[-120, -60, 0, 60, 120]} xLabel={tx.t} />
        <Text x={4} y={14} size={13} color={C.muted}>
          {tx.theta}
        </Text>
        {curves.map((c) => (
          <g key={c.letter}>
            <path d={c.d} fill="none" stroke={c.color} strokeWidth={2.5} strokeDasharray={c.dash ? "7 5" : undefined} />
            <Text x={p.sx(c.period)} y={p.sy(theta0) - 8} anchor="middle" size={15} weight="bold">
              {c.letter}
            </Text>
          </g>
        ))}
      </Svg>
      <Legend items={curves.map((c) => ({ label: c.name, color: c.color, dash: c.dash }))} />
    </div>
  );
}

export const PENDULUM_FIGURES = {
  "restoring-cycle": RestoringCycle,
  "oscillation-anatomy": OscillationAnatomy,
  "reading-mistakes": ReadingMistakes,
  isochronism: Isochronism,
  "arc-length": ArcLength,
  "pendulum-forces": PendulumForces,
  "tension-swing": TensionSwing,
  "energy-exchange": EnergyExchange,
  "lever-arm": LeverArm,
  phasor: Phasor,
  "restoring-force": RestoringForce,
  "speed-angle": SpeedAngle,
  "quarter-integrand": QuarterIntegrand,
  "elliptic-integrand": EllipticIntegrand,
  "phase-portrait": PhasePortrait,
  "phase-point": PhasePoint,
  "oscillation-reading": OscillationReading,
  "amplitude-comparison": AmplitudeComparison,
} as const;
