import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import createMDX from "@next/mdx";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { KATEX_FONT_DIR, KATEX_PRELOAD_FONTS } from "./src/lib/learn/katex-fonts";
import { KATEX_MACROS } from "./src/lib/learn/katex-macros";
import { SITE_FONT_DIR, SITE_FONTS } from "./src/lib/site-fonts";

/** The one KaTeX of the repository (pnpm-workspace.yaml): the lessons' math, the questions' and the stylesheet. */
const KATEX_VERSION = (createRequire(import.meta.url)("katex/package.json") as { version: string }).version;

// The KaTeX fonts a lesson preloads (src/lib/learn/katex-fonts.ts), copied from the same KaTeX package on every
// build so they can never drift from its stylesheet. public/fonts/katex is not committed.
const katexFonts = join(dirname(createRequire(import.meta.url).resolve("katex/package.json")), "dist", "fonts");
const publicFonts = fileURLToPath(new URL(`./public${KATEX_FONT_DIR}/`, import.meta.url));
mkdirSync(publicFonts, { recursive: true });
for (const font of KATEX_PRELOAD_FONTS) copyFileSync(join(katexFonts, font), join(publicFonts, font));

// The site's own fonts (src/lib/site-fonts.ts), copied the same way from the Fontsource packages they come from.
// public/fonts/site is not committed either.
const siteFonts = fileURLToPath(new URL(`./public${SITE_FONT_DIR}/`, import.meta.url));
mkdirSync(siteFonts, { recursive: true });
for (const { pkg, file } of SITE_FONTS) copyFileSync(join(dirname(createRequire(import.meta.url).resolve(`${pkg}/package.json`)), "files", file), join(siteFonts, file));

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ["@phasorama/sim-core", "@phasorama/sims"],
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // The owner's panel (ADR-026; :path* also matches /admin itself): never cached, never indexed.
      {
        source: "/admin/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};

// Lessons are MDX in /content (ADR-030). Plugins are named by string so Turbopack can load them; KaTeX renders
// TeX at build time to HTML plus MathML for screen readers, and fails the build on invalid TeX instead of
// printing it. Turbopack caches compiled MDX by source and loader options, not by the plugins' versions, and
// Vercel restores that cache: `katexVersion` (ignored by KaTeX) makes a new KaTeX recompile every lesson, so
// no page keeps markup that the new stylesheet no longer styles.
const withMDX = createMDX({
  extension: /\.mdx$/,
  options: {
    remarkPlugins: [["remark-math"]],
    rehypePlugins: [["rehype-katex", { strict: true, throwOnError: true, output: "htmlAndMathml", macros: KATEX_MACROS, katexVersion: KATEX_VERSION }]],
  },
});

export default createNextIntlPlugin("./src/i18n/request.ts")(withMDX(nextConfig));
