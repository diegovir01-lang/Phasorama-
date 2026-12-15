import { formatFixed } from "@phasorama/sim-core";
import { Axes, C, DataTable, decimalOf, f1, Legend, plot, type FigureProps, Svg, Text } from "./kit";

/**
 * The Lorenz unit's figures (ADR-033). Colors keep one meaning across the unit, as in its simulation:
 * blue, start A; orange, start B; magenta, heat (warm fluid, temperature). Ink marks the equilibria, as the
 * simulation does, and draws measurements and fits.
 */

const TEXT = {
  en: {
    horizon: {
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
    horizon: {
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

/**
 * Lesson 3: the prediction horizon. For starts 10⁻¹ to 10⁻¹² apart, when |δ| first reaches 1 (values.ts runs
 * the butterfly preset for each), and the least-squares line through the points.
 */
function PredictionHorizon({ locale, numbers }: FigureProps) {
  const tx = TEXT[locale].horizon;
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

export const LORENZ_FIGURES = {
  "prediction-horizon": PredictionHorizon,
} as const;
