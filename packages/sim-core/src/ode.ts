import type { Run, RunConfig, Runner } from "./contract";
import type { Derivative } from "./numerics/rk4";
import { createTrajectoryIntegrator, type TrajectoryIntegrator } from "./numerics/trajectory";

function integrators<P>(config: RunConfig<P>, f: Derivative, dim: number): TrajectoryIntegrator[] {
  return config.initial.map((y0) =>
    createTrajectoryIntegrator({ f, dim, y0, t0: config.t0 ?? 0, dt: config.dt, substeps: config.substeps, frames: config.frames }),
  );
}

/** `simulate` for an ODE simulation: every initial state integrated with fixed-step RK4 to the last frame. */
export function simulateOde<P, S>(config: RunConfig<P>, f: Derivative, dim: number, scene: S): Run<P, S> {
  const its = integrators(config, f, dim);
  for (const it of its) it.advance(config.frames);
  return { config, frameCount: config.frames + 1, dim, timeline: its.map((it) => it.timeline), scene };
}

/** The streaming twin of `simulateOde`: same integrators, so the finished timeline has the same bytes. */
export function createOdeRunner<P, S>(config: RunConfig<P>, f: Derivative, dim: number, scene: S): Runner<P, S> {
  const its = integrators(config, f, dim);
  const run: Run<P, S> = { config, frameCount: config.frames + 1, dim, timeline: its.map((it) => it.timeline), scene };
  const ready = () => its.reduce((m, it) => Math.min(m, it.ready), Infinity);
  return {
    run,
    get ready() {
      return ready();
    },
    advance(maxFrames) {
      for (const it of its) it.advance(maxFrames);
      return ready();
    },
  };
}
