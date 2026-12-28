import type { ReactNode } from "react";
import type { Locale } from "@/lib/learn/model";
import { Arrow, Axes, C, f1, type FigureProps, Legend, plot, type Pt, Svg, Text, tick } from "./kit";
import { dissipation, height, ledger, stopping, swings, valleyBands, VALLEY } from "./conservation-data";

/**
 * The conservation of energy unit's figures (ADR-054). Colors keep one meaning in every figure of the unit, as in the
 * simulation: blue, the car and its kinetic energy K; orange, gravity, its potential energy U_g and the height;
 * magenta, friction and the thermal energy Q; ink, the forces of the track and the total energy; gray, the track and
 * the guides.
 */

const num = (v: number, digits: number, locale: Locale) => {
  const s = v.toFixed(digits);
  const signed = s.startsWith("-") ? `−${s.slice(1)}` : s;
  return locale === "es" ? signed.replace(".", ",") : signed;
};

const TEXT = {
  en: {
    ledger: {
      label: (rows: readonly [string, string][], total: string) =>
        `Three stacked bars for the 1 kg car's energy: before the rough patch, K = ${rows[0]![0]} J in blue and no Q; halfway along the patch, K = ${rows[1]![0]} J with Q = ${rows[1]![1]} J in magenta on top; after it, K = ${rows[2]![0]} J and Q = ${rows[2]![1]} J. All three bars reach the dashed line at ${total} J.`,
      axes: { E: "energy, J" },
      cols: ["before", "on the patch", "after"],
      total: (E: string) => `E₀ = ${E} J`,
      K: "kinetic energy K",
      Q: "thermal energy Q",
    },
    stopping: {
      label: (K0: string, d: string, per: string) =>
        `The car's kinetic energy against the distance it has slid on the rough level track: a blue straight line from ${K0} J at 0 m down to zero at ${d} m, where a ring marks the stop. A dashed step from 1 m to 2 m shows the line falling ${per} J in each meter.`,
      axes: { d: "distance, m", K: "K, J" },
      per: (J: string) => `−${J} J`,
      meter: "1 m",
      stop: (d: string) => `stops at ${d} m`,
    },
    slope: {
      label:
        "A car at rest on a straight slope at angle α. From its center the weight mg points straight down, and dashed gray arrows split it into mg sin α down the slope and mg cos α into it. The track pushes the car with N = mg cos α, perpendicular to its surface, in black, and friction holds it up the slope, in magenta, with at most μN.",
      along: "mg sin α",
      across: "mg cos α",
      N: "N = mg cos α",
      f: "f ≤ μN",
    },
    swings: {
      label: (hs: readonly string[]) =>
        `Bars for the heights the car reaches in the rough valley, in orange: ${hs[0]} m at the start, then at its turns ${hs.slice(1).join(", ")} m. At the next turn, near the bottom, a blue dot marks where friction holds it at rest.`,
      axes: { n: "turn", h: "h, m" },
      start: "start",
      rest: "rest",
    },
    power: {
      label: (stop: string, E: string, P: string) =>
        `The stopped car's energies against time, from 0 to 3 s. K, in blue, falls from ${E} J to zero at ${stop} s along a parabola, steep at first and level at the stop; Q, in magenta, rises by the same amount to ${E} J and stays there. A dashed magenta line, the tangent to Q at the start, has the slope ${P} W. A dashed gray line at ${E} J marks E₀.`,
      axes: { t: "t, s", E: "energy, J" },
      K: "kinetic energy K",
      Q: "thermal energy Q",
      tangent: (P: string) => `tangent at t = 0, slope ${P} W`,
      stop: (t: string) => `${t} s`,
    },
  },
  es: {
    ledger: {
      label: (rows: readonly [string, string][], total: string) =>
        `Tres barras apiladas para la energía del carrito de 1 kg: antes del tramo rugoso, K = ${rows[0]![0]} J en azul y nada de Q; a mitad del tramo, K = ${rows[1]![0]} J con Q = ${rows[1]![1]} J en magenta encima; después de él, K = ${rows[2]![0]} J y Q = ${rows[2]![1]} J. Las tres barras llegan a la recta discontinua en ${total} J.`,
      axes: { E: "energía, J" },
      cols: ["antes", "en el tramo", "después"],
      total: (E: string) => `E₀ = ${E} J`,
      K: "energía cinética K",
      Q: "energía térmica Q",
    },
    stopping: {
      label: (K0: string, d: string, per: string) =>
        `La energía cinética del carrito frente a la distancia que lleva deslizándose sobre la pista plana rugosa: una recta azul de ${K0} J en 0 m hasta cero en ${d} m, donde un anillo marca que se detiene. Un escalón discontinuo de 1 m a 2 m muestra que la recta baja ${per} J en cada metro.`,
      axes: { d: "distancia, m", K: "K, J" },
      per: (J: string) => `−${J} J`,
      meter: "1 m",
      stop: (d: string) => `se detiene en ${d} m`,
    },
    slope: {
      label:
        "Un carrito en reposo en una pendiente recta de ángulo α. Desde su centro el peso mg apunta hacia abajo, y unas flechas grises discontinuas lo separan en mg sen α pendiente abajo y mg cos α hacia la pendiente. La pista empuja al carrito con N = mg cos α, perpendicular a su superficie, en negro, y el rozamiento lo sujeta pendiente arriba, en magenta, con a lo sumo μN.",
      along: "mg sen α",
      across: "mg cos α",
      N: "N = mg cos α",
      f: "f ≤ μN",
    },
    swings: {
      label: (hs: readonly string[]) =>
        `Barras naranjas para las alturas que alcanza el carrito en el valle rugoso: ${hs[0]} m al inicio, y luego en sus vueltas ${hs.slice(1).join(", ")} m. En la vuelta siguiente, cerca del fondo, un punto azul marca dónde el rozamiento lo sujeta en reposo.`,
      axes: { n: "vuelta", h: "h, m" },
      start: "inicio",
      rest: "reposo",
    },
    power: {
      label: (stop: string, E: string, P: string) =>
        `Las energías del carrito frenado frente al tiempo, de 0 a 3 s. K, en azul, baja de ${E} J a cero en ${stop} s siguiendo una parábola, empinada al principio y plana al detenerse; Q, en magenta, sube en la misma cantidad hasta ${E} J y se queda ahí. Una recta magenta discontinua, la tangente a Q al principio, tiene la pendiente ${P} W. Una recta gris discontinua en ${E} J marca E₀.`,
      axes: { t: "t, s", E: "energía, J" },
      K: "energía cinética K",
      Q: "energía térmica Q",
      tangent: (P: string) => `tangente en t = 0, pendiente ${P} W`,
      stop: (t: string) => `${t} s`,
    },
  },
} as const;

const add = (a: Pt, d: Pt, s: number): Pt => [a[0] + d[0] * s, a[1] + d[1] * s];

/** A bar from y0 up to y1 with rounded data-ends. */
function Bar({ x, w, y0, y1, color }: { x: number; w: number; y0: number; y1: number; color: string }) {
  const h = Math.max(y0 - y1, 0);
  return <rect x={f1(x - w / 2)} y={f1(y1)} width={f1(w)} height={f1(h)} rx={Math.min(3, h / 2)} fill={color} />;
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 1

function Ledger({ locale }: FigureProps) {
  const tx = TEXT[locale].ledger;
  const rows = ledger();
  const E0 = rows[0].K + rows[0].Q;
  const p = plot(360, 220, { l: 34, r: 14, t: 24, b: 30 }, [0, 3], [0, 21]);
  const cx = [0.36, 1.36, 2.36];
  const bw = 34;
  const f = (v: number) => num(v, 2, locale);
  return (
    <div>
      <Svg w={360} h={220} label={tx.label(rows.map((r) => [num(r.K, r.Q ? 2 : 0, locale), f(r.Q)] as [string, string]), num(E0, 0, locale))}>
        <Axes p={p} xs={[]} ys={[0, 5, 10, 15, 20]} yLabel={tx.axes.E} fmtY={tick(locale)} />
        {rows.map((r, i) => {
          const x = p.sx(cx[i]!);
          const yK = p.sy(r.K);
          return (
            <g key={i}>
              <Bar x={x} w={bw} y0={p.sy(0)} y1={yK} color={C.blue} />
              {r.Q > 0 && <Bar x={x} w={bw} y0={yK - 2} y1={p.sy(r.K + r.Q)} color={C.magenta} />}
              <Text x={x + bw / 2 + 5} y={p.sy(r.K / 2)} baseline="middle" size={12.5}>
                {`K = ${num(r.K, r.Q ? 2 : 0, locale)}`}
              </Text>
              {r.Q > 0 && (
                <Text x={x + bw / 2 + 5} y={p.sy(r.K + r.Q / 2)} baseline="middle" size={12.5}>
                  {`Q = ${f(r.Q)}`}
                </Text>
              )}
              <Text x={p.sx(cx[i]! + 0.14)} y={p.h - p.m.b + 16} anchor="middle" size={12.5} color={C.muted}>
                {tx.cols[i]!}
              </Text>
            </g>
          );
        })}
        <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(E0))} y2={f1(p.sy(E0))} stroke={C.ink} strokeWidth={1.25} strokeDasharray="6 4" />
        <Text x={p.m.l + 4} y={p.sy(E0) - 7} size={12.5}>
          {tx.total(num(E0, 0, locale))}
        </Text>
      </Svg>
      <Legend
        items={[
          { label: tx.K, color: C.blue, area: true },
          { label: tx.Q, color: C.magenta, area: true },
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 2

function Stopping({ locale }: FigureProps) {
  const tx = TEXT[locale].stopping;
  const { pts, d, K0, perMeter } = stopping();
  const p = plot(360, 220, { l: 34, r: 16, t: 24, b: 30 }, [0, 7], [0, 20]);
  const fmt = tick(locale);
  const K1 = K0 - perMeter;
  const K2 = K0 - 2 * perMeter;
  return (
    <Svg w={360} h={220} label={tx.label(num(K0, 0, locale), num(d, 2, locale), num(perMeter, 2, locale))}>
      <Axes p={p} xs={[0, 1, 2, 3, 4, 5, 6, 7]} ys={[0, 5, 10, 15, 20]} xLabel={tx.axes.d} yLabel={tx.axes.K} fmtX={fmt} fmtY={fmt} />
      <path d={`M${f1(p.sx(1))} ${f1(p.sy(K1))}L${f1(p.sx(2))} ${f1(p.sy(K1))}L${f1(p.sx(2))} ${f1(p.sy(K2))}`} fill="none" stroke={C.muted} strokeWidth={1.5} strokeDasharray="4 3" />
      <path d={p.line(pts)} fill="none" stroke={C.blue} strokeWidth={2.5} />
      <circle cx={f1(p.sx(d))} cy={f1(p.sy(0))} r={4.5} fill="var(--surface)" stroke={C.ink} strokeWidth={1.75} />
      <Text x={p.sx(1.5)} y={p.sy(K1) - 7} anchor="middle" size={12.5} color={C.muted}>
        {tx.meter}
      </Text>
      <Text x={p.sx(2) + 6} y={p.sy((K1 + K2) / 2)} baseline="middle" size={12.5} color={C.muted}>
        {tx.per(num(perMeter, 2, locale))}
      </Text>
      <line x1={f1(p.sx(d))} x2={f1(p.sx(d))} y1={f1(p.sy(0) - 5)} y2={f1(p.sy(9.4))} stroke={C.muted} strokeWidth={1} strokeDasharray="3 3" />
      <Text x={p.w - 4} y={p.sy(10)} anchor="end" size={12.5}>
        {tx.stop(num(d, 2, locale))}
      </Text>
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 3

function Slope({ locale }: FigureProps) {
  const tx = TEXT[locale].slope;
  const W = 360;
  const H = 210;
  const alpha = 25;
  const th = (alpha * Math.PI) / 180;
  const base: Pt = [14, 196];
  const u: Pt = [Math.cos(th), -Math.sin(th)];
  const n: Pt = [-Math.sin(th), -Math.cos(th)];
  const P = add(base, u, 196);
  const S = 58;
  const corner = (a: number, b: number) => add(add(P, u, a), n, b);
  const body = [corner(-S / 2, 6), corner(S / 2, 6), corner(S / 2, 30), corner(-S / 2, 30)];
  const Cn = corner(0, 18);
  const L = 92;
  const along = L * Math.sin(th);
  const across = L * Math.cos(th);
  const mgTo = add(Cn, [0, 1], L);
  const alongTo = add(Cn, u, -along);
  const acrossTo = add(Cn, n, -across);
  const Nfrom = corner(-S / 4, 0);
  const Nto = add(Nfrom, n, across);
  const fFrom = corner(S / 2 + 2, 6);
  const fTo = add(fFrom, u, along);
  const top = add(base, u, 332 / Math.cos(th));
  const arc = 46;
  const wheel = (a: number) => corner(a, 3);
  return (
    <Svg w={W} h={H} label={tx.label}>
      <path d={`M${f1(base[0])} ${f1(base[1])}L${f1(top[0])} ${f1(base[1])}L${f1(top[0])} ${f1(top[1])}Z`} fill={C.border} opacity={0.55} />
      <line x1={f1(base[0] - n[0] * 3)} y1={f1(base[1] - n[1] * 3)} x2={f1(top[0] - n[0] * 3)} y2={f1(top[1] - n[1] * 3)} stroke={C.magenta} strokeWidth={4} opacity={0.6} />
      <line x1={f1(base[0])} y1={f1(base[1])} x2={f1(top[0])} y2={f1(top[1])} stroke={C.muted} strokeWidth={1.5} />
      <path d={`M${f1(base[0] + arc)} ${f1(base[1])}A${arc} ${arc} 0 0 0 ${f1(base[0] + arc * u[0])} ${f1(base[1] + arc * u[1])}`} fill="none" stroke={C.muted} strokeWidth={1.25} />
      <Text x={base[0] + arc + 6} y={base[1] - 6} size={13}>
        α
      </Text>
      <path d={body.map(([x, y], i) => `${i ? "L" : "M"}${f1(x)} ${f1(y)}`).join("") + "Z"} fill={C.blue} fillOpacity={0.2} stroke={C.blue} strokeWidth={1.5} strokeLinejoin="round" />
      {[-S / 3, S / 3].map((a) => (
        <circle key={a} cx={f1(wheel(a)[0])} cy={f1(wheel(a)[1])} r={3.5} fill={C.blue} />
      ))}
      <Arrow from={Cn} to={alongTo} color={C.muted} width={1.75} head={8} dashed />
      <Arrow from={Cn} to={acrossTo} color={C.muted} width={1.75} head={8} dashed />
      <Arrow from={Cn} to={mgTo} color={C.ink} />
      <Arrow from={Nfrom} to={Nto} color={C.ink} />
      <Arrow from={fFrom} to={fTo} color={C.magenta} />
      <Text x={Nto[0] - 6} y={Nto[1] + 4} anchor="end" size={12.5}>
        {tx.N}
      </Text>
      <Text x={mgTo[0] + 7} y={mgTo[1] - 2} size={12.5}>
        mg
      </Text>
      <Text x={fTo[0] + 2} y={fTo[1] - 12} size={12.5} color={C.magenta}>
        {tx.f}
      </Text>
      <Text x={alongTo[0] - 8} y={alongTo[1] + 4} anchor="end" size={12} color={C.muted}>
        {tx.along}
      </Text>
      <Text x={acrossTo[0] + 8} y={acrossTo[1] + 10} size={12} color={C.muted}>
        {tx.across}
      </Text>
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 4

function Swings({ locale }: FigureProps) {
  const tx = TEXT[locale].swings;
  const all = swings();
  const hs = all.slice(0, 6);
  const p = plot(360, 220, { l: 30, r: 12, t: 24, b: 30 }, [0, 7], [0, 5.6]);
  const bw = 30;
  return (
    <Svg w={360} h={220} label={tx.label(hs.map((h, i) => num(h, i ? 2 : 0, locale)))}>
      <Axes p={p} xs={[]} ys={[0, 1, 2, 3, 4, 5]} yLabel={tx.axes.h} fmtY={tick(locale)} />
      {hs.map((h, i) => {
        const x = p.sx(i + 0.5);
        return (
          <g key={i}>
            <Bar x={x} w={bw} y0={p.sy(0)} y1={p.sy(h)} color={C.orange} />
            <Text x={x} y={p.sy(h) - 6} anchor="middle" size={12.5}>
              {num(h, i ? 2 : 0, locale)}
            </Text>
            <Text x={x} y={p.h - p.m.b + 16} anchor="middle" size={12.5} color={C.muted}>
              {i ? String(i) : tx.start}
            </Text>
          </g>
        );
      })}
      <circle cx={f1(p.sx(6.5))} cy={f1(p.sy(0) - 5)} r={5} fill={C.blue} />
      <Text x={p.sx(6.5)} y={p.sy(0) - 16} anchor="middle" size={12.5}>
        {tx.rest}
      </Text>
      <Text x={p.sx(6.5)} y={p.h - p.m.b + 16} anchor="middle" size={12.5} color={C.muted}>
        {String(6)}
      </Text>
      <Text x={p.w - p.m.r} y={p.h - 3} anchor="end" size={13} color={C.muted}>
        {tx.axes.n}
      </Text>
    </Svg>
  );
}

function Power({ locale }: FigureProps) {
  const tx = TEXT[locale].power;
  const d = dissipation();
  const p = plot(360, 230, { l: 34, r: 14, t: 24, b: 30 }, [0, 3], [0, 21]);
  const fmt = (v: number) => tick(locale)(Math.round(v * 10) / 10);
  const tEnd = d.E0 / d.P0;
  return (
    <div>
      <Svg w={360} h={230} label={tx.label(num(d.stop, 2, locale), num(d.E0, 0, locale), num(d.P0, 2, locale))}>
        <Axes p={p} xs={[0, 0.5, 1, 1.5, 2, 2.5, 3]} ys={[0, 5, 10, 15, 20]} xLabel={tx.axes.t} yLabel={tx.axes.E} fmtX={fmt} fmtY={fmt} />
        <line x1={p.m.l} x2={p.w - p.m.r} y1={f1(p.sy(d.E0))} y2={f1(p.sy(d.E0))} stroke={C.muted} strokeWidth={1.25} strokeDasharray="6 4" />
        <line x1={f1(p.sx(d.stop))} x2={f1(p.sx(d.stop))} y1={f1(p.sy(0))} y2={f1(p.sy(d.E0))} stroke={C.muted} strokeWidth={1} strokeDasharray="3 3" />
        <line x1={f1(p.sx(0))} y1={f1(p.sy(0))} x2={f1(p.sx(tEnd))} y2={f1(p.sy(d.E0))} stroke={C.magenta} strokeWidth={1.5} strokeDasharray="5 4" />
        <path d={p.line(d.K)} fill="none" stroke={C.blue} strokeWidth={2.5} />
        <path d={p.line(d.Q)} fill="none" stroke={C.magenta} strokeWidth={2.5} />
        <Text x={p.sx(d.stop) + 6} y={p.sy(2)} size={12.5}>
          {tx.stop(num(d.stop, 2, locale))}
        </Text>
        <Text x={p.sx(0.12)} y={p.sy(d.E0) - 7} size={12.5}>
          {`E₀ = ${num(d.E0, 0, locale)} J`}
        </Text>
      </Svg>
      <Legend
        items={[
          { label: tx.K, color: C.blue },
          { label: tx.Q, color: C.magenta },
          { label: tx.tangent(num(d.P0, 2, locale)), color: C.magenta, dash: "5 4" },
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// The unit's cover

/** The car in the rough valley above its energies stacked against time: U_g, K and the thermal energy Q (the unit's colours). */
export function ConservationCoverDrawing({ label }: { label: string }) {
  const W = 360;
  const H = 212;
  const track = plot(W, H, { l: 14, r: 14, t: 10, b: 120 }, [0, 12], [-0.5, 10.5]);
  const bands = plot(W, H, { l: 14, r: 14, t: 104, b: 12 }, [0, VALLEY.duration], [0, 52]);
  const pts = Array.from({ length: 161 }, (_, i) => {
    const x = (12 * i) / 160;
    return [x, height(VALLEY, x)] as const;
  });
  const rows = valleyBands();
  const ground = `M${f1(track.sx(0))} ${f1(track.sy(-0.5))}${pts.map(([x, h]) => `L${f1(track.sx(x))} ${f1(track.sy(h))}`).join("")}L${f1(track.sx(12))} ${f1(track.sy(-0.5))}Z`;
  const area = (lo: (r: (typeof rows)[number]) => number, hi: (r: (typeof rows)[number]) => number) =>
    `M${rows.map((r) => `${f1(bands.sx(r.t))} ${f1(bands.sy(hi(r)))}`).join("L")}L${[...rows]
      .reverse()
      .map((r) => `${f1(bands.sx(r.t))} ${f1(bands.sy(lo(r)))}`)
      .join("L")}Z`;
  const xc = 7.6;
  const hc = height(VALLEY, xc);
  const slope = (height(VALLEY, xc + 0.01) - height(VALLEY, xc - 0.01)) / 0.02;
  const ang = (Math.atan2(-slope * (track.sy(1) - track.sy(0)), track.sx(1) - track.sx(0)) * 180) / Math.PI;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="block h-auto w-full">
      <path d={ground} fill={C.border} opacity={0.55} />
      <path d={track.line(pts)} fill="none" stroke={C.magenta} strokeWidth={3} />
      <g transform={`translate(${f1(track.sx(xc))} ${f1(track.sy(hc))}) rotate(${f1(-ang)})`}>
        <rect x={-13} y={-14} width={26} height={12} rx={3} fill={C.blue} />
      </g>
      <path d={area(() => 0, (r) => r.Ug)} fill={C.orange} opacity={0.85} />
      <path d={area((r) => r.Ug, (r) => r.Ug + r.K)} fill={C.blue} opacity={0.85} />
      <path d={area((r) => r.Ug + r.K, (r) => r.Ug + r.K + r.Q)} fill={C.magenta} opacity={0.85} />
      <line x1={f1(bands.sx(0))} x2={f1(bands.sx(VALLEY.duration))} y1={f1(bands.sy(rows[0]!.Ug))} y2={f1(bands.sy(rows[0]!.Ug))} stroke={C.ink} strokeWidth={1.5} strokeDasharray="6 4" />
    </svg>
  );
}

export const CONSERVATION_FIGURES = {
  "conservation-ledger": Ledger,
  "conservation-stopping": Stopping,
  "conservation-slope": Slope,
  "conservation-swings": Swings,
  "conservation-power": Power,
} satisfies Record<string, (props: FigureProps) => ReactNode>;
