import type { RunConfig } from "@phasorama/sim-core";
import { doubleWell, energy, equilibria, potential, vectorField, WINDOW, type WellParams } from "@phasorama/sims/double-well";

/**
 * The numbers behind the double-well unit's figures, from the simulation's own equations: ẋ = y,
 * ẏ = x − x³ − γy + F. Runs that the laboratory also shows are the module's own runs; the zooms, the basins and
 * the polar counterexample are integrated here with a classical Runge–Kutta step on the same right-hand side.
 */

export type Vec = readonly [number, number];

/** A run of the simulation from one start, built directly. */
export function wellRun(start: Vec, duration: number, params: Partial<WellParams> = {}) {
  const dt = 0.005;
  const substeps = 10;
  const frames = Math.round(duration / (dt * substeps));
  const config: RunConfig<WellParams> = {
    simId: doubleWell.id,
    simVersion: doubleWell.version,
    seed: 0,
    params: { ...doubleWell.defaults, ...params },
    initial: [[start[0], start[1]]],
    dt,
    substeps,
    frames,
  };
  const run = doubleWell.simulate(config);
  const tl = run.timeline[0]!;
  const h = dt * substeps;
  const points: { t: number; u: Vec }[] = [];
  for (let k = 0; k <= frames; k++) points.push({ t: k * h, u: [tl[2 * k]!, tl[2 * k + 1]!] });
  return { config, scene: run.scene, points };
}

/** A flat [x, y, x, y, …] polyline as points. */
export const pairs = (flat: Float64Array): Vec[] => Array.from({ length: flat.length / 2 }, (_, i) => [flat[2 * i]!, flat[2 * i + 1]!] as const);

/** One RK4 step of a field in the plane. */
function rk4(f: (x: number, y: number) => Vec, x: number, y: number, h: number): Vec {
  const [a1, b1] = f(x, y);
  const [a2, b2] = f(x + (h / 2) * a1, y + (h / 2) * b1);
  const [a3, b3] = f(x + (h / 2) * a2, y + (h / 2) * b2);
  const [a4, b4] = f(x + h * a3, y + h * b3);
  return [x + (h / 6) * (a1 + 2 * a2 + 2 * a3 + a4), y + (h / 6) * (b1 + 2 * b2 + 2 * b3 + b4)];
}

function integrate(f: (x: number, y: number) => Vec, start: Vec, duration: number, h: number): Vec[] {
  const out: Vec[] = [start];
  let [x, y] = start;
  for (let k = 0; k < Math.round(duration / h); k++) {
    [x, y] = rk4(f, x, y, h);
    out.push([x, y]);
  }
  return out;
}

/** The module's field, as a function of the two coordinates. */
const field = (p: WellParams) => {
  const v = vectorField(p);
  const u = new Float64Array(2);
  const out = new Float64Array(2);
  return (x: number, y: number): Vec => {
    u[0] = x;
    u[1] = y;
    v(u, out);
    return [out[0]!, out[1]!];
  };
};

// ---------------------------------------------------------------------------------------------------------
// Lesson 1

/** The landscape V(x) for a push, and its flat points. */
export function landscape(force: number, x0 = -1.85, x1 = 1.85) {
  const n = 180;
  const curve = Array.from({ length: n + 1 }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / n;
    return [x, potential(force, x)] as const;
  });
  return { curve, equilibria: equilibria({ gamma: 0.3, force }) };
}

/** The example of the nullcline figure: γ = 0.3, F = 0, from (−1.7, 1), the followed start of “Two valleys”. */
export const NULLCLINE_RUN = { start: [-1.7, 1] as Vec, gamma: 0.3, duration: 30 };

// ---------------------------------------------------------------------------------------------------------
// Lesson 2

/** The three zooms on the right valley (γ = 0.3, F = 0): half-widths of the window, the start a fraction of it out. */
export const ZOOMS = [0.4, 0.15, 0.04] as const;
export const ZOOM_START = 0.8;
export const ZOOM_DURATION = 9;

/** A trajectory of the double well and of its linearization at (1, 0), from (1 + 0.8 h, 0). */
export function zoomPair(half: number) {
  const p: WellParams = { gamma: 0.3, force: 0 };
  const start: Vec = [1 + ZOOM_START * half, 0];
  const every = (points: Vec[]) => points.filter((_, i) => i % 3 === 0);
  const nonlinear = every(integrate(field(p), start, ZOOM_DURATION, 0.01));
  // The linearization at the valley: u̇ = v, v̇ = −2u − γv, with u = x − 1.
  const linear = every(integrate((u, v) => [v, -2 * u - p.gamma * v], [start[0] - 1, 0], ZOOM_DURATION, 0.01).map(([u, v]) => [u + 1, v] as const));
  return { nonlinear, linear };
}

/** The valley's place on the trace–determinant plane for a few frictions, and the hump's. */
export const TRACE_DET = {
  valleys: [0.3, 2 * Math.SQRT2, 3] as const,
  humps: [0.3, 3] as const,
};

// ---------------------------------------------------------------------------------------------------------
// Lesson 3

/** The polar counterexample ṙ = a r³, θ̇ = 1, solved exactly: r(t) = r₀/√(1 − 2a r₀² t). */
export function polar(a: -1 | 1) {
  const r0 = a < 0 ? 1 : 0.3;
  const T = a < 0 ? 30 : 0.98 / (2 * r0 * r0);
  const n = 450;
  const points: Vec[] = [];
  for (let i = 0; i <= n; i++) {
    const t = (T * i) / n;
    const r = r0 / Math.sqrt(1 - 2 * a * r0 * r0 * t);
    points.push([r * Math.cos(t), r * Math.sin(t)]);
  }
  return { r0, points };
}

/** The equilibria against the push: F = x³ − x along x, split where 3x² − 1 changes sign. */
export function foldBranches() {
  const branch = (x0: number, x1: number) => {
    const n = 120;
    return Array.from({ length: n + 1 }, (_, i) => {
      const x = x0 + ((x1 - x0) * i) / n;
      return [x * x * x - x, x] as const;
    }).filter(([F]) => Math.abs(F) <= 0.5 + 1e-9);
  };
  const s = 1 / Math.sqrt(3);
  return { left: branch(-1.2, -s), hump: branch(-s, s), right: branch(s, 1.2) };
}

// ---------------------------------------------------------------------------------------------------------
// Lesson 4

/** The energy of the followed start of “Two valleys” over its first 12 time units. */
export function energyCurve() {
  const run = wellRun([-1.7, 1], 12);
  const p = run.config.params;
  const curve = run.points.map(({ t, u }) => [t, energy(p, u[0], u[1])] as const);
  const trapped = curve.find(([, e]) => e < 0)![0];
  return { curve, trapped };
}

/**
 * The basins on the laboratory's window for a friction (F = 0): for each row of starts, the stretches of x that
 * end in the right valley. A start's ending is decided once its energy is below the hump's 0, by its side; the
 * borders between stretches are refined by bisection.
 */
export const BASIN_ROWS = 64;
export const BASIN_COLUMNS = 80;

export function endsRight(gamma: number, x: number, y: number): boolean {
  const f = field({ gamma, force: 0 });
  const h = 0.02;
  for (let k = 0; k < 6000; k++) {
    if ((y * y) / 2 + potential(0, x) < 0) return x > 0;
    [x, y] = rk4(f, x, y, h);
  }
  return x > 0;
}

const basinCache = new Map<number, { y: number; spans: [number, number][] }[]>();

export function basins(gamma: number) {
  const cached = basinCache.get(gamma);
  if (cached) return cached;
  const { x0, x1, y0, y1 } = WINDOW;
  const dy = (y1 - y0) / BASIN_ROWS;
  const rows: { y: number; spans: [number, number][] }[] = [];
  for (let r = 0; r < BASIN_ROWS; r++) {
    const y = y0 + dy * (r + 0.5);
    const xs = Array.from({ length: BASIN_COLUMNS + 1 }, (_, i) => x0 + ((x1 - x0) * i) / BASIN_COLUMNS);
    const ends = xs.map((x) => endsRight(gamma, x, y));
    const spans: [number, number][] = [];
    let open: number | null = ends[0] ? x0 : null;
    for (let i = 1; i < xs.length; i++) {
      if (ends[i] === ends[i - 1]) continue;
      // Bisect the border between two samples that end differently.
      let a = xs[i - 1]!;
      let b = xs[i]!;
      for (let k = 0; k < 6; k++) {
        const m = (a + b) / 2;
        if (endsRight(gamma, m, y) === ends[i - 1]) a = m;
        else b = m;
      }
      const edge = (a + b) / 2;
      if (ends[i]) open = edge;
      else {
        spans.push([open!, edge]);
        open = null;
      }
    }
    if (open !== null) spans.push([open, x1]);
    rows.push({ y, spans });
  }
  basinCache.set(gamma, rows);
  return rows;
}

/** The saddle's separatrices (stable, incoming) and unstable branches for a friction, from the module's scene. */
export function separatrices(gamma: number) {
  const { scene } = wellRun([1, 0], 0.05, { gamma, force: 0 });
  return { stable: scene.stable.map(pairs), unstable: scene.unstable.map(pairs), equilibria: scene.equilibria };
}

// ---------------------------------------------------------------------------------------------------------
// Cover

/** The cover's runs: γ = 0.3, F = 0, from starts on the outer walls that end in alternate valleys. */
export const COVER_STARTS: readonly Vec[] = [
  [-1.7, 1],
  [1.8, -0.6],
  [-1.5, -1.2],
];
