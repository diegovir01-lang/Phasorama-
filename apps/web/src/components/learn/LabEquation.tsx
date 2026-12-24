import katex from "katex";
import type { SimId } from "@phasorama/sims";
import { LAB_EQUATIONS } from "../../content/learn/lab-equations";
import { KATEX_MACROS } from "../../lib/learn/katex-macros";

/**
 * The equation a laboratory integrates, set on the server above its player (ADR-039). What the controls change is
 * marked by `\p{…}`: a \textcolor, which strict KaTeX allows without `trust`; the stylesheet (globals.css) gives
 * it the theme's primary color and an underline, so the mark follows dark mode and does not rest on color alone.
 * The legend under it repeats the controls' own labels.
 */
export function labEquationHtml(id: SimId): string {
  return katex.renderToString(LAB_EQUATIONS[id].tex, {
    displayMode: true,
    throwOnError: true,
    strict: true,
    output: "htmlAndMathml",
    macros: { ...KATEX_MACROS, "\\p": "\\textcolor{blue}{#1}" },
  });
}

export function LabEquation({
  id,
  title,
  lead,
  groups,
  note,
}: {
  id: SimId;
  title: string;
  lead: string;
  groups: readonly { name: string; labels: readonly string[] }[];
  note?: string | undefined;
}) {
  return (
    <section aria-label={title} className="lab-equation mt-8 rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <h3 className="font-mono text-xs tracking-wider text-muted uppercase">{title}</h3>
      <div className="mt-1" dangerouslySetInnerHTML={{ __html: labEquationHtml(id) }} />
      <p className="text-sm text-muted">{lead}</p>
      <dl className="mt-2 grid gap-y-1 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-4">
        {groups
          .filter((g) => g.labels.length > 0)
          .map((g) => (
            <div key={g.name} className="contents">
              <dt className="font-mono text-xs tracking-wider text-muted uppercase sm:pt-0.5">{g.name}</dt>
              <dd className="mb-1 sm:mb-0">
                <ul className="space-y-0.5">
                  {g.labels.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              </dd>
            </div>
          ))}
      </dl>
      {note && <p className="mt-2 text-sm text-muted">{note}</p>}
    </section>
  );
}
