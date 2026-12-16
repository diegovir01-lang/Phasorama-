import { createRk4, eigen3, frameTime, parseRunConfig, type Complex } from "@phasorama/sim-core";
import { hopfRho, lorenz, lorenzDerivative, lorenzEquilibria, lorenzJacobian, separationAt, type LorenzParams } from "@phasorama/sims";

/**
 * The numbers behind the Lorenz unit's figures (ADR-033), computed with the unit's own model: its derivative,
 * integrated with the same fixed-step RK4 and time step as the laboratory, its equilibria and their
 * eigenvalues, and full runs of its presets. A test checks each against the equations the lessons print.
 */

export type Vec3 = readonly [number, number, number];
type Params = Pick<LorenzParams, "sigma" | "rho" | "beta">;

/** Lorenz's values, σ = 10, ρ = 28, β = 8/3, as the laboratory's defaults. */
export const CLASSIC: Params = { sigma: lorenz.defaults.sigma, rho: lorenz.defaults.rho, beta: lorenz.defaults.beta };
/** The presets' starting state. */
export const START: Vec3 = lorenz.presets["butterfly"]!.initial![0] as unknown as Vec3;
const DT = lorenz.presets["butterfly"]!.dt!;

/**
 * Integrates up to two starts side by side with the model's derivative, and returns the states every `every`
 * steps from `from` seconds on. Each start is a trajectory of its own; B defaults to a copy of A.
 */
export function orbit(a: Vec3, seconds: number, p: Params = CLASSIC, opts: { b?: Vec3; every?: number; from?: number } = {}) {
  const every = opts.every ?? 10;
  const from = opts.from ?? 0;
  const f = lorenzDerivative({ ...p });
  const rk = createRk4(6);
  const b = opts.b ?? a;
  const y = new Float64Array([a[0], a[1], a[2], b[0], b[1], b[2]]);
  const steps = Math.round(seconds / DT);
  const out = { t: [] as number[], a: [] as Vec3[], b: [] as Vec3[] };
  for (let k = 0; k <= steps; k++) {
    const t = k * DT;
    if (k % every === 0 && t >= from - 1e-12) {
      out.t.push(t);
      out.a.push([y[0]!, y[1]!, y[2]!]);
      out.b.push([y[3]!, y[4]!, y[5]!]);
    }
    if (k < steps) rk.step(f, t, y, DT);
  }
  return out;
}

/** Lesson 1, and the cover: one trajectory on the attractor, past its first second. */
export const attractor = (seconds = 30) => orbit(START, seconds, CLASSIC, { every: 5, from: 1 }).a;

/** The mirror image (x, y, z) → (−x, −y, z) of lesson 1. */
export const mirror = ([x, y, z]: Vec3): Vec3 => [-x, -y, z];

/**
 * Lesson 1, "stretch-fold": a small ball of starts around a point of the attractor, followed for `times`
 * seconds. Points are spread on a Fibonacci sphere and a few inner shells, the same every build.
 */
export function cloud(times: readonly number[], radius = 1, count = 240) {
  const centre = attractor(6).at(-1)!;
  const starts: Vec3[] = [];
  const shells = [1, 0.66, 0.33];
  const per = Math.round(count / shells.length);
  for (const s of shells) {
    for (let i = 0; i < per; i++) {
      const z = 1 - (2 * (i + 0.5)) / per;
      const r = Math.sqrt(1 - z * z);
      const phi = i * Math.PI * (3 - Math.sqrt(5));
      starts.push([centre[0] + radius * s * r * Math.cos(phi), centre[1] + radius * s * r * Math.sin(phi), centre[2] + radius * s * z]);
    }
  }
  const last = Math.max(...times);
  const frames = times.map(() => [] as Vec3[]);
  for (let i = 0; i < starts.length; i += 2) {
    const run = orbit(starts[i]!, last, CLASSIC, { b: starts[i + 1] ?? starts[i]!, every: 1 });
    times.forEach((t, j) => {
      const k = Math.round(t / DT);
      frames[j]!.push(run.a[k]!);
      if (starts[i + 1]) frames[j]!.push(run.b[k]!);
    });
  }
  return { centre, frames };
}

/** The spread of a cloud along its longest and shortest directions (the square roots of its covariance's extreme eigenvalues). */
export function spread(points: readonly Vec3[]) {
  const n = points.length;
  const m = [0, 1, 2].map((i) => points.reduce((a, p) => a + p[i]!, 0) / n);
  const c = new Array<number>(9).fill(0);
  for (const p of points) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) c[3 * i + j]! += ((p[i]! - m[i]!) * (p[j]! - m[j]!)) / n;
  const ev = eigen3(c).map((z) => z.re).sort((a, b) => b - a);
  return { longest: Math.sqrt(Math.max(0, ev[0]!)), shortest: Math.sqrt(Math.max(0, ev[2]!)) };
}

/**
 * Lesson 1, "projection-crossing": where the side view (x, z) of a stretch of trajectory crosses itself, and
 * the two values of y there. The view crosses; the trajectory does not.
 */
export function projectedCrossing(from = 2, to = 7) {
  const run = orbit(START, to, CLASSIC, { every: 5, from });
  const pts = run.a;
  for (let i = 0; i + 1 < pts.length; i++) {
    for (let j = i + 40; j + 1 < pts.length; j++) {
      const hit = segments(pts[i]!, pts[i + 1]!, pts[j]!, pts[j + 1]!);
      if (hit) {
        const [s, u] = hit;
        const at = (p: Vec3, q: Vec3, w: number): Vec3 => [p[0] + w * (q[0] - p[0]), p[1] + w * (q[1] - p[1]), p[2] + w * (q[2] - p[2])];
        return { points: pts, t: run.t, first: at(pts[i]!, pts[i + 1]!, s), second: at(pts[j]!, pts[j + 1]!, u), times: [run.t[i]!, run.t[j]!] as const };
      }
    }
  }
  throw new Error("no crossing in the side view");
}

/** Where segments pq and rs cross in the (x, z) plane, as fractions along each. */
function segments(p: Vec3, q: Vec3, r: Vec3, s: Vec3): [number, number] | null {
  const d = (q[0] - p[0]) * (s[2] - r[2]) - (q[2] - p[2]) * (s[0] - r[0]);
  if (d === 0) return null;
  const a = ((r[0] - p[0]) * (s[2] - r[2]) - (r[2] - p[2]) * (s[0] - r[0])) / d;
  const b = ((r[0] - p[0]) * (q[2] - p[2]) - (r[2] - p[2]) * (q[0] - p[0])) / d;
  return a >= 0 && a <= 1 && b >= 0 && b <= 1 ? [a, b] : null;
}

/** The largest real part of a set of eigenvalues. */
export const growth = (zs: readonly Complex[]) => Math.max(...zs.map((z) => z.re));

/**
 * Lesson 2, "equilibria-branches": the x coordinate of each equilibrium against ρ, and whether it attracts
 * (every eigenvalue of the Jacobian there with a negative real part).
 */
export function branches(rhos: readonly number[], p: Params = CLASSIC) {
  return rhos.map((rho) => {
    const eqs = lorenzEquilibria({ ...p, rho });
    const of = (id: string) => eqs.find((e) => e.id === id);
    const o = of("origin")!;
    const c = of("cPlus");
    return { rho, origin: { x: 0, stable: growth(o.eigenvalues) < 0 }, c: c ? { x: c.point[0], stable: growth(c.eigenvalues) < 0 } : null };
  });
}

/** Lesson 2, "origin-eigenvalues": the three eigenvalues of J at the origin, sorted, against ρ. */
export const originEigenvalues = (rho: number, p: Params = CLASSIC) =>
  eigen3(lorenzJacobian({ ...p, rho }, 0, 0, 0))
    .map((z) => z.re)
    .sort((a, b) => b - a);

/** Lesson 2, "hopf-crossing": the eigenvalues at C+ for one ρ (> 1), the complex pair first when there is one. */
export function cEigenvalues(rho: number, p: Params = CLASSIC) {
  const c = lorenzEquilibria({ ...p, rho }).find((e) => e.id === "cPlus")!;
  return [...c.eigenvalues].sort((a, b) => Math.abs(b.im) - Math.abs(a.im) || b.re - a.re);
}

/** Lesson 2: the cubic's coefficients at C± (a₂ = σ + β + 1, a₁ = β(σ + ρ), a₀ = 2σβ(ρ − 1)). */
export const cubic = (rho: number, { sigma, beta }: Params = CLASSIC) => ({ a2: sigma + beta + 1, a1: beta * (sigma + rho), a0: 2 * sigma * beta * (rho - 1) });

export const RHO_H = hopfRho(CLASSIC);

/**
 * Lesson 2, "transient": the butterfly preset's start with ρ = 20, below ρ_H: x(t) over the preset's run, and
 * the last time x changes sign (the trajectory's last switch of wing).
 */
export function transient(rho = 20) {
  const preset = lorenz.presets["butterfly"]!;
  const run = lorenz.simulate(parseRunConfig(lorenz, { simId: lorenz.id, simVersion: lorenz.version, seed: 0, ...preset, params: { ...lorenz.defaults, rho } }));
  const tl = run.timeline[0]!;
  const t: number[] = [];
  const x: number[] = [];
  let last = 0;
  for (let k = 0; k < run.frameCount; k++) {
    t.push(frameTime(run.config, k));
    x.push(tl[k * run.dim]!);
    if (k > 0 && Math.sign(x[k]!) !== Math.sign(x[k - 1]!)) last = t[k]!;
  }
  return { t, x, last, c: Math.sqrt(CLASSIC.beta * (rho - 1)) };
}

/** Lesson 3, "log-separation": ln|δ| against time for the butterfly preset, from the laboratory's own run. */
export function separation() {
  const preset = lorenz.presets["butterfly"]!;
  const run = lorenz.simulate(parseRunConfig(lorenz, { simId: lorenz.id, simVersion: lorenz.version, seed: 0, ...preset, params: { ...lorenz.defaults, ...preset.params } }));
  const tl = run.timeline[0]!;
  const t: number[] = [];
  const ln: number[] = [];
  for (let k = 0; k < run.frameCount; k++) {
    t.push(frameTime(run.config, k));
    ln.push(Math.log(separationAt(tl, k)));
  }
  return { t, ln };
}

/**
 * Lesson 1, "mirror-symmetry": the first stretch of the attractor's trajectory after `after` seconds on which x
 * stays positive (one visit to the right wing), from where x turns positive to where it turns negative again.
 */
export function positiveStretch(after = 5) {
  const run = orbit(START, after + 10, CLASSIC, { every: 5, from: after });
  const first = run.a.findIndex((p, i) => i > 0 && p[0] > 0 && run.a[i - 1]![0] <= 0);
  const end = run.a.findIndex((p, i) => i > first && p[0] <= 0);
  return { points: run.a.slice(first, end), from: run.t[first]!, to: run.t[end - 1]! };
}

/**
 * Lesson 3, "log-separation": the straight line the laboratory fits to ln|δ| (separationRate: from 2 s until
 * |δ| reaches 10⁻³), with its intercept as well as its slope.
 */
export function separationFit(from = 2, ceiling = 1e-3) {
  const { t, ln } = separation();
  let n = 0;
  let st = 0;
  let sl = 0;
  let stt = 0;
  let stl = 0;
  let end = 0;
  for (let k = 0; k < t.length; k++) {
    if (ln[k]! >= Math.log(ceiling)) break;
    end = t[k]!;
    if (t[k]! < from) continue;
    n++;
    st += t[k]!;
    sl += ln[k]!;
    stt += t[k]! ** 2;
    stl += t[k]! * ln[k]!;
  }
  const slope = (n * stl - st * sl) / (n * stt - st * st);
  return { t, ln, slope, intercept: (sl - slope * st) / n, from, to: end };
}

/** Lesson 2, "eigen-behaviors": a trajectory of the linear system u̇ = A u in the plane, by RK4. */
export function linear2(a: readonly [number, number, number, number], u0: readonly [number, number], seconds: number, dt = 0.01) {
  const rk = createRk4(2);
  const f = (_t: number, y: Float64Array, out: Float64Array) => {
    out[0] = a[0] * y[0]! + a[1] * y[1]!;
    out[1] = a[2] * y[0]! + a[3] * y[1]!;
  };
  const y = new Float64Array(u0);
  const out: [number, number][] = [[y[0]!, y[1]!]];
  for (let k = 0; k < Math.round(seconds / dt); k++) {
    rk.step(f, k * dt, y, dt);
    out.push([y[0]!, y[1]!]);
  }
  return out;
}

/**
 * Lesson 2, "eigen-behaviors": four linear systems u̇ = A u in the plane (A by rows), one per kind of
 * equilibrium, and the starts of the trajectories drawn for each.
 */
export const LINEAR_CASES: readonly { a: readonly [number, number, number, number]; starts: readonly (readonly [number, number])[]; seconds: number; axes: boolean }[] = [
  { a: [-0.8, 0, 0, -2.2], starts: [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [1.15 * Math.cos((k * Math.PI) / 4 + 0.3), 1.15 * Math.sin((k * Math.PI) / 4 + 0.3)] as const), seconds: 5, axes: true },
  {
    a: [1, 0, 0, -1.6],
    starts: [0.04, 0.3].flatMap((x) => [[x, 1.2], [-x, 1.2], [x, -1.2], [-x, -1.2]] as const),
    seconds: 5,
    axes: true,
  },
  { a: [-0.35, -2.2, 2.2, -0.35], starts: [[1.15, 0], [-1.15, 0]], seconds: 9, axes: false },
  { a: [0.28, -2.2, 2.2, 0.28], starts: [[0.1, 0], [-0.1, 0]], seconds: 12, axes: false },
];
