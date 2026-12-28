import type { ReactNode } from "react";
import type { FIGURE_IDS } from "../figure-ids";
import type { FigureProps } from "./kit";
import { COUPLED_FIGURES } from "./coupled";
import { LINEAR_FIGURES } from "./linear";
import { LOGISTIC_FIGURES } from "./logistic";
import { LORENZ_FIGURES } from "./lorenz";
import { LV_FIGURES } from "./lv";
import { MAPS_FIGURES } from "./maps";
import { ORBIT_FIGURES } from "./orbit";
import { PENDULUM_FIGURES } from "./pendulum";
import { PROJECTILE_FIGURES } from "./projectile";
import { MOTION_FIGURES } from "./motion";
import { NEWTON_FIGURES } from "./newton";
import { WORK_FIGURES } from "./work";
import { ENERGY_FIGURES } from "./energy";
import { CONSERVATION_FIGURES } from "./conservation";
import { RESONANCE_FIGURES } from "./resonance";
import { RIEMANN_FIGURES } from "./riemann";
import { SIR_FIGURES } from "./sir";
import { STRING_FIGURES } from "./string";
import { TAYLOR_FIGURES } from "./taylor";
import { VDP_FIGURES } from "./vdp";
import { WELL_FIGURES } from "./well";

export type { FigureProps } from "./kit";

/**
 * The lessons' static figures (ADR-030, ADR-033): SVG drawn on the server from the units' own models, never
 * images with numbers baked in. A figure's text is in both languages beside its geometry; its caption is in
 * the lesson.
 */
export const FIGURES: Record<(typeof FIGURE_IDS)[number], (props: FigureProps) => ReactNode> = {
  ...PENDULUM_FIGURES,
  ...LORENZ_FIGURES,
  ...TAYLOR_FIGURES,
  ...LINEAR_FIGURES,
  ...VDP_FIGURES,
  ...LV_FIGURES,
  ...RESONANCE_FIGURES,
  ...SIR_FIGURES,
  ...MAPS_FIGURES,
  ...RIEMANN_FIGURES,
  ...LOGISTIC_FIGURES,
  ...WELL_FIGURES,
  ...ORBIT_FIGURES,
  ...COUPLED_FIGURES,
  ...STRING_FIGURES,
  ...PROJECTILE_FIGURES,
  ...MOTION_FIGURES,
  ...NEWTON_FIGURES,
  ...WORK_FIGURES,
  ...ENERGY_FIGURES,
  ...CONSERVATION_FIGURES,
};

/**
 * A figure with its caption. `bare` draws it alone, for a question's figure or a derivation step, which
 * already sit in their own box.
 */
export function Figure({ id, caption, bare, ...props }: FigureProps & { id: string; caption?: ReactNode; bare?: boolean }) {
  const Draw = FIGURES[id as (typeof FIGURE_IDS)[number]];
  if (!Draw) throw new Error(`No figure named "${id}"`);
  if (bare) return <Draw {...props} />;
  return (
    <figure className="my-8 rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <Draw {...props} />
      {caption && <figcaption className="mt-4 text-sm leading-relaxed text-muted">{caption}</figcaption>}
    </figure>
  );
}
