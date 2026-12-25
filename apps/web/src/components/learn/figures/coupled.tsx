import type { ReactNode } from "react";
import { Arrow, Axes, C, f1, Legend, plot, type Plot, type Pt, type FigureProps, Svg, Text, tick } from "./kit";
import { DRIVEN, energiesOf, envelopes, EXCHANGE, modeFrequencies, motion, startOf, steadyAt } from "./coupled-data";

/**
 * The coupled oscillators unit's figures (ADR-033). Colors keep one meaning in every figure of the unit, as in the
 * simulation: blue, mass 1 and everything about it; orange, mass 2; magenta, the coupling spring and its pull; ink,
 * the theory (envelopes, the modes and their energies); gray, the drive and guides. A dotted line marks a mode's
 * frequency.
 */

const TEXT = {
  en: {
    axes: { t: "t, s", w: "ω, rad/s" },
    setup: {
      label:
        "Two blocks on a floor between two walls: block 1, blue, on the left and block 2, orange, on the right. A zigzag spring labeled k joins the left wall to block 1, a magenta zigzag spring labeled k_c joins the two blocks, and another spring labeled k joins block 2 to the right wall. Dotted ticks under the floor mark where each block rests; arrows from them to the blocks, labeled x₁ and x₂, show each block moved toward the right wall, block 1 farther than block 2.",
      k: "k",
    },
    exchange: {
      label:
        "Two panels with time t across, from 0 to 32 s. Above, the displacement of mass 1 in blue: it starts at 1 m and swings quickly, about once every 3 s, inside a dashed ink envelope that shrinks to zero at about 15.7 s and grows back to 1 m by about 31.4 s. Below, the displacement of mass 2 in orange: it starts at rest at 0 and its envelope grows to 1 m at about 15.7 s, then shrinks back to zero by about 31.4 s.",
      x1: "x₁, m",
      x2: "x₂, m",
    },
    shapes: {
      label:
        "Two rows, each with two blocks between walls, joined by springs. In the first row, mode 1, arrows above both blocks point the same way and the blocks have moved the same distance toward the right wall, so the middle spring keeps its length. In the second row, mode 2, the arrows point toward each other: block 1 has moved right and block 2 left by the same distance, squeezing the middle spring, whose midpoint, marked with a dot, stays still.",
      mode1: "mode 1: ω₁ = ω₀",
      mode2: "mode 2: ω₂ = √(ω₀² + 2κ)",
      still: "still",
    },
    plane: {
      label:
        "A square plane with x₁ across and x₂ up, both from −1 to 1 m. Two dashed gray diagonals cross at the origin: the line x₂ = x₁, labeled mode 1, and the line x₂ = −x₁, labeled mode 2. A thick ink segment lies along the first diagonal from (−0.8, −0.8) to (0.8, 0.8), and another along the second from (−0.8, 0.8) to (0.8, −0.8), each with a dot at its start, (0.8, 0.8) and (0.8, −0.8).",
      x1: "x₁, m",
      x2: "x₂, m",
      mode1: "mode 1",
      mode2: "mode 2",
    },
    beats: {
      label:
        "Two panels with time t across, from 0 to 32 s. Above, the two parts of mass 1's motion: a solid ink curve, mode 1, swinging between ±0.5 m, and a dotted ink curve, mode 2, also between ±0.5 m but slightly faster. They start together, are opposite near 15.7 s and together again near 31.4 s. Below, their sum, the displacement of mass 1 in blue, inside a dashed ink envelope: up to 1 m where the parts are together, shrinking to zero near 15.7 s where they are opposite.",
      parts: "q, m",
      x1: "x₁, m",
      mode1: "mode 1 part, q₁",
      mode2: "mode 2 part, q₂",
      sum: "mass 1, x₁ = q₁ + q₂",
      envelope: "envelope",
    },
    energy: {
      label:
        "Energies per unit mass against time t from 0 to 32 s. A blue curve, the energy of mass 1 with its own spring, starts at 2 J/kg, falls to zero near 15.7 s and rises back near 31.4 s. An orange curve, the energy of mass 2, does the opposite. Two flat ink lines, solid at 1 J/kg for mode 1 and dashed at 1.21 J/kg for mode 2, stay level for the whole run, and a dotted gray line at 2.21 J/kg marks their sum, the total.",
      y: "energy, J/kg",
      mass1: "mass 1, E₁",
      mass2: "mass 2, E₂",
      mode1: "mode 1",
      mode2: "mode 2",
      total: "total",
    },
    response: {
      label:
        "The steady swings of the two masses against the drive's frequency ω from 0 to 5 rad/s. A blue curve, mass 1, rises from about 0.09 m to a peak of about 0.64 m at ω₁ = 2 rad/s, dips almost to zero at about 2.55 rad/s, rises to a second peak of about 0.43 m at ω₂ = 3 rad/s, and falls toward zero. An orange curve, mass 2, has peaks of about 0.62 and 0.42 m at the same two frequencies, marked by dotted lines, and stays near 0.19 m at the dip of mass 1.",
      y: "swing, m",
      mass1: "mass 1",
      mass2: "mass 2",
      dip: "√(ω₀² + κ)",
    },
    absorber: {
      label:
        "Two panels over two periods of the drive, with time t across. Above, forces per unit mass on mass 1: a gray curve, the drive, swinging between ±0.5 m/s², and a dashed magenta curve, the pull of the coupling spring, nearly its mirror image. Below, the displacements: a nearly flat blue curve, mass 1, within ±0.04 m, and an orange curve, mass 2, swinging between about ±0.19 m, at its highest when the drive is at its lowest.",
      force: "force, m/s²",
      x: "x, m",
      drive: "drive on mass 1",
      pull: "coupling spring's pull",
      mass1: "mass 1",
      mass2: "mass 2",
    },
  },
  es: {
    axes: { t: "t, s", w: "ω, rad/s" },
    setup: {
      label:
        "Dos bloques sobre un piso entre dos paredes: el bloque 1, azul, a la izquierda y el bloque 2, naranja, a la derecha. Un resorte en zigzag rotulado k une la pared izquierda con el bloque 1, un resorte magenta en zigzag rotulado k_c une los dos bloques, y otro resorte rotulado k une el bloque 2 con la pared derecha. Marcas punteadas bajo el piso señalan dónde reposa cada bloque; flechas desde ellas hasta los bloques, rotuladas x₁ y x₂, muestran cada bloque desplazado hacia la pared derecha, el bloque 1 más que el bloque 2.",
      k: "k",
    },
    exchange: {
      label:
        "Dos paneles con el tiempo t en horizontal, de 0 a 32 s. Arriba, el desplazamiento de la masa 1 en azul: empieza en 1 m y oscila rápido, una vez cada 3 s más o menos, dentro de una envolvente a trazos en tinta que se reduce a cero hacia los 15,7 s y vuelve a crecer hasta 1 m hacia los 31,4 s. Abajo, el desplazamiento de la masa 2 en naranja: empieza en reposo en 0 y su envolvente crece hasta 1 m hacia los 15,7 s, y luego vuelve a cero hacia los 31,4 s.",
      x1: "x₁, m",
      x2: "x₂, m",
    },
    shapes: {
      label:
        "Dos filas, cada una con dos bloques entre paredes, unidos por resortes. En la primera fila, el modo 1, flechas sobre los dos bloques apuntan hacia el mismo lado y los bloques se han movido la misma distancia hacia la pared derecha, así que el resorte del medio conserva su longitud. En la segunda fila, el modo 2, las flechas apuntan una hacia la otra: el bloque 1 se ha movido a la derecha y el bloque 2 a la izquierda la misma distancia, comprimiendo el resorte del medio, cuyo punto medio, marcado con un punto, se queda quieto.",
      mode1: "modo 1: ω₁ = ω₀",
      mode2: "modo 2: ω₂ = √(ω₀² + 2κ)",
      still: "quieto",
    },
    plane: {
      label:
        "Un plano cuadrado con x₁ en horizontal y x₂ en vertical, ambos de −1 a 1 m. Dos diagonales grises a trazos se cruzan en el origen: la recta x₂ = x₁, rotulada modo 1, y la recta x₂ = −x₁, rotulada modo 2. Un segmento grueso en tinta está sobre la primera diagonal de (−0,8; −0,8) a (0,8; 0,8), y otro sobre la segunda de (−0,8; 0,8) a (0,8; −0,8), cada uno con un punto en su inicio, (0,8; 0,8) y (0,8; −0,8).",
      x1: "x₁, m",
      x2: "x₂, m",
      mode1: "modo 1",
      mode2: "modo 2",
    },
    beats: {
      label:
        "Dos paneles con el tiempo t en horizontal, de 0 a 32 s. Arriba, las dos partes del movimiento de la masa 1: una curva continua en tinta, el modo 1, que oscila entre ±0,5 m, y una curva punteada en tinta, el modo 2, también entre ±0,5 m pero un poco más rápida. Empiezan juntas, están opuestas cerca de los 15,7 s y juntas otra vez cerca de los 31,4 s. Abajo, su suma, el desplazamiento de la masa 1 en azul, dentro de una envolvente a trazos en tinta: hasta 1 m donde las partes van juntas, y se reduce a cero cerca de los 15,7 s donde van opuestas.",
      parts: "q, m",
      x1: "x₁, m",
      mode1: "parte del modo 1, q₁",
      mode2: "parte del modo 2, q₂",
      sum: "masa 1, x₁ = q₁ + q₂",
      envelope: "envolvente",
    },
    energy: {
      label:
        "Energías por unidad de masa en función del tiempo t de 0 a 32 s. Una curva azul, la energía de la masa 1 con su propio resorte, empieza en 2 J/kg, baja a cero cerca de los 15,7 s y vuelve a subir cerca de los 31,4 s. Una curva naranja, la energía de la masa 2, hace lo contrario. Dos rectas horizontales en tinta, continua en 1 J/kg para el modo 1 y a trazos en 1,21 J/kg para el modo 2, se mantienen niveladas toda la simulación, y una recta gris punteada en 2,21 J/kg marca su suma, el total.",
      y: "energía, J/kg",
      mass1: "masa 1, E₁",
      mass2: "masa 2, E₂",
      mode1: "modo 1",
      mode2: "modo 2",
      total: "total",
    },
    response: {
      label:
        "Las oscilaciones estacionarias de las dos masas en función de la frecuencia ω del forzamiento, de 0 a 5 rad/s. Una curva azul, la masa 1, sube de unos 0,09 m a un pico de unos 0,64 m en ω₁ = 2 rad/s, baja casi a cero hacia 2,55 rad/s, sube a un segundo pico de unos 0,43 m en ω₂ = 3 rad/s y baja hacia cero. Una curva naranja, la masa 2, tiene picos de unos 0,62 y 0,42 m en las mismas dos frecuencias, marcadas con líneas punteadas, y se mantiene cerca de 0,19 m en la caída de la masa 1.",
      y: "oscilación, m",
      mass1: "masa 1",
      mass2: "masa 2",
      dip: "√(ω₀² + κ)",
    },
    absorber: {
      label:
        "Dos paneles durante dos periodos del forzamiento, con el tiempo t en horizontal. Arriba, fuerzas por unidad de masa sobre la masa 1: una curva gris, el forzamiento, que oscila entre ±0,5 m/s², y una curva magenta a trazos, la fuerza del resorte de acoplamiento, casi su imagen en el espejo. Abajo, los desplazamientos: una curva azul casi plana, la masa 1, dentro de ±0,04 m, y una curva naranja, la masa 2, que oscila entre unos ±0,19 m, en lo más alto cuando el forzamiento está en lo más bajo.",
      force: "fuerza, m/s²",
      x: "x, m",
      drive: "forzamiento sobre la masa 1",
      pull: "fuerza del resorte de acoplamiento",
      mass1: "masa 1",
      mass2: "masa 2",
    },
  },
} as const;

/** A dotted vertical guide at x = v across the plot. */
function VLine({ p, v, color = C.muted, dash = "2 3", width = 1.25 }: { p: Plot; v: number; color?: string; dash?: string; width?: number }) {
  return <line x1={f1(p.sx(v))} x2={f1(p.sx(v))} y1={p.m.t} y2={p.h - p.m.b} stroke={color} strokeWidth={width} strokeDasharray={dash} />;
}

/** A horizontal guide at y = v across the plot. */
function HLine({ p, v, color = C.ink, dash = "5 4", width = 1.25 }: { p: Plot; v: number; color?: string; dash?: string; width?: number }) {
  return <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(v))} y2={f1(p.sy(v))} stroke={color} strokeWidth={width} strokeDasharray={dash} />;
}

const samples = (a: number, b: number, n: number, fn: (x: number) => number): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const x = a + ((b - a) * i) / n;
    return [x, fn(x)] as const;
  });

// --- The masses and springs -------------------------------------------------------------------------------

/** A zigzag spring from x = a to x = b at height y, with straight ends. */
function spring(a: number, b: number, y: number, coils = 7, amp = 6): string {
  const lead = Math.min(6, (b - a) * 0.12);
  const run = b - a - 2 * lead;
  const pts: Pt[] = [
    [a, y],
    [a + lead, y],
  ];
  for (let i = 0; i < 2 * coils; i++) pts.push([a + lead + (run * (i + 0.5)) / (2 * coils), y + (i % 2 ? amp : -amp)]);
  pts.push([b - lead, y], [b, y]);
  return pts.map(([x, yy], i) => `${i ? "L" : "M"}${f1(x)} ${f1(yy)}`).join("");
}

/** A wall: a vertical line with hatches on its outer side. */
function Wall({ x, top, bottom, side }: { x: number; top: number; bottom: number; side: -1 | 1 }) {
  const hatches = [];
  for (let y = top + 4; y <= bottom; y += 9) hatches.push(<line key={y} x1={f1(x)} x2={f1(x + side * 7)} y1={f1(y)} y2={f1(y - 7)} />);
  return (
    <g stroke={C.muted} strokeWidth={1.25}>
      <line x1={f1(x)} x2={f1(x)} y1={top} y2={bottom} strokeWidth={1.75} />
      {hatches}
    </g>
  );
}

/** A block centered at x, resting on the floor at `floor`, with its number inside. */
function Block({ x, floor, w, h, color, n }: { x: number; floor: number; w: number; h: number; color: string; n: string }) {
  return (
    <g>
      <rect x={f1(x - w / 2)} y={f1(floor - h)} width={w} height={h} rx={3} fill={color} />
      <text x={f1(x)} y={f1(floor - h / 2)} textAnchor="middle" dominantBaseline="central" fontSize={14} fontWeight="bold" fill="var(--surface)">
        {n}
      </text>
    </g>
  );
}

/** Two blocks between walls joined by three springs: the picture of the system, with the blocks at x1 and x2. */
function Strip({ left, right, floor, x1, x2, w = 44, h = 34, coils = 7 }: { left: number; right: number; floor: number; x1: number; x2: number; w?: number; h?: number; coils?: number }) {
  const y = floor - h / 2;
  return (
    <g>
      <line x1={left} x2={right} y1={floor} y2={floor} stroke={C.muted} strokeWidth={1.25} />
      <Wall x={left} top={floor - h - 18} bottom={floor} side={-1} />
      <Wall x={right} top={floor - h - 18} bottom={floor} side={1} />
      <path d={spring(left, x1 - w / 2, y, coils)} fill="none" stroke={C.ink} strokeWidth={1.25} />
      <path d={spring(x1 + w / 2, x2 - w / 2, y, coils)} fill="none" stroke={C.magenta} strokeWidth={1.75} />
      <path d={spring(x2 + w / 2, right, y, coils)} fill="none" stroke={C.ink} strokeWidth={1.25} />
      <Block x={x1} floor={floor} w={w} h={h} color={C.blue} n="1" />
      <Block x={x2} floor={floor} w={w} h={h} color={C.orange} n="2" />
    </g>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 1

function Setup({ locale }: FigureProps) {
  const tx = TEXT[locale].setup;
  const [rest1, rest2] = [118, 238];
  const [x1, x2] = [rest1 + 30, rest2 + 14];
  const floor = 96;
  const y = floor - 17;
  return (
    <Svg w={360} h={150} label={tx.label}>
      <Strip left={16} right={344} floor={floor} x1={x1} x2={x2} />
      <Text x={(16 + x1 - 22) / 2} y={y - 14} anchor="middle" size={13} italic>
        {tx.k}
      </Text>
      <Text x={(x1 + x2) / 2} y={y - 14} anchor="middle" size={13} italic color={C.magenta}>
        k<tspan fontSize={10} dy={3}>c</tspan>
      </Text>
      <Text x={(x2 + 22 + 344) / 2} y={y - 14} anchor="middle" size={13} italic>
        {tx.k}
      </Text>
      {[
        [rest1, x1, "x₁"],
        [rest2, x2, "x₂"],
      ].map(([r, x, name]) => (
        <g key={name as string}>
          <line x1={f1(r as number)} x2={f1(r as number)} y1={floor + 2} y2={floor + 26} stroke={C.muted} strokeWidth={1.25} strokeDasharray="2 3" />
          <Arrow from={[r as number, floor + 18]} to={[x as number, floor + 18]} color={C.ink} width={1.5} head={6} />
          <Text x={((r as number) + (x as number)) / 2} y={floor + 40} anchor="middle" size={13.5} italic>
            {name as string}
          </Text>
        </g>
      ))}
    </Svg>
  );
}

function Exchange({ locale }: FigureProps) {
  const tx = TEXT[locale].exchange;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const start = startOf("exchange");
  const run = motion(EXCHANGE, start, 32);
  const env = envelopes(EXCHANGE, start);
  const top = plot(360, 118, { l: 36, r: 12, t: 22, b: 8 }, [0, 32], [-1.15, 1.15]);
  const bottom = plot(360, 140, { l: 36, r: 12, t: 22, b: 30 }, [0, 32], [-1.15, 1.15]);
  const ts = samples(0, 32, 320, (t) => t);
  const panel = (p: Plot, k: 0 | 1, color: string, label: string, last: boolean) => (
    <>
      <Axes p={p} xs={[0, 8, 16, 24, 32]} ys={[-1, 0, 1]} {...(last ? { xLabel: ax.t } : {})} yLabel={label} fmtX={last ? fmt : () => ""} fmtY={fmt} />
      <path d={p.line(ts.map(([t]) => [t, env(t)[k]] as const))} fill="none" stroke={C.ink} strokeWidth={1.25} strokeDasharray="5 4" />
      <path d={p.line(ts.map(([t]) => [t, -env(t)[k]] as const))} fill="none" stroke={C.ink} strokeWidth={1.25} strokeDasharray="5 4" />
      <path d={p.line(run.map((s) => [s.t, k === 0 ? s.x1 : s.x2] as const))} fill="none" stroke={color} strokeWidth={1.5} />
    </>
  );
  return (
    <Svg w={360} h={258} label={tx.label}>
      <g>{panel(top, 0, C.blue, tx.x1, false)}</g>
      <g transform="translate(0 118)">{panel(bottom, 1, C.orange, tx.x2, true)}</g>
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 2

function ModeShapes({ locale }: FigureProps) {
  const tx = TEXT[locale].shapes;
  const [rest1, rest2] = [78, 172];
  const d = 14;
  const row = (oy: number, title: string, x1: number, x2: number, still: boolean) => {
    const floor = oy + 86;
    const ya = oy + 38;
    return (
      <g>
        <Text x={8} y={oy + 16} size={13}>
          {title}
        </Text>
        <g stroke={C.muted} strokeWidth={1} strokeDasharray="2 3" fill="none">
          <rect x={rest1 - 15} y={floor - 28} width={30} height={28} rx={3} />
          <rect x={rest2 - 15} y={floor - 28} width={30} height={28} rx={3} />
        </g>
        <Strip left={10} right={240} floor={floor} x1={x1} x2={x2} w={30} h={28} coils={5} />
        <Arrow from={[rest1, ya]} to={[x1, ya]} color={C.ink} width={1.5} head={6} />
        <Arrow from={[rest2, ya]} to={[x2, ya]} color={C.ink} width={1.5} head={6} />
        {still && (
          <>
            <circle cx={f1((rest1 + rest2) / 2)} cy={f1(floor - 14)} r={3.5} fill={C.ink} stroke="var(--surface)" strokeWidth={1.5} />
            <Text x={(rest1 + rest2) / 2} y={ya + 4} anchor="middle" size={12}>
              {tx.still}
            </Text>
          </>
        )}
      </g>
    );
  };
  return (
    <Svg w={250} h={204} label={tx.label} className="mx-auto max-w-xs">
      {row(0, tx.mode1, rest1 + d, rest2 + d, false)}
      {row(104, tx.mode2, rest1 + d, rest2 - d, true)}
    </Svg>
  );
}

function ModePlane({ locale }: FigureProps) {
  const tx = TEXT[locale].plane;
  const fmt = tick(locale);
  const m = { l: 34, r: 14, t: 22, b: 30 };
  const side = 248;
  const p = plot(m.l + side + m.r, m.t + side + m.b, m, [-1.1, 1.1], [-1.1, 1.1]);
  const a = 0.8;
  return (
    <Svg w={p.w} h={p.h} label={tx.label} className="mx-auto max-w-xs">
      <Axes p={p} xs={[-1, -0.5, 0, 0.5, 1]} ys={[-1, -0.5, 0, 0.5, 1]} xLabel={tx.x1} yLabel={tx.x2} fmtX={fmt} fmtY={fmt} />
      <path d={p.line([[-1.1, -1.1], [1.1, 1.1]])} stroke={C.muted} strokeWidth={1.25} strokeDasharray="5 4" fill="none" />
      <path d={p.line([[-1.1, 1.1], [1.1, -1.1]])} stroke={C.muted} strokeWidth={1.25} strokeDasharray="5 4" fill="none" />
      <path d={p.line([[-a, -a], [a, a]])} stroke={C.ink} strokeWidth={4} strokeLinecap="round" fill="none" />
      <path d={p.line([[-a, a], [a, -a]])} stroke={C.ink} strokeWidth={4} strokeLinecap="round" fill="none" />
      <circle cx={f1(p.sx(a))} cy={f1(p.sy(a))} r={5} fill={C.ink} stroke="var(--surface)" strokeWidth={1.5} />
      <circle cx={f1(p.sx(a))} cy={f1(p.sy(-a))} r={5} fill={C.ink} stroke="var(--surface)" strokeWidth={1.5} />
      <Text x={p.sx(0.62)} y={p.sy(0.9)} anchor="end" size={13}>
        {tx.mode1}
      </Text>
      <Text x={p.sx(0.62)} y={p.sy(-0.9)} anchor="end" baseline="hanging" size={13}>
        {tx.mode2}
      </Text>
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 3

function Beats({ locale }: FigureProps) {
  const tx = TEXT[locale].beats;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const start = startOf("exchange");
  const run = motion(EXCHANGE, start, 32);
  const env = envelopes(EXCHANGE, start);
  const top = plot(360, 118, { l: 36, r: 12, t: 22, b: 8 }, [0, 32], [-0.6, 0.6]);
  const bottom = plot(360, 140, { l: 36, r: 12, t: 22, b: 30 }, [0, 32], [-1.15, 1.15]);
  const ts = samples(0, 32, 320, (t) => t);
  return (
    <div>
      <Svg w={360} h={258} label={tx.label}>
        <g>
          <Axes p={top} xs={[0, 8, 16, 24, 32]} ys={[-0.5, 0, 0.5]} yLabel={tx.parts} fmtX={() => ""} fmtY={fmt} />
          <path d={top.line(run.map((s) => [s.t, (s.x1 + s.x2) / 2] as const))} fill="none" stroke={C.ink} strokeWidth={1.25} />
          <path d={top.line(run.map((s) => [s.t, (s.x1 - s.x2) / 2] as const))} fill="none" stroke={C.ink} strokeWidth={1.75} strokeDasharray="1.5 2.5" />
        </g>
        <g transform="translate(0 118)">
          <Axes p={bottom} xs={[0, 8, 16, 24, 32]} ys={[-1, 0, 1]} xLabel={ax.t} yLabel={tx.x1} fmtX={fmt} fmtY={fmt} />
          <path d={bottom.line(ts.map(([t]) => [t, env(t)[0]] as const))} fill="none" stroke={C.ink} strokeWidth={1.25} strokeDasharray="5 4" />
          <path d={bottom.line(ts.map(([t]) => [t, -env(t)[0]] as const))} fill="none" stroke={C.ink} strokeWidth={1.25} strokeDasharray="5 4" />
          <path d={bottom.line(run.map((s) => [s.t, s.x1] as const))} fill="none" stroke={C.blue} strokeWidth={1.5} />
        </g>
      </Svg>
      <Legend
        items={[
          { label: tx.mode1, color: C.ink },
          { label: tx.mode2, color: C.ink, dash: "1.5 2.5" },
          { label: tx.sum, color: C.blue },
          { label: tx.envelope, color: C.ink, dash: "5 4" },
        ]}
      />
    </div>
  );
}

function ModeEnergy({ locale }: FigureProps) {
  const tx = TEXT[locale].energy;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const run = motion(EXCHANGE, startOf("exchange"), 32).map((s) => ({ t: s.t, ...energiesOf(EXCHANGE, s) }));
  const total = run[0]!.mode1 + run[0]!.mode2;
  const p = plot(360, 220, { l: 36, r: 12, t: 22, b: 30 }, [0, 32], [0, 2.5]);
  return (
    <div>
      <Svg w={360} h={220} label={tx.label}>
        <Axes p={p} xs={[0, 8, 16, 24, 32]} ys={[0, 0.5, 1, 1.5, 2]} xLabel={ax.t} yLabel={tx.y} fmtX={fmt} fmtY={fmt} />
        <HLine p={p} v={total} color={C.muted} dash="2 3" width={1.5} />
        <path d={p.line(run.map((s) => [s.t, s.mass1] as const))} fill="none" stroke={C.blue} strokeWidth={1.75} />
        <path d={p.line(run.map((s) => [s.t, s.mass2] as const))} fill="none" stroke={C.orange} strokeWidth={1.75} />
        <path d={p.line(run.map((s) => [s.t, s.mode1] as const))} fill="none" stroke={C.ink} strokeWidth={2} />
        <path d={p.line(run.map((s) => [s.t, s.mode2] as const))} fill="none" stroke={C.ink} strokeWidth={2} strokeDasharray="6 4" />
      </Svg>
      <Legend
        items={[
          { label: tx.mass1, color: C.blue },
          { label: tx.mass2, color: C.orange },
          { label: tx.mode1, color: C.ink },
          { label: tx.mode2, color: C.ink, dash: "6 4" },
          { label: tx.total, color: C.muted, dash: "2 3" },
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 4

function Response({ locale }: FigureProps) {
  const tx = TEXT[locale].response;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  // A taller bottom margin: the antiresonance is named under the axis, below its tick labels, where no curve runs.
  const p = plot(360, 238, { l: 38, r: 12, t: 24, b: 48 }, [0, 5], [0, 0.75]);
  const [w1, w2] = modeFrequencies(DRIVEN);
  const wa = Math.sqrt(DRIVEN.omega0 ** 2 + DRIVEN.kappa);
  const ws = samples(0.02, 5, 500, (w) => w);
  const swing = ws.map(([w]) => steadyAt(DRIVEN, w));
  const dip = steadyAt(DRIVEN, wa)[0].amplitude;
  return (
    <div>
      <Svg w={360} h={238} label={tx.label}>
        <Axes p={p} xs={[0, 1, 2, 3, 4, 5]} ys={[0, 0.25, 0.5, 0.75]} xLabel={ax.w} yLabel={tx.y} fmtX={fmt} fmtY={fmt} />
        <VLine p={p} v={w1} />
        <VLine p={p} v={w2} />
        <Text x={p.sx(w1)} y={p.m.t - 6} anchor="middle" size={12.5}>
          ω₁
        </Text>
        <Text x={p.sx(w2)} y={p.m.t - 6} anchor="middle" size={12.5}>
          ω₂
        </Text>
        <path d={p.line(ws.map(([w], i) => [w, swing[i]![1].amplitude] as const))} fill="none" stroke={C.orange} strokeWidth={2.25} />
        <path d={p.line(ws.map(([w], i) => [w, swing[i]![0].amplitude] as const))} fill="none" stroke={C.blue} strokeWidth={2.25} />
        <line x1={f1(p.sx(wa))} x2={f1(p.sx(wa))} y1={f1(p.sy(dip))} y2={f1(p.h - p.m.b + 22)} stroke={C.ink} strokeWidth={1} strokeDasharray="2 2" />
        <circle cx={f1(p.sx(wa))} cy={f1(p.sy(dip))} r={3.5} fill={C.ink} stroke="var(--surface)" strokeWidth={1.5} />
        <Text x={p.sx(wa)} y={p.h - p.m.b + 36} anchor="middle" size={12.5}>
          {tx.dip}
        </Text>
      </Svg>
      <Legend
        items={[
          { label: tx.mass1, color: C.blue },
          { label: tx.mass2, color: C.orange },
        ]}
      />
    </div>
  );
}

function Absorber({ locale }: FigureProps) {
  const tx = TEXT[locale].absorber;
  const ax = TEXT[locale].axes;
  const fmt = tick(locale);
  const w = Math.sqrt(DRIVEN.omega0 ** 2 + DRIVEN.kappa);
  const [s1, s2] = steadyAt(DRIVEN, w);
  const T = (2 * Math.PI) / w;
  const x1 = (t: number) => s1.amplitude * Math.cos(w * t - s1.phase);
  const x2 = (t: number) => s2.amplitude * Math.cos(w * t - s2.phase);
  const top = plot(360, 118, { l: 40, r: 12, t: 22, b: 8 }, [0, 2 * T], [-0.6, 0.6]);
  const bottom = plot(360, 140, { l: 40, r: 12, t: 22, b: 30 }, [0, 2 * T], [-0.25, 0.25]);
  const xs = [0, 1, 2, 3, 4];
  return (
    <div>
      <Svg w={360} h={258} label={tx.label}>
        <g>
          <Axes p={top} xs={xs} ys={[-0.5, 0, 0.5]} yLabel={tx.force} fmtX={() => ""} fmtY={fmt} />
          <path d={top.line(samples(0, 2 * T, 240, (t) => DRIVEN.force * Math.cos(w * t)))} fill="none" stroke={C.muted} strokeWidth={2.25} />
          <path d={top.line(samples(0, 2 * T, 240, (t) => DRIVEN.kappa * (x2(t) - x1(t))))} fill="none" stroke={C.magenta} strokeWidth={2.25} strokeDasharray="6 4" />
        </g>
        <g transform="translate(0 118)">
          <Axes p={bottom} xs={xs} ys={[-0.2, 0, 0.2]} xLabel={ax.t} yLabel={tx.x} fmtX={fmt} fmtY={fmt} />
          <path d={bottom.line(samples(0, 2 * T, 240, x2))} fill="none" stroke={C.orange} strokeWidth={2.5} />
          <path d={bottom.line(samples(0, 2 * T, 240, x1))} fill="none" stroke={C.blue} strokeWidth={2.5} />
        </g>
      </Svg>
      <Legend
        items={[
          { label: tx.drive, color: C.muted },
          { label: tx.pull, color: C.magenta, dash: "6 4" },
          { label: tx.mass1, color: C.blue },
          { label: tx.mass2, color: C.orange },
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Cover

/** The unit's cover: the two masses on their springs above the exchange, mass 1's swing passing to mass 2 and back. */
export function CoupledCoverDrawing({ label }: { label: string }) {
  const W = 360;
  const H = 230;
  const start = startOf("exchange");
  const run = motion(EXCHANGE, start, 32, 0.04);
  const env = envelopes(EXCHANGE, start);
  const top = plot(W, 140, { l: 10, r: 10, t: 74, b: 4 }, [0, 32], [-1.1, 1.1]);
  const bottom = plot(W, 90, { l: 10, r: 10, t: 4, b: 10 }, [0, 32], [-1.1, 1.1]);
  const ts = samples(0, 32, 200, (t) => t);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="block h-auto w-full">
      <Strip left={70} right={290} floor={52} x1={150} x2={214} w={36} h={30} coils={6} />
      {[0, 1].map((k) => {
        const p = k === 0 ? top : bottom;
        return (
          <g key={k} transform={k === 0 ? undefined : "translate(0 140)"}>
            <line x1={p.m.l} x2={W - p.m.r} y1={f1(p.sy(0))} y2={f1(p.sy(0))} stroke={C.border} strokeWidth={1.25} />
            <path d={p.line(ts.map(([t]) => [t, env(t)[k]!] as const))} fill="none" stroke={C.ink} strokeWidth={1.25} strokeDasharray="5 4" />
            <path d={p.line(ts.map(([t]) => [t, -env(t)[k]!] as const))} fill="none" stroke={C.ink} strokeWidth={1.25} strokeDasharray="5 4" />
            <path d={p.line(run.map((s) => [s.t, k === 0 ? s.x1 : s.x2] as const))} fill="none" stroke={k === 0 ? C.blue : C.orange} strokeWidth={1.75} />
          </g>
        );
      })}
    </svg>
  );
}

export const COUPLED_FIGURES = {
  "coupled-setup": Setup,
  "coupled-exchange": Exchange,
  "coupled-mode-shapes": ModeShapes,
  "coupled-mode-plane": ModePlane,
  "coupled-beats": Beats,
  "coupled-mode-energy": ModeEnergy,
  "coupled-response": Response,
  "coupled-absorber": Absorber,
} satisfies Record<string, (props: FigureProps) => ReactNode>;
