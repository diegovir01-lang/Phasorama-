import { dmath, integrateTrajectory, type Derivative, type RunConfig, type VectorField, type Window2D } from "@phasorama/sim-core";
import { z } from "zod";

/**
 * The SIR model of one epidemic in a population of fixed size, as fractions of it, with time in days:
 *
 *   s' = −β s i
 *   i' = β s i − γ i
 *   r  = 1 − s − i
 *
 * s is the share still susceptible, i the share infectious now, r the share removed (recovered and immune, or
 * immune from the start, by vaccination or an earlier infection). β is the transmission rate: an infectious person
 * meets, per day, enough people to infect β of them if all were susceptible. γ is the recovery rate: an infection
 * lasts 1/γ days on average. R₀ = β/γ is how many people one case infects in a fully susceptible population.
 * Births, deaths and lost immunity are left out: the model covers one outbreak, weeks or months long.
 *
 * The state is [s, i]. A start is any s₀, i₀ ≥ 0 with s₀ + i₀ ≤ 1; whatever is left, 1 − s₀ − i₀, is immune.
 */
export const schema = z.strictObject({
  beta: z.number().min(0.05).max(1.5).meta({ step: 0.01 }),
  gamma: z.number().min(0.05).max(1).meta({ step: 0.01 }),
});
export type SirParams = z.infer<typeof schema>;

/** R₀ = β/γ: the cases one case causes when everyone else is susceptible. */
export const reproductionNumber = (p: SirParams): number => p.beta / p.gamma;

/** 1 − 1/R₀: the immune share above which an infection can no longer grow (zero when R₀ ≤ 1). */
export const herdThreshold = (p: SirParams): number => Math.max(0, 1 - 1 / reproductionNumber(p));

/** β s₀ − γ: the rate at which the infections first grow (or, if negative, shrink) while s stays near s₀. */
export const growthRate = (p: SirParams, s0: number): number => p.beta * s0 - p.gamma;

export function vectorField(p: SirParams): VectorField {
  const { beta, gamma } = p;
  return (u, out) => {
    const s = u[0]!;
    const i = u[1]!;
    const infections = beta * s * i;
    out[0] = -infections;
    out[1] = infections - gamma * i;
  };
}

export function derivative(p: SirParams): Derivative {
  const f = vectorField(p);
  return (_t, y, out) => f(y, out);
}

/**
 * The field where it means something, s, i ≥ 0 with s + i ≤ 1, and NaN elsewhere: the drawing skips the arrows
 * outside the triangle of possible states.
 */
export function fieldInTriangle(p: SirParams): VectorField {
  const f = vectorField(p);
  return (u, out) => {
    const s = u[0]!;
    const i = u[1]!;
    if (s < 0 || i < 0 || s + i > 1) {
      out[0] = NaN;
      out[1] = NaN;
      return;
    }
    f(u, out);
  };
}

/**
 * H(s, i) = s + i − ln(s)/R₀, constant along every trajectory: di/ds = −1 + 1/(R₀ s), and integrating in s gives
 * i + s − ln(s)/R₀ = const. It is what fixes the height of the peak.
 */
export function conserved(p: SirParams): (s: number, i: number) => number {
  const R0 = reproductionNumber(p);
  return (s, i) => s + i - dmath.ln(s) / R0;
}

/**
 * The most infectious at once, starting from (s₀, i₀). The infections peak where s falls through 1/R₀, and H gives
 * their height there: i_max = s₀ + i₀ − (1 + ln(R₀ s₀))/R₀. When R₀ s₀ ≤ 1 they only fall, and the peak is the
 * start.
 */
export function peak(p: SirParams, s0: number, i0: number): { s: number; i: number; grows: boolean } {
  const R0 = reproductionNumber(p);
  if (!(R0 * s0 > 1)) return { s: s0, i: i0, grows: false };
  return { s: 1 / R0, i: s0 + i0 - (1 + dmath.ln(R0 * s0)) / R0, grows: true };
}

/**
 * The share still susceptible when the epidemic is over. Along a trajectory ds/dr = −R₀ s, so
 * s = s₀ e^(−R₀ (r − r₀)); at the end i = 0 and r∞ = 1 − s∞, which gives the final-size equation
 *
 *   ln(s∞/s₀) = −R₀ (s₀ + i₀ − s∞).
 *
 * g(x) = ln(x/s₀) + R₀ (s₀ + i₀ − x) rises from −∞ to a value ≥ 0 on (0, min(s₀, 1/R₀)], so that interval holds
 * exactly one root; bisection finds it to the last bit. With i₀ = 0 nothing happens and s∞ = s₀.
 */
export function finalSusceptible(p: SirParams, s0: number, i0: number): number {
  if (!(s0 > 0)) return 0;
  if (!(i0 > 0)) return s0;
  const R0 = reproductionNumber(p);
  const g = (x: number) => dmath.ln(x / s0) + R0 * (s0 + i0 - x);
  let hi = Math.min(s0, 1 / R0);
  if (g(hi) <= 0) return hi;
  let lo = hi;
  while (g(lo) > 0) lo /= 2;
  for (let k = 0; k < 200 && hi - lo > 0; k++) {
    const mid = 0.5 * (lo + hi);
    if (mid === lo || mid === hi) break;
    if (g(mid) > 0) hi = mid;
    else lo = mid;
  }
  return 0.5 * (lo + hi);
}

/** Everyone infected at some point, the start's infectious included: s₀ + i₀ − s∞. */
export const attackRate = (p: SirParams, s0: number, i0: number): number => s0 + i0 - finalSusceptible(p, s0, i0);

export interface SirScene {
  /** The phase plane: s from 0 to 1 across, i up to a little above the highest peak of any start. */
  window: Window2D;
  /** For each start: where its infections peak and the share left susceptible at the end, from the formulas. */
  starts: { s0: number; i0: number; peak: { s: number; i: number; grows: boolean }; sEnd: number }[];
}

const niceUp = (v: number) => {
  const step = v <= 0.1 ? 0.02 : v <= 0.3 ? 0.05 : 0.1;
  return Math.min(1, Math.round(Math.ceil(v / step - 1e-9) * step * 1e9) / 1e9);
};

/**
 * The scene depends only on the config, so a streaming runner draws it from the first frame. Both formulas are
 * exact for the model, so no probe run is needed: the window's height is 1.15 times the highest peak, rounded up.
 */
export function sceneFor(config: RunConfig<SirParams>): SirScene {
  const p = config.params;
  const starts = config.initial.map(([s0, i0]) => ({ s0: s0!, i0: i0!, peak: peak(p, s0!, i0!), sEnd: finalSusceptible(p, s0!, i0!) }));
  const top = Math.max(0.05, ...starts.map((st) => st.peak.i));
  return { window: { x0: 0, x1: 1, y0: 0, y1: niceUp(1.15 * top) }, starts };
}

/** What one run says about its first trajectory, read off its frames. */
export interface SirOutbreak {
  /** The day the infections peak, where s falls through 1/R₀; NaN if they never grow or the run ends first. */
  peakTime: number;
  /** i at that moment; NaN with peakTime. */
  peakI: number;
  /** s, i and r at the last frame. */
  end: { s: number; i: number; r: number };
  /** The share infected so far at the last frame, the start's infectious included: s₀ + i₀ − s. */
  infected: number;
}

/**
 * The peak of the first trajectory: the frame interval where s falls through 1/R₀, then the moment inside it from
 * cubic Hermite interpolation of s and i whose end slopes come from the equations, so time and height carry an
 * error of order h⁴ in the frame spacing h.
 */
export function measureOutbreak(tl: Float64Array, config: RunConfig<SirParams>): SirOutbreak {
  const p = config.params;
  const f = vectorField(p);
  const h = config.substeps * config.dt;
  const t0 = config.t0 ?? 0;
  const level = 1 / reproductionNumber(p);
  const herm = (a: number, da: number, b: number, db: number, s: number) => {
    const s2 = s * s;
    const s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * a + (s3 - 2 * s2 + s) * h * da + (-2 * s3 + 3 * s2) * b + (s3 - s2) * h * db;
  };
  const fa = new Float64Array(2);
  const fb = new Float64Array(2);
  const n = config.frames;
  let peakTime = NaN;
  let peakI = NaN;
  for (let k = 1; k <= n; k++) {
    const sa = tl[2 * k - 2]!;
    const ia = tl[2 * k - 1]!;
    const sb = tl[2 * k]!;
    const ib = tl[2 * k + 1]!;
    if (![sa, ia, sb, ib].every(Number.isFinite)) break;
    if (!(sa > level && sb <= level)) continue;
    f(Float64Array.of(sa, ia), fa);
    f(Float64Array.of(sb, ib), fb);
    let lo = 0;
    let hi = 1;
    for (let q = 0; q < 52; q++) {
      const mid = 0.5 * (lo + hi);
      if (herm(sa, fa[0]!, sb, fb[0]!, mid) > level) lo = mid;
      else hi = mid;
    }
    const s = 0.5 * (lo + hi);
    peakTime = t0 + (k - 1 + s) * h;
    peakI = herm(ia, fa[1]!, ib, fb[1]!, s);
    break;
  }
  const s = tl[2 * n]!;
  const i = tl[2 * n + 1]!;
  return { peakTime, peakI, end: { s, i, r: 1 - s - i }, infected: tl[0]! + tl[1]! - s };
}

/** A run of the model from (s₀, i₀) without a module config: the figures and the lessons' numbers use it. */
export function trajectory(p: SirParams, s0: number, i0: number, days: number, dt = 0.05, substeps = 4): Float64Array {
  return integrateTrajectory({ f: derivative(p), dim: 2, y0: [s0, i0], t0: 0, dt, substeps, frames: Math.round(days / (dt * substeps)) });
}
