import { defineRouting } from "next-intl/routing";
import { LEARN_PATHNAMES } from "../lib/learn/paths";

export const routing = defineRouting({
  locales: ["en", "es"],
  defaultLocale: "en",
  // Localized paths: /en/learn/physics/... and /es/aprender/fisica/... Every [segment] is localized too, by
  // the catalog's slugs (src/content/learn).
  pathnames: {
    "/": "/",
    ...LEARN_PATHNAMES,
    "/privacy": { en: "/privacy", es: "/privacidad" },
    "/pricing": { en: "/pricing", es: "/precios" },
    "/account": { en: "/account", es: "/cuenta" },
    "/terms": { en: "/terms", es: "/terminos" },
    "/refunds": { en: "/refunds", es: "/reembolsos" },
  },
});

export type AppLocale = (typeof routing.locales)[number];
