import { numericJacobian, type JacobianFn, type VectorField } from "./jacobian";
import { normInf, solve } from "./linalg";

export interface NewtonOptions {
  /** Converged when ||f||∞ ≤ tol, or the step is below tol * (1 + ||x||∞). Default 1e-12. */
  tol?: number;
  /** Default 50. */
  maxIter?: number;
  /** Closed-form Jacobian; defaults to central differences. */
  jacobian?: JacobianFn;
}

export interface NewtonResult {
  x: Float64Array;
  converged: boolean;
  iterations: number;
  /** ||f(x)||∞ at the returned point. */
  residual: number;
}

/**
 * Newton's method for f(x) = 0 with backtracking: a step is halved (up to 20 times) until it reduces ||f||∞.
 * Deterministic, so the same seed always finds the same root.
 */
export function newton(f: VectorField, x0: ArrayLike<number>, dim: number, opts: NewtonOptions = {}): NewtonResult {
  const tol = opts.tol ?? 1e-12;
  const maxIter = opts.maxIter ?? 50;
  const x = Float64Array.from(x0);
  const fx = new Float64Array(dim);
  const trial = new Float64Array(dim);
  const ft = new Float64Array(dim);
  const jac = new Float64Array(dim * dim);

  f(x, fx);
  let res = normInf(fx);
  for (let it = 0; it < maxIter; it++) {
    if (!Number.isFinite(res)) return { x, converged: false, iterations: it, residual: res };
    if (res <= tol) return { x, converged: true, iterations: it, residual: res };
    if (opts.jacobian) opts.jacobian(x, jac);
    else jac.set(numericJacobian(f, x, dim));
    const rhs = new Float64Array(dim);
    for (let i = 0; i < dim; i++) rhs[i] = -fx[i]!;
    const dx = solve(jac, rhs, dim);
    if (!dx) return { x, converged: false, iterations: it, residual: res };

    let lambda = 1;
    let accepted = false;
    for (let k = 0; k <= 20; k++) {
      for (let i = 0; i < dim; i++) trial[i] = x[i]! + lambda * dx[i]!;
      f(trial, ft);
      const rt = normInf(ft);
      if (rt < res || (rt === res && rt <= tol)) {
        accepted = true;
        x.set(trial);
        fx.set(ft);
        res = rt;
        break;
      }
      lambda *= 0.5;
    }
    const stepSize = lambda * normInf(dx);
    if (!accepted) return { x, converged: res <= tol, iterations: it + 1, residual: res };
    if (stepSize <= tol * (1 + normInf(x))) return { x, converged: true, iterations: it + 1, residual: res };
  }
  return { x, converged: res <= tol, iterations: maxIter, residual: res };
}

/**
 * Runs Newton from every seed and returns the distinct converged roots, sorted lexicographically so the
 * result does not depend on seed order. Two roots are the same when they agree to `mergeTol * (1 + |x|)`.
 */
export function findEquilibria(
  f: VectorField,
  seeds: ReadonlyArray<ArrayLike<number>>,
  dim: number,
  opts: NewtonOptions & { mergeTol?: number } = {},
): Float64Array[] {
  const mergeTol = opts.mergeTol ?? 1e-8;
  const roots: Float64Array[] = [];
  for (const seed of seeds) {
    const r = newton(f, seed, dim, opts);
    if (!r.converged) continue;
    const dup = roots.some((q) => {
      for (let i = 0; i < dim; i++) {
        if (Math.abs(q[i]! - r.x[i]!) > mergeTol * (1 + Math.abs(q[i]!))) return false;
      }
      return true;
    });
    if (!dup) {
      // Clean signed zeros so equal roots print and hash the same.
      for (let i = 0; i < dim; i++) if (r.x[i] === 0) r.x[i] = 0;
      roots.push(r.x);
    }
  }
  return roots.sort((p, q) => {
    for (let i = 0; i < dim; i++) {
      if (p[i]! !== q[i]!) return p[i]! - q[i]!;
    }
    return 0;
  });
}
