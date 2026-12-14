/**
 * Fixed-step integrators (ADR-002). The order of every floating-point operation is fixed by the code, and
 * JavaScript never fuses multiply-adds, so a given input always produces the same bits on every engine.
 */

/** Writes dy/dt at (t, y) into `out`. It must not keep references to `y` or `out` between calls. */
export type Derivative = (t: number, y: Float64Array, out: Float64Array) => void;

export interface Stepper {
  readonly dim: number;
  /** Advances `y` in place by one step of size `dt`, starting at time `t`. */
  step(f: Derivative, t: number, y: Float64Array, dt: number): void;
}

/** Classical fourth-order Runge–Kutta. Global error O(dt^4). Allocates its scratch buffers once. */
export function createRk4(dim: number): Stepper {
  if (!Number.isInteger(dim) || dim < 1) throw new RangeError(`dim must be a positive integer, got ${dim}`);
  const k1 = new Float64Array(dim);
  const k2 = new Float64Array(dim);
  const k3 = new Float64Array(dim);
  const k4 = new Float64Array(dim);
  const tmp = new Float64Array(dim);

  return {
    dim,
    step(f, t, y, dt) {
      const h2 = 0.5 * dt;
      const h6 = dt / 6;
      f(t, y, k1);
      for (let i = 0; i < dim; i++) tmp[i] = y[i]! + h2 * k1[i]!;
      f(t + h2, tmp, k2);
      for (let i = 0; i < dim; i++) tmp[i] = y[i]! + h2 * k2[i]!;
      f(t + h2, tmp, k3);
      for (let i = 0; i < dim; i++) tmp[i] = y[i]! + dt * k3[i]!;
      f(t + dt, tmp, k4);
      for (let i = 0; i < dim; i++) y[i] = y[i]! + h6 * (k1[i]! + 2 * k2[i]! + 2 * k3[i]! + k4[i]!);
    },
  };
}
