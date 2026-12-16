/**
 * The three KaTeX fonts nearly every equation uses: upright text and digits, italic variables, and the first
 * size of delimiters. KaTeX's stylesheet loads them only once it meets the math, so the math is first laid out
 * with a fallback font and moves when they arrive (a layout shift of 0.19 on a lesson with equations near its
 * top). next.config.ts copies them from the repository's one KaTeX to KATEX_FONT_DIR, katex-fonts.css points
 * KaTeX's families at that address, and the lesson page preloads them.
 */
export const KATEX_PRELOAD_FONTS = ["KaTeX_Main-Regular.woff2", "KaTeX_Math-Italic.woff2", "KaTeX_Size1-Regular.woff2"] as const;
export const KATEX_FONT_DIR = "/fonts/katex";
