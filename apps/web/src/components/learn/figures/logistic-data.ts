import { DOUBLINGS, accumulation, ONSET_3, orbit, settle, step, twinStart } from "@phasorama/sims/logistic-map";

/**
 * The numbers behind the logistic map unit's figures (ADR-033), from the module that runs the laboratory. A test
 * checks them against the lessons.
 */

/** f(x) = r x (1 − x). */
export const logistic = (r: number) => (x: number) => step(r, x);

/**
 * The corners of an orbit's cobweb, from (x₀, 0): up to the curve, across to the diagonal, and so on, for `n`
 * generations.
 */
export function cobweb(r: number, x0: number, n: number): [number, number][] {
  const xs = orbit(r, x0, n);
  const pts: [number, number][] = [[x0, 0]];
  for (let k = 0; k < n; k++) {
    pts.push([xs[k]!, xs[k + 1]!]);
    pts.push([xs[k + 1]!, xs[k + 1]!]);
  }
  return pts;
}

/** Lesson 1: r = 2.8 from x₀ = 0.2; lesson 2: the same beside r = 1.8 from x₀ = 0.05. */
export const COBWEB = { r: 2.8, x0: 0.2, n: 14 } as const;
export const SIDES = [
  { r: 1.8, x0: 0.05, n: 10 },
  { r: 2.8, x0: 0.2, n: 14 },
] as const;

/** Lesson 3: f(f(x)) at r = 3.2, and the values of its cycle. */
export const SECOND = { r: 3.2 } as const;
export const second = (r: number) => (x: number) => step(r, step(r, x));

/**
 * The bifurcation diagram as vertical runs: for each of `columns` values of r, the rows of [0, 1] that the
 * settled orbit visits in `samples` generations, merged where they touch. Runs, not points, so that the drawing
 * stays a few kilobytes however dense the chaos.
 */
export interface BifurcationRun {
  r: number;
  x0: number;
  x1: number;
}
export function bifurcationRuns(r0: number, r1: number, columns: number, rows: number, samples: number): BifurcationRun[] {
  const out: BifurcationRun[] = [];
  for (let c = 0; c < columns; c++) {
    const r = r0 + ((r1 - r0) * (c + 0.5)) / columns;
    let x = settle(r, 0.2);
    const seen = new Uint8Array(rows);
    for (let i = 0; i < samples; i++) {
      x = step(r, x);
      seen[Math.min(rows - 1, Math.max(0, Math.floor(x * rows)))] = 1;
    }
    for (let j = 0; j < rows; j++) {
      if (!seen[j] || seen[j - 1]) continue;
      let k = j;
      while (k + 1 < rows && seen[k + 1]) k++;
      out.push({ r, x0: j / rows, x1: (k + 1) / rows });
    }
  }
  return out;
}
export const BIFURCATION = { r0: 2.5, r1: 4, columns: 240, rows: 160, samples: 800 } as const;
export const COVER_BIFURCATION = { r0: 2.8, r1: 4, columns: 240, rows: 130, samples: 800 } as const;

/** The marks on the diagram: the first two doublings, their limit, and the opening of the period-3 window. */
export const MARKS = { r1: DOUBLINGS[0]!, r2: DOUBLINGS[1]!, rInf: accumulation(DOUBLINGS), onset3: ONSET_3 } as const;

/** Lesson 4: two starts 10⁻⁹ apart at r = 3.7, for 80 generations. */
export const TWINS = { r: 3.7, x0: 0.2, separation: -9, n: 80 } as const;
export function twins(): { a: number[]; b: number[] } {
  const { r, x0, separation, n } = TWINS;
  return { a: Array.from(orbit(r, x0, n)), b: Array.from(orbit(r, twinStart(x0, separation), n)) };
}

/**
 * Lesson 4: the Lyapunov exponent against r, averaged over `generations` after the laboratory's transient.
 * Where the orbit lands on x = 1/2 to within rounding the exponent is −∞, as the module counts it.
 */
export const LYAPUNOV = { r0: 2.5, r1: 4, points: 300, generations: 4000 } as const;
export function lyapunovCurve(): { r: number; lambda: number }[] {
  const { r0, r1, points, generations } = LYAPUNOV;
  return Array.from({ length: points + 1 }, (_, i) => {
    const r = r0 + ((r1 - r0) * i) / points;
    let x = settle(r, 0.2);
    let total = 0;
    for (let k = 0; k < generations; k++) {
      const d = Math.abs(r * (1 - 2 * x));
      if (d < 1e-9) return { r, lambda: Number.NEGATIVE_INFINITY };
      total += Math.log(d);
      x = step(r, x);
    }
    return { r, lambda: total / generations };
  });
}
