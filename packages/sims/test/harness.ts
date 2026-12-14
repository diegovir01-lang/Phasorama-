import { parseRunConfig, type RunConfig, type SimModule, type Theme, type View } from "@phasorama/sim-core";

/** The view and theme every golden draw digest is taken with (brand light theme, 360 × 480, English number format). */
export const STANDARD_VIEW: View = { width: 360, height: 480, text: {}, number: { decimal: ".", digits: 2 } };
export const STANDARD_THEME: Theme = {
  surface: "#ffffff",
  ink: "#211b15",
  muted: "#6b6157",
  grid: "#eae2d6",
  field: "#9c9287",
  series: ["#2457c9", "#e0730e", "#be3d8c"],
  fontSans: '"Atkinson Hyperlegible", sans-serif',
  fontMono: '"DM Mono", monospace',
};

/** A preset turned into a full, validated config, the way a share link or a video script would be. */
export function configFor<P, S>(mod: SimModule<P, S>, preset: string): RunConfig<P> {
  const p = mod.presets[preset];
  if (!p) throw new Error(`${mod.id} has no preset "${preset}"`);
  return parseRunConfig(mod, {
    simId: mod.id,
    simVersion: mod.version,
    seed: 0,
    ...p,
    params: { ...mod.defaults, ...p.params },
  });
}
