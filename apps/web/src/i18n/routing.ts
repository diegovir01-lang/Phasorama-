import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "es"],
  defaultLocale: "en",
  // Localized paths: /en/simulations/pendulum and /es/simulaciones/pendulo. The [slug] itself is localized
  // by each simulation's meta.slug.
  pathnames: {
    "/": "/",
    "/simulations/[slug]": { en: "/simulations/[slug]", es: "/simulaciones/[slug]" },
    "/privacy": { en: "/privacy", es: "/privacidad" },
    "/pricing": { en: "/pricing", es: "/precios" },
    "/account": { en: "/account", es: "/cuenta" },
    "/terms": { en: "/terms", es: "/terminos" },
    "/refunds": { en: "/refunds", es: "/reembolsos" },
  },
});

export type AppLocale = (typeof routing.locales)[number];
