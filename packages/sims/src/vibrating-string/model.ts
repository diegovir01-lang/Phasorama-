import { dmath, frameTime, type Run, type RunConfig } from "@phasorama/sim-core";
import { z } from "zod";

/**
 * A string of length L = 1 m held at both ends, under tension T, with mass μ per meter and a light damping γ:
 *
 *   ∂²y/∂t² = c² ∂²y/∂x² − γ ∂y/∂t,   c² = T/μ,   y(0, t) = y(L, t) = 0,
 *
 * released from rest from one of three shapes: a bump, a pluck or one harmonic. The laboratory follows it on 199
 * points 5 mm apart (200 segments): each point obeys ÿⱼ = (c²/h²)(yⱼ₊₁ − 2yⱼ + yⱼ₋₁) − γẏⱼ, the wave equation with
 * ∂²y/∂x² replaced by its centered difference. That is also exactly a row of 199 beads joined by springs, the coupled
 * oscillators of the previous unit with many masses. The state is [y₁ … y₁₉₉, v₁ … v₁₉₉].
 *
 * The step is chosen from c = √(T/μ), between 0.25 and 4 m/s, so that a wave moves at most one spacing per step (the
 * scheme needs at most one, and is exact at one); γ ≤ 1 s⁻¹ is light enough that every harmonic still oscillates
 * (γ/2 < πc/L).
 */

/** The string's length, m. */
export const LENGTH = 1;
/** Interior points the laboratory follows; the ends are fixed at 0. */
export const POINTS = 199;
/** The spacing between points, m: 200 segments. */
export const SPACING = LENGTH / (POINTS + 1);
/** Half the width of the bump, m. */
export const BUMP = 0.1;
/** How many harmonics the scene, the readout and the picture's bars report. */
export const HARMONICS = 10;

export const SHAPES = ["bump", "pluck", "harmonic"] as const;
export type Shape = (typeof SHAPES)[number];

export const schema = z.strictObject({
  /** Tension, N. */
  tension: z.number().min(0.25).max(4).meta({ step: 0.05, unit: "N" }),
  /** Mass per unit length, kg/m. */
  density: z.number().min(0.25).max(4).meta({ step: 0.05, unit: "kg/m" }),
  /** Damping rate, s⁻¹. */
  gamma: z.number().min(0).max(1).meta({ step: 0.01, unit: "s⁻¹" }),
  /** The shape the string is released from, at rest. */
  shape: z.enum(SHAPES),
  /** Where the bump is centered or where the string is plucked, m. A multiple of 0.01 m sits on a point. */
  at: z.number().min(0.1).max(0.9).meta({ step: 0.01, unit: "m" }),
  /** Which harmonic, for the `harmonic` shape. */
  n: z.number().int().min(1).max(8).meta({ step: 1 }),
  /** The height of the start, m. */
  height: z.number().min(0.01).max(0.1).meta({ step: 0.005, unit: "m" }),
});
export type StringParams = z.infer<typeof schema>;

/** The wave speed c = √(T/μ), m/s. */
export const speed = (p: Pick<StringParams, "tension" | "density">): number => Math.sqrt(p.tension / p.density);

/** The position of point j (0 and POINTS + 1 are the ends), m. */
export const pointAt = (j: number): number => (j * LENGTH) / (POINTS + 1);

/** The start y₀(x): a raised-cosine bump of half-width BUMP, a triangle with its corner at x₀, or A sin(nπx/L). */
export function startShape(p: StringParams, x: number): number {
  const A = p.height;
  if (p.shape === "harmonic") return A * dmath.sin((p.n * Math.PI * x) / LENGTH);
  if (p.shape === "pluck") return x <= p.at ? (A * x) / p.at : (A * (LENGTH - x)) / (LENGTH - p.at);
  const s = x - p.at;
  if (Math.abs(s) >= BUMP) return 0;
  const c = dmath.cos((Math.PI * s) / (2 * BUMP));
  return A * c * c;
}

/** The start on the laboratory's points, y₀(xⱼ) for j = 1 … POINTS. */
export function startPoints(p: StringParams): Float64Array {
  return Float64Array.from({ length: POINTS }, (_, i) => startShape(p, pointAt(i + 1)));
}

/**
 * The continuous string's harmonic n: Bₙ in y₀(x) = Σ Bₙ sin(nπx/L). For the pluck Bₙ = 2AL² sin(nπx₀/L)/(n²π²x₀(L − x₀));
 * for the bump Bₙ = (2A/L) sin(kx₀) sin(kw) q²/(k(q² − k²)) with k = nπ/L and q = π/w (w/2 · 2A/L · sin(kx₀) when k = q).
 */
export function coefficient(p: StringParams, n: number): number {
  const A = p.height;
  const L = LENGTH;
  const k = (n * Math.PI) / L;
  if (p.shape === "harmonic") return n === p.n ? A : 0;
  if (p.shape === "pluck") return (2 * A * L * L * dmath.sin(k * p.at)) / (n * n * Math.PI * Math.PI * p.at * (L - p.at));
  const q = Math.PI / BUMP;
  const d = q * q - k * k;
  const inner = Math.abs(d) < 1e-9 * q * q ? BUMP / 2 : (dmath.sin(k * BUMP) * q * q) / (k * d);
  return ((2 * A) / L) * dmath.sin(k * p.at) * inner;
}

/** sin(mπ/(N + 1)) for m = 0 … 2N + 1: the laboratory's modes, sin(jnπ/(N + 1)), read from one table. */
const PERIOD = 2 * (POINTS + 1);
const SINES = Float64Array.from({ length: PERIOD }, (_, m) => dmath.sin((Math.PI * m) / (POINTS + 1)));
const modeAt = (j: number, n: number): number => SINES[(j * n) % PERIOD]!;

/** The laboratory's harmonic n: bₙ = (2/(N + 1)) Σⱼ yⱼ sin(jnπ/(N + 1)), the discrete sine transform of the points. */
export function pointCoefficient(y: ArrayLike<number>, n: number): number {
  let s = 0;
  for (let j = 1; j <= POINTS; j++) s += y[j - 1]! * modeAt(j, n);
  return (2 * s) / (POINTS + 1);
}

export interface Harmonic {
  /** ωₙ = nπc/L, rad/s. */
  omega: number;
  /** fₙ = ωₙ/2π = nc/2L, Hz. */
  frequency: number;
  /** 2L/(nc), s. */
  period: number;
}

export function harmonic(p: StringParams, n: number): Harmonic {
  const c = speed(p);
  const omega = (n * Math.PI * c) / LENGTH;
  return {
    omega,
    frequency: omega / (2 * Math.PI),
    period: (2 * LENGTH) / (n * c),
  };
}

/** The start's odd, 2L-periodic extension: what d'Alembert's two halves carry. */
function extension(p: StringParams, s: number): number {
  const L2 = 2 * LENGTH;
  const u = s - L2 * Math.floor(s / L2);
  return u <= LENGTH ? startShape(p, u) : -startShape(p, L2 - u);
}

/** The two traveling halves of an undamped string at t: [½F(x − ct), ½F(x + ct)], moving right and left. */
export function halves(p: StringParams, x: number, t: number): [number, number] {
  const c = speed(p);
  return [extension(p, x - c * t) / 2, extension(p, x + c * t) / 2];
}

/**
 * The continuous string at (x, t). Without damping it is d'Alembert's ½F(x − ct) + ½F(x + ct), exactly. With damping each
 * harmonic swings as Bₙ e^(−γt/2)(cos ω′ₙt + γ/(2ω′ₙ) sin ω′ₙt) sin(nπx/L), ω′ₙ = √(ωₙ² − γ²/4); the sum is computed as
 * e^(−γt/2) times d'Alembert's sum (which holds every Bₙ cos ωₙt) plus the first `terms` differences, which fall off
 * as Bₙγ/ωₙ, so a few hundred terms are enough.
 */
export function exact(p: StringParams, x: number, t: number, terms = 400): number {
  const [r, l] = halves(p, x, t);
  if (p.gamma === 0) return r + l;
  let y = r + l;
  for (let n = 1; n <= terms; n++) {
    const B = coefficient(p, n);
    if (B === 0) continue;
    const w = harmonic(p, n).omega;
    const wd = Math.sqrt(w * w - (p.gamma * p.gamma) / 4);
    const swing = dmath.cos(wd * t) + (p.gamma / (2 * wd)) * dmath.sin(wd * t) - dmath.cos(w * t);
    y += B * swing * dmath.sin((n * Math.PI * x) / LENGTH);
  }
  return dmath.exp((-p.gamma * t) / 2) * y;
}

export interface Energies {
  kinetic: number;
  potential: number;
  total: number;
}

/** The energy of the laboratory's string, J: ½μh Σ vⱼ² for the points' motion and ½(T/h) Σ (yⱼ₊₁ − yⱼ)² for the stretch. */
export function energies(p: StringParams, u: ArrayLike<number>): Energies {
  let kinetic = 0;
  let potential = 0;
  let prev = 0;
  for (let j = 0; j < POINTS; j++) {
    const v = u[POINTS + j]!;
    kinetic += v * v;
    const y = u[j]!;
    potential += (y - prev) * (y - prev);
    prev = y;
  }
  potential += prev * prev;
  kinetic *= (p.density * SPACING) / 2;
  potential *= p.tension / (2 * SPACING);
  return { kinetic, potential, total: kinetic + potential };
}

/**
 * The continuous start's energy, J, all of it stretch: ½T ∫ y₀′² dx. A pluck: TA²L/(2x₀(L − x₀)); a bump: TA²π²/(8w); a
 * harmonic: TLk²A²/4 with k = nπ/L.
 */
export function startEnergy(p: StringParams): number {
  const A = p.height;
  if (p.shape === "pluck") return (p.tension * A * A * LENGTH) / (2 * p.at * (LENGTH - p.at));
  if (p.shape === "bump") return (p.tension * A * A * Math.PI * Math.PI) / (8 * BUMP);
  const k = (p.n * Math.PI) / LENGTH;
  return (p.tension * LENGTH * k * k * A * A) / 4;
}

/** Harmonic n's energy in the continuous string, J: ¼TLk²Bₙ², constant while there is no damping. */
export function harmonicEnergy(p: StringParams, n: number): number {
  const k = (n * Math.PI) / LENGTH;
  const B = coefficient(p, n);
  return (p.tension * LENGTH * k * k * B * B) / 4;
}

/** 2π/√(ω² − γ²/4): the time between a damped mode's maxima. */
export const dampedPeriod = (omega: number, gamma: number): number => (2 * Math.PI) / Math.sqrt(omega * omega - (gamma * gamma) / 4);

export interface StringScene {
  /** c = √(T/μ), m/s. */
  speed: number;
  /** f₁ = c/2L, Hz. */
  fundamental: number;
  /** The time the start takes to come back: 2L/c, or for harmonic n its damped period 2π/√(ωₙ² − γ²/4), 2L/(nc) undamped. */
  period: number;
  /** For a bump or a pluck, L/c, when the string is the start turned upside down and end to end; NaN for a harmonic. */
  mirror: number;
  /** The start on the points. */
  start: Float64Array;
  /** B₁ … B_HARMONICS of the continuous start, m. */
  coefficients: Float64Array;
  /** Their share of the start's energy. */
  shares: Float64Array;
  /** The continuous start's energy, J. */
  energy: number;
  /** The picture's vertical half-range, m. */
  yMax: number;
}

export function sceneFor(p: StringParams): StringScene {
  const c = speed(p);
  const coefficients = Float64Array.from({ length: HARMONICS }, (_, i) => coefficient(p, i + 1));
  const energy = startEnergy(p);
  return {
    speed: c,
    fundamental: c / (2 * LENGTH),
    period: p.shape === "harmonic" ? dampedPeriod(harmonic(p, p.n).omega, p.gamma) : (2 * LENGTH) / c,
    mirror: p.shape === "harmonic" ? NaN : LENGTH / c,
    start: startPoints(p),
    coefficients,
    shares: Float64Array.from({ length: HARMONICS }, (_, i) => harmonicEnergy(p, i + 1) / energy),
    energy,
    yMax: 1.3 * p.height,
  };
}

/**
 * How many steps the points take in one frame of `frame` seconds: the fewest that keep a wave within one spacing per
 * step, σ = c·dt/h ≤ 1. When c·frame/h is a whole number, as for c = 0.25, 0.5, 1, 2 or 4 m/s with frames of 0.02 s,
 * σ is exactly 1.
 */
export function stepsPerFrame(p: Pick<StringParams, "tension" | "density">, frame: number): number {
  return Math.max(1, Math.ceil((speed(p) * frame) / SPACING - 1e-9));
}

/**
 * Steps the points with the Störmer–Verlet method (kick, drift, kick), with the damping applied exactly as e^(−γdt/2)
 * on the velocities before and after each step. `dt × substeps` is the frame interval; inside it the points take
 * `stepsPerFrame` equal steps, so a wave moves at most one spacing per step. At exactly one spacing (σ = 1) and without
 * damping the points are the exact solution, d'Alembert's ½F(x − ct) + ½F(x + ct), at every point and every step: each
 * harmonic then turns at its true frequency nπc/L. Below σ = 1 the high harmonics run slightly slow.
 */
export function simulate(config: RunConfig<StringParams>): Run<StringParams, StringScene> {
  const p = config.params;
  const scene = sceneFor(p);
  const dim = 2 * POINTS;
  const frames = config.frames;
  const tl = new Float64Array(dim * (frames + 1));
  const u = new Float64Array(dim);
  u.set(scene.start);
  const frame = config.dt * config.substeps;
  const m = stepsPerFrame(p, frame);
  const stepper = createStepper(p);
  tl.set(u, 0);
  for (let f = 1; f <= frames; f++) {
    stepper(u, frame / m, m);
    tl.set(u, f * dim);
  }
  return { config, frameCount: frames + 1, dim, timeline: [tl], scene };
}

/**
 * The laboratory's step on its own: advances u = [y₁ … y₁₉₉, v₁ … v₁₉₉] in place by `steps` steps of dt, Störmer–Verlet
 * with the damping applied exactly as e^(−γdt/2) on the velocities before and after each step. The tests call it with
 * steps smaller than the laboratory's to check it converges, at order 2, to the points' own exact motion.
 */
export function createStepper(p: StringParams): (u: Float64Array, dt: number, steps: number) => void {
  const k2 = p.tension / p.density / (SPACING * SPACING);
  const a = new Float64Array(POINTS);
  const accel = (y: Float64Array) => {
    for (let j = 0; j < POINTS; j++) a[j] = k2 * ((j > 0 ? y[j - 1]! : 0) - 2 * y[j]! + (j < POINTS - 1 ? y[j + 1]! : 0));
  };
  return (u, dt, steps) => {
    const y = u.subarray(0, POINTS);
    const v = u.subarray(POINTS, 2 * POINTS);
    const half = dt / 2;
    const fade = dmath.exp((-p.gamma * dt) / 2);
    accel(y);
    for (let s = 0; s < steps; s++) {
      for (let j = 0; j < POINTS; j++) v[j] = v[j]! * fade + half * a[j]!;
      for (let j = 0; j < POINTS; j++) y[j]! += dt * v[j]!;
      accel(y);
      for (let j = 0; j < POINTS; j++) v[j] = (v[j]! + half * a[j]!) * fade;
    }
  };
}

/**
 * When, within `window` of `around`, the string is most like `target`: the largest overlap Σ yⱼ targetⱼ, refined
 * between frames with a parabola. Each harmonic's share of it is bₙ² Dₙ(t), whose maxima fall at whole damped periods,
 * so for one harmonic this is exactly its period, damped or not. NaN if the run does not reach that far.
 */
export function closestShape(run: Run<StringParams, StringScene>, target: ArrayLike<number>, around: number, window: number): number {
  const tl = run.timeline[0]!;
  const { config, dim } = run;
  const score = (k: number) => {
    let dot = 0;
    for (let j = 0; j < POINTS; j++) dot += tl[k * dim + j]! * target[j]!;
    return dot;
  };
  let best = -1;
  let bestScore = -Infinity;
  for (let k = 1; k < run.frameCount - 1; k++) {
    const t = frameTime(config, k);
    if (Math.abs(t - around) > window) continue;
    const s = score(k);
    if (s > bestScore) {
      bestScore = s;
      best = k;
    }
  }
  if (best < 0) return NaN;
  const [s0, s1, s2] = [score(best - 1), bestScore, score(best + 1)];
  const curve = s0 - 2 * s1 + s2;
  const shift = curve < 0 ? Math.max(-0.5, Math.min(0.5, (0.5 * (s0 - s2)) / curve)) : 0;
  return frameTime(config, best) + shift * (frameTime(config, 1) - frameTime(config, 0));
}

/** The start turned upside down and end to end, −y₀(L − x): the shape at L/c. */
export function mirrored(start: ArrayLike<number>): Float64Array {
  return Float64Array.from({ length: POINTS }, (_, i) => -start[POINTS - 1 - i]!);
}

export interface Timing {
  /** When the start comes back, measured on the run. */
  period: number;
  /** When the mirrored start appears (bump and pluck), measured on the run. */
  mirror: number;
}

/** The run's own return and mirror times, near the theory's, to compare in the readout. */
export function measureTiming(run: Run<StringParams, StringScene>): Timing {
  const s = run.scene;
  const window = Math.min(0.25 * s.period, 0.2);
  return {
    period: closestShape(run, s.start, s.period, window),
    mirror: Number.isFinite(s.mirror) ? closestShape(run, mirrored(s.start), s.mirror, window) : NaN,
  };
}
