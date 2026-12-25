import { dmath, frameTime, type Derivative, type RunConfig, type Window2D } from "@phasorama/sim-core";
import { z } from "zod";

/**
 * A planet around a star, the star held fixed at the origin (its mass is far larger than the planet's):
 *
 *   r'' = −GM r / |r|³,   GM = 4π² M
 *
 * in astronomical units (AU) and years, with M the star's mass in solar masses. In these units the Earth, at 1 AU
 * from the Sun, goes round at 2π AU per year and takes one year. The state of each trajectory is (x, y, vx, vy).
 */
export const schema = z.strictObject({
  mass: z.number().min(0.25).max(4).meta({ step: 0.05 }),
});
export type OrbitParams = z.infer<typeof schema>;

/** GM in AU³/yr² for a star of M solar masses: 4π² M. */
export const gm = (p: OrbitParams): number => 4 * dmath.PI * dmath.PI * p.mass;

/**
 * Inside this distance from the star the planet is taken to have fallen in: about ten solar radii, far inside
 * Mercury's orbit (0.39 AU). The model stops it there; every preset stays well outside.
 */
export const CRASH_RADIUS = 0.05;

export function derivative(p: OrbitParams): Derivative {
  const k = gm(p);
  return (_t, u, out) => {
    const x = u[0]!;
    const y = u[1]!;
    const r2 = x * x + y * y;
    const r = Math.sqrt(r2);
    if (r < CRASH_RADIUS) {
      out[0] = 0;
      out[1] = 0;
      out[2] = 0;
      out[3] = 0;
      return;
    }
    const a = -k / (r2 * r);
    out[0] = u[2]!;
    out[1] = u[3]!;
    out[2] = a * x;
    out[3] = a * y;
  };
}

/** What the start makes of the orbit: a closed curve (circle or ellipse), an escape (parabola or hyperbola), or a fall. */
export type OrbitKind = "circle" | "ellipse" | "parabola" | "hyperbola" | "crash";

/** The orbit a state lies on, from Newton's law alone: every number here is conserved along the motion. */
export interface Orbit {
  kind: OrbitKind;
  /** Energy per unit mass, v²/2 − GM/r, in AU²/yr². Negative: bound. */
  energy: number;
  /** Angular momentum per unit mass, x vy − y vx, in AU²/yr. Positive: counterclockwise. */
  angularMomentum: number;
  /** Eccentricity: 0 a circle, below 1 an ellipse, 1 a parabola, above 1 a hyperbola. */
  eccentricity: number;
  /** Direction of the nearest point (perihelion) from the star, in radians. For a circle, the start's direction. */
  periapsisAngle: number;
  /** Semi-latus rectum L²/GM, in AU: the distance where the orbit crosses the line through the star at 90° to perihelion. */
  semiLatus: number;
  /** Semi-major axis −GM/(2E), in AU; Infinity for a parabola, negative for a hyperbola. */
  semiMajor: number;
  /** Nearest distance to the star (perihelion), in AU. */
  periapsis: number;
  /** Farthest distance (aphelion), in AU; Infinity when the orbit is open. */
  apoapsis: number;
  /** Period 2π √(a³/GM), in years; Infinity when the orbit is open. */
  period: number;
  /** Area swept per year, |L|/2, in AU²/yr: Kepler's second law. */
  arealVelocity: number;
  /** Speeds at perihelion and aphelion, L/q and L/Q, in AU/yr (0 at an aphelion that does not exist). */
  speedPeriapsis: number;
  speedApoapsis: number;
}

/** Below this eccentricity the orbit is called a circle; within it of 1, a parabola. */
const ROUND = 1e-9;

export function orbitOf(p: OrbitParams, x: number, y: number, vx: number, vy: number): Orbit {
  const k = gm(p);
  const r = dmath.hypot(x, y);
  const v2 = vx * vx + vy * vy;
  const energy = v2 / 2 - k / r;
  const L = x * vy - y * vx;
  const rv = x * vx + y * vy;
  // The eccentricity vector ((v² − GM/r) r − (r·v) v)/GM points to perihelion and has length e.
  const ex = ((v2 - k / r) * x - rv * vx) / k;
  const ey = ((v2 - k / r) * y - rv * vy) / k;
  const e = dmath.hypot(ex, ey);
  const semiLatus = (L * L) / k;
  const periapsis = semiLatus / (1 + e);
  const closed = e < 1 - ROUND;
  const apoapsis = closed ? semiLatus / (1 - e) : Infinity;
  const semiMajor = Math.abs(e - 1) <= ROUND ? Infinity : -k / (2 * energy);
  const period = closed ? dmath.TAU * Math.sqrt((semiMajor * semiMajor * semiMajor) / k) : Infinity;
  let kind: OrbitKind;
  if (periapsis < CRASH_RADIUS) kind = "crash";
  else if (e < ROUND) kind = "circle";
  else if (closed) kind = "ellipse";
  else if (e <= 1 + ROUND) kind = "parabola";
  else kind = "hyperbola";
  const absL = Math.abs(L);
  return {
    kind,
    energy,
    angularMomentum: L,
    eccentricity: e,
    periapsisAngle: e < ROUND ? dmath.atan2(y, x) : dmath.atan2(ey, ex),
    semiLatus,
    semiMajor,
    periapsis,
    apoapsis,
    period,
    arealVelocity: absL / 2,
    speedPeriapsis: periapsis > 0 ? absL / periapsis : Infinity,
    speedApoapsis: closed ? absL / apoapsis : 0,
  };
}

/** The circular speed at distance r, √(GM/r): 2π AU/yr at 1 AU from the Sun. */
export const circularSpeed = (p: OrbitParams, r: number): number => Math.sqrt(gm(p) / r);

/** The escape speed at distance r, √(2GM/r): √2 times the circular speed. */
export const escapeSpeed = (p: OrbitParams, r: number): number => Math.sqrt((2 * gm(p)) / r);

/** The effective potential per unit mass, −GM/r + L²/(2r²): the radial motion is a ball rolling in it with energy E. */
export const effectivePotential = (p: OrbitParams, L: number, r: number): number => -gm(p) / r + (L * L) / (2 * r * r);

/**
 * The conic the orbit traces, r(θ) = p/(1 + e cos(θ − ω)), as a flat [x, y, x, y, …] polyline: the whole ellipse, or
 * the part of an open orbit within `reach` of the star. Empty for a fall into the star.
 */
export function conic(o: Orbit, reach: number, samples = 360): Float64Array {
  if (o.kind === "crash") return new Float64Array(0);
  const e = o.eccentricity;
  const pts: number[] = [];
  if (e < 1 - ROUND) {
    for (let i = 0; i <= samples; i++) {
      const nu = (dmath.TAU * i) / samples;
      const r = o.semiLatus / (1 + e * dmath.cos(nu));
      pts.push(r * dmath.cos(nu + o.periapsisAngle), r * dmath.sin(nu + o.periapsisAngle));
    }
  } else {
    // The true anomaly where r reaches `reach`: 1 + e cos ν = p/reach.
    const c = (o.semiLatus / reach - 1) / e;
    const limit = c <= -1 ? dmath.PI * 0.999 : dmath.acos(Math.min(1, c));
    for (let i = 0; i <= samples; i++) {
      const nu = -limit + (2 * limit * i) / samples;
      const r = o.semiLatus / (1 + e * dmath.cos(nu));
      pts.push(r * dmath.cos(nu + o.periapsisAngle), r * dmath.sin(nu + o.periapsisAngle));
    }
  }
  return Float64Array.from(pts);
}

/**
 * Where Kepler's solution puts the planet at time t, from its start: the mean anomaly grows at n = √(GM/|a|³), and
 * Kepler's equation M = E − e sin E (or M = e sinh H − H on a hyperbola) gives the eccentric anomaly by Newton's
 * method. Exact up to rounding; the tests compare the integrator with it. Not for circles' undefined anomaly only:
 * a circle is handled as an ellipse of eccentricity 0. Parabolas and falls are not covered.
 */
export function kepler(p: OrbitParams, start: readonly number[], t: number): [number, number] {
  const k = gm(p);
  const o = orbitOf(p, start[0]!, start[1]!, start[2]!, start[3]!);
  if (o.kind === "parabola" || o.kind === "crash") throw new RangeError(`no Kepler solution coded for a ${o.kind}`);
  const e = o.eccentricity;
  const sense = o.angularMomentum >= 0 ? 1 : -1;
  const w = o.periapsisAngle;
  // The start's true anomaly, measured in the direction of motion.
  const nu0 = sense * (dmath.atan2(start[1]!, start[0]!) - w);
  let x: number;
  let y: number;
  if (e < 1) {
    const a = o.semiMajor;
    const n = Math.sqrt(k / (a * a * a));
    const E0 = 2 * dmath.atan(Math.sqrt((1 - e) / (1 + e)) * dmath.tan(nu0 / 2));
    const M = E0 - e * dmath.sin(E0) + n * t;
    let E = M;
    for (let i = 0; i < 60; i++) {
      const d = (E - e * dmath.sin(E) - M) / (1 - e * dmath.cos(E));
      E -= d;
      if (Math.abs(d) < 1e-15) break;
    }
    x = a * (dmath.cos(E) - e);
    y = a * Math.sqrt(1 - e * e) * dmath.sin(E);
  } else {
    const a = -o.semiMajor;
    const n = Math.sqrt(k / (a * a * a));
    const H0 = 2 * atanh(Math.sqrt((e - 1) / (e + 1)) * dmath.tan(nu0 / 2));
    const M = e * dmath.sinh(H0) - H0 + n * t;
    let H = dmath.ln(2 * Math.abs(M) / e + 1.8) * (M < 0 ? -1 : 1);
    for (let i = 0; i < 100; i++) {
      const d = (e * dmath.sinh(H) - H - M) / (e * dmath.cosh(H) - 1);
      H -= d;
      if (Math.abs(d) < 1e-15) break;
    }
    x = a * (e - dmath.cosh(H));
    y = a * Math.sqrt(e * e - 1) * dmath.sinh(H);
  }
  // From the orbit's own frame (perihelion along +x, motion counterclockwise) to the plane.
  y *= sense;
  const c = dmath.cos(w);
  const s = dmath.sin(w);
  return [c * x - s * y, s * x + c * y];
}

const atanh = (z: number): number => 0.5 * dmath.ln((1 + z) / (1 - z));

/** The scene: each trajectory's orbit, its conic, and the square window that holds the closed ones. */
export interface OrbitScene {
  window: Window2D;
  orbits: Orbit[];
  conics: Float64Array[];
  /** How many frames each shaded sector of equal time spans (Kepler's second law), per trajectory. */
  sectorFrames: number[];
}

/**
 * The half-width of the view: the farthest aphelion or start, with a margin, between 1.2 and 8 AU. An open orbit has
 * no aphelion; it gets four times its perihelion distance, so the planet is seen leaving.
 */
export function reachOf(orbits: readonly Orbit[], starts: readonly number[][]): number {
  let far = 0;
  orbits.forEach((o, i) => {
    const s = starts[i]!;
    far = Math.max(far, dmath.hypot(s[0]!, s[1]!));
    if (Number.isFinite(o.apoapsis)) far = Math.max(far, o.apoapsis);
    else if (o.kind !== "crash") far = Math.max(far, 4 * o.periapsis);
  });
  return Math.min(8, Math.max(1.2, 1.12 * far));
}

/**
 * The sectors of equal time: twelve to a period on a closed orbit, a tenth of a year on an open one, always a whole
 * number of frames, so every shaded sector spans exactly the same time.
 */
export function sectorFramesOf(o: Orbit, frameDt: number): number {
  const span = Number.isFinite(o.period) ? o.period / 12 : 0.1;
  return Math.max(1, Math.round(span / frameDt));
}

export function sceneFor(config: RunConfig<OrbitParams>): OrbitScene {
  const p = config.params;
  const orbits = config.initial.map((s) => orbitOf(p, s[0]!, s[1]!, s[2]!, s[3]!));
  const reach = reachOf(orbits, config.initial);
  const frameDt = config.dt * config.substeps;
  return {
    window: { x0: -reach, x1: reach, y0: -reach, y1: reach },
    orbits,
    conics: orbits.map((o) => conic(o, 3 * reach)),
    sectorFrames: orbits.map((o) => sectorFramesOf(o, frameDt)),
  };
}

/** The acceleration the model gives a state: −GM r/|r|³, or none inside the crash radius. */
function accel(k: number, x: number, y: number): [number, number] {
  const r2 = x * x + y * y;
  const r = Math.sqrt(r2);
  if (r < CRASH_RADIUS) return [0, 0];
  const a = -k / (r2 * r);
  return [a * x, a * y];
}

/**
 * Quintic Hermite on one frame interval of a trajectory: the position from the two ends' positions, velocities and
 * accelerations (the accelerations from Newton's law at each frame, as the integrator computes them). It returns the
 * position and its derivative with respect to s ∈ [0, 1] (divide by the frame time h for a velocity); its error falls
 * as h⁶.
 */
function hermite(p: OrbitParams, tl: Float64Array, k: number, h: number, s: number): [number, number, number, number] {
  const a = 4 * k;
  const b = 4 * (k + 1);
  const g = gm(p);
  const [ax0, ay0] = accel(g, tl[a]!, tl[a + 1]!);
  const [ax1, ay1] = accel(g, tl[b]!, tl[b + 1]!);
  const s2 = s * s;
  const s3 = s2 * s;
  const s4 = s3 * s;
  const s5 = s4 * s;
  const h0 = 1 - 10 * s3 + 15 * s4 - 6 * s5;
  const h1 = s - 6 * s3 + 8 * s4 - 3 * s5;
  const h2 = 0.5 * s2 - 1.5 * s3 + 1.5 * s4 - 0.5 * s5;
  const h3 = 0.5 * s3 - s4 + 0.5 * s5;
  const h4 = -4 * s3 + 7 * s4 - 3 * s5;
  const h5 = 10 * s3 - 15 * s4 + 6 * s5;
  const d0 = -30 * s2 + 60 * s3 - 30 * s4;
  const d1 = 1 - 18 * s2 + 32 * s3 - 15 * s4;
  const d2 = s - 4.5 * s2 + 6 * s3 - 2.5 * s4;
  const d3 = 1.5 * s2 - 4 * s3 + 2.5 * s4;
  const d4 = -12 * s2 + 28 * s3 - 15 * s4;
  const d5 = 30 * s2 - 60 * s3 + 30 * s4;
  const hh = h * h;
  const x = h0 * tl[a]! + h1 * h * tl[a + 2]! + h2 * hh * ax0 + h3 * hh * ax1 + h4 * h * tl[b + 2]! + h5 * tl[b]!;
  const y = h0 * tl[a + 1]! + h1 * h * tl[a + 3]! + h2 * hh * ay0 + h3 * hh * ay1 + h4 * h * tl[b + 3]! + h5 * tl[b + 1]!;
  const dx = d0 * tl[a]! + d1 * h * tl[a + 2]! + d2 * hh * ax0 + d3 * hh * ax1 + d4 * h * tl[b + 2]! + d5 * tl[b]!;
  const dy = d0 * tl[a + 1]! + d1 * h * tl[a + 3]! + d2 * hh * ay0 + d3 * hh * ay1 + d4 * h * tl[b + 3]! + d5 * tl[b + 1]!;
  return [x, y, dx, dy];
}

/** Gauss–Legendre, five points on [0, 1]. */
const GAUSS: readonly (readonly [number, number])[] = [
  [0.5 - 0.453089922969332, 0.118463442528095],
  [0.5 - 0.269234655052841, 0.239314335249683],
  [0.5, 0.284444444444444],
  [0.5 + 0.269234655052841, 0.239314335249683],
  [0.5 + 0.453089922969332, 0.118463442528095],
];

/**
 * The area the line from the star sweeps between frames k0 and k1, measured on the path itself: ½ ∫ (x dy − y dx)
 * along the quintic through each frame's position, velocity and acceleration. It uses where the planet went, not the angular
 * momentum, so it tests Kepler's second law rather than assuming it.
 */
export function sweptArea(config: RunConfig<OrbitParams>, tl: Float64Array, k0: number, k1: number): number {
  const h = config.dt * config.substeps;
  let area = 0;
  for (let k = k0; k < k1; k++) {
    for (const [s, w] of GAUSS) {
      const [x, y, dx, dy] = hermite(config.params, tl, k, h, s);
      area += 0.5 * w * (x * dy - y * dx);
    }
  }
  return Math.abs(area);
}

/** The angle swept from the start, unwrapped, at frame k (radians, positive counterclockwise). */
function sweptAngles(tl: Float64Array, frames: number): Float64Array {
  const out = new Float64Array(frames + 1);
  let prev = dmath.atan2(tl[1]!, tl[0]!);
  let total = 0;
  for (let k = 1; k <= frames; k++) {
    const now = dmath.atan2(tl[4 * k + 1]!, tl[4 * k]!);
    let d = now - prev;
    if (d > dmath.PI) d -= dmath.TAU;
    else if (d < -dmath.PI) d += dmath.TAU;
    total += d;
    out[k] = total;
    prev = now;
  }
  return out;
}

/**
 * The period measured on the run: the time the planet takes to sweep a full turn about the star from its start, found
 * between frames on the Hermite quintic, by bisection. null if the run never completes a turn (an open orbit, or one
 * too long for the run).
 */
export function measurePeriod(config: RunConfig<OrbitParams>, tl: Float64Array): number | null {
  const frames = config.frames;
  const ang = sweptAngles(tl, frames);
  const h = config.dt * config.substeps;
  for (let k = 0; k < frames; k++) {
    if (Math.abs(ang[k + 1]!) < dmath.TAU) continue;
    const sign = ang[k + 1]! > 0 ? 1 : -1;
    const base = ang[k]!;
    const a0 = dmath.atan2(tl[4 * k + 1]!, tl[4 * k]!);
    // The angle along the quintic, relative to frame k, unwrapped from a0.
    const angleAt = (s: number) => {
      const [x, y] = hermite(config.params, tl, k, h, s);
      let d = dmath.atan2(y, x) - a0;
      if (d > dmath.PI) d -= dmath.TAU;
      else if (d < -dmath.PI) d += dmath.TAU;
      return base + d;
    };
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (sign * angleAt(mid) < dmath.TAU) lo = mid;
      else hi = mid;
    }
    return frameTime(config, k) + ((lo + hi) / 2) * h;
  }
  return null;
}

/** The first frame at which a trajectory is inside the crash radius, or −1. */
export function crashFrame(tl: Float64Array, frames: number): number {
  for (let k = 0; k <= frames; k++) if (dmath.hypot(tl[4 * k]!, tl[4 * k + 1]!) < CRASH_RADIUS) return k;
  return -1;
}

/** A point of the run picked out by its distance to the star: when, how far, and how fast. */
export interface Apsis {
  time: number;
  distance: number;
  speed: number;
}

/**
 * The nearest and the farthest the planet came to the star on the run, found between frames on the Hermite quintic (a
 * golden-section search on each side of the extreme frame), with its speed there. These are measurements: an
 * open orbit's farthest point is simply where the run ended.
 */
export function apsidesOnRun(config: RunConfig<OrbitParams>, tl: Float64Array): { near: Apsis; far: Apsis } {
  const frames = config.frames;
  const h = config.dt * config.substeps;
  let kMin = 0;
  let kMax = 0;
  let rMin = Infinity;
  let rMax = -Infinity;
  for (let k = 0; k <= frames; k++) {
    const r = dmath.hypot(tl[4 * k]!, tl[4 * k + 1]!);
    if (r < rMin) {
      rMin = r;
      kMin = k;
    }
    if (r > rMax) {
      rMax = r;
      kMax = k;
    }
  }
  const at = (k: number, s: number): Apsis => {
    const [x, y, dx, dy] = hermite(config.params, tl, k, h, s);
    return { time: frameTime(config, k) + s * h, distance: dmath.hypot(x, y), speed: dmath.hypot(dx, dy) / h };
  };
  const frameAt = (k: number): Apsis => {
    const a = 4 * k;
    return { time: frameTime(config, k), distance: dmath.hypot(tl[a]!, tl[a + 1]!), speed: dmath.hypot(tl[a + 2]!, tl[a + 3]!) };
  };
  // Golden-section search of one interval for the extreme of the distance (sign +1: smallest, −1: largest).
  const refine = (k: number, sign: number): Apsis => {
    const g = (Math.sqrt(5) - 1) / 2;
    let lo = 0;
    let hi = 1;
    let c = hi - g * (hi - lo);
    let d = lo + g * (hi - lo);
    for (let i = 0; i < 60; i++) {
      if (sign * at(k, c).distance < sign * at(k, d).distance) hi = d;
      else lo = c;
      c = hi - g * (hi - lo);
      d = lo + g * (hi - lo);
    }
    return at(k, (lo + hi) / 2);
  };
  const extreme = (k: number, sign: number): Apsis => {
    let best = frameAt(k);
    for (const j of [k - 1, k]) {
      if (j < 0 || j >= frames) continue;
      const cand = refine(j, sign);
      if (sign * cand.distance < sign * best.distance) best = cand;
    }
    return best;
  };
  return { near: extreme(kMin, 1), far: extreme(kMax, -1) };
}
