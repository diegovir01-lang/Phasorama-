import {
  classifyEquilibrium,
  eigen2,
  integrateTrajectory,
  type Classification,
  type Complex,
  type Derivative,
  type RunConfig,
  type VectorField,
  type Window2D,
} from "@phasorama/sim-core";
import { z } from "zod";

/** x' = y, y' = μ (1 − x²) y − x. μ = 0 is the harmonic oscillator; μ > 0 has one attracting limit cycle. */
export const schema = z.strictObject({
  mu: z.number().min(0).max(5).meta({ step: 0.05 }),
});
export type VdpParams = z.infer<typeof schema>;

export interface VdpScene {
  /** Default plotting window: covers the limit cycle and every start, symmetric about the origin. */
  window: Window2D;
  equilibrium: { x: number; y: number; eigenvalues: [Complex, Complex]; classification: Classification };
}

export function vectorField(mu: number): VectorField {
  return (y, out) => {
    out[0] = y[1]!;
    out[1] = mu * (1 - y[0]! * y[0]!) * y[1]! - y[0]!;
  };
}

export function derivative(mu: number): Derivative {
  const f = vectorField(mu);
  return (_t, y, out) => f(y, out);
}

const roundUp = (v: number) => Math.ceil(v * 2) / 2;

/**
 * The scene depends only on the config, never on the computed timeline, so `simulate` and a streaming runner
 * share it from the first frame. The window comes from a coarse probe of the limit cycle (from (2, 0), the
 * cycle's x-amplitude for every μ) plus the starting points, padded by 15 % and rounded to halves.
 */
export function sceneFor(config: RunConfig<VdpParams>): VdpScene {
  const { mu } = config.params;
  const probe = integrateTrajectory({ f: derivative(mu), dim: 2, y0: [2, 0], t0: 0, dt: 0.005, substeps: 2, frames: 3000 });
  let mx = 0;
  let my = 0;
  for (let k = 1500; k <= 3000; k++) {
    mx = Math.max(mx, Math.abs(probe[2 * k]!));
    my = Math.max(my, Math.abs(probe[2 * k + 1]!));
  }
  for (const [x, y] of config.initial) {
    mx = Math.max(mx, Math.abs(x!));
    my = Math.max(my, Math.abs(y!));
  }
  const X = roundUp(Math.max(2.5, 1.15 * mx));
  const Y = roundUp(Math.max(2.5, 1.15 * my));
  // Jacobian at the origin, the only equilibrium: [[0, 1], [−1, μ]].
  const eigenvalues = eigen2(0, 1, -1, mu);
  return {
    window: { x0: -X, x1: X, y0: -Y, y1: Y },
    equilibrium: { x: 0, y: 0, eigenvalues, classification: classifyEquilibrium(eigenvalues) },
  };
}
