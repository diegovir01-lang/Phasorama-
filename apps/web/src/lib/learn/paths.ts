/**
 * The route patterns of the learning pages (ADR-030), shared by the router (i18n/routing.ts) and the catalog
 * queries. Kept apart from the catalog's data so the router, which every page's browser code loads, stays small.
 */
export const LEARN_PATHNAMES = {
  "/learn": { en: "/learn", es: "/aprender" },
  "/learn/[discipline]": { en: "/learn/[discipline]", es: "/aprender/[discipline]" },
  "/learn/[discipline]/[course]": { en: "/learn/[discipline]/[course]", es: "/aprender/[discipline]/[course]" },
  "/learn/[discipline]/[course]/[unit]": { en: "/learn/[discipline]/[course]/[unit]", es: "/aprender/[discipline]/[course]/[unit]" },
  "/learn/[discipline]/[course]/[unit]/[lesson]": {
    en: "/learn/[discipline]/[course]/[unit]/[lesson]",
    es: "/aprender/[discipline]/[course]/[unit]/[lesson]",
  },
  "/progress": { en: "/progress", es: "/progreso" },
} as const;
