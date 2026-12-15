import { frameTime, parseRunConfig } from "@phasorama/sim-core";
import { energy, pendulum, pendulumContour, swingPeriod } from "@phasorama/sims";

/**
 * The numbers behind the pendulum unit's figures (ADR-033), computed with the unit's own model: the simulation
 * for motion, and its energy, contour and period functions for the rest. A test checks each against the
 * equations the lessons print.
 */

export const EARTH = { g: 9.81, L: 1 } as const;
const RAD = Math.PI / 180;

export interface Swing {
  t: number[];
  /** The exact pendulum: angle and angular velocity. */
  theta: number[];
  omega: number[];
  /** Its small-angle twin. */
  thetaLin: number[];
  /** The exact period, s. */
  period: number;
}

/** The exact pendulum (and its twin) released from rest at `deg` degrees, undamped, for `periods` exact periods. */
export function swing(deg: number, periods = 1, p: { g: number; L: number } = EARTH): Swing {
  const period = swingPeriod(p, deg * RAD);
  const dt = 0.0005;
  const substeps = 4;
  const frames = Math.ceil((periods * period) / (dt * substeps)) + 1;
  const config = parseRunConfig(pendulum, {
    simId: pendulum.id,
    simVersion: pendulum.version,
    seed: 0,
    params: { ...pendulum.defaults, g: p.g, L: p.L, gamma: 0 },
    initial: [[deg * RAD, 0]],
    dt,
    substeps,
    frames,
  });
  const run = pendulum.simulate(config);
  const tl = run.timeline[0]!;
  const out: Swing = { t: [], theta: [], omega: [], thetaLin: [], period };
  for (let k = 0; k < run.frameCount; k++) {
    out.t.push(frameTime(config, k));
    out.theta.push(tl[k * run.dim]!);
    out.omega.push(tl[k * run.dim + 1]!);
    out.thetaLin.push(tl[k * run.dim + 2]!);
  }
  return out;
}

/** The frame of a swing nearest to time `t`. */
export function at(s: Swing, t: number): { t: number; theta: number; omega: number } {
  let best = 0;
  for (let k = 1; k < s.t.length; k++) if (Math.abs(s.t[k]! - t) < Math.abs(s.t[best]! - t)) best = k;
  return { t: s.t[best]!, theta: s.theta[best]!, omega: s.omega[best]! };
}

/**
 * Lesson 1, "restoring-cycle": a 30° swing at the start and after each quarter of its period. The pull along
 * the path is −g sin θ (per unit mass, m/s²); the speed along the path is L|ω| (m/s).
 */
export function cycleSnapshots(deg = 30) {
  const s = swing(deg, 1);
  return [0, 0.25, 0.5, 0.75].map((q) => {
    const f = at(s, q * s.period);
    return { ...f, pull: -EARTH.g * Math.sin(f.theta), speed: EARTH.L * f.omega };
  });
}

/** Lesson 2, "tension-swing": T/mg = 3 cos θ − 2 cos θ₀ along a swing from rest at θ₀ (the worked example). */
export const tensionRatio = (theta: number, theta0: number) => 3 * Math.cos(theta) - 2 * Math.cos(theta0);

/**
 * The same tension from a simulated state, by Newton's law along the string: T/m = g cos θ + L ω². The test
 * checks it against `tensionRatio` along a whole simulated swing.
 */
export const tensionFromState = (theta: number, omega: number, p = EARTH) => (p.g * Math.cos(theta) + p.L * omega * omega) / p.g;

/**
 * Lesson 2, "energy-exchange": over one period of a swing from rest at `deg`, the kinetic and potential
 * energy per unit mass as fractions of the total (the model's `energy`).
 */
export function energyExchange(deg = 60) {
  const s = swing(deg, 1);
  const E = energy(EARTH, deg * RAD, 0);
  const n = s.t.findIndex((t) => t > s.period);
  const end = n < 0 ? s.t.length : n;
  return Array.from({ length: end }, (_, k) => {
    const U = EARTH.g * EARTH.L * (1 - Math.cos(s.theta[k]!));
    const total = energy(EARTH, s.theta[k]!, s.omega[k]!);
    return { phase: s.t[k]! / s.period, K: (total - U) / E, U: U / E, E: total / E };
  });
}

/**
 * Lesson 4, "quarter-integrand": 1/√(cos θ − cos θ₀) from 0 toward the turning point θ₀. Its integral times
 * √(L/2g) is a quarter of the exact period; the test checks that against `swingPeriod`.
 */
export const quarterIntegrand = (theta: number, theta0: number) => 1 / Math.sqrt(Math.cos(theta) - Math.cos(theta0));

/** The same quarter after sin(θ/2) = sin(θ₀/2)·sin φ: a bounded integrand whose area over [0, π/2] is K(m). */
export const ellipticIntegrand = (phi: number, m: number) => 1 / Math.sqrt(1 - m * Math.sin(phi) ** 2);

/** Lesson 4: dθ/dt at angle θ on a swing from rest at θ₀ (rad/s), from the energy. */
export const speedAt = (theta: number, theta0: number, p = EARTH) => Math.sqrt((2 * p.g) / p.L) * Math.sqrt(Math.max(0, Math.cos(theta) - Math.cos(theta0)));

/**
 * Lesson 4, "phase-portrait": orbits of the exact pendulum by energy, as fractions of the separatrix energy
 * 2gL: below 1 a swing, exactly 1 the separatrix, above 1 a spin. Points are [θ, ω] in rad and rad/s.
 */
export function portrait(fractions: readonly number[]) {
  return fractions.map((f) => {
    const c = pendulumContour(EARTH, f * 2 * EARTH.g * EARTH.L);
    return {
      fraction: f,
      kind: c.kind,
      lines: c.lines.map((flat) => Array.from({ length: flat.length / 2 }, (_, i) => [flat[2 * i]!, flat[2 * i + 1]!] as const)),
    };
  });
}

/**
 * The small-angle twin's orbits for the same energies: ellipses ½L²ω² + ½gLθ² = E, which never open into a spin.
 */
export function linearPortrait(fractions: readonly number[]) {
  return fractions.map((f) => {
    const E = f * 2 * EARTH.g * EARTH.L;
    const A = Math.sqrt((2 * E) / (EARTH.g * EARTH.L));
    const W = Math.sqrt(2 * E) / EARTH.L;
    return { fraction: f, points: Array.from({ length: 121 }, (_, i) => [A * Math.cos((2 * Math.PI * i) / 120), W * Math.sin((2 * Math.PI * i) / 120)] as const) };
  });
}

/** The speed at the bottom that reaches the top exactly: ω = 2√(g/L). */
export const separatrixSpeed = (p = EARTH) => 2 * Math.sqrt(p.g / p.L);
