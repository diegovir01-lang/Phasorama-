import { dmath } from "./dmath";

export interface Complex {
  re: number;
  im: number;
}

/** Sort order for eigenvalues: real part descending, then imaginary part descending (so +i comes before -i). */
export function compareEigen(a: Complex, b: Complex): number {
  if (a.re !== b.re) return b.re - a.re;
  return b.im - a.im;
}

/** Roots of x^2 + B x + C, computed without cancellation. */
function quadratic(B: number, C: number): [Complex, Complex] {
  const h = -B / 2;
  const disc = h * h - C;
  if (disc < 0) {
    const im = Math.sqrt(-disc);
    return [
      { re: h, im },
      { re: h, im: -im },
    ];
  }
  const s = Math.sqrt(disc);
  const q = h >= 0 ? h + s : h - s;
  const r1 = q;
  const r2 = q !== 0 ? C / q : 0;
  return [
    { re: r1, im: 0 },
    { re: r2, im: 0 },
  ];
}

/** Eigenvalues of the 2×2 matrix [[a, b], [c, d]], sorted by compareEigen. */
export function eigen2(a: number, b: number, c: number, d: number): [Complex, Complex] {
  const tr = a + d;
  const det = a * d - b * c;
  const v = quadratic(-tr, det);
  return v.sort(compareEigen) as [Complex, Complex];
}

/** A unit eigenvector of the real 2×2 matrix [[a, b], [c, d]] for a real eigenvalue λ. */
export function eigenvector2(a: number, b: number, c: number, d: number, lambda: number): [number, number] {
  // Rows of (A - λI): pick the larger one for stability; the eigenvector is orthogonal to it.
  const r1x = a - lambda;
  const r1y = b;
  const r2x = c;
  const r2y = d - lambda;
  const n1 = Math.abs(r1x) + Math.abs(r1y);
  const n2 = Math.abs(r2x) + Math.abs(r2y);
  let vx: number;
  let vy: number;
  if (n1 === 0 && n2 === 0) {
    vx = 1;
    vy = 0;
  } else if (n1 >= n2) {
    vx = -r1y;
    vy = r1x;
  } else {
    vx = -r2y;
    vy = r2x;
  }
  const n = dmath.hypot(vx, vy);
  vx /= n;
  vy /= n;
  // Canonical sign: first nonzero component positive.
  if (vx < 0 || (vx === 0 && vy < 0)) {
    vx = -vx;
    vy = -vy;
  }
  return [vx + 0, vy + 0];
}

/** Polishes a real root of x^3 + a x^2 + b x + c with two Newton steps. */
function polish(x: number, a: number, b: number, c: number): number {
  for (let k = 0; k < 2; k++) {
    const p = ((x + a) * x + b) * x + c;
    const dp = (3 * x + 2 * a) * x + b;
    if (dp === 0) break;
    const nx = x - p / dp;
    if (!Number.isFinite(nx)) break;
    x = nx;
  }
  return x;
}

/**
 * Eigenvalues of a real 3×3 matrix (row-major), sorted by compareEigen. Solves the characteristic cubic in
 * closed form (trigonometric form for three real roots, Cardano otherwise), polishes real roots with Newton
 * and deflates for the complex pair. Well-separated eigenvalues come out accurate to about 1e-13 of max|λ|,
 * and small real ones stay accurate relative to themselves thanks to the polishing. Nearly repeated
 * eigenvalues lose precision, as with any characteristic-polynomial method: about sqrt(eps) for a double
 * root and eps^(1/3) (~6e-6) for a triple one, relative to max|A|. That is enough for the equilibria in the
 * catalogue; a near-degenerate case (e.g. at a bifurcation point) would need a QR iteration instead.
 */
export function eigen3(m: ArrayLike<number>): [Complex, Complex, Complex] {
  let s = 0;
  for (let i = 0; i < 9; i++) s = Math.max(s, Math.abs(m[i]!));
  if (s === 0) {
    return [
      { re: 0, im: 0 },
      { re: 0, im: 0 },
      { re: 0, im: 0 },
    ];
  }
  const [m00, m01, m02, m10, m11, m12, m20, m21, m22] = Array.from({ length: 9 }, (_, i) => m[i]! / s) as [
    number, number, number, number, number, number, number, number, number,
  ];
  const tr = m00 + m11 + m22;
  const minors = m00 * m11 - m01 * m10 + (m00 * m22 - m02 * m20) + (m11 * m22 - m12 * m21);
  const det = m00 * (m11 * m22 - m12 * m21) - m01 * (m10 * m22 - m12 * m20) + m02 * (m10 * m21 - m11 * m20);
  // λ^3 + a λ^2 + b λ + c = 0
  const a = -tr;
  const b = minors;
  const c = -det;

  const shift = a / 3;
  const p = b - a * shift;
  const q = (2 * a * a * a) / 27 - (a * b) / 3 + c;
  const disc = (q / 2) * (q / 2) + (p / 3) * (p / 3) * (p / 3);

  let out: Complex[];
  if (disc <= 0) {
    let roots: number[];
    if (p === 0) {
      roots = [-shift, -shift, -shift];
    } else {
      const r = 2 * Math.sqrt(-p / 3);
      const arg = Math.max(-1, Math.min(1, ((3 * q) / (2 * p)) * Math.sqrt(-3 / p)));
      const phi = dmath.acos(arg) / 3;
      roots = [0, 1, 2].map((k) => r * dmath.cos(phi - (2 * Math.PI * k) / 3) - shift);
    }
    out = roots.map((x) => ({ re: polish(x, a, b, c), im: 0 }));
  } else {
    const sq = Math.sqrt(disc);
    const A = (q > 0 ? -1 : 1) * dmath.cbrt(Math.abs(q) / 2 + sq);
    const B = A !== 0 ? -p / (3 * A) : 0;
    const real = polish(A + B - shift, a, b, c);
    // Deflate: (λ - real)(λ^2 + (a + real) λ + (b + real (a + real))).
    const B2 = a + real;
    const C2 = b + real * B2;
    out = [{ re: real, im: 0 }, ...quadratic(B2, C2)];
  }
  return out.map((z) => ({ re: z.re * s + 0, im: z.im * s + 0 })).sort(compareEigen) as [Complex, Complex, Complex];
}
