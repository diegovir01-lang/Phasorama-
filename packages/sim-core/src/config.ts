import { z } from "zod";
import type { Run, RunConfig, RunLimits, SimModule } from "./contract.js";

/** Time at frame k: t0 + (k * substeps) * dt. Never accumulated, so it is exact however a run is sliced. */
export function frameTime(config: Pick<RunConfig<unknown>, "t0" | "substeps" | "dt">, k: number): number {
  return (config.t0 ?? 0) + k * config.substeps * config.dt;
}

/** A read-only view of trajectory `traj` at frame `k`, without copying. */
export function stateAt(run: Pick<Run<unknown>, "dim" | "timeline" | "frameCount">, traj: number, k: number): Float64Array {
  const tl = run.timeline[traj];
  if (!tl) throw new RangeError(`no trajectory ${traj}`);
  if (!Number.isInteger(k) || k < 0 || k >= run.frameCount) throw new RangeError(`frame ${k} out of range`);
  return tl.subarray(k * run.dim, (k + 1) * run.dim);
}

export class RunConfigError extends Error {
  constructor(
    message: string,
    readonly issues: readonly string[] = [],
  ) {
    super(message);
    this.name = "RunConfigError";
  }
}

function configSchema<P>(schema: z.ZodType<P>, limits: RunLimits) {
  return z
    .strictObject({
      simId: z.string(),
      simVersion: z.string(),
      params: schema,
      initial: z
        .array(z.array(z.number()).length(limits.dim))
        .min(1)
        .max(limits.maxTrajectories),
      seed: z.int().min(0).max(0xffffffff),
      dt: z.number().min(limits.dt.min).max(limits.dt.max),
      substeps: z.int().min(1).max(limits.maxSubsteps),
      frames: z.int().min(0).max(limits.maxFrames),
      t0: z.number().optional(),
    })
    .refine((c) => c.frames * c.substeps * c.initial.length <= limits.maxSteps, {
      message: `too many integration steps (limit ${limits.maxSteps})`,
    });
}

/**
 * Validates untrusted input (a share link, a saved experiment, a video script) against a simulation module.
 * Rejects unknown keys, a different sim id or version, non-finite numbers and runs beyond the module's limits.
 */
export function parseRunConfig<P>(
  mod: Pick<SimModule<P>, "id" | "version" | "schema" | "limits">,
  input: unknown,
): RunConfig<P> {
  const result = configSchema(mod.schema, mod.limits).safeParse(input);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`);
    throw new RunConfigError(`invalid run config for ${mod.id}`, issues);
  }
  const c = result.data;
  if (c.simId !== mod.id) throw new RunConfigError(`config is for "${c.simId}", not "${mod.id}"`);
  if (c.simVersion !== mod.version) {
    throw new RunConfigError(`config targets ${mod.id}@${c.simVersion}, but this build has ${mod.version}`);
  }
  const config: RunConfig<P> = {
    simId: c.simId,
    simVersion: c.simVersion,
    params: c.params as P,
    initial: c.initial,
    seed: c.seed,
    dt: c.dt,
    substeps: c.substeps,
    frames: c.frames,
  };
  if (c.t0 !== undefined) config.t0 = c.t0;
  return config;
}
