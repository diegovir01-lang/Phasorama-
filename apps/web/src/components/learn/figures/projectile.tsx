import { vacuumRange } from "@phasorama/sims/projectile";
import type { ReactNode } from "react";
import type { Locale } from "@/lib/learn/model";
import { Arrow, Axes, C, f1, Legend, plot, type FigureProps, type Plot, Svg, Text, tick } from "./kit";
import {
  ANGLES,
  BASIC,
  CLIFF,
  COARSE_STEPS,
  flight,
  LIGHT,
  LINEAR,
  path,
  preset,
  RANGE_SPEED,
  RANGE_TERMINALS,
  rangeCurve,
  stateAt,
  STROBE,
  trace,
  VELOCITY_MOMENTS,
  type Pt,
} from "./projectile-data";

/**
 * The projectile unit's figures (ADR-033). Colors keep one meaning in every figure of the unit, as in the simulation:
 * blue, the ball and its path with the air of the moment; orange, the velocity's part across; magenta, its part up and
 * down; ink, the velocity itself and the guides of the theory; gray dashed, the flight without air. Flights are drawn
 * at the same scale across and up, so angles look as they are.
 */

const num = (v: number, digits: number, locale: Locale) => (locale === "es" ? v.toFixed(digits).replace(".", ",") : v.toFixed(digits));

const TEXT = {
  en: {
    axes: { x: "x, m", y: "y, m", angle: "θ, °", range: "R, m" },
    strobe: {
      label: (range: string, time: string) =>
        `Two sets of dots every 0.2 s from a height of 20 m down to the ground, at the same scale across and up. Left, a ball dropped from rest falls straight down, its dots farther apart as it speeds up. Right, a ball thrown level at 10 m/s from beside it falls along a curve and lands ${range} m away after ${time} s. Each of its dots is at the same height as the dropped ball's dot of the same moment, joined to it by a faint line, and the ticks below them on the ground are 2 m apart.`,
      dropped: "dropped from rest",
      thrown: "thrown level at 10 m/s",
    },
    velocity: {
      label: (vx: string, top: string, h: string, range: string) =>
        `The path of the ball kicked at 20 m/s and 45° from the ground, landing ${range} m away, with the ball at nine equally spaced moments. At each, an orange arrow across has the same length, ${vx} m/s. A magenta arrow up starts as long, shrinks to nothing at the top, at ${top} s and ${h} m, and then points down, growing back to ${vx} m/s at the landing. A black arrow, the velocity, is their sum and points along the path.`,
      velocity: "velocity",
      across: "part across, v₀ cos θ",
      up: "part up, v₀ sin θ − gt",
    },
    parabola: {
      label: (xTop: string, h: string, top: string, range: string, time: string) =>
        `The parabola of the throw at 20 m/s and 45° from the ground, at the same scale across and up. A dot marks its top, halfway, at x = ${xTop} m and the height H = ${h} m, reached at t = ${top} s; the ball lands at R = ${range} m after T = ${time} s. The two halves of the path, before and after the top, are mirror images.`,
    },
    angles: {
      label: (rows: readonly [string, string, string][]) =>
        `Five parabolas from the same point on the ground at 20 m/s, at the same scale across and up: ${rows.map(([a, h, r]) => `at ${a}°, ${h} m high, landing at ${r} m`).join("; ")}. The throws at 30° and 60° land at the same place, and so do those at 15° and 75°; the throw at 45° lands farthest.`,
    },
    linear: {
      label: (vh: string, vr: string, h: string, r: string, xTop: string, half: string, asym: string) =>
        `The throw at 20 m/s and 45° without air, a dashed gray parabola ${vh} m high landing at ${vr} m, and with drag proportional to the speed and terminal speed 20 m/s, a solid blue curve ${h} m high landing at ${r} m, at the same scale across and up. The blue curve's top, a dot at x = ${xTop} m, is past the middle of its range, ${half} m, and it comes down more steeply than it rose. A dotted vertical line at x∞ = ${asym} m marks the distance it never passes.`,
      vacuum: "without air",
      drag: "drag ∝ v, vₜ = 20 m/s",
      asym: "x∞",
      half: "R/2",
    },
    steps: {
      label: (coarse: string, mid: string, fine: string, h: string) =>
        `The light ball thrown at 25 m/s and 45° with drag that grows as v² and terminal speed 10 m/s, computed three ways and drawn at the same scale across and up. With steps of 0.5 s, gray squares joined by straight dashed lines, the method lands ${coarse} m away. With steps of 0.25 s, black circles, it lands ${mid} m away. With the laboratory's steps of 0.001 s, the solid blue curve, it lands ${fine} m away after rising to ${h} m; the black circles lie almost on it.`,
      coarse: (r: string) => `steps of 0.5 s: ${r} m`,
      mid: (r: string) => `steps of 0.25 s: ${r} m`,
      fine: (r: string) => `steps of 0.001 s: ${r} m`,
    },
    ranges: {
      label: (vacuum: string, rows: readonly [string, string, string][]) =>
        `The range R against the launch angle θ from 0° to 90° for a throw at 25 m/s from the ground. Without air, a dashed gray hump symmetric about 45°, where it peaks at ${vacuum} m. With drag that grows as v², three solid blue humps, lower and shifted to the left: ${rows.map(([v, a, r]) => `for vₜ = ${v} m/s the best angle is ${a}°, for ${r} m`).join("; ")}.`,
      vacuum: "without air",
      drag: "drag ∝ v²",
      best: "best angle θ*",
      curve: (v: string, a: string) => `vₜ = ${v} m/s: ${a}°`,
      vacuumCurve: "without air: 45°",
    },
  },
  es: {
    axes: { x: "x, m", y: "y, m", angle: "θ, °", range: "R, m" },
    strobe: {
      label: (range: string, time: string) =>
        `Dos series de puntos cada 0,2 s desde una altura de 20 m hasta el suelo, con la misma escala en horizontal y en vertical. A la izquierda, una bola que se suelta desde el reposo cae en vertical, con sus puntos cada vez más separados a medida que acelera. A la derecha, una bola lanzada en horizontal a 10 m/s desde su lado cae a lo largo de una curva y llega al suelo a ${range} m tras ${time} s. Cada uno de sus puntos está a la misma altura que el punto de la bola soltada del mismo instante, unido a él por una línea tenue, y las marcas debajo de ellos en el suelo están a 2 m entre sí.`,
      dropped: "soltada desde el reposo",
      thrown: "lanzada en horizontal a 10 m/s",
    },
    velocity: {
      label: (vx: string, top: string, h: string, range: string) =>
        `La trayectoria de la bola pateada a 20 m/s y 45° desde el suelo, que cae a ${range} m, con la bola en nueve instantes igualmente espaciados. En cada uno, una flecha naranja horizontal tiene la misma longitud, ${vx} m/s. Una flecha magenta hacia arriba empieza igual de larga, se acorta hasta nada en el punto más alto, en ${top} s y ${h} m, y luego apunta hacia abajo y vuelve a crecer hasta ${vx} m/s en la caída. Una flecha negra, la velocidad, es su suma y apunta a lo largo de la trayectoria.`,
      velocity: "velocidad",
      across: "parte horizontal, v₀ cos θ",
      up: "parte vertical, v₀ sin θ − gt",
    },
    parabola: {
      label: (xTop: string, h: string, top: string, range: string, time: string) =>
        `La parábola del tiro a 20 m/s y 45° desde el suelo, con la misma escala en horizontal y en vertical. Un punto marca su punto más alto, a mitad de camino, en x = ${xTop} m y a la altura H = ${h} m, alcanzada en t = ${top} s; la bola cae en R = ${range} m tras T = ${time} s. Las dos mitades de la trayectoria, antes y después del punto más alto, son imágenes especulares.`,
    },
    angles: {
      label: (rows: readonly [string, string, string][]) =>
        `Cinco parábolas desde el mismo punto del suelo a 20 m/s, con la misma escala en horizontal y en vertical: ${rows.map(([a, h, r]) => `a ${a}°, de ${h} m de alto, que cae en ${r} m`).join("; ")}. Los tiros a 30° y 60° caen en el mismo lugar, y también los de 15° y 75°; el tiro a 45° cae más lejos.`,
    },
    linear: {
      label: (vh: string, vr: string, h: string, r: string, xTop: string, half: string, asym: string) =>
        `El tiro a 20 m/s y 45° sin aire, una parábola gris discontinua de ${vh} m de alto que cae en ${vr} m, y con arrastre proporcional a la rapidez y rapidez terminal 20 m/s, una curva azul continua de ${h} m de alto que cae en ${r} m, con la misma escala en horizontal y en vertical. El punto más alto de la curva azul, un punto en x = ${xTop} m, está pasada la mitad de su alcance, ${half} m, y baja más empinada de lo que subió. Una recta vertical punteada en x∞ = ${asym} m marca la distancia que nunca pasa.`,
      vacuum: "sin aire",
      drag: "arrastre ∝ v, vₜ = 20 m/s",
      asym: "x∞",
      half: "R/2",
    },
    steps: {
      label: (coarse: string, mid: string, fine: string, h: string) =>
        `La bola ligera lanzada a 25 m/s y 45° con arrastre que crece como v² y rapidez terminal 10 m/s, calculada de tres maneras y dibujada con la misma escala en horizontal y en vertical. Con pasos de 0,5 s, cuadrados grises unidos por rectas discontinuas, el método cae a ${coarse} m. Con pasos de 0,25 s, círculos negros, cae a ${mid} m. Con los pasos del laboratorio de 0,001 s, la curva azul continua, cae a ${fine} m después de subir hasta ${h} m; los círculos negros quedan casi sobre ella.`,
      coarse: (r: string) => `pasos de 0,5 s: ${r} m`,
      mid: (r: string) => `pasos de 0,25 s: ${r} m`,
      fine: (r: string) => `pasos de 0,001 s: ${r} m`,
    },
    ranges: {
      label: (vacuum: string, rows: readonly [string, string, string][]) =>
        `El alcance R frente al ángulo de lanzamiento θ de 0° a 90° para un tiro a 25 m/s desde el suelo. Sin aire, una joroba gris discontinua simétrica respecto a 45°, donde alcanza ${vacuum} m. Con arrastre que crece como v², tres jorobas azules continuas, más bajas y desplazadas a la izquierda: ${rows.map(([v, a, r]) => `para vₜ = ${v} m/s el mejor ángulo es ${a}°, para ${r} m`).join("; ")}.`,
      vacuum: "sin aire",
      drag: "arrastre ∝ v²",
      best: "mejor ángulo θ*",
      curve: (v: string, a: string) => `vₜ = ${v} m/s: ${a}°`,
      vacuumCurve: "sin aire: 45°",
    },
  },
} as const;

const DASH_VACUUM = "6 4";
/** Velocity arrows: meters on the plot per m/s. */
const ARROW = 0.25;

/** A plot at the same scale across and up: x spans [x0, x1], y starts at y0 and fills the height. */
function equal(w: number, h: number, m: Plot["m"], x: [number, number], y0: number): Plot {
  const unit = (w - m.l - m.r) / (x[1] - x[0]);
  return plot(w, h, m, x, [y0, y0 + (h - m.t - m.b) / unit]);
}

/** A hollow dot. */
function Ring({ p, at, color, r = 3.5 }: { p: Plot; at: Pt; color: string; r?: number }) {
  return <circle cx={f1(p.sx(at[0]))} cy={f1(p.sy(at[1]))} r={r} fill="var(--surface)" stroke={color} strokeWidth={1.5} />;
}

/** A filled dot. */
function Dot({ p, at, color, r = 4 }: { p: Plot; at: Pt; color: string; r?: number }) {
  return <circle cx={f1(p.sx(at[0]))} cy={f1(p.sy(at[1]))} r={r} fill={color} stroke="var(--surface)" strokeWidth={1.5} />;
}

/** The launch post at x = 0, up to the launch height. */
function Post({ p, height }: { p: Plot; height: number }) {
  return <line x1={f1(p.sx(0))} x2={f1(p.sx(0))} y1={f1(p.sy(0))} y2={f1(p.sy(height))} stroke={C.muted} strokeWidth={3} strokeLinecap="round" />;
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 1

function Strobe({ locale }: FigureProps) {
  const tx = TEXT[locale].strobe;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const fl = flight(CLIFF);
  const dropped = preset("cliff", { speed: 0 });
  const col = -2;
  const p = equal(360, 316, { l: 34, r: 12, t: 24, b: 30 }, [-4, 22], -1);
  const times = Array.from({ length: Math.floor(fl.time / STROBE) + 1 }, (_, i) => i * STROBE);
  const thrown = path(CLIFF);
  return (
    <div>
      <Svg w={360} h={316} label={tx.label(num(fl.range, 2, locale), num(fl.time, 2, locale))}>
        <Axes p={p} xs={[0, 5, 10, 15, 20]} ys={[0, 5, 10, 15, 20]} xLabel={ax.x} yLabel={ax.y} fmtX={fmt} fmtY={fmt} />
        <Post p={p} height={20} />
        {times.map((t) => {
          const y = stateAt(dropped, t)[1];
          return <line key={t} x1={f1(p.sx(col))} x2={f1(p.sx(stateAt(CLIFF, t)[0]))} y1={f1(p.sy(y))} y2={f1(p.sy(y))} stroke={C.border} strokeWidth={1} />;
        })}
        <path d={p.line(thrown)} fill="none" stroke={C.blue} strokeWidth={1.75} />
        {times.map((t) => {
          const x = stateAt(CLIFF, t)[0];
          return <line key={t} x1={f1(p.sx(x))} x2={f1(p.sx(x))} y1={f1(p.sy(0) - 5)} y2={f1(p.sy(0) + 1)} stroke={C.blue} strokeWidth={1.5} />;
        })}
        {times.map((t) => (
          <g key={t}>
            <Ring p={p} at={[col, stateAt(dropped, t)[1]]} color={C.ink} />
            <Ring p={p} at={[stateAt(CLIFF, t)[0], stateAt(CLIFF, t)[1]]} color={C.blue} />
          </g>
        ))}
        <Dot p={p} at={[col, 0]} color={C.ink} />
        <Dot p={p} at={[fl.range, 0]} color={C.blue} />
      </Svg>
      <Legend
        items={[
          { label: tx.dropped, color: C.ink, dot: true },
          { label: tx.thrown, color: C.blue, dot: true },
        ]}
      />
    </div>
  );
}

function Velocity({ locale }: FigureProps) {
  const tx = TEXT[locale].velocity;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const fl = flight(BASIC);
  const p = equal(360, 176, { l: 30, r: 12, t: 24, b: 30 }, [-2, 44], -4.5);
  const moments = Array.from({ length: VELOCITY_MOMENTS }, (_, k) => (k * fl.time) / (VELOCITY_MOMENTS - 1));
  const S = (x: number, y: number): Pt => [p.sx(x), p.sy(y)];
  const vx = stateAt(BASIC, 0)[2];
  return (
    <div>
      <Svg w={360} h={176} label={tx.label(num(vx, 2, locale), num(fl.apexTime, 2, locale), num(fl.apexHeight, 2, locale), num(fl.range, 2, locale))}>
        <Axes p={p} xs={[0, 10, 20, 30, 40]} ys={[0, 5, 10]} xLabel={ax.x} yLabel={ax.y} fmtX={fmt} fmtY={fmt} />
        <path d={p.line(path(BASIC))} fill="none" stroke={C.blue} strokeWidth={1.5} />
        {moments.map((t) => {
          const [x, y, u, v] = stateAt(BASIC, t);
          return (
            <g key={t}>
              <Arrow from={S(x, y)} to={S(x + ARROW * u, y)} color={C.orange} width={1.75} head={5.5} />
              {Math.abs(v) > 0.5 && <Arrow from={S(x, y)} to={S(x, y + ARROW * v)} color={C.magenta} width={1.75} head={5.5} />}
              <Arrow from={S(x, y)} to={S(x + ARROW * u, y + ARROW * v)} color={C.ink} width={1.75} head={5.5} />
              <Dot p={p} at={[x, y]} color={C.blue} r={3.5} />
            </g>
          );
        })}
      </Svg>
      <Legend
        items={[
          { label: tx.velocity, color: C.ink },
          { label: tx.across, color: C.orange },
          { label: tx.up, color: C.magenta },
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 2

function Parabola({ locale }: FigureProps) {
  const tx = TEXT[locale].parabola;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const fl = flight(BASIC);
  const p = equal(360, 160, { l: 30, r: 12, t: 24, b: 30 }, [-2, 44], -2.5);
  const mid = fl.range / 2;
  const n = (v: number) => num(v, 2, locale);
  return (
    <Svg w={360} h={160} label={tx.label(n(mid), n(fl.apexHeight), n(fl.apexTime), n(fl.range), n(fl.time))}>
      <Axes p={p} xs={[0, 10, 20, 30, 40]} ys={[0, 5, 10]} xLabel={ax.x} yLabel={ax.y} fmtX={fmt} fmtY={fmt} />
      <line x1={f1(p.sx(mid))} x2={f1(p.sx(mid))} y1={f1(p.sy(0))} y2={f1(p.sy(fl.apexHeight))} stroke={C.ink} strokeWidth={1.25} strokeDasharray="2 3" />
      <path d={p.line(path(BASIC))} fill="none" stroke={C.blue} strokeWidth={2.5} />
      <Dot p={p} at={[mid, fl.apexHeight]} color={C.ink} />
      <Dot p={p} at={[fl.range, 0]} color={C.blue} />
      <Text x={p.sx(mid) + 6} y={p.sy(fl.apexHeight / 2)} baseline="middle" size={13} italic>
        H
      </Text>
      <Text x={p.sx(mid)} y={p.sy(fl.apexHeight) - 9} anchor="middle" size={12.5}>
        {`t = ${n(fl.apexTime)} s`}
      </Text>
      <Text x={p.sx(fl.range - 3)} y={p.sy(0) - 5} anchor="end" size={12.5}>
        {`T = ${n(fl.time)} s`}
      </Text>
      <Text x={p.sx(fl.range) + 7} y={p.sy(0) - 7} size={13} italic>
        R
      </Text>
    </Svg>
  );
}

function Angles({ locale }: FigureProps) {
  const tx = TEXT[locale].angles;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const p = equal(360, 214, { l: 30, r: 12, t: 24, b: 30 }, [-1.5, 43], -1);
  const throws = ANGLES.map((a) => ({ a, q: preset("basic", { angle: a }) })).map(({ a, q }) => ({ a, q, fl: flight(q) }));
  const rows = throws.map(({ a, fl }) => [String(a), num(fl.apexHeight, 2, locale), num(fl.range, 2, locale)] as [string, string, string]);
  return (
    <Svg w={360} h={214} label={tx.label(rows)}>
      <Axes p={p} xs={[0, 10, 20, 30, 40]} ys={[0, 5, 10, 15, 20]} xLabel={ax.x} yLabel={ax.y} fmtX={fmt} fmtY={fmt} />
      {throws.map(({ a, q }) => (
        <path key={a} d={p.line(path(q))} fill="none" stroke={C.blue} strokeWidth={a === 45 ? 2.75 : 1.6} />
      ))}
      {throws.map(({ a, fl }) => (
        <g key={a}>
          <Dot p={p} at={[fl.range, 0]} color={C.blue} r={3.5} />
          <Text
            x={p.sx(a === 30 ? fl.apexX + 0.8 : fl.apexX)}
            y={p.sy(fl.apexHeight) - 6}
            anchor={a === 30 ? "end" : "middle"}
            size={12.5}
            {...(a === 45 ? { weight: "bold" as const } : {})}
          >
            {`${a}°`}
          </Text>
        </g>
      ))}
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 3

function Linear({ locale }: FigureProps) {
  const tx = TEXT[locale].linear;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const vac = flight(BASIC);
  const fl = flight(LINEAR);
  const asym = stateAt(LINEAR, 0)[2] / (LINEAR.gravity / LINEAR.terminal);
  const p = equal(360, 170, { l: 30, r: 12, t: 24, b: 30 }, [-1.5, 43], -1.5);
  const n = (v: number) => num(v, 2, locale);
  return (
    <div>
      <Svg w={360} h={170} label={tx.label(n(vac.apexHeight), n(vac.range), n(fl.apexHeight), n(fl.range), n(fl.apexX), n(fl.range / 2), n(asym))}>
        <Axes p={p} xs={[0, 10, 20, 30, 40]} ys={[0, 5, 10]} xLabel={ax.x} yLabel={ax.y} fmtX={fmt} fmtY={fmt} />
        <line x1={f1(p.sx(asym))} x2={f1(p.sx(asym))} y1={f1(p.sy(0))} y2={f1(p.sy(10.5))} stroke={C.ink} strokeWidth={1.5} strokeDasharray="1.5 3" />
        <Text x={p.sx(asym) + 5} y={p.sy(10.2)} baseline="middle" size={13} italic>
          {tx.asym}
        </Text>
        <path d={p.line(path(BASIC))} fill="none" stroke={C.muted} strokeWidth={1.75} strokeDasharray={DASH_VACUUM} />
        <line x1={f1(p.sx(fl.apexX))} x2={f1(p.sx(fl.apexX))} y1={f1(p.sy(0))} y2={f1(p.sy(fl.apexHeight))} stroke={C.blue} strokeWidth={1} strokeDasharray="2 3" />
        <path d={p.line(path(LINEAR))} fill="none" stroke={C.blue} strokeWidth={2.5} />
        <Dot p={p} at={[fl.apexX, fl.apexHeight]} color={C.blue} />
        <Ring p={p} at={[fl.range / 2, 0]} color={C.ink} r={3} />
        <Text x={p.sx(fl.range / 2)} y={p.sy(0) - 9} anchor="middle" size={12}>
          {tx.half}
        </Text>
      </Svg>
      <Legend
        items={[
          { label: tx.vacuum, color: C.muted, dash: DASH_VACUUM },
          { label: tx.drag, color: C.blue },
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 4

function Steps({ locale }: FigureProps) {
  const tx = TEXT[locale].steps;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const [coarseH, midH] = COARSE_STEPS;
  const coarse = trace(LIGHT, coarseH, 1).map(({ u }) => [u[0]!, u[1]!] as const);
  const mid = trace(LIGHT, midH, 1).map(({ u }) => [u[0]!, u[1]!] as const);
  const fine = flight(LIGHT);
  const fc = flight(LIGHT, coarseH);
  const fm = flight(LIGHT, midH);
  const p = equal(360, 196, { l: 30, r: 12, t: 24, b: 30 }, [-0.6, 15.4], -0.6);
  const n = (v: number) => num(v, 2, locale);
  return (
    <div>
      <Svg w={360} h={196} label={tx.label(n(fc.range), n(fm.range), n(fine.range), n(fine.apexHeight))}>
        <Axes p={p} xs={[0, 5, 10, 15]} ys={[0, 2, 4, 6]} xLabel={ax.x} yLabel={ax.y} fmtX={fmt} fmtY={fmt} />
        <path d={p.line(path(LIGHT))} fill="none" stroke={C.blue} strokeWidth={2.75} />
        <path d={p.line(coarse)} fill="none" stroke={C.muted} strokeWidth={1.5} strokeDasharray="5 3" />
        <path d={p.line(mid)} fill="none" stroke={C.ink} strokeWidth={1} />
        {coarse.map(([x, y], i) => (
          <rect key={i} x={f1(p.sx(x) - 4)} y={f1(p.sy(y) - 4)} width={8} height={8} fill="var(--surface)" stroke={C.muted} strokeWidth={1.5} />
        ))}
        {mid.map((pt, i) => (
          <Ring key={i} p={p} at={pt} color={C.ink} r={3} />
        ))}
      </Svg>
      <Legend
        items={[
          { label: tx.coarse(n(fc.range)), color: C.muted, dash: "5 3" },
          { label: tx.mid(n(fm.range)), color: C.ink },
          { label: tx.fine(n(fine.range)), color: C.blue },
        ]}
      />
    </div>
  );
}

function Ranges({ locale }: FigureProps) {
  const tx = TEXT[locale].ranges;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const base = preset("light", { speed: RANGE_SPEED, angle: 45, law: "quadratic" });
  const vacuum = Array.from({ length: 91 }, (_, a) => [a, vacuumRange(base, a)] as const);
  const curves = RANGE_TERMINALS.map((vt) => ({ vt, ...rangeCurve({ ...base, terminal: vt }) }));
  const top = vacuumRange(base, 45);
  const p = plot(360, 240, { l: 36, r: 12, t: 24, b: 32 }, [0, 90], [0, 70]);
  const n = (v: number) => num(v, 2, locale);
  const rows = curves.map(({ vt, best }) => [String(vt), num(best.angle, 1, locale), n(best.range)] as [string, string, string]);
  return (
    <div>
      <Svg w={360} h={240} label={tx.label(n(top), rows)}>
        <Axes p={p} xs={[0, 15, 30, 45, 60, 75, 90]} ys={[0, 20, 40, 60]} xLabel={ax.angle} yLabel={ax.range} fmtX={fmt} fmtY={fmt} />
        <path d={p.line(vacuum)} fill="none" stroke={C.muted} strokeWidth={1.75} strokeDasharray={DASH_VACUUM} />
        {curves.map(({ vt, curve }) => (
          <path key={vt} d={p.line(curve)} fill="none" stroke={C.blue} strokeWidth={2.25} />
        ))}
        <Dot p={p} at={[45, top]} color={C.ink} />
        <Text x={p.sx(45)} y={p.sy(top) - 9} anchor="middle" size={12.5}>
          {tx.vacuumCurve}
        </Text>
        {curves.map(({ vt, best }) => (
          <g key={vt}>
            <Dot p={p} at={[best.angle, best.range]} color={C.ink} />
            <Text x={p.sx(best.angle)} y={p.sy(best.range) + 17} anchor="middle" size={12.5}>
              {tx.curve(String(vt), num(best.angle, 1, locale))}
            </Text>
          </g>
        ))}
      </Svg>
      <Legend
        items={[
          { label: tx.vacuum, color: C.muted, dash: DASH_VACUUM },
          { label: tx.drag, color: C.blue },
          { label: tx.best, color: C.ink, dot: true },
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Cover

/** The cover: the fast ball's flight with drag ∝ v² beside the parabola it would follow without air, with its velocity and parts, above its range for every angle. */
export function ProjectileCoverDrawing({ label }: { label: string }) {
  const W = 360;
  const H = 236;
  const fast = preset("fast");
  const vacuumFast = preset("fast", { law: "none" });
  const fl = flight(fast);
  const top = equal(W, 130, { l: 14, r: 14, t: 10, b: 8 }, [-3, 165], -2);
  const states = trace(fast, 0.001, 400);
  const at = states[3]!.u;
  const S = (x: number, y: number): Pt => [top.sx(x), top.sy(y)];
  const k = 0.9;
  const bottom = plot(W, 100, { l: 60, r: 60, t: 6, b: 10 }, [0, 90], [0, 175]);
  const vacuum = Array.from({ length: 91 }, (_, a) => [a, vacuumRange(fast, a)] as const);
  const { curve, best } = rangeCurve(fast);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="block h-auto w-full">
      <line x1={f1(top.sx(-3))} x2={f1(top.sx(165))} y1={f1(top.sy(0))} y2={f1(top.sy(0))} stroke={C.border} strokeWidth={1.25} />
      <path d={top.line(path(vacuumFast))} fill="none" stroke={C.muted} strokeWidth={1.5} strokeDasharray={DASH_VACUUM} />
      <path d={top.line(path(fast))} fill="none" stroke={C.blue} strokeWidth={2.5} />
      {states.slice(0, -1).map(({ t, u }) => (
        <Ring key={t} p={top} at={[u[0]!, u[1]!]} color={C.blue} r={3} />
      ))}
      <Arrow from={S(at[0]!, at[1]!)} to={S(at[0]! + k * at[2]!, at[1]!)} color={C.orange} width={2} head={7} />
      <Arrow from={S(at[0]!, at[1]!)} to={S(at[0]!, at[1]! + k * at[3]!)} color={C.magenta} width={2} head={7} />
      <Arrow from={S(at[0]!, at[1]!)} to={S(at[0]! + k * at[2]!, at[1]! + k * at[3]!)} color={C.ink} width={2} head={7} />
      <Dot p={top} at={[at[0]!, at[1]!]} color={C.blue} />
      <Dot p={top} at={[fl.range, 0]} color={C.blue} />
      <g transform="translate(0 136)">
        <line x1={bottom.m.l - 6} x2={W - bottom.m.r + 6} y1={f1(bottom.sy(0))} y2={f1(bottom.sy(0))} stroke={C.border} strokeWidth={1.25} />
        <path d={bottom.line(vacuum)} fill="none" stroke={C.muted} strokeWidth={1.5} strokeDasharray={DASH_VACUUM} />
        <path d={bottom.line(curve)} fill="none" stroke={C.blue} strokeWidth={2.25} />
        <Dot p={bottom} at={[best.angle, best.range]} color={C.ink} />
      </g>
    </svg>
  );
}

export const PROJECTILE_FIGURES = {
  "projectile-strobe": Strobe,
  "projectile-velocity": Velocity,
  "projectile-parabola": Parabola,
  "projectile-angles": Angles,
  "projectile-linear": Linear,
  "projectile-steps": Steps,
  "projectile-ranges": Ranges,
} satisfies Record<string, (props: FigureProps) => ReactNode>;
