import { parseRunConfig, RecordingCtx, timelineDigest, type AnySimModule, type RunConfig, type SimModule, type Theme, type View } from "@phasorama/sim-core";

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

/** What a golden file pins for one simulation: per preset, the timeline digest and three draw digests. */
export interface Golden {
  id: string;
  version: string;
  presets: Record<string, { timeline: string; draw: Record<string, string> }>;
}

/**
 * Runs every preset of a module and digests its numbers and its first, middle and last frames. The same
 * function runs in Node (golden.test.ts) and in each browser engine (cross-engine/run.mjs), so they can only
 * agree if the engines compute the same bits.
 */
export function goldenOf(mod: AnySimModule): Golden {
  const golden: Golden = { id: mod.id, version: mod.version, presets: {} };
  for (const name of Object.keys(mod.presets).sort()) {
    const config = configFor(mod, name);
    const run = mod.simulate(config);
    const draw: Record<string, string> = {};
    // The last frame the run holds: config.frames, or earlier for a run that ends by itself (a ball that lands).
    const last = run.frameCount - 1;
    for (const k of [0, Math.floor(last / 2), last]) {
      const ctx = new RecordingCtx();
      mod.draw(ctx, run, k, STANDARD_VIEW, STANDARD_THEME);
      draw[String(k)] = ctx.digest();
    }
    golden.presets[name] = { timeline: timelineDigest(run), draw };
  }
  return golden;
}
