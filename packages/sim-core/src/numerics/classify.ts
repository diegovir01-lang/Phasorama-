import type { Complex } from "./eigen";

export type EquilibriumKind =
  | "stable-node"
  | "unstable-node"
  | "saddle"
  | "stable-focus"
  | "unstable-focus"
  | "saddle-focus"
  | "center"
  | "non-hyperbolic";

export interface Classification {
  kind: EquilibriumKind;
  /** true: attracts nearby states; false: repels some; null: linearization can't decide (non-hyperbolic). */
  stable: boolean | null;
  /** No eigenvalue on the imaginary axis, so the linearization predicts the local picture (Hartman–Grobman). */
  hyperbolic: boolean;
  /** Number of eigenvalues with positive real part. */
  unstableDims: number;
}

/**
 * Classifies an equilibrium of a 2D or 3D system from its eigenvalues. A real part counts as zero when
 * |re| ≤ tol · max(1, max |λ|). A "center" is reported only for purely imaginary pairs in 2D, and it is
 * marked non-hyperbolic: nonlinear terms decide whether it is really a center or a slow focus.
 */
export function classifyEquilibrium(eigenvalues: readonly Complex[], tol = 1e-9): Classification {
  let scale = 1;
  for (const z of eigenvalues) scale = Math.max(scale, Math.abs(z.re), Math.abs(z.im));
  const eps = tol * scale;
  const pos = eigenvalues.filter((z) => z.re > eps).length;
  const neg = eigenvalues.filter((z) => z.re < -eps).length;
  const zero = eigenvalues.length - pos - neg;
  const complex = eigenvalues.some((z) => Math.abs(z.im) > eps);

  if (zero > 0) {
    if (eigenvalues.length === 2 && zero === 2 && complex) {
      return { kind: "center", stable: null, hyperbolic: false, unstableDims: 0 };
    }
    return { kind: "non-hyperbolic", stable: pos > 0 ? false : null, hyperbolic: false, unstableDims: pos };
  }
  if (pos === 0) return { kind: complex ? "stable-focus" : "stable-node", stable: true, hyperbolic: true, unstableDims: 0 };
  if (neg === 0) {
    return { kind: complex ? "unstable-focus" : "unstable-node", stable: false, hyperbolic: true, unstableDims: pos };
  }
  return { kind: complex ? "saddle-focus" : "saddle", stable: false, hyperbolic: true, unstableDims: pos };
}
