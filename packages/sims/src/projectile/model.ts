import { createRk4, dmath, type Derivative, type Run, type RunConfig } from "@phasorama/sim-core";
import { z } from "zod";

/**
 * A ball launched from a height h₀ at speed v₀ and angle θ above the horizontal, under gravity g and, optionally, air
 * resistance. Per unit mass, with v = (ẋ, ẏ) and v = |v|,
 *
 *   ẍ = −D(v) ẋ,   ÿ = −g − D(v) ẏ,
 *
 * where D = 0 without air, D = g/v_T for a drag proportional to the speed ("linear") and D = g v/v_T² for one
 * proportional to its square ("quadratic"). v_T is the terminal speed, the speed at which drag balances gravity in a
 * fall; writing both laws with it lets the two be compared at the same v_T. The state is [x, y, ẋ, ẏ] in m and m/s.
 *
 * Ranges keep fixed-step RK4 accurate: the fastest change is the quadratic law's first deceleration, g (v₀/v_T)², at
 * most 25 × 100 = 2500 m/s² with v₀ = 50 and v_T = 5, which slows the ball on a time scale of v_T²/(g v₀) ≥ 0.02 s,
 * twenty laboratory steps of 1 ms.
 */
export const LAWS = ["none", "linear", "quadratic"] as const;
export type Law = (typeof LAWS)[number];

export const schema = z.strictObject({
  /** Launch speed, m/s. */
  speed: z.number().min(1).max(50).meta({ step: 0.5, unit: "m/s" }),
  /** Launch angle above the horizontal, degrees. */
  angle: z.number().min(0).max(90).meta({ step: 1, unit: "°" }),
  /** Launch height above the ground, m. */
  height: z.number().min(0).max(50).meta({ step: 0.5, unit: "m" }),
  /** Gravitational acceleration, m/s²: 9.81 on Earth, 1.62 on the Moon, 3.71 on Mars. */
  gravity: z.number().min(1.6).max(25).meta({ step: 0.01, unit: "m/s²" }),
  /** How air resistance depends on the speed. */
  law: z.enum(LAWS),
  /** Terminal speed, m/s: the speed of a fall once drag balances gravity. */
  terminal: z.number().min(5).max(100).meta({ step: 0.5, unit: "m/s" }),
});
export type ProjectileParams = z.infer<typeof schema>;

/** The laboratory's step, s, and its frames, 0.02 s apart. */
export const DT = 0.001;
export const SUBSTEPS = 20;
/** The longest flight a run follows, s: enough for any launch the controls allow (the longest, 64 s, is straight up on the Moon). */
export const MAX_TIME = 70;

const DEG = dmath.PI / 180;

/** The launch velocity's components; exactly zero across at 90° and up at 0°. */
export function launch(p: Pick<ProjectileParams, "speed" | "angle">): [number, number] {
  if (p.angle === 90) return [0, p.speed];
  if (p.angle === 0) return [p.speed, 0];
  return [p.speed * dmath.cos(p.angle * DEG), p.speed * dmath.sin(p.angle * DEG)];
}

/** The start [x, y, ẋ, ẏ]: from x = 0 at the launch height. */
export function startState(p: ProjectileParams): [number, number, number, number] {
  const [vx, vy] = launch(p);
  return [0, p.height, vx, vy];
}

/** The drag coefficient per unit mass: k = g/v_T in s⁻¹ for the linear law, c = g/v_T² in m⁻¹ for the quadratic one, 0 without air. */
export function dragCoefficient(p: Pick<ProjectileParams, "law" | "gravity" | "terminal">): number {
  if (p.law === "linear") return p.gravity / p.terminal;
  if (p.law === "quadratic") return p.gravity / (p.terminal * p.terminal);
  return 0;
}

export function derivative(p: ProjectileParams): Derivative {
  const g = p.gravity;
  const d = dragCoefficient(p);
  if (p.law === "none") {
    return (_t, u, out) => {
      out[0] = u[2]!;
      out[1] = u[3]!;
      out[2] = 0;
      out[3] = -g;
    };
  }
  if (p.law === "linear") {
    return (_t, u, out) => {
      out[0] = u[2]!;
      out[1] = u[3]!;
      out[2] = -d * u[2]!;
      out[3] = -g - d * u[3]!;
    };
  }
  return (_t, u, out) => {
    const vx = u[2]!;
    const vy = u[3]!;
    const s = Math.sqrt(vx * vx + vy * vy);
    out[0] = vx;
    out[1] = vy;
    out[2] = -d * s * vx;
    out[3] = -g - d * s * vy;
  };
}

/** Energy per unit mass, ½v² + gy, J/kg: kept without air, lost to drag at the rate D v². */
export function energy(p: Pick<ProjectileParams, "gravity">, u: ArrayLike<number>): number {
  const vx = u[2]!;
  const vy = u[3]!;
  return 0.5 * (vx * vx + vy * vy) + p.gravity * u[1]!;
}

/** What a flight is summed up by: when and where it lands, its highest point and how it hits the ground. */
export interface Shot {
  /** Time of flight, s. */
  time: number;
  /** Horizontal distance from the launch to where it lands, m. */
  range: number;
  /** When it is highest, s (0 when launched level or below). */
  apexTime: number;
  /** Where it is highest, m from the launch. */
  apexX: number;
  /** Its greatest height above the ground, m. */
  apexHeight: number;
  /** Speed when it lands, m/s. */
  impactSpeed: number;
  /** Angle below the horizontal when it lands, degrees. */
  impactAngle: number;
}

/** A flight measured on a run: the Shot, plus the landing state and whether it landed within MAX_TIME. */
export interface Flight extends Shot {
  landed: boolean;
  /** [x, 0, ẋ, ẏ] at the landing. */
  landing: [number, number, number, number];
}

const impact = (vx: number, vy: number): [number, number] => [Math.sqrt(vx * vx + vy * vy), vx === 0 ? 90 : dmath.atan(-vy / vx) / DEG];

/**
 * Follows the ball with RK4 steps of h from the start until it lands (or `maxTime`), calling `onStep(n, u)` after
 * every step n that ends in the air, and n = 0 for the start. Within the step that crosses the ground (or the top),
 * the exact moment is found by Newton's method on a partial RK4 step from the step's start, bracketed so that it
 * cannot leave the step: the landing is as accurate as the steps themselves.
 */
export function fly(p: ProjectileParams, h: number, maxTime = MAX_TIME, onStep?: (n: number, u: Float64Array) => void): Flight {
  const f = derivative(p);
  const rk = createRk4(4);
  const part = createRk4(4);
  const u = new Float64Array(startState(p));
  const a = new Float64Array(4);
  const s = new Float64Array(4);
  const ds = new Float64Array(4);
  onStep?.(0, u);
  let apexTime = 0;
  let apexX = 0;
  let apexHeight = p.height;
  if (p.height === 0 && u[3]! <= 0) {
    const [speed, angle] = impact(u[2]!, u[3]!);
    return { landed: true, time: 0, range: 0, apexTime, apexX, apexHeight, impactSpeed: speed, impactAngle: angle, landing: [0, 0, u[2]!, u[3]!] };
  }
  // A partial step of τ from the step's start a, into s.
  const partial = (tau: number) => {
    s.set(a);
    if (tau > 0) part.step(f, 0, s, tau);
  };
  // The root in (0, h] of component `i` of the partial step, from a value > 0 at 0 to one ≤ 0 at h. Newton's method
  // on τ, with the component's own rate (ẏ for y, ÿ for ẏ), falling back to bisection whenever it leaves the bracket.
  const root = (i: number): number => {
    let lo = 0;
    let hi = h;
    let tau = h * (a[i]! / (a[i]! - u[i]!));
    for (let it = 0; it < 80; it++) {
      if (!(tau > lo && tau < hi)) tau = 0.5 * (lo + hi);
      partial(tau);
      const value = s[i]!;
      if (value === 0) return tau;
      if (value > 0) lo = tau;
      else hi = tau;
      f(0, s, ds);
      const next = tau - value / ds[i]!;
      if (Math.abs(next - tau) <= 1e-15 * h) return next > lo && next <= hi ? next : tau;
      if (hi - lo <= 1e-15 * h) return hi;
      tau = next;
    }
    return hi;
  };
  const steps = Math.ceil(maxTime / h - 1e-9);
  for (let n = 1; n <= steps; n++) {
    a.set(u);
    rk.step(f, 0, u, h);
    const t0 = (n - 1) * h;
    if (a[3]! > 0 && u[3]! <= 0) {
      const tau = root(3);
      partial(tau);
      apexTime = t0 + tau;
      apexX = s[0]!;
      apexHeight = s[1]!;
    }
    if (u[1]! <= 0) {
      const tau = u[1] === 0 ? h : root(1);
      partial(tau);
      if (u[1] === 0) s.set(u);
      const [speed, angle] = impact(s[2]!, s[3]!);
      return { landed: true, time: t0 + tau, range: s[0]!, apexTime, apexX, apexHeight, impactSpeed: speed, impactAngle: angle, landing: [s[0]!, 0, s[2]!, s[3]!] };
    }
    onStep?.(n, u);
  }
  const [speed, angle] = impact(u[2]!, u[3]!);
  return { landed: false, time: NaN, range: NaN, apexTime, apexX, apexHeight, impactSpeed: speed, impactAngle: angle, landing: [u[0]!, u[1]!, u[2]!, u[3]!] };
}

/** The flight without air, in closed form: the parabola's landing, top and impact. */
export function vacuum(p: Pick<ProjectileParams, "speed" | "angle" | "height" | "gravity">): Shot {
  const g = p.gravity;
  const [vx, vy] = launch(p);
  const root = Math.sqrt(vy * vy + 2 * g * p.height);
  const time = (vy + root) / g;
  const apexTime = vy > 0 ? vy / g : 0;
  const [speed, angle] = impact(vx, -root);
  return { time, range: vx * time, apexTime, apexX: vx * apexTime, apexHeight: p.height + (vy > 0 ? (vy * vy) / (2 * g) : 0), impactSpeed: speed, impactAngle: angle };
}

/** The range without air at angle θ (degrees): (v₀ cos θ / g)(v₀ sin θ + √(v₀² sin² θ + 2gh₀)). */
export function vacuumRange(p: Pick<ProjectileParams, "speed" | "height" | "gravity">, angle: number): number {
  return vacuum({ ...p, angle }).range;
}

/** The best angle without air and its range: tan θ* = v₀/√(v₀² + 2gh₀), R* = (v₀/g)√(v₀² + 2gh₀); 45° from the ground. */
export function vacuumBest(p: Pick<ProjectileParams, "speed" | "height" | "gravity">): { angle: number; range: number } {
  const root = Math.sqrt(p.speed * p.speed + 2 * p.gravity * p.height);
  return { angle: p.height === 0 ? 45 : dmath.atan(p.speed / root) / DEG, range: (p.speed / p.gravity) * root };
}

/**
 * Lambert's W on its principal branch, for z in [−1/e, 0]: the w ≥ −1 with w eᵂ = z. Halley's iteration from the
 * series about the branch point.
 */
export function lambertW0(z: number): number {
  if (z === 0) return 0;
  const q = 2 * (dmath.E * z + 1);
  if (q <= 0) return -1;
  const r = Math.sqrt(q);
  let w = -1 + r - (r * r) / 3 + (11 * r * r * r) / 72;
  for (let i = 0; i < 40; i++) {
    const e = dmath.exp(w);
    const fw = w * e - z;
    if (fw === 0 || w === -1) break;
    const next = w - fw / (e * (w + 1) - ((w + 2) * fw) / (2 * w + 2));
    if (Math.abs(next - w) <= 1e-16 * Math.max(1, Math.abs(w))) {
      w = next;
      break;
    }
    w = next;
  }
  return w;
}

/**
 * The exact state at time t, without air or with the linear law (k = g/v_T):
 * x = (ẋ₀/k)(1 − e^(−kt)), y = h₀ + ((ẏ₀ + v_T)/k)(1 − e^(−kt)) − v_T t. NaN for the quadratic law, which has no
 * closed form (see `vertical` for the one case that has). It ignores the ground: past the landing it goes on falling.
 */
export function exact(p: ProjectileParams, t: number): [number, number, number, number] {
  const [vx0, vy0] = launch(p);
  if (p.law === "none") return [vx0 * t, p.height + vy0 * t - 0.5 * p.gravity * t * t, vx0, vy0 - p.gravity * t];
  if (p.law === "quadratic") return [NaN, NaN, NaN, NaN];
  const k = dragCoefficient(p);
  const vT = p.terminal;
  const decay = dmath.exp(-k * t);
  const gone = -dmath.expm1(-k * t);
  return [(vx0 / k) * gone, p.height + ((vy0 + vT) / k) * gone - vT * t, vx0 * decay, (vy0 + vT) * decay - vT];
}

/**
 * The linear law's flight in closed form. With a = 1 + ẏ₀/v_T and b = gh₀/v_T², the landing time solves
 * a(1 − e^(−kT)) + b = kT, which has no elementary solution: kT = a + b + W₀(−a e^(−(a + b))), with Lambert's W.
 * The top comes at kt = ln a.
 */
export function linearShot(p: ProjectileParams): Shot {
  const k = p.gravity / p.terminal;
  const vT = p.terminal;
  const vy0 = launch(p)[1];
  const a = 1 + vy0 / vT;
  const b = (p.gravity * p.height) / (vT * vT);
  const kT = a + b + lambertW0(-a * dmath.exp(-(a + b)));
  const time = kT / k;
  const apexTime = vy0 > 0 ? dmath.ln(a) / k : 0;
  const top = exact(p, apexTime);
  const end = exact(p, time);
  const [speed, angle] = impact(end[2], end[3]);
  return { time, range: end[0], apexTime, apexX: top[0], apexHeight: top[1], impactSpeed: speed, impactAngle: angle };
}

/**
 * Straight up with the quadratic law, in closed form. Going up, v = v_T tan(φ₀ − gt/v_T) with tan φ₀ = v₀/v_T: the top
 * after v_T φ₀/g, at (v_T²/2g) ln(1 + v₀²/v_T²) above the launch. Coming down from rest, it has fallen
 * (v_T²/g) ln cosh(gs/v_T) after s seconds, at speed v_T tanh(gs/v_T): it lands after
 * (v_T/g) arccosh(e^(gH/v_T²)) at v_T √(1 − e^(−2gH/v_T²)), where H is the top's height above the ground.
 */
export function vertical(p: Pick<ProjectileParams, "speed" | "height" | "gravity" | "terminal">): Shot {
  const g = p.gravity;
  const vT = p.terminal;
  const phi = dmath.atan(p.speed / vT);
  const up = (vT * phi) / g;
  const rise = ((vT * vT) / (2 * g)) * dmath.log1p((p.speed * p.speed) / (vT * vT));
  const top = p.height + rise;
  const e = dmath.exp((g * top) / (vT * vT));
  const down = (vT / g) * dmath.ln(e + Math.sqrt(e * e - 1));
  const speed = vT * Math.sqrt(-dmath.expm1((-2 * g * top) / (vT * vT)));
  return { time: up + down, range: 0, apexTime: up, apexX: 0, apexHeight: top, impactSpeed: speed, impactAngle: 90 };
}

/** The theory a run is checked against: the parabola, Lambert's W for the linear law, the vertical shot for the quadratic one at 90°; null otherwise. */
export function theory(p: ProjectileParams): Shot | null {
  if (p.law === "none") return vacuum(p);
  if (p.law === "linear") return linearShot(p);
  return p.angle === 90 ? vertical(p) : null;
}

/**
 * The step for the curves of range against angle: 400 steps a flight (from the flight without air, the longest a
 * launch from the ground can last) and twenty within the drag's time scale, between 0.5 and 10 ms.
 */
export function curveStep(p: ProjectileParams): number {
  const longest = vacuum({ ...p, angle: 90 }).time;
  const scale = p.law === "linear" ? p.terminal / p.gravity : p.law === "quadratic" ? (p.terminal * p.terminal) / (p.gravity * Math.max(p.speed, p.terminal)) : Infinity;
  return Math.min(0.01, Math.max(0.0005, Math.min(longest / 400, scale / 20)));
}

/** The range at angle θ (degrees) with the run's air, by the same integration with step h. */
export function rangeAt(p: ProjectileParams, angle: number, h = curveStep(p)): number {
  if (p.law === "none") return vacuumRange(p, angle);
  return fly({ ...p, angle }, h).range;
}

/** Angles of the range curve, every 2° from 0° to 90°. */
export const CURVE_ANGLES: readonly number[] = Array.from({ length: 46 }, (_, i) => 2 * i);

/**
 * The angle that throws farthest with the run's air, and its range: the best of the curve's angles, refined by a
 * golden-section search between its neighbours. Without air, the closed form.
 */
export function bestAngle(p: ProjectileParams, ranges?: readonly number[], h = curveStep(p)): { angle: number; range: number } {
  if (p.law === "none") return vacuumBest(p);
  const rs = ranges ?? CURVE_ANGLES.map((a) => rangeAt(p, a, h));
  let i = 0;
  for (let j = 1; j < rs.length; j++) if (rs[j]! > rs[i]!) i = j;
  let lo = CURVE_ANGLES[Math.max(0, i - 1)]!;
  let hi = CURVE_ANGLES[Math.min(CURVE_ANGLES.length - 1, i + 1)]!;
  const phi = (Math.sqrt(5) - 1) / 2;
  let c = hi - phi * (hi - lo);
  let d = lo + phi * (hi - lo);
  let fc = rangeAt(p, c, h);
  let fd = rangeAt(p, d, h);
  for (let it = 0; it < 60 && hi - lo > 1e-9; it++) {
    if (fc >= fd) {
      hi = d;
      d = c;
      fd = fc;
      c = hi - phi * (hi - lo);
      fc = rangeAt(p, c, h);
    } else {
      lo = c;
      c = d;
      fc = fd;
      d = lo + phi * (hi - lo);
      fd = rangeAt(p, d, h);
    }
  }
  const angle = 0.5 * (lo + hi);
  return { angle, range: rangeAt(p, angle, h) };
}

export interface ProjectileScene {
  /** The start [x, y, ẋ, ẏ]. */
  start: [number, number, number, number];
  /** k = g/v_T (s⁻¹), c = g/v_T² (m⁻¹), or 0. */
  drag: number;
  /** The same launch without air, in closed form. */
  vacuum: Shot;
  /** The closed form this run can be checked against, or null (the quadratic law away from 90°). */
  theory: Shot | null;
  /** The flight measured on the run's own steps. */
  flight: Flight;
  /** Range against angle: with the run's air and without it, at CURVE_ANGLES. */
  curve: { angles: readonly number[]; ranges: number[]; vacuum: number[] };
  /** The angle that throws farthest with the run's air, and without it. */
  best: { angle: number; range: number };
  vacuumBest: { angle: number; range: number };
}

export function sceneFor(p: ProjectileParams, flight: Flight = fly(p, DT)): ProjectileScene {
  const h = curveStep(p);
  const ranges = CURVE_ANGLES.map((a) => rangeAt(p, a, h));
  return {
    start: startState(p),
    drag: dragCoefficient(p),
    vacuum: vacuum(p),
    theory: theory(p),
    flight,
    curve: { angles: CURVE_ANGLES, ranges, vacuum: CURVE_ANGLES.map((a) => vacuumRange(p, a)) },
    best: bestAngle(p, ranges, h),
    vacuumBest: vacuumBest(p),
  };
}

/**
 * The run: frames every dt × substeps while the ball is in the air, and one more frame, the first at or after the
 * landing, holding the landing itself, where the ball stays. The run ends there, so `frameCount` is the frames in the
 * air plus one, at most `frames + 1` (a run stopped by MAX_TIME, or by `frames`, ends in the air).
 */
export function simulate(config: RunConfig<ProjectileParams>): Run<ProjectileParams, ProjectileScene> {
  const p = config.params;
  const every = config.substeps;
  const states: number[] = [];
  const maxTime = Math.min(MAX_TIME, config.frames * config.dt * every);
  const flight = fly(p, config.dt, maxTime, (n, u) => {
    if (n % every === 0) states.push(u[0]!, u[1]!, u[2]!, u[3]!);
  });
  // A ball thrown level from the ground lands at once: its start is its landing, frame 0.
  if (flight.landed && flight.time > 0) states.push(...flight.landing);
  const frameCount = states.length / 4;
  return { config, frameCount, dim: 4, timeline: [Float64Array.from(states)], scene: sceneFor(p, flight) };
}
