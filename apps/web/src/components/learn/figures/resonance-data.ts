import { exact, response, transient, type DrivenParams } from "@phasorama/sims/driven-oscillator";

/**
 * The numbers behind the resonance unit's figures, from the simulation's own model: the exact solution of
 * x'' + γx' + ω₀²x = F cos ωt (the steady swing plus the transient, which the simulation is tested against) and
 * the steady response the lessons derive. Unless a figure says otherwise, the parameters are the unit's example:
 * ω₀ = 2 rad/s, γ = 0.4 s⁻¹, F = 1 m/s², ω = 1.5 rad/s.
 */

export type Vec = readonly [number, number];

export const EXAMPLE: DrivenParams = { omega0: 2, gamma: 0.4, force: 1, omega: 1.5 };

/** The motion from `start` over [0, duration], sampled every `dt`: position, steady swing and transient. */
export function motion(params: Partial<DrivenParams>, duration: number, start: Vec = [0, 0], dt = 0.02) {
  const p = { ...EXAMPLE, ...params };
  const s = response(p);
  const n = Math.round(duration / dt);
  const u = new Float64Array(2);
  const h = new Float64Array(2);
  const points: { t: number; x: number; steady: number; transient: number }[] = [];
  for (let k = 0; k <= n; k++) {
    const t = k * dt;
    exact(p, t, start, u);
    transient(p, t, start, h);
    points.push({ t, x: u[0]!, steady: s ? s.amplitude * Math.cos(p.omega * t - s.phase) : NaN, transient: h[0]! });
  }
  return { params: p, steady: s, points };
}

/** The local maxima of a sampled curve (each refined by a parabola through it and its neighbours), as [t, value]. */
export function peaks(points: readonly { t: number; v: number }[]): Vec[] {
  const out: Vec[] = [];
  for (let i = 1; i + 1 < points.length; i++) {
    const [a, b, c] = [points[i - 1]!, points[i]!, points[i + 1]!];
    if (b.v >= a.v && b.v > c.v) {
      const d = a.v - 2 * b.v + c.v;
      const s = d === 0 ? 0 : (0.5 * (a.v - c.v)) / d;
      const h = c.t - b.t;
      out.push([b.t + s * h, b.v - 0.25 * (a.v - c.v) * s]);
    }
  }
  return out;
}

/** The steady amplitude A(ω) and lag φ(ω) (radians) of `params` at drive frequency w. */
export function curve(params: Partial<DrivenParams>, w: number): { amplitude: number; phase: number } {
  const p = { ...EXAMPLE, ...params };
  const s = response(p, w);
  return s ?? { amplitude: Infinity, phase: Math.PI / 2 };
}

/** The final assessment's three drives, in rad/s, for one spring with ω₀ = 2 rad/s and γ = 0.8 s⁻¹: below, at and well above ω₀. */
export const QUIZ_DRIVES = [0.8, 2, 3.5] as const;
