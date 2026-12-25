import { dmath, frameTime, type Derivative, type RunConfig, type Window2D } from "@phasorama/sim-core";
import { z } from "zod";
import { exact as drivenExact } from "../driven-oscillator/model";

/**
 * Two equal masses between two walls, joined by three springs: wall, spring, mass 1, coupling spring, mass 2,
 * spring, wall. Per unit mass,
 *
 *   x₁'' = −ω₀² x₁ − κ (x₁ − x₂) − γ x₁' + F cos ωt
 *   x₂'' = −ω₀² x₂ − κ (x₂ − x₁) − γ x₂'
 *
 * x₁ and x₂ are each mass's displacement from where it rests, ω₀ = √(k/m) the angular frequency of one mass on its
 * own spring, κ = k_c/m the coupling spring's stiffness per unit mass, γ = b/m the damping rate and F cos ωt a push
 * per unit mass on the first mass only. The state of a trajectory is [x₁, v₁, x₂, v₂].
 *
 * Ranges keep fixed-step RK4 accurate: the fastest mode, √(ω₀² + 2κ), is at most √17 ≈ 4.1 rad/s and the drive at
 * most 5 rad/s, so with dt ≤ 0.02 s a step is at most 0.1 rad of either.
 */
export const schema = z.strictObject({
  /** Angular frequency of one mass on its own spring, rad/s. */
  omega0: z.number().min(0.5).max(3).meta({ step: 0.05, unit: "rad/s" }),
  /** Coupling spring per unit mass, s⁻². */
  kappa: z.number().min(0).max(4).meta({ step: 0.01, unit: "s⁻²" }),
  /** Damping rate, s⁻¹, the same for both masses. */
  gamma: z.number().min(0).max(1).meta({ step: 0.01, unit: "s⁻¹" }),
  /** Drive amplitude per unit mass on mass 1, m/s². */
  force: z.number().min(0).max(2).meta({ step: 0.05, unit: "m/s²" }),
  /** Drive angular frequency, rad/s. */
  omega: z.number().min(0.1).max(5).meta({ step: 0.01, unit: "rad/s" }),
});
export type CoupledParams = z.infer<typeof schema>;

export function derivative({ omega0, kappa, gamma, force, omega }: CoupledParams): Derivative {
  const w2 = omega0 * omega0;
  return (t, u, out) => {
    const x1 = u[0]!;
    const v1 = u[1]!;
    const x2 = u[2]!;
    const v2 = u[3]!;
    const pull = kappa * (x1 - x2);
    out[0] = v1;
    out[1] = -w2 * x1 - pull - gamma * v1 + force * dmath.cos(omega * t);
    out[2] = v2;
    out[3] = -w2 * x2 + pull - gamma * v2;
  };
}

/** One normal mode: both masses swing at one frequency, with a fixed ratio between their displacements. */
export interface Mode {
  /** Angular frequency without damping, rad/s: ω₀ for mode 1, √(ω₀² + 2κ) for mode 2. */
  omega: number;
  /** With damping, √(ω² − γ²/4); NaN when the mode no longer oscillates. */
  damped: number;
  /** 2π over the frequency it swings at (the damped one); NaN when it does not oscillate. */
  period: number;
  /** The displacements' ratio, [x₁, x₂]: [1, 1] in step, [1, −1] opposite. */
  shape: [number, number];
}

/** Mode 1, both masses in step, leaves the coupling spring unstretched; mode 2, opposite, stretches it twice. */
export function modes(p: CoupledParams): [Mode, Mode] {
  const make = (omega: number, shape: [number, number]): Mode => {
    const q = omega * omega - (p.gamma * p.gamma) / 4;
    const damped = q > 0 ? Math.sqrt(q) : NaN;
    return { omega, damped, period: q > 0 ? dmath.TAU / damped : NaN, shape };
  };
  return [make(p.omega0, [1, 1]), make(Math.sqrt(p.omega0 * p.omega0 + 2 * p.kappa), [1, -1])];
}

/**
 * Normal coordinates of a state [x₁, v₁, x₂, v₂]: q₁ = (x₁ + x₂)/2 and q₂ = (x₁ − x₂)/2 with their rates. Each obeys
 * the equation of a single damped oscillator, q'' + γq' + ωᵢ²q = (F/2) cos ωt, so x₁ = q₁ + q₂ and x₂ = q₁ − q₂.
 */
export function normal(u: ArrayLike<number>): [number, number, number, number] {
  return [(u[0]! + u[2]!) / 2, (u[1]! + u[3]!) / 2, (u[0]! - u[2]!) / 2, (u[1]! - u[3]!) / 2];
}

/**
 * Energies per unit mass of a state: each mass with its own spring, ½v² + ½ω₀²x²; the coupling spring, ½κ(x₁ − x₂)²;
 * and their total. The total is also the sum of the two modes' energies, q₁'² + ω₁²q₁² and q₂'² + ω₂²q₂², which do
 * not trade energy: without damping or drive each stays constant while the masses pass energy back and forth.
 */
export interface Energies {
  mass1: number;
  mass2: number;
  coupling: number;
  total: number;
  mode1: number;
  mode2: number;
}

export function energies(p: CoupledParams, u: ArrayLike<number>): Energies {
  const w2 = p.omega0 * p.omega0;
  const x1 = u[0]!;
  const v1 = u[1]!;
  const x2 = u[2]!;
  const v2 = u[3]!;
  const mass1 = 0.5 * v1 * v1 + 0.5 * w2 * x1 * x1;
  const mass2 = 0.5 * v2 * v2 + 0.5 * w2 * x2 * x2;
  const d = x1 - x2;
  const coupling = 0.5 * p.kappa * d * d;
  const [q1, r1, q2, r2] = normal(u);
  const m2 = w2 + 2 * p.kappa;
  return { mass1, mass2, coupling, total: mass1 + mass2 + coupling, mode1: r1 * r1 + w2 * q1 * q1, mode2: r2 * r2 + m2 * q2 * q2 };
}

/**
 * The exact motion from u₀ at t = 0: each normal coordinate moves as a driven damped oscillator (the driven
 * oscillator's own closed form, with the mode's frequency and half the push), and the masses are their sum and
 * difference. The simulation never uses it: it is theory the simulation is checked against.
 */
export function exact(p: CoupledParams, t: number, u0: ArrayLike<number>, out: Float64Array | number[] = new Float64Array(4)): Float64Array | number[] {
  const [m1, m2] = modes(p);
  const [q1, r1, q2, r2] = normal(u0);
  const a = [0, 0];
  const b = [0, 0];
  drivenExact({ omega0: m1.omega, gamma: p.gamma, force: p.force / 2, omega: p.omega }, t, [q1, r1], a);
  drivenExact({ omega0: m2.omega, gamma: p.gamma, force: p.force / 2, omega: p.omega }, t, [q2, r2], b);
  out[0] = a[0]! + b[0]!;
  out[1] = a[1]! + b[1]!;
  out[2] = a[0]! - b[0]!;
  out[3] = a[1]! - b[1]!;
  return out;
}

/** A steady swing x = A cos(ωt − φ): its amplitude A and its lag behind the drive, φ in [0, 2π). */
export interface Swing {
  amplitude: number;
  phase: number;
}

/**
 * Where each mass ends up swinging under a drive at angular frequency w (the run's own ω by default), once the start
 * is forgotten: x₁ = Re(X₁ e^{iωt}) with X₁ = Q₁ + Q₂ and X₂ = Q₁ − Q₂, where Qᵢ = (F/2)/(ωᵢ² − ω² + iγω) is each
 * mode's. null without damping exactly at a mode's frequency, where the swing grows forever.
 */
export function steady(p: CoupledParams, w = p.omega): [Swing, Swing] | null {
  const [m1, m2] = modes(p);
  const half = p.force / 2;
  const im = p.gamma * w;
  const mode = (omega: number): [number, number] | null => {
    const re = omega * omega - w * w;
    const D = re * re + im * im;
    return D === 0 ? null : [(half * re) / D, (-half * im) / D];
  };
  const a = mode(m1.omega);
  const b = mode(m2.omega);
  if (!a || !b) return null;
  const swing = (re: number, imag: number): Swing => {
    let phase = -dmath.atan2(imag, re);
    if (phase < 0) phase += dmath.TAU;
    if (phase >= dmath.TAU) phase -= dmath.TAU;
    return { amplitude: dmath.hypot(re, imag), phase };
  };
  return [swing(a[0] + b[0], a[1] + b[1]), swing(a[0] - b[0], a[1] - b[1])];
}

/**
 * The drive frequency at which mass 1 stands still without damping, √(ω₀² + κ): there the two modes' swings at mass 1
 * cancel, and mass 2 takes all the motion. NaN without a coupling spring.
 */
export const antiresonance = (p: CoupledParams): number => (p.kappa > 0 ? Math.sqrt(p.omega0 * p.omega0 + p.kappa) : NaN);

/**
 * The exchange of a start that puts energy in both modes: the two swing at frequencies Δ apart, so they fall in and out
 * of step every 2π/Δ. From one mass alone, the energy has crossed to the other after π/Δ and is back after 2π/Δ.
 */
export interface Exchange {
  /** ω₂ − ω₁ with the frequencies the modes swing at (damped ones when there is damping); NaN if one does not swing. */
  gap: number;
  /** π/Δ, s: from all the energy in one mass to all in the other. Infinity without coupling. */
  transfer: number;
  /** 2π/Δ, s: there and back. */
  beat: number;
}

export function exchangeOf(p: CoupledParams): Exchange {
  const [m1, m2] = modes(p);
  const gap = m2.damped - m1.damped;
  return { gap, transfer: gap > 0 ? dmath.PI / gap : gap === 0 ? Infinity : NaN, beat: gap > 0 ? dmath.TAU / gap : gap === 0 ? Infinity : NaN };
}

/**
 * The free motion's envelope: each mode is Re(cᵢ e^{iωᵢt}) e^{−γt/2}, so x₁ = Re((c₁ + c₂ e^{iΔt}) e^{iω₁t}) e^{−γt/2},
 * and |c₁ + c₂ e^{iΔt}| e^{−γt/2} bounds |x₁| and touches it once a swing; for x₂, |c₁ − c₂ e^{iΔt}| e^{−γt/2}. The
 * complex amplitudes are [re, im] pairs.
 */
export interface Envelope {
  c1: [number, number];
  c2: [number, number];
  gap: number;
  gamma: number;
}

/** The envelope of a free start (no drive) whose two modes both swing; null otherwise. */
export function envelopeOf(p: CoupledParams, u0: ArrayLike<number>): Envelope | null {
  if (p.force !== 0) return null;
  const [m1, m2] = modes(p);
  if (!(m1.damped > 0) || !(m2.damped > 0)) return null;
  const [q1, r1, q2, r2] = normal(u0);
  // q = e^{−γt/2}(A cos ω_d t + B sin ω_d t) = Re((A − iB) e^{iω_d t}) e^{−γt/2}, B = (q' + γq/2)/ω_d.
  const c = (q: number, r: number, wd: number): [number, number] => [q, -(r + (p.gamma * q) / 2) / wd];
  return { c1: c(q1, r1, m1.damped), c2: c(q2, r2, m2.damped), gap: m2.damped - m1.damped, gamma: p.gamma };
}

/** The envelope of mass 1 and mass 2 at time t. */
export function envelopeAt(e: Envelope, t: number): [number, number] {
  const c = dmath.cos(e.gap * t);
  const s = dmath.sin(e.gap * t);
  const re2 = e.c2[0] * c - e.c2[1] * s;
  const im2 = e.c2[0] * s + e.c2[1] * c;
  const decay = dmath.exp((-e.gamma * t) / 2);
  return [decay * dmath.hypot(e.c1[0] + re2, e.c1[1] + im2), decay * dmath.hypot(e.c1[0] - re2, e.c1[1] - im2)];
}

export interface CoupledScene {
  modes: [Mode, Mode];
  exchange: Exchange;
  antiresonance: number;
  /** The first trajectory's energies at the start. */
  start: Energies;
  /** The steady swings of both masses under the drive; null without a drive, or without damping at a mode's frequency. */
  steady: [Swing, Swing] | null;
  /** The first trajectory's envelope, for a free start whose modes both swing; null otherwise. */
  envelope: Envelope | null;
  /** The time plot: the whole run, x symmetric and covering both masses of every trajectory. */
  timeWindow: Window2D;
  /** The response panel: ω from 0 past the faster mode and the drive, amplitude from 0 up. */
  responseWindow: Window2D;
  /** The largest total energy the first trajectory reaches, for the energy bars' scale. */
  energyMax: number;
}

const niceUp = (v: number) => {
  const step = v <= 1 ? 0.1 : v <= 2.5 ? 0.25 : v <= 5 ? 0.5 : v <= 12 ? 1 : v <= 30 ? 2 : 5;
  return Math.ceil(v / step - 1e-9) * step;
};

/**
 * The scene depends only on the config, never on the computed timeline, so `simulate` and a streaming runner share it
 * from the first frame. The time window and the energy scale come from the exact solution of every start, sampled
 * every other frame.
 */
export function sceneFor(config: RunConfig<CoupledParams>): CoupledScene {
  const p = config.params;
  const first = config.initial[0]!;
  const sw = p.force > 0 ? steady(p) : null;

  let m = 0;
  let eMax = energies(p, first).total;
  const u = new Float64Array(4);
  for (let i = 0; i < config.initial.length; i++) {
    const start = config.initial[i]!;
    m = Math.max(m, Math.abs(start[0]!), Math.abs(start[2]!));
    for (let k = 0; k <= config.frames; k += 2) {
      exact(p, frameTime(config, k), start, u);
      if (Number.isFinite(u[0]!) && Number.isFinite(u[2]!)) m = Math.max(m, Math.abs(u[0]!), Math.abs(u[2]!));
      if (i === 0) {
        const e = energies(p, u).total;
        if (Number.isFinite(e)) eMax = Math.max(eMax, e);
      }
    }
  }
  if (sw) m = Math.max(m, sw[0].amplitude, sw[1].amplitude);
  const X = niceUp(Math.max(0.1, 1.1 * m));
  const t0 = frameTime(config, 0);
  const t1 = frameTime(config, config.frames);

  const [m1, m2] = modes(p);
  const omegaMax = niceUp(Math.min(6, Math.max(1.3 * m2.omega, 1.15 * p.omega, 1)));
  let tallest = 0;
  if (p.force > 0) {
    for (let i = 1; i <= 600; i++) {
      const s = steady(p, (omegaMax * i) / 600);
      if (s) tallest = Math.max(tallest, s[0].amplitude, s[1].amplitude);
    }
    if (sw) tallest = Math.max(tallest, sw[0].amplitude, sw[1].amplitude);
    // Without damping the peaks are infinite: the panel then stops at ten times the push's static displacement.
    tallest = Math.min(tallest, 10 * (p.force / (m1.omega * m1.omega)));
  }
  const top = p.force > 0 ? niceUp(Math.max(0.1, 1.12 * tallest)) : 1;

  return {
    modes: [m1, m2],
    exchange: exchangeOf(p),
    antiresonance: antiresonance(p),
    start: energies(p, first),
    steady: sw,
    envelope: envelopeOf(p, first),
    timeWindow: { x0: t0, x1: t1 > t0 ? t1 : t0 + 1, y0: -X, y1: X },
    responseWindow: { x0: 0, x1: omegaMax, y0: 0, y1: top },
    energyMax: eMax > 0 ? eMax : 1,
  };
}

/** What a run says about one mass's swing, read off its frames. */
export interface MassSwing {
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
}

/**
 * The maxima and minima of one mass's x(t) (mass 0 or 1). Between two frames the state is interpolated by cubic
 * Hermite polynomials whose end slopes come from the equations themselves, so their times and values carry an error of
 * order h⁴ in the frame spacing h instead of h².
 */
export function measureSwing(tl: Float64Array, config: RunConfig<CoupledParams>, mass: 0 | 1): MassSwing {
  const f = derivative(config.params);
  const h = config.substeps * config.dt;
  const ix = 2 * mass;
  const iv = ix + 1;
  const herm = (a: number, da: number, b: number, db: number, s: number) => {
    const s2 = s * s;
    const s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * a + (s3 - 2 * s2 + s) * h * da + (-2 * s3 + 3 * s2) * b + (s3 - s2) * h * db;
  };
  const ua = new Float64Array(4);
  const ub = new Float64Array(4);
  const fa = new Float64Array(4);
  const fb = new Float64Array(4);
  const maxTimes: number[] = [];
  const maxima: number[] = [];
  const minTimes: number[] = [];
  const minima: number[] = [];
  for (let k = 1; k <= config.frames; k++) {
    for (let j = 0; j < 4; j++) {
      ua[j] = tl[4 * (k - 1) + j]!;
      ub[j] = tl[4 * k + j]!;
    }
    if (!ua.every(Number.isFinite) || !ub.every(Number.isFinite)) break;
    const down = ua[iv]! > 0 && ub[iv]! <= 0;
    const up = ua[iv]! < 0 && ub[iv]! >= 0;
    if (!down && !up) continue;
    const ta = frameTime(config, k - 1);
    f(ta, ua, fa);
    f(frameTime(config, k), ub, fb);
    const v = (s: number) => herm(ua[iv]!, fa[iv]!, ub[iv]!, fb[iv]!, s);
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 52; i++) {
      const mid = 0.5 * (lo + hi);
      if (down ? v(mid) > 0 : v(mid) < 0) lo = mid;
      else hi = mid;
    }
    const s = 0.5 * (lo + hi);
    const t = ta + s * h;
    const x = herm(ua[ix]!, ua[iv]!, ub[ix]!, ub[iv]!, s);
    if (down) {
      maxTimes.push(t);
      maxima.push(x);
    } else {
      minTimes.push(t);
      minima.push(x);
    }
  }
  const n = maxTimes.length;
  return {
    maxTimes,
    maxima,
    minTimes,
    minima,
    period: n >= 2 ? maxTimes[n - 1]! - maxTimes[n - 2]! : NaN,
    amplitude: n > 0 && minima.length > 0 ? 0.5 * (maxima[n - 1]! - minima[minima.length - 1]!) : NaN,
  };
}
