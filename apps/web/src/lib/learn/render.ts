/**
 * Turns the short texts of questions (YAML) into HTML on the server (ADR-030): $…$ and $$…$$ as KaTeX,
 * **bold**, *italics*, blank lines as paragraphs, and {{name}} as one of the unit's computed numbers. The
 * texts come from this repository, never from users; everything outside the math is escaped anyway.
 */
import katex from "katex";
import { KATEX_MACROS } from "./katex-macros";

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ESCAPES[c]!);

const tex = (source: string, display: boolean) =>
  katex.renderToString(source, { displayMode: display, throwOnError: true, strict: true, output: "htmlAndMathml", macros: { ...KATEX_MACROS } });

/** One paragraph's worth of text: math, emphasis and values. */
function inline(text: string, values: Readonly<Record<string, string>>): string {
  let html = "";
  // $$…$$ first, then $…$; a dollar sign inside math is not supported (none is needed).
  const pattern = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
  let last = 0;
  for (const m of text.matchAll(pattern)) {
    html += prose(text.slice(last, m.index), values);
    html += m[1] !== undefined ? tex(m[1].trim(), true) : tex(m[2]!, false);
    last = m.index + m[0].length;
  }
  return html + prose(text.slice(last), values);
}

function prose(text: string, values: Readonly<Record<string, string>>): string {
  return escape(text)
    .replace(/\{\{([a-zA-Z0-9]+)\}\}/g, (_, name: string) => {
      const value = values[name];
      if (value === undefined) throw new Error(`no value named "${name}"`);
      return `<span class="whitespace-nowrap tabular-nums">${escape(value)}</span>`;
    })
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>");
}

/** A short text with no paragraphs (an option, a label). */
export function renderInline(text: string, values: Readonly<Record<string, string>> = {}): string {
  return inline(text.trim(), values);
}

/** A text that may have several paragraphs (a prompt, a piece of feedback, a solution). */
export function renderBlock(text: string, values: Readonly<Record<string, string>> = {}): string {
  return text
    .trim()
    .split(/\n\s*\n/)
    .map((p) => `<p>${inline(p.trim().replace(/\s*\n\s*/g, " "), values)}</p>`)
    .join("");
}
