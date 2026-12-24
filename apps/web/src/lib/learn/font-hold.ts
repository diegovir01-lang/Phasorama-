/**
 * Holding a lesson's body back until its fonts are there (ADR-037).
 *
 * The lesson page preloads KaTeX's fonts (katex-fonts.ts) and the layout preloads the site's (site-fonts.ts), but
 * on a slow connection they can still arrive after the page is first drawn. Until then the text is laid out in the
 * metric-matched fallbacks, and a paragraph whose lines happen to break differently rewraps when the font comes,
 * moving everything under it: a layout shift of up to 0.13 on the live site for KaTeX's fonts and up to 0.25 for
 * the body text's, on a phone. No fallback matches letter by letter, so the cure is not to draw the body until its
 * fonts can be used: a small script, run where the body starts, hides it while any of `FONT_HOLD_FONTS` is still
 * loading, and shows it as soon as they all are, or `FONT_HOLD_LIMIT_MS` after the page was requested, whichever
 * comes first. The header, title and summary are drawn as before. Hidden content is not counted as moving, and
 * appearing is not a shift.
 *
 * Without JavaScript, or without the CSS Font Loading API, nothing is hidden. The script hides by adding a style
 * element to the head, not by touching an element React renders, so hydration finds the page as the server sent it.
 * It runs once, when the page is first loaded: a lesson reached by a link inside the site is drawn by React, which
 * does not run inline scripts, and by then the fonts are loaded anyway.
 */

/** The faces whose late arrival rewraps a lesson's text, as `document.fonts.load` expects them. */
export const FONT_HOLD_FONTS = [
  "1em KaTeX_Main",
  "italic 1em KaTeX_Math",
  "1em 'Atkinson Hyperlegible'",
  "700 1em 'Atkinson Hyperlegible'",
] as const;

/** The longest the body is held, counted from when the page was requested. */
export const FONT_HOLD_LIMIT_MS = 2000;

/** The attribute that marks the element held back. */
export const FONT_HOLD_ATTRIBUTE = "data-font-hold";

/** The inline script. Plain ES5 in one statement, so that it runs in any browser that runs scripts at all. */
export const FONT_HOLD_SCRIPT = `(function () {
  var f = document.fonts;
  if (!f || !f.load || !f.check || !window.Promise) return;
  var fonts = ${JSON.stringify(FONT_HOLD_FONTS)};
  var pending = fonts.filter(function (font) { return !f.check(font); });
  var left = ${FONT_HOLD_LIMIT_MS} - (window.performance && performance.now ? performance.now() : 0);
  if (!pending.length || left <= 0) return;
  var style = document.createElement("style");
  style.textContent = "[${FONT_HOLD_ATTRIBUTE}]{visibility:hidden}";
  document.head.appendChild(style);
  var show = function () { if (style.parentNode) style.parentNode.removeChild(style); };
  Promise.all(pending.map(function (font) { return f.load(font); })).then(show, show);
  setTimeout(show, left);
})();`;
