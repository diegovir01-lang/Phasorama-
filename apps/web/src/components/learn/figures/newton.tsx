import type { ReactNode } from "react";
import type { Locale } from "@/lib/learn/model";
import { Arrow, Axes, C, f1, Legend, plot, type FigureProps, type Plot, Svg, Text, tick } from "./kit";
import {
  acceleration,
  COAST,
  forces,
  FRICTION_PUSHES,
  frictionFor,
  HOLD,
  MASS_FORCE,
  MASSES,
  NUDGE,
  PERCH,
  RELEASE,
  ROUGH,
  scene,
  SLIDE,
  state,
  velocity,
  type Pt,
} from "./newton-data";

/**
 * The Newton's laws unit's figures (ADR-051). Colors keep one meaning in every figure of the unit, as in the
 * simulation: blue, the net force and what it does (the acceleration, the velocity); orange, the push; magenta, the
 * friction; ink, the weight and the normal force, and the run with no force along the floor; gray, the parts of the
 * weight and the guides.
 */

const num = (v: number, digits: number, locale: Locale) => {
  const s = v.toFixed(digits);
  const signed = s.startsWith("-") ? `−${s.slice(1)}` : s;
  return locale === "es" ? signed.replace(".", ",") : signed;
};

const TEXT = {
  en: {
    inertia: {
      label: (coast: string, nudge: string, stop: string) =>
        `The velocity of the 2 kg block against time over 6 s, in three runs. Without friction, a black line, it keeps its ${coast} m/s. Pushed with 8 N for the first second, an orange line, it rises to ${nudge} m/s at 1 s, marked with a dot, and stays there. On a floor with friction, a magenta line, it falls from 3 m/s to zero at ${stop} s, marked with a dot, and stays at rest.`,
      axes: { t: "t, s", v: "v, m/s" },
      coast: "no friction",
      nudge: "pushed for 1 s",
      rough: (t: string) => `friction: stops at ${t} s`,
    },
    mass: {
      label: (rows: readonly [string, string][]) =>
        `The acceleration against the net force, from 0 to 12 N, for masses of 1, 2 and 4 kg: three blue straight lines through zero, the steepest for the lightest mass. A dashed line at 10 N meets them at dots: ${rows.map(([m, a]) => `${a} m/s² for ${m} kg`).join(", ")}.`,
      axes: { F: "ΣF, N", a: "a, m/s²" },
      mass: (m: string) => `${m} kg`,
    },
    pairs: {
      label: (n: string) =>
        `An exploded view of a 5 kg block resting on a floor, with the Earth below. On the block, two solid black arrows: the floor's push N up and the Earth's pull mg down, ${n} N each. Their partners, two dashed black arrows of the same length: the block's push on the floor, down, and the block's pull on the Earth, up. Each pair joins the same two bodies; N and mg both act on the block, so they are not a pair.`,
      block: "block",
      floor: "floor",
      earth: "Earth",
      normal: "floor on block",
      normalPartner: "block on floor",
      weight: "Earth on block",
      weightPartner: "block on Earth",
      onBlock: "on the block",
      onOther: "its partner, on the floor or the Earth",
    },
    slope: {
      label: (weight: string, along: string, normal: string, friction: string) =>
        `A 2 kg block resting on a slope of 20°. From its center the weight, mg = ${weight} N, points straight down, and dashed gray arrows split it into mg sin θ = ${along} N down the slope and mg cos θ = ${normal} N into it. The slope pushes the block with N = ${normal} N, perpendicular to its surface, in black, and friction holds it with f = ${friction} N up the slope, in magenta.`,
      along: "mg sin θ",
      across: "mg cos θ",
    },
    friction: {
      label: (max: string, kinetic: string, held: string, slid: string) =>
        `The friction on the 5 kg block at rest against the push on it, from 0 to 30 N, with μₛ = 0.4 and μₖ = 0.3. A magenta line rises at 45°, the friction as large as the push, up to μₛN = ${max} N; there it drops, along a dashed gray line, to the kinetic friction μₖN = ${kinetic} N and stays flat for any harder push. Dots mark a push of ${held} N, which friction matches and holds, and one of ${slid} N, which slides the block against ${kinetic} N.`,
      axes: { F: "push F, N", f: "friction |f|, N" },
      static: "static: |f| = F",
      kinetic: (f: string) => `kinetic: μₖN = ${f} N`,
      max: (f: string) => `μₛN = ${f} N`,
      held: "held",
      slides: "slides",
    },
  },
  es: {
    inertia: {
      label: (coast: string, nudge: string, stop: string) =>
        `La velocidad del bloque de 2 kg contra el tiempo durante 6 s, en tres corridas. Sin rozamiento, una línea negra, conserva sus ${coast} m/s. Empujado con 8 N durante el primer segundo, una línea naranja, sube hasta ${nudge} m/s en 1 s, marcado con un punto, y se queda ahí. Sobre un piso con rozamiento, una línea magenta, baja de 3 m/s a cero a los ${stop} s, marcado con un punto, y se queda en reposo.`,
      axes: { t: "t, s", v: "v, m/s" },
      coast: "sin rozamiento",
      nudge: "empujado 1 s",
      rough: (t: string) => `rozamiento: se detiene a los ${t} s`,
    },
    mass: {
      label: (rows: readonly [string, string][]) =>
        `La aceleración contra la fuerza neta, de 0 a 12 N, para masas de 1, 2 y 4 kg: tres rectas azules que pasan por cero, la más empinada para la masa más ligera. Una línea discontinua en 10 N las corta en puntos: ${rows.map(([m, a]) => `${a} m/s² para ${m} kg`).join(", ")}.`,
      axes: { F: "ΣF, N", a: "a, m/s²" },
      mass: (m: string) => `${m} kg`,
    },
    pairs: {
      label: (n: string) =>
        `Una vista separada de un bloque de 5 kg apoyado en un piso, con la Tierra debajo. Sobre el bloque, dos flechas negras continuas: el empuje del piso N hacia arriba y el tirón de la Tierra mg hacia abajo, de ${n} N cada una. Sus parejas, dos flechas negras discontinuas del mismo largo: el empuje del bloque sobre el piso, hacia abajo, y el tirón del bloque sobre la Tierra, hacia arriba. Cada par une a los mismos dos cuerpos; N y mg actúan las dos sobre el bloque, así que no son un par.`,
      block: "bloque",
      floor: "piso",
      earth: "Tierra",
      normal: "piso sobre bloque",
      normalPartner: "bloque sobre piso",
      weight: "Tierra sobre bloque",
      weightPartner: "bloque sobre Tierra",
      onBlock: "sobre el bloque",
      onOther: "su pareja, sobre el piso o la Tierra",
    },
    slope: {
      label: (weight: string, along: string, normal: string, friction: string) =>
        `Un bloque de 2 kg en reposo sobre una pendiente de 20°. Desde su centro el peso, mg = ${weight} N, apunta hacia abajo, y unas flechas grises discontinuas lo descomponen en mg sen θ = ${along} N pendiente abajo y mg cos θ = ${normal} N contra ella. La pendiente empuja al bloque con N = ${normal} N, perpendicular a su superficie, en negro, y el rozamiento lo sujeta con f = ${friction} N pendiente arriba, en magenta.`,
      along: "mg sen θ",
      across: "mg cos θ",
    },
    friction: {
      label: (max: string, kinetic: string, held: string, slid: string) =>
        `El rozamiento sobre el bloque de 5 kg en reposo contra el empujón que recibe, de 0 a 30 N, con μₛ = 0,4 y μₖ = 0,3. Una línea magenta sube a 45°, el rozamiento tan grande como el empujón, hasta μₛN = ${max} N; ahí cae, por una línea gris discontinua, al rozamiento cinético μₖN = ${kinetic} N y se queda plana para cualquier empujón mayor. Unos puntos marcan un empujón de ${held} N, que el rozamiento iguala y sujeta, y uno de ${slid} N, que hace deslizar al bloque contra ${kinetic} N.`,
      axes: { F: "empujón F, N", f: "rozamiento |f|, N" },
      static: "estático: |f| = F",
      kinetic: (f: string) => `cinético: μₖN = ${f} N`,
      max: (f: string) => `μₛN = ${f} N`,
      held: "sujeto",
      slides: "desliza",
    },
  },
} as const;

/** A filled dot. */
function Dot({ p, at, color, r = 4 }: { p: Plot; at: Pt; color: string; r?: number }) {
  return <circle cx={f1(p.sx(at[0]))} cy={f1(p.sy(at[1]))} r={r} fill={color} stroke="var(--surface)" strokeWidth={1.5} />;
}

const add = (a: Pt, b: Pt, k = 1): Pt => [a[0] + k * b[0], a[1] + k * b[1]];

// ---------------------------------------------------------------------------------------------------------
// Lesson 1

function Inertia({ locale }: FigureProps) {
  const tx = TEXT[locale].inertia;
  const fmt = tick(locale);
  const T = 6;
  const p = plot(360, 220, { l: 34, r: 14, t: 24, b: 30 }, [0, T], [0, 5]);
  const stop = scene(ROUGH).stops[0]!;
  const coastV = state(COAST, T)[1];
  const nudgeV = state(NUDGE, NUDGE.push)[1];
  return (
    <Svg w={360} h={220} label={tx.label(num(coastV, 0, locale), num(nudgeV, 0, locale), num(stop.time, 2, locale))}>
      <Axes p={p} xs={[0, 1, 2, 3, 4, 5, 6]} ys={[0, 1, 2, 3, 4, 5]} xLabel={tx.axes.t} yLabel={tx.axes.v} fmtX={fmt} fmtY={fmt} />
      <path d={p.line(velocity(COAST, T))} fill="none" stroke={C.ink} strokeWidth={2.25} />
      <path d={p.line(velocity(NUDGE, T))} fill="none" stroke={C.orange} strokeWidth={2.5} />
      <path d={p.line(velocity(ROUGH, T))} fill="none" stroke={C.magenta} strokeWidth={2.5} />
      <Dot p={p} at={[NUDGE.push, nudgeV]} color={C.orange} />
      <Dot p={p} at={[stop.time, 0]} color={C.magenta} />
      <Text x={p.sx(T - 0.1)} y={p.sy(coastV) - 9} anchor="end" size={12.5}>
        {tx.coast}
      </Text>
      <Text x={p.sx(T - 0.1)} y={p.sy(nudgeV) - 9} anchor="end" size={12.5}>
        {tx.nudge}
      </Text>
      <Text x={p.sx(stop.time + 0.2)} y={p.sy(0) - 10} size={12.5}>
        {tx.rough(num(stop.time, 2, locale))}
      </Text>
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 2

function Mass({ locale }: FigureProps) {
  const tx = TEXT[locale].mass;
  const fmt = tick(locale);
  const Fmax = 12;
  const p = plot(360, 230, { l: 34, r: 44, t: 24, b: 30 }, [0, Fmax], [0, 12]);
  const rows = MASSES.map((m) => ({ m, a: acceleration(m, MASS_FORCE), end: acceleration(m, Fmax) }));
  return (
    <Svg w={360} h={230} label={tx.label(rows.map(({ m, a }) => [num(m, 0, locale), num(a, a % 1 ? 1 : 0, locale)] as [string, string]))}>
      <Axes p={p} xs={[0, 2, 4, 6, 8, 10, 12]} ys={[0, 2, 4, 6, 8, 10, 12]} xLabel={tx.axes.F} yLabel={tx.axes.a} fmtX={fmt} fmtY={fmt} />
      <line x1={f1(p.sx(MASS_FORCE))} x2={f1(p.sx(MASS_FORCE))} y1={f1(p.sy(0))} y2={f1(p.sy(12))} stroke={C.muted} strokeWidth={1.25} strokeDasharray="4 3" />
      {rows.map(({ m, end }) => (
        <g key={m}>
          <path d={p.line([[0, 0], [Fmax, end]])} fill="none" stroke={C.blue} strokeWidth={2.25} />
          <Text x={p.sx(Fmax) + 5} y={p.sy(end)} baseline="middle" size={12.5}>
            {tx.mass(num(m, 0, locale))}
          </Text>
        </g>
      ))}
      {rows.map(({ m, a }) => (
        <g key={m}>
          <Dot p={p} at={[MASS_FORCE, a]} color={C.ink} />
          <Text x={p.sx(MASS_FORCE) - 7} y={p.sy(a) - 8} anchor="end" size={12.5}>
            {num(a, a % 1 ? 1 : 0, locale)}
          </Text>
        </g>
      ))}
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 3

function Pairs({ locale }: FigureProps) {
  const tx = TEXT[locale].pairs;
  const W = 360;
  const H = 300;
  const { weight } = forces(HOLD);
  const L = 56;
  const xN = 164;
  const xW = 196;
  const block = { x: 148, y: 46, s: 64 };
  const floor = { top: 150, bottom: 176 };
  const earthTop = 240;
  const R = 300;
  const label = (x: number, y: number, name: string, note: string, anchor: "start" | "end") => (
    <g>
      <Text x={x} y={y} anchor={anchor} size={13.5} italic>
        {name}
      </Text>
      <Text x={x} y={y + 15} anchor={anchor} size={11.5} color={C.muted}>
        {note}
      </Text>
    </g>
  );
  return (
    <div>
      <Svg w={W} h={H} label={tx.label(num(weight, 1, locale))}>
        <path d={`M${f1(W / 2 - Math.sqrt(R * R - (R - (H - earthTop)) ** 2))} ${H}A${R} ${R} 0 0 1 ${f1(W / 2 + Math.sqrt(R * R - (R - (H - earthTop)) ** 2))} ${H}Z`} fill={C.muted} opacity={0.14} />
        <path d={`M${f1(W / 2 - Math.sqrt(R * R - (R - (H - earthTop)) ** 2))} ${H}A${R} ${R} 0 0 1 ${f1(W / 2 + Math.sqrt(R * R - (R - (H - earthTop)) ** 2))} ${H}`} fill="none" stroke={C.muted} strokeWidth={1.25} />
        <rect x={24} y={floor.top} width={W - 48} height={floor.bottom - floor.top} rx={3} fill={C.border} />
        <rect x={block.x} y={block.y} width={block.s} height={block.s} rx={3} fill={C.blue} fillOpacity={0.16} stroke={C.blue} strokeWidth={1.5} />
        <Text x={W / 2} y={block.y - 10} anchor="middle" size={12.5} color={C.muted}>
          {tx.block}
        </Text>
        <Text x={34} y={(floor.top + floor.bottom) / 2} baseline="middle" size={12.5} color={C.muted}>
          {tx.floor}
        </Text>
        <Text x={34} y={H - 12} size={12.5} color={C.muted}>
          {tx.earth}
        </Text>
        <Arrow from={[xN, block.y + block.s]} to={[xN, block.y + block.s - L]} color={C.ink} />
        <Arrow from={[xW, block.y + block.s / 2]} to={[xW, block.y + block.s / 2 + L]} color={C.ink} />
        <Arrow from={[xN, floor.top]} to={[xN, floor.top + L]} color={C.ink} dashed />
        <Arrow from={[xW, earthTop]} to={[xW, earthTop - L]} color={C.ink} dashed />
        {label(block.x - 10, block.y + 18, "N", tx.normal, "end")}
        {label(block.x + block.s + 10, block.y + block.s + 2, "mg", tx.weight, "start")}
        {label(xN - 10, floor.bottom + 12, "N", tx.normalPartner, "end")}
        {label(xW + 10, earthTop - 34, "mg", tx.weightPartner, "start")}
      </Svg>
      <Legend
        items={[
          { label: tx.onBlock, color: C.ink },
          { label: tx.onOther, color: C.ink, dash: true },
        ]}
      />
    </div>
  );
}

function Slope({ locale }: FigureProps) {
  const tx = TEXT[locale].slope;
  const W = 360;
  const H = 200;
  const { weight, along, normal } = forces(PERCH);
  const friction = Math.abs(scene(PERCH).pieces[0]!.friction);
  const th = (PERCH.theta * Math.PI) / 180;
  const base: Pt = [14, 186];
  const u: Pt = [Math.cos(th), -Math.sin(th)];
  const n: Pt = [-Math.sin(th), -Math.cos(th)];
  const run = 332;
  const S = 70;
  const P = add(base, u, 200);
  const k = 100 / weight;
  const corner = (a: number, b: number) => add(add(P, u, a), n, b);
  const block = [corner(-S / 2, 0), corner(S / 2, 0), corner(S / 2, S), corner(-S / 2, S)];
  const Cn = corner(0, S / 2);
  const Nfrom = corner(-S / 4, 0);
  const Nto = add(Nfrom, n, k * normal);
  const fFrom = corner(S / 2, 3);
  const fTo = add(fFrom, u, k * friction);
  const mgTo = add(Cn, [0, 1], k * weight);
  const alongTo = add(Cn, u, -k * along);
  const acrossTo = add(Cn, n, -k * normal);
  const top = add(base, u, run / Math.cos(th));
  const f = (v: number) => num(v, 1, locale);
  const arc = 44;
  return (
    <Svg w={W} h={H} label={tx.label(f(weight), f(along), f(normal), f(friction))}>
      <path d={`M${f1(base[0])} ${f1(base[1])}L${f1(top[0])} ${f1(base[1])}L${f1(top[0])} ${f1(top[1])}Z`} fill={C.border} opacity={0.55} />
      <line x1={f1(base[0])} y1={f1(base[1])} x2={f1(top[0])} y2={f1(top[1])} stroke={C.muted} strokeWidth={1.5} />
      <path d={`M${f1(base[0] + arc)} ${f1(base[1])}A${arc} ${arc} 0 0 0 ${f1(base[0] + arc * u[0])} ${f1(base[1] + arc * u[1])}`} fill="none" stroke={C.muted} strokeWidth={1.25} />
      <Text x={base[0] + arc + 6} y={base[1] - 6} size={12.5}>
        θ = {num(PERCH.theta, 0, locale)}°
      </Text>
      <path d={block.map(([x, y], i) => `${i ? "L" : "M"}${f1(x)} ${f1(y)}`).join("") + "Z"} fill={C.blue} fillOpacity={0.16} stroke={C.blue} strokeWidth={1.5} />
      <Arrow from={Cn} to={alongTo} color={C.muted} width={1.75} head={8} dashed />
      <Arrow from={Cn} to={acrossTo} color={C.muted} width={1.75} head={8} dashed />
      <Arrow from={Cn} to={mgTo} color={C.ink} />
      <Arrow from={Nfrom} to={Nto} color={C.ink} />
      <Arrow from={fFrom} to={fTo} color={C.magenta} />
      <Text x={Nto[0] - 6} y={Nto[1] + 4} anchor="end" size={12.5}>
        N = {f(normal)} N
      </Text>
      <Text x={mgTo[0] - 7} y={mgTo[1] - 4} anchor="end" size={12.5}>
        mg = {f(weight)} N
      </Text>
      <Text x={fTo[0] - 4} y={fTo[1] - 14} size={12.5}>
        f = {f(friction)} N
      </Text>
      <Text x={alongTo[0] - 8} y={alongTo[1] + 4} anchor="end" size={12} color={C.muted}>
        {tx.along}
      </Text>
      <Text x={acrossTo[0] + 8} y={acrossTo[1] + 4} size={12} color={C.muted}>
        {tx.across}
      </Text>
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 4

function Friction({ locale }: FigureProps) {
  const tx = TEXT[locale].friction;
  const fmt = tick(locale);
  const Fmax = 30;
  const p = plot(360, 230, { l: 34, r: 14, t: 24, b: 30 }, [0, Fmax], [0, 25]);
  const max = scene(HOLD).holdMax;
  const kinetic = frictionFor(Fmax).friction;
  const held: Pt[] = Array.from({ length: 21 }, (_, i) => {
    const F = (max * i) / 20;
    return [F, frictionFor(F).friction] as const;
  });
  const sliding: Pt[] = Array.from({ length: 21 }, (_, i) => {
    const F = max + ((Fmax - max) * (i + 1e-9)) / 20;
    return [F, frictionFor(F).friction] as const;
  });
  const dots = FRICTION_PUSHES.map((F) => ({ F, ...frictionFor(F) }));
  const f = (v: number) => num(v, 1, locale);
  return (
    <Svg w={360} h={230} label={tx.label(f(max), f(kinetic), num(dots[0]!.F, 0, locale), num(dots[1]!.F, 0, locale))}>
      <Axes p={p} xs={[0, 5, 10, 15, 20, 25, 30]} ys={[0, 5, 10, 15, 20, 25]} xLabel={tx.axes.F} yLabel={tx.axes.f} fmtX={fmt} fmtY={fmt} />
      <line x1={f1(p.sx(max))} x2={f1(p.sx(max))} y1={f1(p.sy(max))} y2={f1(p.sy(kinetic))} stroke={C.muted} strokeWidth={1.5} strokeDasharray="4 3" />
      <path d={p.line(held)} fill="none" stroke={C.magenta} strokeWidth={2.5} />
      <path d={p.line(sliding)} fill="none" stroke={C.magenta} strokeWidth={2.5} />
      <circle cx={f1(p.sx(max))} cy={f1(p.sy(max))} r={3.5} fill="var(--surface)" stroke={C.magenta} strokeWidth={1.75} />
      <Text x={p.sx(max) - 8} y={p.sy(max) - 4} anchor="end" size={12.5}>
        {tx.max(f(max))}
      </Text>
      <Text x={p.sx(1)} y={p.sy(12)} size={12.5}>
        {tx.static}
      </Text>
      <Text x={p.sx(Fmax) - 2} y={p.sy(kinetic) + 18} anchor="end" size={12}>
        {tx.kinetic(f(kinetic))}
      </Text>
      {dots.map(({ F, friction, slides }) => (
        <g key={F}>
          <Dot p={p} at={[F, friction]} color={C.ink} />
          <Text x={p.sx(F) - (slides ? 0 : 8)} y={p.sy(friction) - 8} anchor={slides ? "middle" : "end"} size={12} color={C.muted}>
            {`${num(F, 0, locale)} N: ${slides ? tx.slides : tx.held}`}
          </Text>
        </g>
      ))}
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Cover

/** The cover: a pushed block with the forces on it, beside the velocity of a block pushed for 2 s and left to friction. */
export function NewtonCoverDrawing({ label }: { label: string }) {
  const W = 360;
  const H = 212;
  const { weight } = forces(SLIDE);
  const slide = scene(SLIDE).pieces[0]!;
  const k = 1.75;
  const floorY = 126;
  const S = 62;
  const x0 = 46;
  const cy = floorY - S / 2;
  const graph = plot(W, H, { l: 204, r: 12, t: 50, b: 62 }, [0, RELEASE.duration], [-0.3, 4.6]);
  const release = scene(RELEASE);
  const stop = release.stops[0]!;
  const v = velocity(RELEASE);
  const vPush = state(RELEASE, RELEASE.push)[1];
  const shade: Pt[] = [[0, 0], ...v.filter(([t]) => t <= RELEASE.push), [RELEASE.push, 0]];
  const poly = (pts: readonly Pt[]) => pts.map(([a, b], i) => `${i ? "L" : "M"}${f1(graph.sx(a))} ${f1(graph.sy(b))}`).join("") + "Z";
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="block h-auto w-full">
      <rect x={8} y={floorY} width={176} height={9} rx={2} fill={C.border} />
      {[20, 52, 84, 116, 148, 180].map((x) => (
        <line key={x} x1={x} x2={x} y1={floorY + 9} y2={floorY + 14} stroke={C.muted} strokeWidth={1} />
      ))}
      <rect x={x0} y={floorY - S} width={S} height={S} rx={3} fill={C.blue} fillOpacity={0.16} stroke={C.blue} strokeWidth={1.5} />
      <Arrow from={[x0 + S / 2 + 8, cy]} to={[x0 + S / 2 + 8, cy + k * weight]} color={C.ink} />
      <Arrow from={[x0 + S / 4, floorY]} to={[x0 + S / 4, floorY - k * weight]} color={C.ink} />
      <Arrow from={[x0 + S, floorY - S * 0.6]} to={[x0 + S + k * slide.push, floorY - S * 0.6]} color={C.orange} width={2.5} />
      <Arrow from={[x0 + S / 2, floorY - 3]} to={[x0 + S / 2 + k * slide.friction, floorY - 3]} color={C.magenta} width={2.5} />
      <Arrow from={[x0 + S / 2, floorY - S - 16]} to={[x0 + S / 2 + k * SLIDE.m * slide.a, floorY - S - 16]} color={C.blue} width={2.5} />
      <path d={poly(shade)} fill={C.orange} opacity={0.22} />
      <line x1={graph.m.l} x2={W - graph.m.r} y1={f1(graph.sy(0))} y2={f1(graph.sy(0))} stroke={C.border} strokeWidth={1.25} />
      <path d={graph.line(v)} fill="none" stroke={C.blue} strokeWidth={2.5} />
      <Dot p={graph} at={[RELEASE.push, vPush]} color={C.orange} />
      <Dot p={graph} at={[stop.time, 0]} color={C.magenta} />
    </svg>
  );
}

export const NEWTON_FIGURES = {
  "newton-inertia": Inertia,
  "newton-mass": Mass,
  "newton-pairs": Pairs,
  "newton-slope": Slope,
  "newton-friction": Friction,
} satisfies Record<string, (props: FigureProps) => ReactNode>;
