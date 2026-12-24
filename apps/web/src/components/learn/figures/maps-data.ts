/**
 * The numbers behind the matrix unit's figures (ADR-033): the matrices each figure draws and what follows from
 * them, worked from the entries as the lessons work them. A test checks them against the lessons' statements.
 */

export type Vec = readonly [number, number];
/** A 2 × 2 matrix by rows: [a, b, c, d] is (a, b; c, d). */
export type Mat = readonly [number, number, number, number];

export const apply = ([a, b, c, d]: Mat, [x, y]: Vec): Vec => [a * x + b * y, c * x + d * y];
export const det = ([a, b, c, d]: Mat) => a * d - b * c;
export const trace = ([a, , , d]: Mat) => a + d;
/** AB: first B, then A. */
export const mul = ([a, b, c, d]: Mat, [e, f, g, h]: Mat): Mat => [a * e + b * g, a * f + b * h, c * e + d * g, c * f + d * h];
export const columns = (m: Mat): readonly [Vec, Vec] => [apply(m, [1, 0]), apply(m, [0, 1])];
/** The image of the unit square, counterclockwise from the origin when det > 0. */
export const square = (m: Mat): readonly Vec[] => [[0, 0], apply(m, [1, 0]), apply(m, [1, 1]), apply(m, [0, 1])];

/** Signed area of a polygon (shoelace). */
export function polygonArea(points: readonly Vec[]) {
  let s = 0;
  for (let i = 0; i < points.length; i++) {
    const [x0, y0] = points[i]!;
    const [x1, y1] = points[(i + 1) % points.length]!;
    s += x0 * y1 - x1 * y0;
  }
  return s / 2;
}

/** The unit circle's image, as `n` points. */
export const ellipse = (m: Mat, n = 120): Vec[] => Array.from({ length: n }, (_, k) => apply(m, [Math.cos((2 * Math.PI * k) / n), Math.sin((2 * Math.PI * k) / n)]));

/** The largest and smallest stretch of a unit vector, σ₁ ≥ σ₂: the ellipse's semi-axes. */
export function semiAxes(m: Mat): readonly [number, number] {
  const [a, b, c, d] = m;
  const q = (a * a + b * b + c * c + d * d) / 2;
  const r = Math.sqrt(Math.max(q * q - det(m) ** 2, 0));
  return [Math.sqrt(q + r), Math.sqrt(Math.max(q - r, 0))];
}

/** Real eigenvalues, larger first, with unit eigenvectors; none when they are complex. */
export function eigen(m: Mat): readonly { value: number; vector: Vec }[] {
  const [a, b, c, d] = m;
  const half = trace(m) / 2;
  const disc = half * half - det(m);
  if (disc < 0) return [];
  const root = Math.sqrt(disc);
  return [half + root, half - root].map((value) => {
    const v: Vec = Math.abs(b) > 1e-12 ? [b, value - a] : Math.abs(c) > 1e-12 ? [value - d, c] : value === a ? [1, 0] : [0, 1];
    const n = Math.hypot(v[0], v[1]);
    const s = v[0] < 0 || (v[0] === 0 && v[1] < 0) ? -1 : 1;
    return { value, vector: [(s * v[0]) / n, (s * v[1]) / n] as const };
  });
}

/** Lesson 1: the worked example, A = (2, −1; 1, 1) and v = (2, 1). */
export const COLUMNS: Mat = [2, -1, 1, 1];
export const COLUMNS_V: Vec = [2, 1];
/** Lesson 2: the parallelogram on (3, 1) and (1, 2), inside the rectangle 4 by 3. */
export const AREA: Mat = [3, 1, 1, 2];
/**
 * The six pieces the rectangle has beyond the parallelogram: two triangles with legs a and c, two with legs b and
 * d, and two rectangles b by c.
 */
export function areaPieces([a, b, c, d]: Mat) {
  return {
    triangles: [
      [[0, 0], [a, 0], [a, c]],
      [[b, d], [a + b, c + d], [b, c + d]],
      [[0, 0], [b, d], [0, d]],
      [[a, c], [a + b, c], [a + b, c + d]],
    ] as readonly (readonly Vec[])[],
    rectangles: [
      [[a, 0], [a + b, 0], [a + b, c], [a, c]],
      [[0, d], [b, d], [b, c + d], [0, c + d]],
    ] as readonly (readonly Vec[])[],
    rectangle: [a + b, c + d] as const,
  };
}
/** Lesson 2: a map that keeps the orientation, and the mirror in y = x. */
export const TURNED: Mat = [1, -0.5, 0.5, 1];
export const MIRROR: Mat = [0, 1, 1, 0];
/** A flag in the unit square: a pole and a pennant pointing right. */
export const FLAG = { pole: [[0.25, 0], [0.25, 0.9]] as readonly Vec[], pennant: [[0.25, 0.9], [0.75, 0.75], [0.25, 0.6]] as readonly Vec[] };
/** Lessons 2 and 3: the symmetric example, (2, 1; 1, 2). */
export const SYMMETRIC: Mat = [2, 1, 1, 2];
/** Lesson 4: the shear, the quarter turn, and their two products. */
export const SHEAR: Mat = [1, 1, 0, 1];
export const TURN: Mat = [0, -1, 1, 0];
/** The final assessment's graph: columns (3, 1) and (−1, 2). */
export const QUIZ: Mat = [3, -1, 1, 2];
/** The cover: a map with two eigen-directions that the square grid, the circle and the square all show. */
export const COVER: Mat = [1.5, 0.8, 0.4, 1];
