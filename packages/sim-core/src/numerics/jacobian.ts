/** An autonomous vector field f(y), written into `out`. Time-dependent systems fix t before calling these tools. */
export type VectorField = (y: Float64Array, out: Float64Array) => void;

/** Writes the Jacobian at y into `out` (dim * dim, row-major: out[i * dim + j] = ∂f_i/∂y_j). */
export type JacobianFn = (y: Float64Array, out: Float64Array) => void;

/** eps^(1/3): the step that balances truncation and rounding error for central differences. */
const H = 6.0554544523933395e-6;

/**
 * Central-difference Jacobian, error O(h^2) (about 1e-10 relative for smooth fields). Simulations with a
 * closed-form Jacobian should pass it instead; this is for the custom-system explorer and for testing those.
 */
export function numericJacobian(f: VectorField, y: ArrayLike<number>, dim: number): Float64Array {
  const out = new Float64Array(dim * dim);
  const yp = Float64Array.from(y);
  const ym = Float64Array.from(y);
  const fp = new Float64Array(dim);
  const fm = new Float64Array(dim);
  for (let j = 0; j < dim; j++) {
    const yj = y[j]!;
    const h = H * Math.max(1, Math.abs(yj));
    yp[j] = yj + h;
    ym[j] = yj - h;
    const step = yp[j]! - ym[j]!; // the exactly representable difference
    f(yp, fp);
    f(ym, fm);
    for (let i = 0; i < dim; i++) out[i * dim + j] = (fp[i]! - fm[i]!) / step;
    yp[j] = yj;
    ym[j] = yj;
  }
  return out;
}

/** Evaluates a Jacobian function into a fresh array. */
export function evalJacobian(jac: JacobianFn, y: ArrayLike<number>, dim: number): Float64Array {
  const out = new Float64Array(dim * dim);
  jac(Float64Array.from(y), out);
  return out;
}
