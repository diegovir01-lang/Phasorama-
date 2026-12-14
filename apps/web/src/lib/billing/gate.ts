/**
 * Which URLs are Pro content (ADR-027). The proxy asks this for every page request while billing is on.
 * Both languages' path prefixes and slugs are accepted in any combination, so no spelling of a Pro page's
 * address gets past the gate.
 */
import { registry, type SimId } from "@phasorama/sims";
import { SIM_PAGES } from "../../content/sim-pages";
import type { AppLocale } from "../../i18n/routing";
import { isProSim } from "./plans";

const SIM_PATH = /^\/(en|es)\/(?:simulations|simulaciones)\/([^/]+)\/?$/;

export function proSimAt(pathname: string): { locale: AppLocale; simId: SimId } | null {
  const m = SIM_PATH.exec(pathname);
  if (!m) return null;
  let slug: string;
  try {
    slug = decodeURIComponent(m[2]!);
  } catch {
    return null;
  }
  const page = SIM_PAGES.find((p) => Object.values(registry[p.simId].meta.slug).includes(slug));
  return page && isProSim(page.simId) ? { locale: m[1] as AppLocale, simId: page.simId } : null;
}

/** The page shown in place of a Pro simulation to someone without Pro. Not linked anywhere; never indexed. */
export const lockedPath = (locale: AppLocale, simId: SimId) => `/${locale}/locked/${simId}`;
