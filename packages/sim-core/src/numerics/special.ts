/**
 * Complete elliptic integral of the first kind, K(m) = ∫₀^{π/2} dφ / √(1 − m sin²φ), with parameter m = k²
 * (SciPy's `ellipk` convention).
 *
 * Computed with the arithmetic-geometric mean, K(m) = π / (2 · AGM(1, √(1 − m))). The iteration uses only
 * +, ×, ÷ and √, which IEEE-754 rounds exactly, so the result is bit-identical on every engine. It converges
 * quadratically: about 5 iterations for m ≤ 0.9 and 7 for m = 1 − 1e-12.
 *
 * Returns +Infinity at m = 1 and NaN for m > 1 or NaN; m < 0 is valid.
 */
export function ellipticK(m: number): number {
  if (!(m <= 1)) return Number.NaN;
  if (m === 1) return Number.POSITIVE_INFINITY;
  let a = 1;
  let b = Math.sqrt(1 - m);
  // The difference halves its number of correct bits each step; 40 iterations is far past convergence and only
  // guards against a two-value cycle in the last bit.
  for (let i = 0; i < 40 && a !== b; i++) {
    const next = 0.5 * (a + b);
    b = Math.sqrt(a * b);
    if (next === a) break;
    a = next;
  }
  return Math.PI / (a + b);
}
