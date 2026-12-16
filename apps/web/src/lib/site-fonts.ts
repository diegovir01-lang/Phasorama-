/**
 * The site's four web fonts, body text, bold, headings and numbers, in the two subsets English and Spanish use.
 * Loaded by Fontsource's stylesheets they arrived only once the page was laid out, so the first paint used the
 * fallbacks of globals.css, and a paragraph whose lines broke differently in the fallback rewrapped when the font
 * came (a layout shift of 0.11 on a laboratory page, 0.06 on a lesson). next.config.ts copies these files from
 * the Fontsource packages to SITE_FONT_DIR, site-fonts.css declares them there, and the layout preloads the
 * latin ones, which every page needs.
 */
export const SITE_FONTS = [
  { pkg: "@fontsource/atkinson-hyperlegible", file: "atkinson-hyperlegible-latin-ext-400-normal.woff2", preload: false },
  { pkg: "@fontsource/atkinson-hyperlegible", file: "atkinson-hyperlegible-latin-400-normal.woff2", preload: true },
  { pkg: "@fontsource/atkinson-hyperlegible", file: "atkinson-hyperlegible-latin-ext-700-normal.woff2", preload: false },
  { pkg: "@fontsource/atkinson-hyperlegible", file: "atkinson-hyperlegible-latin-700-normal.woff2", preload: true },
  { pkg: "@fontsource/unbounded", file: "unbounded-latin-ext-600-normal.woff2", preload: false },
  { pkg: "@fontsource/unbounded", file: "unbounded-latin-600-normal.woff2", preload: true },
  { pkg: "@fontsource/dm-mono", file: "dm-mono-latin-ext-400-normal.woff2", preload: false },
  { pkg: "@fontsource/dm-mono", file: "dm-mono-latin-400-normal.woff2", preload: true },
] as const;
export const SITE_FONT_DIR = "/fonts/site";
