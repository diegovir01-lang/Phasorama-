import { createRk4, type Derivative, type Stepper } from "./rk4.js";

export interface TrajectoryOptions {
  f: Derivative;
  dim: number;
  y0: ArrayLike<number>;
  t0: number;
  dt: number;
  substeps: number;
  frames: number;
  /** Defaults to RK4. */
  stepper?: Stepper;
}

/** Fills a trajectory timeline frame by frame. `simulate` runs it to the end; a streaming runner advances it in slices. */
export interface TrajectoryIntegrator {
  /** (frames + 1) * dim values, frame-major. Frames below `ready` are final. */
  readonly timeline: Float64Array;
  /** Number of final frames, from 1 (the initial state) to frames + 1. */
  readonly ready: number;
  readonly done: boolean;
  /** Computes up to `maxFrames` more frames; returns the new `ready`. */
  advance(maxFrames: number): number;
}

/**
 * Internal step n runs from t0 + n * dt. Times are computed by multiplication, never by accumulation, so the
 * time at frame k is exactly t0 + (k * substeps) * dt (see frameTime) however the work is sliced.
 */
export function createTrajectoryIntegrator(opts: TrajectoryOptions): TrajectoryIntegrator {
  const { f, dim, t0, dt, substeps, frames } = opts;
  if (opts.y0.length !== dim) throw new RangeError(`y0 has ${opts.y0.length} values, expected ${dim}`);
  if (!Number.isInteger(substeps) || substeps < 1) throw new RangeError(`substeps must be a positive integer`);
  if (!Number.isInteger(frames) || frames < 0) throw new RangeError(`frames must be a non-negative integer`);
  if (!(dt > 0) || !Number.isFinite(dt)) throw new RangeError(`dt must be a positive finite number`);

  const stepper = opts.stepper ?? createRk4(dim);
  if (stepper.dim !== dim) throw new RangeError(`stepper dim ${stepper.dim} does not match ${dim}`);

  const timeline = new Float64Array((frames + 1) * dim);
  const y = Float64Array.from(opts.y0);
  timeline.set(y, 0);
  let ready = 1;

  return {
    timeline,
    get ready() {
      return ready;
    },
    get done() {
      return ready === frames + 1;
    },
    advance(maxFrames) {
      const end = Math.min(frames + 1, ready + Math.max(0, Math.floor(maxFrames)));
      for (let k = ready; k < end; k++) {
        const base = (k - 1) * substeps;
        for (let j = 0; j < substeps; j++) stepper.step(f, t0 + (base + j) * dt, y, dt);
        timeline.set(y, k * dim);
      }
      ready = Math.max(ready, end);
      return ready;
    },
  };
}

/** Integrates the whole trajectory and returns its timeline. */
export function integrateTrajectory(opts: TrajectoryOptions): Float64Array {
  const it = createTrajectoryIntegrator(opts);
  it.advance(opts.frames);
  return it.timeline;
}
