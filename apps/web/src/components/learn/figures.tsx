import { formatFixed, frameTime, parseRunConfig } from "@phasorama/sim-core";
import { pendulum } from "@phasorama/sims";
import type { ReactNode } from "react";
import type { Locale } from "@/lib/learn/model";
import type { FIGURE_IDS } from "./figure-ids";

/**
 * The lessons' static figures (ADR-030): SVG drawn on the server from numbers in code, never images with
 * numbers baked in. A figure's text is in both languages here, beside its geometry.
 */
export interface FigureProps {
  locale: Locale;
  /** The unit's numbers (values.ts), for figures that show them. */
  numbers: Readonly<Record<string, number>>;
}

const TEXT = {
  forces: {
    en: { label: "Free-body diagram of a pendulum displaced by an angle θ: the tension T along the string, the weight mg straight down, and the weight split into mg sin θ along the path, toward the bottom, and mg cos θ along the string.", sin: "mg sin θ", cos: "mg cos θ", arc: "s = Lθ" },
    es: { label: "Diagrama de cuerpo libre de un péndulo desplazado un ángulo θ: la tensión T a lo largo del hilo, el peso mg hacia abajo, y el peso descompuesto en mg sen θ a lo largo de la trayectoria, hacia abajo, y mg cos θ a lo largo del hilo.", sin: "mg sen θ", cos: "mg cos θ", arc: "s = Lθ" },
  },
  reading: {
    en: { label: "Graph of an angle against time: a cosine curve that starts at its maximum.", t: "t (s)", theta: "θ (°)" },
    es: { label: "Gráfica de un ángulo en función del tiempo: una curva coseno que empieza en su máximo.", t: "t (s)", theta: "θ (°)" },
  },
  comparison: {
    en: {
      label: "Two curves of angle against time, A and B, both starting at the same angle at rest. Curve A completes its swings sooner than curve B.",
      t: "t (s)",
      theta: "θ (°)",
      a: "Curve A",
      b: "Curve B",
    },
    es: {
      label: "Dos curvas del ángulo en función del tiempo, A y B, que parten del mismo ángulo en reposo. La curva A completa sus oscilaciones antes que la curva B.",
      t: "t (s)",
      theta: "θ (°)",
      a: "Curva A",
      b: "Curva B",
    },
  },
  horizon: {
    en: {
      label: "Scatter plot: for two starts 10⁻¹ to 10⁻¹² apart, the time at which their separation first reaches 1, against the number of digits of the starting separation, with a straight line fitted to the points. A table with the same data follows.",
      x: "digits of precision d (the starts are 10⁻ᵈ apart)",
      y: "time until |δ| = 1 (s)",
      points: "Measured on the simulation",
      line: "Fitted straight line",
      digits: "Digits d",
      time: "Time (s)",
    },
    es: {
      label: "Gráfica de puntos: para dos inicios separados de 10⁻¹ a 10⁻¹², el instante en que su separación llega por primera vez a 1, en función del número de cifras de la separación inicial, con una recta ajustada a los puntos. Sigue una tabla con los mismos datos.",
      x: "cifras de precisión d (los inicios están a 10⁻ᵈ)",
      y: "tiempo hasta |δ| = 1 (s)",
      points: "Medido en la simulación",
      line: "Recta ajustada",
      digits: "Cifras d",
      time: "Tiempo (s)",
    },
  },
} as const;

const DEG = Math.PI / 180;
const pt = (x: number, y: number) => `${x.toFixed(1)},${y.toFixed(1)}`;

function Arrow({ from, to, color, width = 2.5 }: { from: [number, number]; to: [number, number]; color: string; width?: number }) {
  const [x0, y0] = from;
  const [x1, y1] = to;
  const a = Math.atan2(y1 - y0, x1 - x0);
  const head = 10;
  const left: [number, number] = [x1 - head * Math.cos(a - 0.4), y1 - head * Math.sin(a - 0.4)];
  const right: [number, number] = [x1 - head * Math.cos(a + 0.4), y1 - head * Math.sin(a + 0.4)];
  return (
    <g stroke={color} fill={color}>
      <line x1={x0} y1={y0} x2={x1 - 6 * Math.cos(a)} y2={y1 - 6 * Math.sin(a)} strokeWidth={width} />
      <polygon points={`${pt(x1, y1)} ${pt(...left)} ${pt(...right)}`} stroke="none" />
    </g>
  );
}

/** A pendulum displaced by 30°, with its two forces and the weight split along and across the path. */
function PendulumForces({ locale }: FigureProps) {
  const tx = TEXT.forces[locale];
  const theta = 30 * DEG;
  const pivot: [number, number] = [170, 34];
  const L = 210;
  const bob: [number, number] = [pivot[0] + L * Math.sin(theta), pivot[1] + L * Math.cos(theta)];
  const W = 96; // the weight's length on the page
  const down: [number, number] = [bob[0], bob[1] + W];
  // Along the path, toward smaller θ: (−cos θ, sin θ); along the string, away from the pivot: (sin θ, cos θ).
  const along: [number, number] = [bob[0] - W * Math.sin(theta) * Math.cos(theta), bob[1] + W * Math.sin(theta) * Math.sin(theta)];
  const across: [number, number] = [bob[0] + W * Math.cos(theta) * Math.sin(theta), bob[1] + W * Math.cos(theta) * Math.cos(theta)];
  const tension: [number, number] = [bob[0] - 80 * Math.sin(theta), bob[1] - 80 * Math.cos(theta)];
  const arc = (r: number, from: number, to: number) => {
    const p = (a: number): [number, number] => [pivot[0] + r * Math.sin(a), pivot[1] + r * Math.cos(a)];
    const [x0, y0] = p(from);
    const [x1, y1] = p(to);
    return `M${pt(x0, y0)}A${r},${r} 0 0 1 ${pt(x1, y1)}`;
  };
  const weightColor = "var(--series-2)";
  const tensionColor = "var(--series-1)";
  return (
    <svg viewBox="0 0 360 360" role="img" aria-label={tx.label} className="mx-auto block h-auto w-full max-w-sm text-ink">
      <line x1={pivot[0] - 40} y1={pivot[1]} x2={pivot[0] + 40} y2={pivot[1]} stroke="var(--ink)" strokeWidth="3" />
      <line x1={pivot[0]} y1={pivot[1]} x2={pivot[0]} y2={pivot[1] + L + 20} stroke="var(--muted)" strokeDasharray="4 5" />
      <path d={arc(L, 30 * DEG, -32 * DEG)} fill="none" stroke="var(--muted)" strokeDasharray="2 5" />
      <path d={arc(54, 30 * DEG, 0)} fill="none" stroke="var(--ink)" />
      <text x={pivot[0] + 12} y={pivot[1] + 74} className="fill-ink text-[15px] italic">
        θ
      </text>
      <line x1={pivot[0]} y1={pivot[1]} x2={bob[0]} y2={bob[1]} stroke="var(--ink)" strokeWidth="2" />
      <text x={(pivot[0] + bob[0]) / 2 + 10} y={(pivot[1] + bob[1]) / 2} className="fill-ink text-[15px] italic">
        L
      </text>
      <text x={pivot[0] + 30} y={pivot[1] + L + 6} className="fill-muted text-[13px]">
        {tx.arc}
      </text>
      <line x1={down[0]} y1={down[1]} x2={along[0]} y2={along[1]} stroke={weightColor} strokeDasharray="3 4" />
      <line x1={down[0]} y1={down[1]} x2={across[0]} y2={across[1]} stroke={weightColor} strokeDasharray="3 4" />
      <Arrow from={bob} to={along} color={weightColor} width={2} />
      <Arrow from={bob} to={across} color={weightColor} width={2} />
      <Arrow from={bob} to={down} color={weightColor} />
      <Arrow from={bob} to={tension} color={tensionColor} />
      <circle cx={bob[0]} cy={bob[1]} r="11" fill="var(--surface)" stroke="var(--ink)" strokeWidth="2" />
      <text x={tension[0] - 22} y={tension[1] + 4} className="fill-ink text-[15px] font-bold">
        T
      </text>
      <text x={down[0] - 30} y={down[1] + 18} className="fill-ink text-[15px] font-bold">
        mg
      </text>
      <text x={along[0] - 78} y={along[1] + 8} className="fill-ink text-[14px]">
        {tx.sin}
      </text>
      <text x={across[0] + 6} y={across[1] + 14} className="fill-ink text-[14px]">
        {tx.cos}
      </text>
    </svg>
  );
}

/** θ(t) = A cos(2πt/T) on a grid fine enough to read A and T from it (the unit's readAmplitude, readPeriod). */
function OscillationReading({ locale, numbers }: FigureProps) {
  const tx = TEXT.reading[locale];
  const A = numbers.readAmplitude!;
  const T = numbers.readPeriod!;
  const decimal = locale === "es" ? "," : ".";
  const w = 560;
  const h = 260;
  const m = { l: 52, r: 14, t: 14, b: 40 };
  const tMax = 4;
  const yMax = 20;
  const sx = (t: number) => m.l + (t / tMax) * (w - m.l - m.r);
  const sy = (y: number) => m.t + (1 - (y + yMax) / (2 * yMax)) * (h - m.t - m.b);
  const ticksT = Array.from({ length: 11 }, (_, i) => i * 0.4);
  const ticksY = [-20, -15, -10, -5, 0, 5, 10, 15, 20];
  let d = "";
  for (let i = 0; i <= 400; i++) {
    const t = (tMax * i) / 400;
    d += `${i ? "L" : "M"}${pt(sx(t), sy(A * Math.cos((2 * Math.PI * t) / T)))}`;
  }
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={tx.label} className="block h-auto w-full">
      {ticksY.map((y) => (
        <g key={`y${y}`}>
          <line x1={m.l} x2={w - m.r} y1={sy(y)} y2={sy(y)} stroke="var(--border)" strokeWidth={y === 0 ? 1.5 : 1} />
          <text x={m.l - 8} y={sy(y)} dy="0.32em" textAnchor="end" className="fill-muted font-mono text-[12px]">
            {y}
          </text>
        </g>
      ))}
      {ticksT.map((t) => (
        <g key={`t${t}`}>
          <line x1={sx(t)} x2={sx(t)} y1={m.t} y2={h - m.b} stroke="var(--border)" />
          <text x={sx(t)} y={h - m.b + 17} textAnchor="middle" className="fill-muted font-mono text-[12px]">
            {formatFixed(t, 1, decimal)}
          </text>
        </g>
      ))}
      <text x={(m.l + w - m.r) / 2} y={h - 4} textAnchor="middle" className="fill-muted text-[13px]">
        {tx.t}
      </text>
      <text transform={`translate(14 ${(m.t + h - m.b) / 2}) rotate(-90)`} textAnchor="middle" className="fill-muted text-[13px]">
        {tx.theta}
      </text>
      <path d={d} fill="none" stroke="var(--series-1)" strokeWidth="2.5" />
    </svg>
  );
}

/**
 * The exact pendulum and its small-angle twin released from rest at the unit's comparisonAmplitude, as the
 * simulation computes them (1 m, g = 9.81 m/s², no damping). Curve A is the twin, curve B the exact pendulum;
 * the final assessment asks which is which, so they differ by letter and colour, not by the lab's dashes.
 */
function AmplitudeComparison({ locale, numbers }: FigureProps) {
  const tx = TEXT.comparison[locale];
  const decimal = locale === "es" ? "," : ".";
  const theta0 = numbers.comparisonAmplitude!;
  const tMax = 6;
  const dt = 0.001;
  const substeps = 10;
  const config = parseRunConfig(pendulum, {
    simId: pendulum.id,
    simVersion: pendulum.version,
    seed: 0,
    params: { ...pendulum.defaults, g: numbers.g!, L: numbers.L!, gamma: 0 },
    initial: [[theta0 * DEG, 0]],
    dt,
    substeps,
    frames: Math.round(tMax / (dt * substeps)),
  });
  const run = pendulum.simulate(config);
  const tl = run.timeline[0]!;
  const w = 560;
  const h = 280;
  const m = { l: 52, r: 14, t: 14, b: 40 };
  const yMax = 145;
  const sx = (t: number) => m.l + (t / tMax) * (w - m.l - m.r);
  const sy = (y: number) => m.t + (1 - (y + yMax) / (2 * yMax)) * (h - m.t - m.b);
  const path = (component: number) => {
    let d = "";
    for (let k = 0; k < run.frameCount; k++) d += `${k ? "L" : "M"}${pt(sx(frameTime(run.config, k)), sy(tl[k * run.dim + component]! / DEG))}`;
    return d;
  };
  const ticksT = Array.from({ length: 13 }, (_, i) => i * 0.5);
  const ticksY = [-120, -90, -60, -30, 0, 30, 60, 90, 120];
  // Each curve's letter sits over its first return to the start, one period in: T₀ for the twin, the exact
  // period for the pendulum, so the letters never rely on colour alone.
  const curves = [
    { d: path(2), color: "var(--series-1)", name: tx.a, letter: "A", period: numbers.T0! },
    { d: path(0), color: "var(--series-2)", name: tx.b, letter: "B", period: numbers.T0! * numbers.ratio120! },
  ];
  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={tx.label} className="block h-auto w-full">
        {ticksY.map((y) => (
          <g key={`y${y}`}>
            <line x1={m.l} x2={w - m.r} y1={sy(y)} y2={sy(y)} stroke="var(--border)" strokeWidth={y === 0 ? 1.5 : 1} />
            <text x={m.l - 8} y={sy(y)} dy="0.32em" textAnchor="end" className="fill-muted font-mono text-[12px]">
              {y}
            </text>
          </g>
        ))}
        {ticksT.map((t) => (
          <g key={`t${t}`}>
            <line x1={sx(t)} x2={sx(t)} y1={m.t} y2={h - m.b} stroke="var(--border)" />
            {Number.isInteger(t) && (
              <text x={sx(t)} y={h - m.b + 17} textAnchor="middle" className="fill-muted font-mono text-[12px]">
                {formatFixed(t, 0, decimal)}
              </text>
            )}
          </g>
        ))}
        <text x={(m.l + w - m.r) / 2} y={h - 4} textAnchor="middle" className="fill-muted text-[13px]">
          {tx.t}
        </text>
        <text transform={`translate(14 ${(m.t + h - m.b) / 2}) rotate(-90)`} textAnchor="middle" className="fill-muted text-[13px]">
          {tx.theta}
        </text>
        {curves.map((c) => (
          <g key={c.letter}>
            <path d={c.d} fill="none" stroke={c.color} strokeWidth="2.5" />
            <text x={sx(c.period)} y={sy(theta0) - 7} textAnchor="middle" className="fill-ink text-[14px] font-bold">
              {c.letter}
            </text>
          </g>
        ))}
      </svg>
      <ul className="mt-2 flex flex-wrap justify-center gap-x-6 gap-y-1 text-sm">
        {curves.map((c) => (
          <li key={c.letter} className="flex items-center gap-2">
            <span aria-hidden="true" className="inline-block h-1 w-6 rounded-full" style={{ background: c.color }} />
            {c.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The Lorenz unit's prediction horizon: for starts 10⁻¹ to 10⁻¹² apart, when |δ| first reaches 1 (values.ts
 * runs the butterfly preset for each), and the least-squares line through the points.
 */
function PredictionHorizon({ locale, numbers }: FigureProps) {
  const tx = TEXT.horizon[locale];
  const decimal = locale === "es" ? "," : ".";
  const digits = Array.from({ length: 12 }, (_, i) => i + 1);
  const points = digits.map((d) => [d, numbers[`reach${d}`]!] as const);
  const w = 560;
  const h = 300;
  const m = { l: 52, r: 14, t: 14, b: 46 };
  const tMax = 30;
  const sx = (d: number) => m.l + ((d - 0.5) / 12) * (w - m.l - m.r);
  const sy = (t: number) => m.t + (1 - t / tMax) * (h - m.t - m.b);
  const line = (d: number) => numbers.perDigitIntercept! + numbers.perDigit! * d;
  const ticksT = [0, 5, 10, 15, 20, 25, 30];
  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={tx.label} className="block h-auto w-full">
        {ticksT.map((t) => (
          <g key={`t${t}`}>
            <line x1={m.l} x2={w - m.r} y1={sy(t)} y2={sy(t)} stroke="var(--border)" strokeWidth={t === 0 ? 1.5 : 1} />
            <text x={m.l - 8} y={sy(t)} dy="0.32em" textAnchor="end" className="fill-muted font-mono text-[12px]">
              {t}
            </text>
          </g>
        ))}
        {digits.map((d) => (
          <text key={`d${d}`} x={sx(d)} y={h - m.b + 17} textAnchor="middle" className="fill-muted font-mono text-[12px]">
            {d}
          </text>
        ))}
        <text x={(m.l + w - m.r) / 2} y={h - 6} textAnchor="middle" className="fill-muted text-[13px]">
          {tx.x}
        </text>
        <text transform={`translate(14 ${(m.t + h - m.b) / 2}) rotate(-90)`} textAnchor="middle" className="fill-muted text-[13px]">
          {tx.y}
        </text>
        <line x1={sx(1)} y1={sy(line(1))} x2={sx(12)} y2={sy(line(12))} stroke="var(--series-2)" strokeWidth="2" strokeDasharray="7 5" />
        {points.map(([d, t]) => (
          <circle key={d} cx={sx(d)} cy={sy(t)} r="5" fill="var(--series-1)" stroke="var(--surface)" strokeWidth="2" />
        ))}
      </svg>
      <ul className="mt-2 flex flex-wrap justify-center gap-x-6 gap-y-1 text-sm">
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="inline-block size-2.5 rounded-full" style={{ background: "var(--series-1)" }} />
          {tx.points}
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="inline-block h-0 w-6 border-t-2 border-dashed" style={{ borderColor: "var(--series-2)" }} />
          {tx.line}
        </li>
      </ul>
      <table className="sr-only">
        <thead>
          <tr>
            <th>{tx.digits}</th>
            <th>{tx.time}</th>
          </tr>
        </thead>
        <tbody>
          {points.map(([d, t]) => (
            <tr key={d}>
              <td>{d}</td>
              <td>{formatFixed(t, 1, decimal)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const FIGURES: Record<(typeof FIGURE_IDS)[number], (props: FigureProps) => ReactNode> = {
  "pendulum-forces": PendulumForces,
  "oscillation-reading": OscillationReading,
  "amplitude-comparison": AmplitudeComparison,
  "prediction-horizon": PredictionHorizon,
};

export function Figure({ id, caption, ...props }: FigureProps & { id: string; caption?: ReactNode }) {
  const Draw = FIGURES[id as (typeof FIGURE_IDS)[number]];
  if (!Draw) throw new Error(`No figure named "${id}"`);
  return (
    <figure className="my-6">
      <Draw {...props} />
      {caption && <figcaption className="mt-2 text-center text-sm text-muted">{caption}</figcaption>}
    </figure>
  );
}
