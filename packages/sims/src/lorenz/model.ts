import { classifyEquilibrium, dmath, eigen3, type Classification, type Complex, type Derivative, type RunConfig } from "@phasorama/sim-core";
import { z } from "zod";

/**
 * ẋ = σ (y − x), ẏ = x (ρ − z) − y, ż = x y − β z. The right-hand side uses only +, − and ×, so every engine
 * computes it to the same bits without dmath.
 *
 * Ranges keep fixed-step RK4 accurate: the stiffest rate is the origin's fast eigenvalue,
 * |λ| ≤ ((σ + 1) + √((σ + 1)² + 4σ(ρ − 1))) / 2 ≈ 56 s⁻¹ at σ = 20, ρ = 100, so with dt ≤ 0.002 s the step is
 * at most 0.11 of the fastest time scale.
 */
export const schema = z.strictObject({
  sigma: z.number().min(1).max(20).meta({ step: 0.1 }),
  rho: z.number().min(0).max(100).meta({ step: 0.1 }),
  beta: z.number().min(0.5).max(5).meta({ step: 0.01 }),
  /** The second start is 10^separation further along x. */
  separation: z.number().int().min(-12).max(-1).meta({ step: 1 }),
});
export type LorenzParams = z.infer<typeof schema>;

export interface LorenzEquilibrium {
  /** "origin", "cPlus" or "cMinus". */
  id: "origin" | "cPlus" | "cMinus";
  point: [number, number, number];
  eigenvalues: [Complex, Complex, Complex];
  classification: Classification;
}

export interface LorenzScene {
  /** The origin, and C± = (±√(β(ρ − 1)), ±√(β(ρ − 1)), ρ − 1) when ρ > 1. */
  equilibria: LorenzEquilibrium[];
  /** ρ_H = σ (σ + β + 3) / (σ − β − 1): C± lose stability above it. Infinity when σ ≤ β + 1 (they never do). */
  rhoHopf: number;
  /** The nominal separation of the second start, 10^separation. */
  delta: number;
}

/** 10^n for an integer n in [−22, 22], exactly as the decimal literal would be: no engine-dependent pow. */
export function powerOfTen(n: number): number {
  if (!Number.isInteger(n) || Math.abs(n) > 22) throw new RangeError(`10^${n} is not exact`);
  let p = 1;
  for (let i = 0; i < Math.abs(n); i++) p *= 10; // exact: every power of ten up to 10^22 is a double
  return n < 0 ? 1 / p : p; // one correctly rounded division
}

/** State [x, y, z, X, Y, Z]: start A and start B, integrated side by side. */
export function derivative({ sigma, rho, beta }: Pick<LorenzParams, "sigma" | "rho" | "beta">): Derivative {
  return (_t, u, out) => {
    for (let o = 0; o < 6; o += 3) {
      const x = u[o]!;
      const y = u[o + 1]!;
      const z = u[o + 2]!;
      out[o] = sigma * (y - x);
      out[o + 1] = x * (rho - z) - y;
      out[o + 2] = x * y - beta * z;
    }
  };
}

/** A config's initial state [x₀, y₀, z₀] becomes start A and start B = A + (δ, 0, 0). */
export function liftFor(separation: number): (y0: readonly number[]) => number[] {
  const delta = powerOfTen(separation);
  return (y0) => [y0[0]!, y0[1]!, y0[2]!, y0[0]! + delta, y0[1]!, y0[2]!];
}

/** The Jacobian at (x, y, z), row-major. */
export function jacobian({ sigma, rho, beta }: Pick<LorenzParams, "sigma" | "rho" | "beta">, x: number, y: number, z: number): number[] {
  return [-sigma, sigma, 0, rho - z, -1, -x, y, x, -beta];
}

export function equilibria(p: Pick<LorenzParams, "sigma" | "rho" | "beta">): LorenzEquilibrium[] {
  const at = (id: LorenzEquilibrium["id"], point: [number, number, number]): LorenzEquilibrium => {
    const eigenvalues = eigen3(jacobian(p, ...point));
    return { id, point, eigenvalues, classification: classifyEquilibrium(eigenvalues) };
  };
  const out = [at("origin", [0, 0, 0])];
  if (p.rho > 1) {
    const c = Math.sqrt(p.beta * (p.rho - 1));
    out.push(at("cPlus", [c, c, p.rho - 1]), at("cMinus", [-c, -c, p.rho - 1]));
  }
  return out;
}

export function hopfRho({ sigma, beta }: Pick<LorenzParams, "sigma" | "beta">): number {
  return sigma > beta + 1 ? (sigma * (sigma + beta + 3)) / (sigma - beta - 1) : Number.POSITIVE_INFINITY;
}

export function sceneFor(config: RunConfig<LorenzParams>): LorenzScene {
  const p = config.params;
  return { equilibria: equilibria(p), rhoHopf: hopfRho(p), delta: powerOfTen(p.separation) };
}

/** |B − A| at frame k of a run's first trajectory. */
export function separationAt(timeline: Float64Array, k: number): number {
  const o = k * 6;
  const dx = timeline[o + 3]! - timeline[o]!;
  const dy = timeline[o + 4]! - timeline[o + 1]!;
  const dz = timeline[o + 5]! - timeline[o + 2]!;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Growth rate of the separation: the least-squares slope of ln|δ(t)| against t over the frames with t ≥ from
 * and before |δ| first reaches `ceiling`. For a chaotic run it estimates how fast nearby starts part; the
 * same definition runs on the SciPy reference (science/phasorama_science/lorenz.py).
 */
export function separationRate(times: ArrayLike<number>, separations: ArrayLike<number>, from = 2, ceiling = 1e-3): number {
  let n = 0;
  let st = 0;
  let sl = 0;
  let stt = 0;
  let stl = 0;
  for (let k = 0; k < separations.length; k++) {
    const d = separations[k]!;
    if (d >= ceiling) break;
    const t = times[k]!;
    if (t < from || !(d > 0)) continue;
    const l = dmath.ln(d);
    n++;
    st += t;
    sl += l;
    stt += t * t;
    stl += t * l;
  }
  if (n < 2) return Number.NaN;
  return (n * stl - st * sl) / (n * stt - st * st);
}
