import createMDX from "@next/mdx";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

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

// Simulation pages are MDX in /content (shared with /science). Plugins are named by string so Turbopack can
// load them; KaTeX renders TeX at build time to HTML plus MathML for screen readers, and fails the build on
// invalid TeX instead of printing it.
const withMDX = createMDX({
  extension: /\.mdx$/,
  options: {
    remarkPlugins: [["remark-math"]],
    rehypePlugins: [["rehype-katex", { strict: true, throwOnError: true, output: "htmlAndMathml" }]],
  },
});

export default createNextIntlPlugin("./src/i18n/request.ts")(withMDX(nextConfig));
