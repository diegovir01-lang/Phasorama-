"use client";

import { formatTick, niceTicks } from "@phasorama/sim-core";
import { useEffect, useRef, useState, type PointerEvent } from "react";

export interface Axis {
  min: number;
  max: number;
  label: string;
  /** About how many tick intervals. */
  ticks?: number;
  /** Tick label; defaults to the tick's own decimals. */
  format?: (value: number) => string;
}

export interface Series {
  id: string;
  label: string;
  /** Sorted by x. */
  points: readonly (readonly [number, number])[];
  /** One of the three series colors (--series-1..3), whose meaning each unit fixes, or a neutral ink. */
  color: SeriesColor;
  /** Dashed or dotted, so two series never differ by color alone. */
  dash?: boolean | "dot";
}

export type SeriesColor = 1 | 2 | 3 | "ink" | "muted";
export const colorVar = (c: SeriesColor) => (typeof c === "number" ? `var(--series-${c})` : `var(--${c})`);
const dashArray = (d: Series["dash"], long: string) => (d === "dot" ? "2 4" : d ? long : undefined);

export type Guide =
  | { kind: "hline"; y: number; label?: string }
  | { kind: "vline"; x: number; label?: string }
  | { kind: "bracket"; x0: number; x1: number; y: number; label: string };

const MARGIN = { top: 14, right: 16, bottom: 46, left: 58 };

/** The value of a sorted polyline at x, by linear interpolation (NaN outside it). */
export function valueAt(points: Series["points"], x: number): number {
  if (points.length === 0) return Number.NaN;
  const first = points[0]!;
  const last = points[points.length - 1]!;
  if (x < first[0] || x > last[0]) return Number.NaN;
  let lo = 0;
  let hi = points.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (points[mid]![0] <= x) lo = mid;
    else hi = mid;
  }
  const [x0, y0] = points[lo]!;
  const [x1, y1] = points[hi]!;
  return x1 === x0 ? y0 : y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
}

/** The container's width, for text that stays readable at any size (an SVG viewBox would shrink it). */
function useWidth(fallback: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const w = Math.round(entry?.contentRect.width ?? fallback);
      if (w > 0) setWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fallback]);
  return [ref, width] as const;
}

/**
 * A line chart for the lessons' interactive graphs: thin lines, a recessive grid, a legend when there is more
 * than one series (each also told apart by its dash), and a marker the reader moves with the graph's slider or
 * by dragging across the plot. The values at the marker are printed by the graph itself, under the plot, so
 * nothing depends on hovering.
 */
export function Plot({
  x,
  y,
  series,
  guides = [],
  marker,
  decimal,
  label,
}: {
  x: Axis;
  y: Axis;
  series: readonly Series[];
  guides?: readonly Guide[];
  marker?: { x: number; onChange: (x: number) => void; step?: number };
  decimal: "." | ",";
  label: string;
}) {
  const [box, width] = useWidth(640);
  const height = Math.round(Math.min(360, Math.max(220, width * 0.56)));
  const plotW = width - MARGIN.left - MARGIN.right;
  const plotH = height - MARGIN.top - MARGIN.bottom;
  const sx = (v: number) => MARGIN.left + ((v - x.min) / (x.max - x.min)) * plotW;
  const sy = (v: number) => MARGIN.top + (1 - (v - y.min) / (y.max - y.min)) * plotH;
  const xt = niceTicks(x.min, x.max, Math.max(2, Math.min(x.ticks ?? 6, Math.floor(plotW / 70))));
  const yt = niceTicks(y.min, y.max, y.ticks ?? 5);
  const fx = x.format ?? ((v: number) => formatTick(v, xt, decimal));
  const fy = y.format ?? ((v: number) => formatTick(v, yt, decimal));
  const clipY = (v: number) => Math.max(y.min - (y.max - y.min), Math.min(y.max + (y.max - y.min), v));

  const path = (s: Series) => {
    let d = "";
    let pen = false;
    for (const [px, py] of s.points) {
      if (!Number.isFinite(py)) {
        pen = false;
        continue;
      }
      d += `${pen ? "L" : "M"}${sx(px).toFixed(1)},${sy(clipY(py)).toFixed(1)}`;
      pen = true;
    }
    return d;
  };

  const dragging = useRef(false);
  const moveTo = (e: PointerEvent<SVGSVGElement>) => {
    if (!marker) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * width;
    let v = x.min + ((px - MARGIN.left) / plotW) * (x.max - x.min);
    v = Math.max(x.min, Math.min(x.max, v));
    if (marker.step) v = Math.round(v / marker.step) * marker.step;
    marker.onChange(v);
  };

  const clipId = `clip-${label.replace(/[^a-z0-9]/gi, "").slice(0, 24)}`;
  return (
    <div ref={box} className="w-full">
      {series.length > 1 && (
        <ul className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink">
          {series.map((s) => (
            <li key={s.id} className="flex items-center gap-2">
              <svg width="28" height="10" aria-hidden="true">
                <line x1="1" y1="5" x2="27" y2="5" stroke={colorVar(s.color)} strokeWidth="2.5" strokeDasharray={dashArray(s.dash, "5 4")} />
              </svg>
              {s.label}
            </li>
          ))}
        </ul>
      )}
      <svg
        role="img"
        aria-label={label}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="block max-w-full touch-pan-y select-none"
        onPointerDown={(e) => {
          if (!marker) return;
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          moveTo(e);
        }}
        onPointerMove={(e) => dragging.current && moveTo(e)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={MARGIN.left} y={MARGIN.top} width={plotW} height={plotH} />
          </clipPath>
        </defs>
        {yt.values.map((v) => (
          <g key={`y${v}`}>
            <line x1={MARGIN.left} x2={MARGIN.left + plotW} y1={sy(v)} y2={sy(v)} stroke="var(--border)" strokeWidth="1" />
            <text x={MARGIN.left - 8} y={sy(v)} dy="0.32em" textAnchor="end" className="fill-muted font-mono text-[12px]">
              {fy(v)}
            </text>
          </g>
        ))}
        {xt.values.map((v) => (
          <g key={`x${v}`}>
            <line x1={sx(v)} x2={sx(v)} y1={MARGIN.top} y2={MARGIN.top + plotH} stroke="var(--border)" strokeWidth="1" />
            <text x={sx(v)} y={MARGIN.top + plotH + 18} textAnchor="middle" className="fill-muted font-mono text-[12px]">
              {fx(v)}
            </text>
          </g>
        ))}
        <text x={MARGIN.left + plotW / 2} y={height - 6} textAnchor="middle" className="fill-muted text-[13px]">
          {x.label}
        </text>
        <text transform={`translate(14 ${MARGIN.top + plotH / 2}) rotate(-90)`} textAnchor="middle" className="fill-muted text-[13px]">
          {y.label}
        </text>
        <g clipPath={`url(#${clipId})`}>
          {guides.map((g, i) => {
            if (g.kind === "hline")
              return (
                <g key={i}>
                  <line x1={MARGIN.left} x2={MARGIN.left + plotW} y1={sy(g.y)} y2={sy(g.y)} stroke="var(--muted)" strokeWidth="1" strokeDasharray="2 4" />
                  {g.label && (
                    <text x={MARGIN.left + plotW - 4} y={sy(g.y) - 5} textAnchor="end" className="fill-muted text-[12px]">
                      {g.label}
                    </text>
                  )}
                </g>
              );
            if (g.kind === "vline")
              return (
                <g key={i}>
                  <line x1={sx(g.x)} x2={sx(g.x)} y1={MARGIN.top} y2={MARGIN.top + plotH} stroke="var(--muted)" strokeWidth="1" strokeDasharray="2 4" />
                  {g.label && (
                    <text x={sx(g.x) + 5} y={MARGIN.top + 13} className="fill-muted text-[12px]">
                      {g.label}
                    </text>
                  )}
                </g>
              );
            const yy = sy(g.y);
            return (
              <g key={i} className="text-ink">
                <path d={`M${sx(g.x0)},${yy + 5}V${yy}H${sx(g.x1)}V${yy + 5}`} fill="none" stroke="currentColor" strokeWidth="1.5" />
                <text x={(sx(g.x0) + sx(g.x1)) / 2} y={yy - 6} textAnchor="middle" className="fill-ink text-[12px]">
                  {g.label}
                </text>
              </g>
            );
          })}
          {series.map((s) => (
            <path
              key={s.id}
              d={path(s)}
              fill="none"
              stroke={colorVar(s.color)}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeDasharray={dashArray(s.dash, "6 5")}
            />
          ))}
          {marker && Number.isFinite(marker.x) && (
            <g>
              <line x1={sx(marker.x)} x2={sx(marker.x)} y1={MARGIN.top} y2={MARGIN.top + plotH} stroke="var(--ink)" strokeWidth="1" opacity="0.5" />
              {series.map((s) => {
                const v = valueAt(s.points, marker.x);
                if (!Number.isFinite(v) || v < y.min || v > y.max) return null;
                return <circle key={s.id} cx={sx(marker.x)} cy={sy(v)} r="5" fill={colorVar(s.color)} stroke="var(--surface)" strokeWidth="2" />;
              })}
            </g>
          )}
        </g>
        <rect x={MARGIN.left} y={MARGIN.top} width={plotW} height={plotH} fill="none" stroke="var(--border)" />
      </svg>
    </div>
  );
}

/** A row of label–value pairs under a graph: what the marker reads. */
export function Readout({ rows }: { rows: readonly { label: string; value: string; color?: SeriesColor }[] }) {
  return (
    <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
      {rows.map((r) => (
        <div key={r.label} className="flex items-baseline justify-between gap-3 border-b border-border py-1">
          <dt className="flex items-center gap-2 text-muted">
            {r.color && <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: colorVar(r.color) }} />}
            {r.label}
          </dt>
          <dd className="font-mono text-ink tabular-nums">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}
