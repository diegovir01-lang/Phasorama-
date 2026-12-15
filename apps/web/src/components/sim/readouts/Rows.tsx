/** The laboratory readout's table: what the theory predicts beside what the simulation measured. */
export function ReadoutTable({ title, rows }: { title: string; rows: readonly { label: string; value: string; note?: string | undefined }[] }) {
  return (
    <section aria-label={title} className="mt-6 rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <h3 className="font-mono text-xs tracking-wider text-muted uppercase">{title}</h3>
      <dl className="mt-3 grid gap-x-8 gap-y-1 text-sm md:grid-cols-2">
        {rows.map((r) => (
          <div key={r.label} className="flex items-baseline justify-between gap-4 border-b border-border py-1.5">
            <dt className="text-muted">{r.label}</dt>
            <dd className="text-right">
              <span className="font-mono text-ink tabular-nums">{r.value}</span>
              {r.note && <span className="block text-xs text-muted">{r.note}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
