import type { Count } from "@/lib/admin-data";

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export const shortDate = (day: string) => `${Number(day.slice(8, 10))} ${MONTHS[Number(day.slice(5, 7)) - 1]}`;

/** A round axis top at or above the largest value: 1, 2, 5 × 10ⁿ. */
function niceMax(v: number): number {
  if (v <= 1) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return ([1, 2, 5, 10].find((m) => m * p >= v) ?? 10) * p;
}

const W = 640;
const H = 180;
const LEFT = 36;
const BOTTOM = 22;
const TOP = 10;

/**
 * One series of daily counts as thin bars: rounded 4 px tops on the baseline, 2 px gaps, a recessive axis
 * with only 0 and the top value, the first and last dates, a tooltip per day (hit area the full column)
 * and the same numbers as a table for screen readers.
 */
export function BarChart({ data, label, unit }: { data: Count[]; label: string; unit: string }) {
  const max = niceMax(Math.max(0, ...data.map((d) => d.count)));
  const plotW = W - LEFT;
  const plotH = H - TOP - BOTTOM;
  const slot = plotW / Math.max(1, data.length);
  const barW = Math.max(1, slot - 2);
  const y = (v: number) => TOP + plotH - (v / max) * plotH;
  const base = y(0);
  return (
    <figure className="mt-4">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={label}>
        <line x1={LEFT} x2={W} y1={y(max)} y2={y(max)} stroke="var(--border)" strokeDasharray="3 3" />
        <text x={LEFT - 6} y={y(max) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">
          {max}
        </text>
        <text x={LEFT - 6} y={base + 4} textAnchor="end" fontSize="11" fill="var(--muted)">
          0
        </text>
        {data.map((d, i) => {
          const x = LEFT + i * slot + 1;
          const h = base - y(d.count);
          const r = Math.min(4, h, barW / 2);
          const top = base - h;
          return (
            <g key={d.key} className="group">
              <title>{`${shortDate(d.key)}: ${d.count} ${unit}`}</title>
              <rect x={x - 1} y={TOP} width={slot} height={plotH} fill="transparent" />
              {d.count > 0 && (
                <path
                  className="transition-opacity group-hover:opacity-70"
                  fill="var(--series-1)"
                  d={`M${x},${base} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${base} Z`}
                />
              )}
            </g>
          );
        })}
        <line x1={LEFT} x2={W} y1={base} y2={base} stroke="var(--muted)" strokeWidth="1" />
        {data.length > 0 && (
          <>
            <text x={LEFT} y={H - 6} fontSize="11" fill="var(--muted)">
              {shortDate(data[0]!.key)}
            </text>
            <text x={W} y={H - 6} textAnchor="end" fontSize="11" fill="var(--muted)">
              {shortDate(data[data.length - 1]!.key)}
            </text>
          </>
        )}
      </svg>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.key}>
              <th scope="row">{shortDate(d.key)}</th>
              <td>{d.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
