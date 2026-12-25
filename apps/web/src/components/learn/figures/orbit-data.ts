import { circularSpeed, conic, effectivePotential, gm, kepler, orbitOf, type Orbit, type OrbitParams } from "@phasorama/sims/orbits";

/**
 * The numbers behind the orbits unit's figures, from the simulation's own model: r̈ = −GM r/r³ with GM = 4π²M in
 * astronomical units and years. The conics are the module's; Newton's cannon, whose balls hit the ground, is
 * integrated here with a classical Runge–Kutta step on the same law, in units where the planet's radius and GM
 * are 1.
 */

export type Vec = readonly [number, number];

export const SUN: OrbitParams = { mass: 1 };

/** A flat [x, y, x, y, …] polyline as points. */
const pairs = (flat: Float64Array): Vec[] => Array.from({ length: flat.length / 2 }, (_, i) => [flat[2 * i]!, flat[2 * i + 1]!] as const);

/** The orbit of a start (x, 0) moving straight across at v, and its conic as points. */
export function across(x0: number, v: number, p: OrbitParams = SUN, reach = 8): { orbit: Orbit; points: Vec[] } {
  const orbit = orbitOf(p, x0, 0, 0, v);
  return { orbit, points: pairs(conic(orbit, reach, 480)) };
}

// --- Newton's cannon --------------------------------------------------------------------------------------

/** The planet's radius and the top of Newton's mountain, in the planet's radii (the mountain is drawn high, as Newton did). */
export const PLANET = 1;
export const MOUNTAIN = 1.25;
/** The cannon's speeds, as fractions of the circular speed at the top of the mountain: three that land, the circle and one faster. */
export const CANNON = [0.6, 0.8, 0.9, 1, 1.1] as const;

/** One ball fired horizontally from the top of the mountain, (0, MOUNTAIN), to the right: its path until it lands or comes back around. */
export function cannonball(fraction: number): {
  points: Vec[];
  lands: boolean;
} {
  const v = fraction * Math.sqrt(1 / MOUNTAIN);
  const f = (s: readonly number[]) => {
    const r3 = Math.hypot(s[0]!, s[1]!) ** 3;
    return [s[2]!, s[3]!, -s[0]! / r3, -s[1]! / r3];
  };
  let s = [0, MOUNTAIN, v, 0];
  const h = 0.004;
  const points: Vec[] = [[s[0]!, s[1]!]];
  let angle = 0;
  for (let i = 0; i < 20000; i++) {
    const k1 = f(s);
    const k2 = f(s.map((x, j) => x + (h / 2) * k1[j]!));
    const k3 = f(s.map((x, j) => x + (h / 2) * k2[j]!));
    const k4 = f(s.map((x, j) => x + h * k3[j]!));
    const next = s.map((x, j) => x + (h / 6) * (k1[j]! + 2 * k2[j]! + 2 * k3[j]! + k4[j]!));
    angle += Math.atan2(s[0]! * next[1]! - s[1]! * next[0]!, s[0]! * next[0]! + s[1]! * next[1]!);
    s = next;
    if (Math.hypot(s[0]!, s[1]!) <= PLANET) {
      // Land exactly on the surface.
      const r = Math.hypot(s[0]!, s[1]!);
      points.push([(s[0]! / r) * PLANET, (s[1]! / r) * PLANET]);
      return { points, lands: true };
    }
    points.push([s[0]!, s[1]!]);
    if (Math.abs(angle) >= 2 * Math.PI) return { points, lands: false };
  }
  return { points, lands: false };
}

// --- Venus, the Earth and Mars ----------------------------------------------------------------------------

/** The planets of the preset "Venus, the Earth and Mars": radius in AU, and the angle at which the figure draws each. */
export const INNER = [
  { name: { en: "Venus", es: "Venus" }, r: 0.723, angle: 140 },
  { name: { en: "Earth", es: "Tierra" }, r: 1, angle: 35 },
  { name: { en: "Mars", es: "Marte" }, r: 1.524, angle: 245 },
] as const;
export const speedOf = (r: number) => circularSpeed(SUN, r);

// --- The family of lesson 2 ------------------------------------------------------------------------------

/** Starts from (1, 0) straight across, as fractions of the circular speed 2π. */
export const FAMILY = [0.7, 0.85, 1, 1.1, 1.2] as const;
export const family = () => FAMILY.map((f) => ({ f, ...across(1, f * speedOf(1)) }));
/** The parabola from the same start, at √2 times the circular speed. */
export const familyParabola = () => across(1, Math.SQRT2 * speedOf(1), SUN, 6);
/** Where an orbit of the family crosses the x axis on the far side of the star (x < 0). */
export const farSide = (o: Orbit) => -(o.semiLatus / (1 + o.eccentricity * Math.cos(Math.PI - o.periapsisAngle)));

// --- The ellipse of the preset "An ellipse" ----------------------------------------------------------------

/** The preset's start, (1, 0) at 7.5 AU/yr straight across, and its ellipse's geometry. */
export function presetEllipse() {
  const { orbit, points } = across(1, 7.5);
  const a = orbit.semiMajor;
  const e = orbit.eccentricity;
  return {
    orbit,
    points,
    a,
    e,
    b: a * Math.sqrt(1 - e * e),
    c: a * e,
    q: orbit.periapsis,
    Q: orbit.apoapsis,
    p: orbit.semiLatus,
  };
}

// --- The swept triangle -----------------------------------------------------------------------------------

/** The arc and the two sides of the thin triangle of lesson 3, in the figure's own frame: the star at the origin. */
export const SWEEP = { r: [2.6, 0.9] as Vec, v: [-0.55, 1.15] as Vec };

// --- The third law: the planets Kepler knew -----------------------------------------------------------------

/** Semi-major axes in AU and sidereal periods in years, as astronomers measure them. */
export const KEPLER_PLANETS = [
  { name: { en: "Mercury", es: "Mercurio" }, a: 0.387, T: 0.2408 },
  { name: { en: "Venus", es: "Venus" }, a: 0.723, T: 0.6152 },
  { name: { en: "Earth", es: "Tierra" }, a: 1, T: 1 },
  { name: { en: "Mars", es: "Marte" }, a: 1.524, T: 1.8809 },
  { name: { en: "Jupiter", es: "Júpiter" }, a: 5.203, T: 11.862 },
  { name: { en: "Saturn", es: "Saturno" }, a: 9.537, T: 29.457 },
] as const;

// --- The effective potential --------------------------------------------------------------------------------

/** The angular momentum of the preset "An ellipse", L = 1 × 7.5, and the four energies the figure draws. */
export const POTENTIAL_L = 7.5;
export const potentialAt = (r: number) => effectivePotential(SUN, POTENTIAL_L, r);
/** Bottom of the well: the circle, at r = L²/GM. */
export const wellBottom = () => {
  const r = (POTENTIAL_L * POTENTIAL_L) / gm(SUN);
  return { r, U: potentialAt(r) };
};
/** The preset's energy, between the bottom and zero; zero, the parabola; and one above zero, a hyperbola. */
export const potentialEnergies = () => ({
  ellipse: orbitOf(SUN, 1, 0, 0, POTENTIAL_L).energy,
  parabola: 0,
  hyperbola: 6,
});
/** The turning points where U(r) = E: the roots of E r² + GM r − L²/2 = 0 (one for E ≥ 0). */
export function turningPoints(E: number): number[] {
  const k = gm(SUN);
  const c = -(POTENTIAL_L * POTENTIAL_L) / 2;
  if (Math.abs(E) < 1e-12) return [-c / k];
  const disc = Math.sqrt(k * k - 4 * E * c);
  const roots = [(-k + disc) / (2 * E), (-k - disc) / (2 * E)].filter((r) => r > 0);
  return roots.sort((x, y) => x - y);
}

// --- The cover: a comet through the inner planets -----------------------------------------------------------

/** The preset "A comet": from (0.3, 0) at 15.8 AU/yr straight across. */
export const COMET_START = [0.3, 0, 0, 15.8] as const;
/** The comet's ellipse, and the comet's positions at twelve equal steps of time through one turn. */
export function cometCover() {
  const orbit = orbitOf(SUN, ...COMET_START);
  const points = pairs(conic(orbit, 8, 720));
  const steps = Array.from({ length: 13 }, (_, k) => kepler(SUN, COMET_START, (k * orbit.period) / 12) as Vec);
  return { orbit, points, steps };
}
/** The comet's path between two times, sampled finely, for a sector's curved side. */
export function cometArc(t0: number, t1: number, n = 24): Vec[] {
  return Array.from({ length: n + 1 }, (_, i) => kepler(SUN, COMET_START, t0 + ((t1 - t0) * i) / n) as Vec);
}
