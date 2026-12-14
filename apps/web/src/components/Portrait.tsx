import { vanDerPolPortrait } from "@/lib/portrait";

const SERIES = ["var(--series-1)", "var(--series-2)", "var(--series-3)"];

/** Server component: the trajectories are integrated at build time, so the page ships no simulation JavaScript. */
export function Portrait({ label, caption }: { label: string; caption: string }) {
  const p = vanDerPolPortrait();
  return (
    <figure className="m-0">
      <svg
        viewBox={`0 0 ${p.width} ${p.height}`}
        role="img"
        aria-label={label}
        className="h-auto w-full rounded-2xl border border-border bg-surface"
      >
        <line x1="0" y1={p.origin[1]} x2={p.width} y2={p.origin[1]} stroke="var(--border)" strokeWidth="1" />
        <line x1={p.origin[0]} y1="0" x2={p.origin[0]} y2={p.height} stroke="var(--border)" strokeWidth="1" />
        {p.paths.map((d, i) => (
          <path key={i} d={d} fill="none" stroke={SERIES[i]} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {p.starts.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="5" fill={SERIES[i]} stroke="var(--surface)" strokeWidth="2" />
        ))}
        {/* Unstable equilibrium: hollow. */}
        <circle cx={p.origin[0]} cy={p.origin[1]} r="5" fill="var(--surface)" stroke="var(--ink)" strokeWidth="2" />
      </svg>
      <figcaption className="mt-3 text-sm text-muted">{caption}</figcaption>
    </figure>
  );
}
