import {
  classifyEquilibrium,
  createRk4,
  dmath,
  eigen2,
  ellipticK,
  frameTime,
  type Classification,
  type Derivative,
  type Run,
  type RunConfig,
  type Window2D,
} from "@phasorama/sim-core";
import { z } from "zod";

/**
 * θ'' = −(g/L) sin θ − γ θ' for a point mass on a rigid, massless rod, with linear damping γ and uniform g.
 * Its small-angle twin θ'' = −(g/L) θ − γ θ' runs next to it from the same start, so the two can be compared.
 *
 * Ranges keep fixed-step RK4 accurate: ω₀ = √(g/L) ≤ 15.9 rad/s and γ ≤ 8 s⁻¹, so with dt ≤ 0.005 s the
 * step is at most 0.08 of the fastest time scale.
 */
export const schema = z.strictObject({
  /** Gravitational acceleration, m/s² (the Moon is 1.62, Earth 9.81, Jupiter 24.79). */
  g: z.number().min(1).max(25).meta({ step: 0.01, unit: "m/s²" }),
  /** Rod length, m. */
  L: z.number().min(0.1).max(5).meta({ step: 0.05, unit: "m" }),
  /** Damping rate, s⁻¹. */
  gamma: z.number().min(0).max(8).meta({ step: 0.05, unit: "s⁻¹" }),
});
export type PendulumParams = z.infer<typeof schema>;

/** What an undamped pendulum with a given energy does. */
export type MotionKind = "rest" | "swing" | "separatrix" | "spin";

export interface Motion {
  kind: MotionKind;
  /** Energy per unit mass, J/kg, with the bottom as zero: E = ½ L² ω² + g L (1 − cos θ). */
  energy: number;
  /** Largest |θ| reached, rad (swing only; π otherwise, 0 at rest). */
  amplitude: number;
  /** Seconds per full swing (swing), per revolution (spin); Infinity on the separatrix, NaN at rest. */
  period: number;
}

export interface PendulumScene {
  /** √(g/L), rad/s. */
  omega0: number;
  /** 2π √(L/g), the small-angle period, s. */
  smallAnglePeriod: number;
  /** 2 g L: the energy of the separatrix, J/kg. */
  separatrixEnergy: number;
  /** Per trajectory, from its initial state; exact for γ = 0, an upper bound on what happens when γ > 0. */
  motions: Motion[];
  /** Phase plane: θ in [−π, π] (angles are wrapped), ω symmetric. */
  phaseWindow: Window2D;
  /** θ(t) plot: the whole run in time, θ symmetric (covers the wrapped angle and the small-angle twin). */
  angleWindow: Window2D;
  /** Undamped orbits for the phase plane, in world units (θ, ω interleaved). The separatrix is the last one. */
  contours: Contour[];
  /** The bottom (stable unless γ = 0, then a center) and the top (a saddle). */
  equilibria: { theta: number; classification: Classification }[];
}

export interface Contour {
  /** Energy per unit mass, J/kg. */
  energy: number;
  kind: "swing" | "separatrix" | "spin";
  /** Polylines of [θ₀, ω₀, θ₁, ω₁, …]: one closed loop for a swing, an upper and a lower branch otherwise. */
  lines: number[][];
}

/** State [θ, ω, θ_lin, ω_lin]: the pendulum and its small-angle twin. */
export function derivative({ g, L, gamma }: PendulumParams): Derivative {
  const k = g / L;
  return (_t, y, out) => {
    out[0] = y[1]!;
    out[1] = -k * dmath.sin(y[0]!) - gamma * y[1]!;
    out[2] = y[3]!;
    out[3] = -k * y[2]! - gamma * y[3]!;
  };
}

/** A config's initial state [θ₀, ω₀] becomes [θ₀, ω₀, θ₀, ω₀]: the twin starts where the pendulum does. */
export const lift = (y0: readonly number[]): number[] => [y0[0]!, y0[1]!, y0[0]!, y0[1]!];

/** Energy per unit mass, J/kg. */
export function energy({ g, L }: Pick<PendulumParams, "g" | "L">, theta: number, omega: number): number {
  return 0.5 * L * L * omega * omega + g * L * (1 - dmath.cos(theta));
}

/** Angle in [−π, π]. */
export function wrapAngle(theta: number): number {
  return theta - dmath.TAU * Math.round(theta / dmath.TAU);
}

/**
 * The motion an undamped pendulum with energy E makes. With m = E / (2 g L):
 * swing (m < 1): amplitude 2 asin √m, period 4 √(L/g) K(m);
 * spin (m > 1): one revolution in 2 √(L/g) K(1/m) / √m.
 */
export function motionFor({ g, L }: Pick<PendulumParams, "g" | "L">, E: number): Motion {
  const m = E / (2 * g * L);
  const s = Math.sqrt(L / g);
  if (m <= 0) return { kind: "rest", energy: E, amplitude: 0, period: Number.NaN };
  if (m < 1) return { kind: "swing", energy: E, amplitude: 2 * dmath.asin(Math.sqrt(m)), period: 4 * s * ellipticK(m) };
  if (m === 1) return { kind: "separatrix", energy: E, amplitude: Math.PI, period: Number.POSITIVE_INFINITY };
  return { kind: "spin", energy: E, amplitude: Math.PI, period: (2 * s * ellipticK(1 / m)) / Math.sqrt(m) };
}

/** Exact period of an undamped swing from rest at amplitude θ₀ (|θ₀| < π), s. */
export function swingPeriod(params: Pick<PendulumParams, "g" | "L">, theta0: number): number {
  const half = dmath.sin(theta0 / 2);
  return 4 * Math.sqrt(params.L / params.g) * ellipticK(half * half);
}

const roundUp = (v: number) => Math.ceil(v * 2) / 2;

const CONTOUR_POINTS = 96;

/** The undamped orbit of energy E (exactly the separatrix when E = 2 g L). */
export function contour(p: Pick<PendulumParams, "g" | "L">, E: number): Contour {
  const omegaAt = (theta: number) => Math.sqrt(Math.max(0, 2 * (E - p.g * p.L * (1 - dmath.cos(theta))))) / p.L;
  const separatrix = 2 * p.g * p.L;
  if (E < separatrix) {
    // θ = A sin φ puts more points near the turning points, where ω changes fastest.
    const A = 2 * dmath.asin(Math.sqrt(E / separatrix));
    const loop: number[] = [];
    for (let i = 0; i <= CONTOUR_POINTS; i++) {
      const phi = (dmath.TAU * i) / CONTOUR_POINTS;
      const theta = A * dmath.sin(phi);
      const w = omegaAt(theta);
      loop.push(theta, dmath.cos(phi) >= 0 ? w : -w);
    }
    return { energy: E, kind: "swing", lines: [loop] };
  }
  const upper: number[] = [];
  const lower: number[] = [];
  for (let i = 0; i <= CONTOUR_POINTS; i++) {
    const theta = -Math.PI + (dmath.TAU * i) / CONTOUR_POINTS;
    const w = omegaAt(theta);
    upper.push(theta, w);
    lower.push(theta, -w);
  }
  return { energy: E, kind: E === separatrix ? "separatrix" : "spin", lines: [upper, lower] };
}

/** Depends only on the config, so `simulate` and a streaming runner share it from the first frame. */
export function sceneFor(config: RunConfig<PendulumParams>): PendulumScene {
  const p = config.params;
  const k = p.g / p.L;
  const omega0 = Math.sqrt(k);
  const separatrixEnergy = 2 * p.g * p.L;
  const motions = config.initial.map(([theta, omega]) => motionFor(p, energy(p, theta!, omega!)));

  // Damping only removes energy, so the initial energy bounds every later state: |ω| ≤ √(2E) / L for the
  // pendulum, and |θ_lin| ≤ √(θ₀² + (ω₀/√(g/L))²) for the twin, whose ½ω² + ½(g/L)θ² also only decreases.
  let maxOmega = 2 * omega0; // the separatrix's top speed, so it is always in view
  let maxTheta = 0.1;
  config.initial.forEach(([theta, omega], i) => {
    maxOmega = Math.max(maxOmega, Math.sqrt(2 * motions[i]!.energy) / p.L);
    maxTheta = Math.max(maxTheta, Math.abs(wrapAngle(theta!)), motions[i]!.amplitude);
    maxTheta = Math.max(maxTheta, Math.sqrt(theta! * theta! + (omega! * omega!) / k));
  });
  const Y = roundUp(1.12 * maxOmega);
  const A = roundUp(1.08 * maxTheta);
  const t0 = config.t0 ?? 0;
  const span = config.frames * config.substeps * config.dt;

  // Levels evenly spaced in sin(amplitude / 2) inside the separatrix, then four spinning orbits outside it.
  const contours = [0.04, 0.16, 0.36, 0.64, 1.44, 2.25, 3.24, 4.41, 1].map((f) => contour(p, f * separatrixEnergy));

  // Jacobians: [[0, 1], [−(g/L) cos θ*, −γ]] at θ* = 0 and θ* = π.
  const bottom = classifyEquilibrium(eigen2(0, 1, -k, -p.gamma));
  const top = classifyEquilibrium(eigen2(0, 1, k, -p.gamma));

  return {
    omega0,
    smallAnglePeriod: dmath.TAU / omega0,
    separatrixEnergy,
    motions,
    phaseWindow: { x0: -Math.PI, x1: Math.PI, y0: -Y, y1: Y },
    angleWindow: { x0: t0, x1: t0 + (span > 0 ? span : 1), y0: -A, y1: A },
    contours,
    equilibria: [
      { theta: 0, classification: bottom },
      { theta: -Math.PI, classification: top },
      { theta: Math.PI, classification: top },
    ],
  };
}

/**
 * The swing period measured in a run, as a laboratory would: the time between two successive downward
 * crossings of θ = 0 by trajectory `traj`. `twin` measures the small-angle twin instead. NaN when the run holds
 * fewer than two crossings (a spin, a separatrix, a run too short).
 *
 * Frames are far apart (20 ms in the laboratory), too far to draw a straight line between them: that was off
 * by 5 parts in 10⁷ at 170° and by 10⁻⁴ for the fastest pendulums. So each crossing is found on the steps the
 * integrator actually took: the frame interval is integrated again from its first frame with the same RK4
 * steps, which reproduces the run bit for bit, and the crossing is placed inside its step by the cubic
 * Hermite interpolant of θ and ω, accurate to O(dt⁴). What remains is the integrator's own error.
 */
export function measuredPeriod(run: Run<PendulumParams, PendulumScene>, traj = 0, twin = false): number {
  const tl = run.timeline[traj];
  if (!tl) return Number.NaN;
  const { dt, substeps } = run.config;
  const at = twin ? 2 : 0;
  const f = derivative(run.config.params);
  const rk4 = createRk4(STATE);
  const y = new Float64Array(STATE);
  const crossings: number[] = [];
  for (let k = 0; k + 1 < run.frameCount && crossings.length < 2; k++) {
    if (!(tl[k * run.dim + at]! > 0 && tl[(k + 1) * run.dim + at]! <= 0)) continue;
    for (let i = 0; i < STATE; i++) y[i] = tl[k * run.dim + i]!;
    const t0 = frameTime(run.config, k);
    for (let j = 0; j < substeps; j++) {
      const a = y[at]!;
      const ma = dt * y[at + 1]!;
      rk4.step(f, t0 + j * dt, y, dt);
      const b = y[at]!;
      if (a > 0 && b <= 0) {
        crossings.push(t0 + (j + hermiteRoot(a, ma, b, dt * y[at + 1]!)) * dt);
        break;
      }
    }
  }
  return crossings.length === 2 ? crossings[1]! - crossings[0]! : Number.NaN;
}

/** The pendulum's state and its twin's: [θ, ω, θ_lin, ω_lin]. */
const STATE = 4;

/**
 * Where in [0, 1] the cubic Hermite interpolant through (0, a) and (1, b), with slopes ma and mb (already
 * scaled by the step), crosses zero; a > 0 ≥ b. Newton from the straight line's root, which it refines; the
 * straight line's answer is kept if Newton ever leaves the interval.
 */
function hermiteRoot(a: number, ma: number, b: number, mb: number): number {
  const linear = a / (a - b);
  let s = linear;
  for (let i = 0; i < 8; i++) {
    const s2 = s * s;
    const s3 = s2 * s;
    const p = (2 * s3 - 3 * s2 + 1) * a + (s3 - 2 * s2 + s) * ma + (-2 * s3 + 3 * s2) * b + (s3 - s2) * mb;
    const dp = (6 * s2 - 6 * s) * a + (3 * s2 - 4 * s + 1) * ma + (-6 * s2 + 6 * s) * b + (3 * s2 - 2 * s) * mb;
    if (dp === 0) break;
    s -= p / dp;
  }
  return s >= 0 && s <= 1 ? s : linear;
}
