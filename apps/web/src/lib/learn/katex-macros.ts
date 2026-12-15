/**
 * TeX macros for lessons and questions (ADR-033). `\hl{…}` highlights the term a derivation step changes. It
 * is a \colorbox, which strict KaTeX allows without `trust`; the stylesheet (globals.css) replaces its color
 * with the theme's highlight and adds an underline, so the mark does not rest on color alone and follows dark
 * mode. Display math only: the box sets its content in display style.
 */
export const KATEX_MACROS: Record<string, string> = {
  "\\hl": "\\colorbox{yellow}{$\\displaystyle #1$}",
};
