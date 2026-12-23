import { dmath, frameTime, type Derivative, type RunConfig, type Window2D } from "@phasorama/sim-core";
import { z } from "zod";
import { flow } from "../linear-plane/model";

/**
 * A mass on a spring with linear damping, pushed by a force that varies as a cosine:
 *
 *   x'' + γ x' + ω₀² x = F cos ωt
 *
 * ω₀ = √(k/m) is the natural angular frequency, γ = b/m the damping rate, F = F₀/m the drive's amplitude per unit
 * mass and ω the drive's angular frequency. The state is [x, v] with v = x'.
 *
 * Ranges keep fixed-step RK4 accurate: ω, ω₀ ≤ 6 rad/s and γ ≤ 3 s⁻¹, so with dt ≤ 0.02 s a step is at most
 * 0.12 rad of the fastest oscillation.
 */
export const schema = z.strictObject({
  /** Natural angular frequency, rad/s. */
  omega0: z.number().min(0.5).max(4).meta({ step: 0.05, unit: "rad/s" }),
  /** Damping rate, s⁻¹. */
  gamma: z.number().min(0).max(3).meta({ step: 0.01, unit: "s⁻¹" }),
  /** Drive amplitude per unit mass, m/s². */
  force: z.number().min(0).max(3).meta({ step: 0.05, unit: "m/s²" }),
  /** Drive angular frequency, rad/s. */
  omega: z.number().min(0.1).max(6).meta({ step: 0.01, unit: "rad/s" }),
});
export type DrivenParams = z.infer<typeof schema>;

/** How the oscillator moves on its own, without the drive. */
export type Regime = "underdamped" | "critical" | "overdamped";

export interface FreeMotion {
  regime: Regime;
  /** The free oscillation's angular frequency √(ω₀² − γ²/4); NaN unless underdamped. */
  omegaD: number;
  /** The rate at which the slowest part of the free motion dies: γ/2, or γ/2 − √(γ²/4 − ω₀²) when overdamped. */
  decay: number;
}

/** The steady swing x = A cos(ωt − φ): its amplitude A and how far it lags the drive, φ in [0, π]. */
export interface Steady {
  amplitude: number;
  phase: number;
}

export interface Peak {
  /** Where the amplitude is largest: √(ω₀² − γ²/2). */
  omega: number;
  /** The largest amplitude, F/(γ √(ω₀² − γ²/4)); Infinity without damping. */
  amplitude: number;
}

export interface DrivenScene {
  /** The steady swing at the drive's frequency; null with no damping at exactly ω = ω₀, where the swing grows forever. */
  steady: Steady | null;
  /** The peak of the resonance curve; null when γ² ≥ 2ω₀², where the amplitude only falls as ω grows. */
  peak: Peak | null;
  /** The quality factor ω₀/γ; Infinity without damping. */
  quality: number;
  free: FreeMotion;
  /** F/ω₀²: the displacement a constant force F would hold, the curve's value at ω = 0. */
  staticAmplitude: number;
  /** The time plot: the whole run, x symmetric and covering every trajectory and the steady swing. */
  timeWindow: Window2D;
  /** The response panel: ω from 0 across, amplitude from 0 up. */
  responseWindow: Window2D;
}

export function derivative({ omega0, gamma, force, omega }: DrivenParams): Derivative {
  const k = omega0 * omega0;
  return (t, y, out) => {
    out[0] = y[1]!;
    out[1] = force * dmath.cos(omega * t) - gamma * y[1]! - k * y[0]!;
  };
}

/** The steady swing for a drive at angular frequency w (the run's own ω by default). */
export function response(p: DrivenParams, w = p.omega): Steady | null {
  const a = p.omega0 * p.omega0 - w * w;
  const b = p.gamma * w;
  const D = a * a + b * b;
  if (D === 0) return null;
  return { amplitude: p.force / dmath.sqrt(D), phase: dmath.atan2(b, a) };
}

export function peakOf(p: DrivenParams): Peak | null {
  const r2 = p.omega0 * p.omega0 - (p.gamma * p.gamma) / 2;
  if (r2 <= 0) return null;
  const amplitude = p.gamma === 0 ? Infinity : p.force / (p.gamma * dmath.sqrt(p.omega0 * p.omega0 - (p.gamma * p.gamma) / 4));
  return { omega: dmath.sqrt(r2), amplitude };
}

export function freeMotion(p: DrivenParams): FreeMotion {
  const h = p.gamma / 2;
  const q = h * h - p.omega0 * p.omega0;
  if (q < 0) return { regime: "underdamped", omegaD: dmath.sqrt(-q), decay: h };
  if (q === 0) return { regime: "critical", omegaD: NaN, decay: h };
  return { regime: "overdamped", omegaD: NaN, decay: h - dmath.sqrt(q) };
}

export const quality = (p: DrivenParams): number => (p.gamma === 0 ? Infinity : p.omega0 / p.gamma);

/**
 * The drive's average power per unit mass in the steady state, ½ γ ω² A², which equals the power the damping
 * takes out. As a function of ω it peaks at ω₀ exactly, at F²/(2γ).
 */
export function averagePower(p: DrivenParams, w = p.omega): number {
  const s = response(p, w);
  if (!s) return Infinity;
  return 0.5 * p.gamma * w * w * s.amplitude * s.amplitude;
}

/** Where the average power is half its peak: ω± = ±γ/2 + √(γ²/4 + ω₀²). They are exactly γ apart. */
export function halfPowerPoints(p: DrivenParams): [number, number] {
  const h = p.gamma / 2;
  const r = dmath.sqrt(h * h + p.omega0 * p.omega0);
  return [r - h, r + h];
}

/** The steady swing as a state [x, v] at time t; at exact undamped resonance, the particular solution that grows as t. */
function particular(p: DrivenParams, t: number, out: Float64Array | number[]): void {
  const s = response(p);
  if (s) {
    const arg = p.omega * t - s.phase;
    out[0] = s.amplitude * dmath.cos(arg);
    out[1] = -s.amplitude * p.omega * dmath.sin(arg);
    return;
  }
  // γ = 0 and ω = ω₀: x = (F/2ω₀) t sin ω₀t, which is 0 with velocity 0 at t = 0.
  const c = p.force / (2 * p.omega0);
  const w = p.omega0;
  out[0] = c * t * dmath.sin(w * t);
  out[1] = c * (dmath.sin(w * t) + w * t * dmath.cos(w * t));
}

const homogeneous = (p: DrivenParams) => ({ a: 0, b: 1, c: -p.omega0 * p.omega0, d: -p.gamma });

/**
 * The part of the motion the start contributes, e^{At}(u₀ − u_p(0)): it dies at the free motion's rate, leaving the
 * steady swing. The simulation never uses it: it is theory the simulation is checked against.
 */
export function transient(p: DrivenParams, t: number, u0: ArrayLike<number>, out: Float64Array | number[] = new Float64Array(2)): Float64Array | number[] {
  const at0 = [0, 0];
  particular(p, 0, at0);
  return flow(homogeneous(p), t, [u0[0]! - at0[0]!, u0[1]! - at0[1]!], out);
}

/** The exact solution from u₀ at t = 0: the steady swing plus the transient. */
export function exact(p: DrivenParams, t: number, u0: ArrayLike<number>, out: Float64Array | number[] = new Float64Array(2)): Float64Array | number[] {
  const h = [0, 0];
  transient(p, t, u0, h);
  particular(p, t, out);
  out[0] = out[0]! + h[0]!;
  out[1] = out[1]! + h[1]!;
  return out;
}

const niceUp = (v: number) => {
  const step = v <= 1 ? 0.1 : v <= 2.5 ? 0.25 : v <= 5 ? 0.5 : v <= 12 ? 1 : v <= 30 ? 2 : 5;
  return Math.ceil(v / step - 1e-9) * step;
};

/**
 * The scene depends only on the config, never on the computed timeline, so `simulate` and a streaming runner
 * share it from the first frame. The time window covers the exact solution of every start, sampled every
 * other frame, and the steady swing; the response window runs from ω = 0 past both ω₀ and the drive.
 */
export function sceneFor(config: RunConfig<DrivenParams>): DrivenScene {
  const p = config.params;
  const steady = response(p);
  const peak = peakOf(p);
  const staticAmplitude = p.force / (p.omega0 * p.omega0);

  let m = steady ? steady.amplitude : 0;
  const u = new Float64Array(2);
  for (const start of config.initial) {
    m = Math.max(m, Math.abs(start[0]!));
    for (let k = 0; k <= config.frames; k += 2) {
      exact(p, frameTime(config, k), start, u);
      if (Number.isFinite(u[0]!)) m = Math.max(m, Math.abs(u[0]!));
    }
  }
  const X = niceUp(Math.max(0.1, 1.1 * m));
  const t0 = frameTime(config, 0);
  const t1 = frameTime(config, config.frames);

  const omegaMax = niceUp(Math.min(6.5, Math.max(2 * p.omega0, 1.2 * p.omega, 1)));
  // Without damping the peak is infinite: the panel then stops at 40 times the static value.
  const tallest = Math.max(staticAmplitude, steady?.amplitude ?? 0, peak && Number.isFinite(peak.amplitude) ? peak.amplitude : 40 * staticAmplitude);
  const top = niceUp(Math.max(0.1, 1.12 * Math.min(tallest, 40 * staticAmplitude)));

  return {
    steady,
    peak,
    quality: quality(p),
    free: freeMotion(p),
    staticAmplitude,
    timeWindow: { x0: t0, x1: t1 > t0 ? t1 : t0 + 1, y0: -X, y1: X },
    responseWindow: { x0: 0, x1: omegaMax, y0: 0, y1: top },
  };
}

/** What a run says about one trajectory's swing, read off its frames. */
export interface DrivenSwing {
  /** Times of the maxima of x (where v falls through 0), in order, and x there. */
  maxTimes: number[];
  maxima: number[];
  /** Times of the minima of x, and x there. */
  minTimes: number[];
  minima: number[];
  /** The time between the last two maxima; NaN with fewer than two. */
  period: number;
  /** Half the distance from the last minimum to the last maximum; NaN without both. */
  amplitude: number;
  /** How far the last maximum lags the drive's nearest maximum, ω t mod 2π, in (−π/2, 3π/2]; NaN without a maximum. */
  phase: number;
}

/**
 * The maxima and minima of x(t) of one trajectory. Between two frames the state is interpolated by cubic Hermite
 * polynomials whose end slopes come from the equation itself, so their times and values carry an error of order
 * h⁴ in the frame spacing h instead of h².
 */
export function measureSwing(tl: Float64Array, config: RunConfig<DrivenParams>): DrivenSwing {
  const f = derivative(config.params);
  const h = config.substeps * config.dt;
  const herm = (a: number, da: number, b: number, db: number, s: number) => {
    const s2 = s * s;
    const s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * a + (s3 - 2 * s2 + s) * h * da + (-2 * s3 + 3 * s2) * b + (s3 - s2) * h * db;
  };
  const ua = new Float64Array(2);
  const ub = new Float64Array(2);
  const fa = new Float64Array(2);
  const fb = new Float64Array(2);
  const maxTimes: number[] = [];
  const maxima: number[] = [];
  const minTimes: number[] = [];
  const minima: number[] = [];
  for (let k = 1; k <= config.frames; k++) {
    ua[0] = tl[2 * (k - 1)]!;
    ua[1] = tl[2 * (k - 1) + 1]!;
    ub[0] = tl[2 * k]!;
    ub[1] = tl[2 * k + 1]!;
    if (![ua[0], ua[1], ub[0], ub[1]].every(Number.isFinite)) break;
    const down = ua[1]! > 0 && ub[1]! <= 0;
    const up = ua[1]! < 0 && ub[1]! >= 0;
    if (!down && !up) continue;
    const ta = frameTime(config, k - 1);
    f(ta, ua, fa);
    f(frameTime(config, k), ub, fb);
    // v(s) on [0, 1], from v and v' = a at both ends; x(s) from x and x' = v.
    const v = (s: number) => herm(ua[1]!, fa[1]!, ub[1]!, fb[1]!, s);
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 52; i++) {
      const mid = 0.5 * (lo + hi);
      if (down ? v(mid) > 0 : v(mid) < 0) lo = mid;
      else hi = mid;
    }
    const s = 0.5 * (lo + hi);
    const t = ta + s * h;
    const x = herm(ua[0]!, ua[1]!, ub[0]!, ub[1]!, s);
    if (down) {
      maxTimes.push(t);
      maxima.push(x);
    } else {
      minTimes.push(t);
      minima.push(x);
    }
  }
  const n = maxTimes.length;
  const w = config.params.omega;
  const last = n > 0 ? maxTimes[n - 1]! : NaN;
  let phase = NaN;
  if (n > 0) {
    phase = (w * last) % dmath.TAU;
    if (phase < 0) phase += dmath.TAU;
    // A swing that peaks just before the drive leads it a little: report that as a small negative lag.
    if (phase > 1.5 * dmath.PI) phase -= dmath.TAU;
  }
  return {
    maxTimes,
    maxima,
    minTimes,
    minima,
    period: n >= 2 ? maxTimes[n - 1]! - maxTimes[n - 2]! : NaN,
    amplitude: n > 0 && minima.length > 0 ? 0.5 * (maxima[n - 1]! - minima[minima.length - 1]!) : NaN,
    phase,
  };
}
