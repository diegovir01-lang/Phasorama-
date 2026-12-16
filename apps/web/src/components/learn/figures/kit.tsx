import type { ReactNode } from "react";
import type { Locale } from "@/lib/learn/model";

/**
 * The drawing kit of the lessons' figures (ADR-033): plain SVG drawn on the server from numbers in code, in the
 * site's own colors. No script, no animation and a fixed aspect ratio, so a figure cannot move or shift the page.
 *
 * Sizes: a figure's viewBox is about 360 units wide and its text 13–14 units, so on a 390 px phone the text
 * is drawn at about 12 px, and `max-w-md` keeps it near 16 px on a desktop.
 */

export interface FigureProps {
  locale: Locale;
  /** The unit's numbers (values.ts), for figures that show them. */
  numbers: Readonly<Record<string, number>>;
}

/**
 * Colors by meaning. Each unit gives the three series colors one meaning each, the same in every figure of
 * that unit (docs/proposals/2026-12-15-lesson-figures.md lists them); ink and muted carry no meaning.
 */
export const C = {
  blue: "var(--series-1)",
  orange: "var(--series-2)",
  magenta: "var(--series-3)",
  ink: "var(--ink)",
  muted: "var(--muted)",
  border: "var(--border)",
  surface: "var(--surface)",
  /** Text in orange: the darker accent passes AA contrast where the series orange does not. */
  orangeText: "var(--accent)",
} as const;

export type Pt = readonly [number, number];
export const DEG = Math.PI / 180;
export const f1 = (v: number) => v.toFixed(1);
export const pt = (x: number, y: number) => `${f1(x)},${f1(y)}`;
/** A polyline through screen points. */
export const polyline = (points: readonly Pt[]) => points.map(([x, y], i) => `${i ? "L" : "M"}${f1(x)} ${f1(y)}`).join("");
/** `n + 1` samples of `fn` from `a` to `b`. */
export const sample = (a: number, b: number, n: number, fn: (x: number) => number): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const x = a + ((b - a) * i) / n;
    return [x, fn(x)] as const;
  });

/** A rectangle of data mapped onto the page: `sx`, `sy` take data to SVG units. */
export interface Plot {
  w: number;
  h: number;
  m: { l: number; r: number; t: number; b: number };
  x: readonly [number, number];
  y: readonly [number, number];
  sx: (v: number) => number;
  sy: (v: number) => number;
  /** Data points to an SVG path, with points outside the y range clipped to it. */
  line: (points: readonly Pt[]) => string;
}

export function plot(w: number, h: number, m: Plot["m"], x: Plot["x"], y: Plot["y"]): Plot {
  const sx = (v: number) => m.l + ((v - x[0]) / (x[1] - x[0])) * (w - m.l - m.r);
  const sy = (v: number) => m.t + (1 - (v - y[0]) / (y[1] - y[0])) * (h - m.t - m.b);
  const clip = (v: number) => Math.min(Math.max(v, y[0] - (y[1] - y[0]) * 0.02), y[1] + (y[1] - y[0]) * 0.02);
  return { w, h, m, x, y, sx, sy, line: (points) => polyline(points.map(([a, b]) => [sx(a), sy(clip(b))] as const)) };
}

/** The SVG of a figure: scales with its box, never taller than its aspect ratio allows. */
export function Svg({ w, h, label, children, className = "mx-auto max-w-md" }: { w: number; h: number; label: string; children: ReactNode; className?: string }) {
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} className={`block h-auto w-full ${className}`}>
      {children}
    </svg>
  );
}

/** Text with a halo of the surface color, so it stays legible over lines and fills. */
export function Text({
  x,
  y,
  children,
  anchor = "start",
  color = C.ink,
  size = 14,
  weight,
  italic,
  baseline,
}: {
  x: number;
  y: number;
  children: ReactNode;
  anchor?: "start" | "middle" | "end";
  color?: string;
  size?: number;
  weight?: "bold";
  italic?: boolean;
  baseline?: "middle" | "hanging";
}) {
  return (
    <text
      x={f1(x)}
      y={f1(y)}
      textAnchor={anchor}
      dominantBaseline={baseline}
      fill={color}
      fontSize={size}
      fontWeight={weight}
      fontStyle={italic ? "italic" : undefined}
      stroke="var(--surface)"
      strokeWidth={3.5}
      strokeLinejoin="round"
      paintOrder="stroke"
    >
      {children}
    </text>
  );
}

/** Grid lines, tick labels and axis names. `fmt` formats a tick (a true minus sign for negatives by default). */
export function Axes({
  p,
  xs,
  ys,
  xLabel,
  yLabel,
  fmtX = minus,
  fmtY = minus,
  zero = true,
}: {
  p: Plot;
  xs: readonly number[];
  ys: readonly number[];
  xLabel?: string;
  yLabel?: string;
  fmtX?: (v: number) => string;
  fmtY?: (v: number) => string;
  zero?: boolean;
}) {
  const { m, w, h } = p;
  return (
    <g fontSize={12.5} fill={C.muted}>
      {ys.map((v) => (
        <g key={`y${v}`}>
          <line x1={m.l} x2={w - m.r} y1={f1(p.sy(v))} y2={f1(p.sy(v))} stroke={C.border} strokeWidth={zero && v === 0 ? 1.6 : 1} />
          <text x={m.l - 6} y={f1(p.sy(v))} textAnchor="end" dominantBaseline="middle" className="font-mono">
            {fmtY(v)}
          </text>
        </g>
      ))}
      {xs.map((v) => (
        <g key={`x${v}`}>
          <line x1={f1(p.sx(v))} x2={f1(p.sx(v))} y1={m.t} y2={h - m.b} stroke={C.border} strokeWidth={zero && v === 0 ? 1.6 : 1} />
          <text x={f1(p.sx(v))} y={h - m.b + 16} textAnchor="middle" className="font-mono">
            {fmtX(v)}
          </text>
        </g>
      ))}
      {xLabel && (
        <text x={w - m.r} y={h - 3} textAnchor="end" fontSize={13}>
          {xLabel}
        </text>
      )}
      {yLabel && (
        <text x={3} y={m.t - 9} fontSize={13}>
          {yLabel}
        </text>
      )}
    </g>
  );
}

/** A tick label: a true minus sign, and the reader's decimal mark when one is given. */
export function minus(v: number): string {
  return v < 0 ? `−${-v}` : `${v}`;
}
export const decimalOf = (locale: Locale): "." | "," => (locale === "es" ? "," : ".");
export const tick = (locale: Locale) => (v: number) => minus(v).replace(".", decimalOf(locale));

export function Arrow({ from, to, color, width = 2.25, head = 9, dashed }: { from: Pt; to: Pt; color: string; width?: number; head?: number; dashed?: boolean }) {
  const [x0, y0] = from;
  const [x1, y1] = to;
  const a = Math.atan2(y1 - y0, x1 - x0);
  const left = [x1 - head * Math.cos(a - 0.42), y1 - head * Math.sin(a - 0.42)] as const;
  const right = [x1 - head * Math.cos(a + 0.42), y1 - head * Math.sin(a + 0.42)] as const;
  return (
    <g>
      <line x1={f1(x0)} y1={f1(y0)} x2={f1(x1 - head * 0.6 * Math.cos(a))} y2={f1(y1 - head * 0.6 * Math.sin(a))} stroke={color} strokeWidth={width} strokeDasharray={dashed ? "4 3" : undefined} />
      <polygon points={`${pt(x1, y1)} ${pt(...left)} ${pt(...right)}`} fill={color} />
    </g>
  );
}

/** A numbered marker in a drawing, matched by a note of the same number below it (see `Annotated`). */
export function Callout({ n, x, y }: { n: number; x: number; y: number }) {
  return (
    <g aria-hidden="true">
      <circle cx={f1(x)} cy={f1(y)} r={10.5} fill={C.ink} stroke={C.surface} strokeWidth={2} />
      <text x={f1(x)} y={f1(y)} textAnchor="middle" dominantBaseline="central" fill={C.surface} fontSize={13} fontWeight="bold">
        {n}
      </text>
    </g>
  );
}

/**
 * An annotated diagram: the drawing carries numbered markers, and the notes are real text under it, which a
 * phone shows at full size and a screen reader reads in order.
 */
export function Annotated({ children, notes }: { children: ReactNode; notes: readonly ReactNode[] }) {
  return (
    <div>
      {children}
      <ol className="mx-auto mt-4 grid max-w-xl gap-2 text-sm leading-relaxed">
        {notes.map((note, i) => (
          <li key={i} className="flex gap-2.5">
            <span aria-hidden="true" className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-surface">
              {i + 1}
            </span>
            <span>{note}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** A step sequence: small drawings in order, each with its title and a line of text; four go two across on a phone, three stay in one row. */
export function Sequence({ items, label }: { items: readonly { title: ReactNode; svg: ReactNode; text?: ReactNode }[]; label?: string }) {
  return (
    <ol aria-label={label} className={`grid ${items.length === 3 ? "grid-cols-3 gap-2 sm:gap-3" : "grid-cols-2 gap-3 sm:grid-cols-4"}`}>
      {items.map((it, i) => (
        <li key={i} className="flex flex-col rounded-xl border border-border bg-ground p-2.5">
          <p className="flex items-baseline gap-1.5 text-sm font-bold">
            <span className="font-mono text-xs text-muted">{i + 1}</span>
            {it.title}
          </p>
          <div className="mt-1">{it.svg}</div>
          {it.text && <p className="mt-1 text-xs leading-relaxed text-muted">{it.text}</p>}
        </li>
      ))}
    </ol>
  );
}

/** A side-by-side comparison: two (or three) panels with their titles, stacked on a phone. */
export function Comparison({ items }: { items: readonly { title: ReactNode; svg: ReactNode; text?: ReactNode }[] }) {
  return (
    <div className={`grid gap-3 ${items.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
      {items.map((it, i) => (
        <div key={i} className="flex flex-col rounded-xl border border-border bg-ground p-3">
          <p className="text-sm font-bold">{it.title}</p>
          <div className="mt-2">{it.svg}</div>
          {it.text && <p className="mt-2 text-sm leading-relaxed text-muted">{it.text}</p>}
        </div>
      ))}
    </div>
  );
}

/** A legend: identity never rests on color alone, so every entry also shows its dash or its mark. `dash` is a dash pattern, or `true` for the usual one. */
export function Legend({ items }: { items: readonly { label: ReactNode; color: string; dash?: boolean | string; dot?: boolean; area?: boolean }[] }) {
  return (
    <ul className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm">
      {items.map((it, i) => (
        <li key={i} className="flex items-center gap-2">
          <svg aria-hidden="true" width="26" height="10" viewBox="0 0 26 10">
            {it.area ? (
              <rect x="1" y="1" width="24" height="8" rx="2" fill={it.color} opacity="0.35" />
            ) : it.dot ? (
              <circle cx="13" cy="5" r="4" fill={it.color} />
            ) : (
              <line x1="1" y1="5" x2="25" y2="5" stroke={it.color} strokeWidth="2.5" strokeDasharray={typeof it.dash === "string" ? it.dash : it.dash ? "5 3" : undefined} />
            )}
          </svg>
          {it.label}
        </li>
      ))}
    </ul>
  );
}

/** The same data as a figure's plot, for screen readers. */
export function DataTable({ head, rows }: { head: readonly string[]; rows: readonly (readonly string[])[] }) {
  return (
    <table className="sr-only">
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {r.map((c, j) => (
              <td key={j}>{c}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
