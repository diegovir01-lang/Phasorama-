import type { MDXContent } from "mdx/types";
import type { SimId } from "@phasorama/sims";
import type { AppLocale } from "@/i18n/routing";

type Article = () => Promise<{ default: MDXContent }>;

/** Each simulation page's article, per locale. A test checks every page in sim-pages.ts has both files. */
export const ARTICLES: Partial<Record<SimId, Record<AppLocale, Article>>> = {
  pendulum: {
    en: () => import("../../../../content/sims/pendulum/en.mdx"),
    es: () => import("../../../../content/sims/pendulum/es.mdx"),
  },
};
