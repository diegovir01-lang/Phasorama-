import { readFileSync } from "node:fs";
import { ellipticK, formatFixed, formatScientific } from "@phasorama/sim-core";
import { energy, linearPlane, wellFate, lorenzDerivative, lorenzJacobian, lotkaVolterra, lvEquilibria, lvJacobian, swingPeriod, taylorCoefficients } from "@phasorama/sims";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { response as drivenResponse } from "@phasorama/sims/driven-oscillator";
import { describe, expect, it } from "vitest";
import { ANGLES as PROJ_ANGLES, BASIC as PROJ_BASIC, CLIFF as PROJ_CLIFF, flight as projFlight, LIGHT as PROJ_LIGHT, LINEAR as PROJ_LINEAR, preset as projPreset, rangeCurve as projRangeCurve, RANGE_TERMINALS, stateAt as projStateAt, trace as projTrace } from "../src/components/learn/figures/projectile-data";
import { FIGURE_IDS } from "../src/components/learn/figure-ids";
import { acceleration as nlAcceleration, COAST as NL_COAST, forces as nlForces, frictionFor, HOLD as NL_HOLD, NUDGE as NL_NUDGE, PERCH as NL_PERCH, ROUGH as NL_ROUGH, scene as nlScene, state as nlState } from "../src/components/learn/figures/newton-data";
import { CRUISE as EN_CRUISE, LAUNCH as EN_LAUNCH, OVER as EN_OVER, pieces as enPieces, potentialAt as enU, reach as enReach, rests as enRests, SLIDE as EN_SLIDE, SPEEDS as EN_SPEEDS, kinetic as enK, startEnergy as enE, TRAPPED as EN_TRAPPED, VALLEY as EN_VALLEY, ZERO as EN_ZERO } from "../src/components/learn/figures/energy-data";
import { dissipation as csDissipation, ledger as csLedger, stopping as csStopping, swings as csSwings } from "../src/components/learn/figures/conservation-data";
import { BRAKE as WK_BRAKE, brakingDistance, LAUNCH as WK_LAUNCH, PULL as WK_PULL, ropeWork, scene as wkScene, springForce as wkSpring, UPDOWN as WK_UPDOWN, workCurves, worksAt } from "../src/components/learn/figures/work-data";
import { CHASE as AM_CHASE, curve as amCurve, MOVING as AM_MOVING, scene as amScene, START as AM_START, stateA as amStateA, stateB as amStateB, STOP_SPEEDS, stopping as amStopping, THROW as AM_THROW, MIRROR_OFFSETS } from "../src/components/learn/figures/motion-data";
import { FIGURES } from "../src/components/learn/figures";
import { COVER_UNITS, UnitCover } from "../src/components/learn/figures/covers";
import { curve, motion, peaks, QUIZ_DRIVES } from "../src/components/learn/figures/resonance-data";
import { apply, AREA, areaPieces, COLUMNS, COLUMNS_V, COVER, det as mapsDet, eigen, ellipse, MIRROR, mul, polygonArea, QUIZ, semiAxes, SHEAR, square, SYMMETRIC, TURN, TURNED } from "../src/components/learn/figures/maps-data";
import { exampleH, fieldAt, finalSizeSides, LEVEL_STARTS, QUIZ_R0, sirRun, START, VACCINATED } from "../src/components/learn/figures/sir-data";
import {
  BIFURCATION as LOGISTIC_BIFURCATION,
  bifurcationRuns,
  COBWEB,
  cobweb,
  COVER_BIFURCATION,
  lyapunovCurve,
  MARKS as LOGISTIC_MARKS,
  second,
  SECOND,
  SIDES,
  twins,
} from "../src/components/learn/figures/logistic-data";
import { BEND, COVER_STRIPS, levelStrips, LOGLOG_RULES, loglogErrors, loglogSlope, SIGNED_ABOVE, SIGNED_BELOW, SIGNED_ROOT } from "../src/components/learn/figures/riemann-data";
import {
  cycleSnapshots,
  EARTH,
  ellipticIntegrand,
  energyExchange,
  linearPortrait,
  portrait,
  quarterIntegrand,
  separatrixSpeed,
  speedAt,
  swing,
  tensionFromState,
  tensionRatio,
} from "../src/components/learn/figures/pendulum-data";
import {
  branches,
  CLASSIC,
  cEigenvalues,
  cloud,
  cubic,
  LINEAR_CASES,
  linear2,
  mirror,
  orbit,
  originEigenvalues,
  positiveStretch,
  projectedCrossing,
  RHO_H,
  separationFit,
  spread,
  transient,
} from "../src/components/learn/figures/lorenz-data";
import {
  atanPoles,
  boundVsError,
  digitsPerTerm,
  flat,
  lagrangeBand,
  lnSteps,
  MATCH,
  nearestSingularities,
  partialSums,
  pessimistic,
  polynomial,
  powerDerivative,
  remainderXi,
  tangentZoom,
  termSizes,
} from "../src/components/learn/figures/taylor-data";
import { at, det, eigenpairs, NODE, nodeSplit, PK_MATRIX, pkPhases, SADDLE, SPRING, springInstants, trace } from "../src/components/learn/figures/linear-data";
import { closedOrbit, exampleV, periodBySize } from "../src/components/learn/figures/lv-data";
import { cubic as vdpCubic, energyRate as vdpEnergyRate, gainPerTurn, lienard, limitCycle, periodCurve, settledCycle, vdpRun as vdpFigureRun } from "../src/components/learn/figures/vdp-data";
import { basins, endsRight, energyCurve, foldBranches, polar, separatrices, ZOOMS, zoomPair } from "../src/components/learn/figures/well-data";
import {
  CANNON,
  cannonball,
  cometArc,
  cometCover,
  family,
  familyParabola,
  KEPLER_PLANETS,
  MOUNTAIN,
  potentialAt,
  potentialEnergies,
  turningPoints,
  wellBottom,
} from "../src/components/learn/figures/orbit-data";
import { DRIVEN, energiesOf, envelopes, EXCHANGE, modeFrequencies, motion as coupledMotion, preset as coupledPreset, startOf, steadyAt } from "../src/components/learn/figures/coupled-data";
import { exact as stringExact, startShape as stringStart } from "@phasorama/sims/vibrating-string";
import {
  BUMP as STRING_BUMP,
  DAMPED as STRING_DAMPED,
  energyLeft,
  GUITAR as STRING_GUITAR,
  halvesAt,
  HALVES_TIME,
  IMAGES_TIME,
  mode as stringMode,
  OFFCENTER as STRING_OFFCENTER,
  partialSum,
  PLUCK as STRING_PLUCK,
  preset as stringPreset,
  PULSE_TIMES,
  sharesOf,
  stringAt,
} from "../src/components/learn/figures/string-data";
import { LN_TARGET, UNIT_VALUES, wellRun as wellModuleRun } from "../src/content/learn/values";
import { LOCALES } from "../src/lib/learn/model";

/**
 * The lessons' figures (ADR-033). Every figure renders in both languages with a text alternative, and the
 * numbers each one draws agree with the equations its lesson prints: a figure is never just a picture.
 */

const DECIMAL = { en: ".", es: "," } as const;
const RAD = Math.PI / 180;

/** Simpson's rule on [a, b] with n (even) intervals. */
function simpson(f: (x: number) => number, a: number, b: number, n = 2000) {
  const h = (b - a) / n;
  let s = f(a) + f(b);
  for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * f(a + i * h);
  return (s * h) / 3;
}

/** The midpoint rule, for an integrand that is finite inside [a, b] but only has a limit at b. */
function midpoint(f: (x: number) => number, a: number, b: number, n = 20000) {
  const h = (b - a) / n;
  let s = 0;
  for (let i = 0; i < n; i++) s += f(a + (i + 0.5) * h);
  return s * h;
}

describe("the figure registry", () => {
  it("lists exactly the figures it can draw", () => {
    expect(Object.keys(FIGURES).sort()).toEqual([...FIGURE_IDS].sort());
  });

  for (const locale of LOCALES) {
    it(`${locale}: draws every figure, each with a text alternative and only finite numbers`, () => {
      const numbers = {
        ...UNIT_VALUES["simple-pendulum"]!(DECIMAL[locale]).numbers,
        ...UNIT_VALUES["lorenz-attractor"]!(DECIMAL[locale]).numbers,
        ...UNIT_VALUES["taylor-polynomials"]!(DECIMAL[locale]).numbers,
        ...UNIT_VALUES["linear-systems-plane"]!(DECIMAL[locale]).numbers,
        ...UNIT_VALUES["van-der-pol"]!(DECIMAL[locale]).numbers,
        ...UNIT_VALUES["lotka-volterra"]!(DECIMAL[locale]).numbers,
        ...UNIT_VALUES.resonance!(DECIMAL[locale]).numbers,
        ...UNIT_VALUES.sir!(DECIMAL[locale]).numbers,
        ...UNIT_VALUES["linear-maps"]!(DECIMAL[locale]).numbers,
        ...UNIT_VALUES["riemann-sums"]!(DECIMAL[locale]).numbers,
        ...UNIT_VALUES["logistic-map"]!(DECIMAL[locale]).numbers,
        ...UNIT_VALUES["equilibria-and-linearization"]!(DECIMAL[locale]).numbers,
        ...UNIT_VALUES["orbits-and-keplers-laws"]!(DECIMAL[locale]).numbers,
      };
      for (const id of FIGURE_IDS) {
        const html = renderToStaticMarkup(createElement(FIGURES[id], { locale, numbers }));
        expect(html, id).toMatch(/<svg/);
        // A picture names what it shows: an aria-label on the drawing, or a screen-reader text beside it.
        expect(html, `${id}: text alternative`).toMatch(/role="img" aria-label="[^"]{20,}"|class="sr-only"/);
        expect(html, `${id}: a number that is not one`).not.toMatch(/NaN|Infinity|undefined/);
        // A paragraph holds only text: a list or a block inside one is invalid HTML, and breaks hydration.
        expect(html, `${id}: a block inside a paragraph`).not.toMatch(/<p\b[^>]*>(?:(?!<\/p>)[\s\S])*?<(?:ul|ol|div|figure|p|table)\b/);
        // The other language's decimal mark never leaks into tick labels.
        if (locale === "es") expect(html, `${id}: decimal point in Spanish`).not.toMatch(/>\s*−?\d+\.\d+\s*</);
      }
      for (const unit of COVER_UNITS) {
        const html = renderToStaticMarkup(createElement(UnitCover, { unit, locale }));
        expect(html, `${unit} cover`).toMatch(/role="img" aria-label="[^"]{20,}"[\s\S]*<figcaption/);
        expect(html, `${unit} cover`).not.toMatch(/NaN|Infinity|undefined/);
      }
    });
  }
});

describe("pendulum figures agree with the lessons' equations", () => {
  it("restoring-cycle: half a period reverses the angle, and a quarter gives the speed the energy predicts", () => {
    const [start, quarter, half, threeQuarters] = cycleSnapshots(30);
    expect(start!.theta).toBeCloseTo(30 * RAD, 9);
    expect(half!.theta).toBeCloseTo(-30 * RAD, 3);
    // ½L²ω² = gL(1 − cos θ₀) at the bottom.
    const bottom = Math.sqrt((2 * EARTH.g * (1 - Math.cos(30 * RAD))) / EARTH.L);
    expect(Math.abs(quarter!.omega)).toBeCloseTo(bottom, 2);
    expect(Math.abs(threeQuarters!.omega)).toBeCloseTo(bottom, 2);
    expect(quarter!.pull).toBeCloseTo(0, 1);
    expect(Math.sign(start!.pull)).toBe(-1);
  });

  it("tension-swing: Newton along the string gives T/mg = 3 cos θ − 2 cos θ₀ all along a simulated swing", () => {
    for (const deg of [30, 60, 120]) {
      const s = swing(deg, 1);
      for (let k = 0; k < s.t.length; k += 50) {
        expect(tensionFromState(s.theta[k]!, s.omega[k]!), `${deg}° at t = ${s.t[k]}`).toBeCloseTo(tensionRatio(s.theta[k]!, deg * RAD), 5);
      }
    }
    // The figure's labels: 2 mg at the bottom and 0.5 mg at the turning point of a 60° swing.
    expect(tensionRatio(0, 60 * RAD)).toBeCloseTo(2, 12);
    expect(tensionRatio(60 * RAD, 60 * RAD)).toBeCloseTo(0.5, 12);
  });

  it("energy-exchange: K + U stays the energy of the release, and the two trade places each quarter", () => {
    const rows = energyExchange(60);
    for (const r of rows) {
      expect(r.K + r.U).toBeCloseTo(1, 6);
      expect(r.E).toBeCloseTo(1, 6);
      expect(r.K).toBeGreaterThan(-1e-9);
    }
    const near = (phase: number) => rows.reduce((a, b) => (Math.abs(b.phase - phase) < Math.abs(a.phase - phase) ? b : a));
    expect(near(0).U).toBeCloseTo(1, 4);
    expect(near(0.25).K).toBeCloseTo(1, 2);
    expect(near(0.5).U).toBeCloseTo(1, 2);
  });

  it("speed-angle: dθ/dt from the energy equation is the simulated angular speed", () => {
    const s = swing(120, 1);
    for (let k = 0; k < s.t.length; k += 40) expect(speedAt(s.theta[k]!, 120 * RAD), `t = ${s.t[k]}`).toBeCloseTo(Math.abs(s.omega[k]!), 4);
  });

  it("quarter-integrand and elliptic-integrand: both areas give the exact period", () => {
    for (const deg of [10, 60, 120, 170]) {
      const theta0 = deg * RAD;
      const T = swingPeriod(EARTH, theta0);
      // The spike at θ₀ is integrable but not smooth: integrate in θ = θ₀ sin u, which removes it.
      const quarter = Math.sqrt(EARTH.L / (2 * EARTH.g)) * midpoint((u) => quarterIntegrand(theta0 * Math.sin(u), theta0) * theta0 * Math.cos(u), 0, Math.PI / 2);
      expect(quarter, `${deg}°: area × √(L/2g) = T/4`).toBeCloseTo(T / 4, 5);
      const m = Math.sin(theta0 / 2) ** 2;
      const K = simpson((phi) => ellipticIntegrand(phi, m), 0, Math.PI / 2);
      expect(K, `${deg}°: area = K(m)`).toBeCloseTo(ellipticK(m), 9);
      expect(4 * Math.sqrt(EARTH.L / EARTH.g) * K, `${deg}°: T = 4√(L/g) K(m)`).toBeCloseTo(T, 8);
    }
    // The flat line of a tiny swing: area π/2, which gives T₀.
    expect(simpson((phi) => ellipticIntegrand(phi, 0), 0, Math.PI / 2)).toBeCloseTo(Math.PI / 2, 12);
    // The figure's 120° curve runs from 1 to 1/√(1 − m) = 2.
    expect(ellipticIntegrand(Math.PI / 2, Math.sin(60 * RAD) ** 2)).toBeCloseTo(2, 12);
  });

  it("phase-portrait: every orbit keeps its energy, the separatrix reaches the top, and the twin's ellipses keep theirs", () => {
    const fractions = [0.12, 0.42, 0.78, 1, 1.3];
    const real = portrait(fractions);
    expect(real.map((o) => o.kind)).toEqual(["swing", "swing", "swing", "separatrix", "spin"]);
    for (const o of real) {
      const E = o.fraction * 2 * EARTH.g * EARTH.L;
      for (const line of o.lines) for (const [th, w] of line) expect(energy(EARTH, th, w), `${o.kind} at θ = ${th}`).toBeCloseTo(E, 6);
    }
    // The separatrix crosses the bottom at the speed that just reaches the top.
    const sep = real[3]!.lines.flat();
    const atBottom = sep.reduce((a, b) => (Math.abs(b[0]) < Math.abs(a[0]) ? b : a));
    expect(Math.abs(atBottom[1])).toBeCloseTo(separatrixSpeed(), 2);
    for (const o of linearPortrait(fractions)) {
      const E = o.fraction * 2 * EARTH.g * EARTH.L;
      for (const [th, w] of o.points) expect(0.5 * EARTH.L ** 2 * w * w + 0.5 * EARTH.g * EARTH.L * th * th).toBeCloseTo(E, 9);
    }
  });
});

describe("Lorenz figures agree with the lessons' equations", () => {
  const { sigma, beta } = CLASSIC;
  const lorenzNumbers = UNIT_VALUES["lorenz-attractor"]!(".").numbers;

  it("mirror-symmetry: the velocity at (−x, −y, z) is the mirrored velocity, and the mirrored stretch is itself a trajectory", () => {
    const f = lorenzDerivative({ ...CLASSIC });
    const out = new Float64Array(6);
    const { points, from, to } = positiveStretch();
    expect(points.every((q) => q[0] > 0)).toBe(true);
    for (const q of points.filter((_, k) => k % 20 === 0)) {
      const m = mirror(q);
      f(0, new Float64Array([...q, ...m]), out);
      expect(out[3]).toBeCloseTo(-out[0]!, 9);
      expect(out[4]).toBeCloseTo(-out[1]!, 9);
      expect(out[5]).toBeCloseTo(out[2]!, 9);
    }
    // Integrated from the mirrored first state, the model retraces the mirrored stretch.
    const run = orbit(mirror(points[0]!), to - from, CLASSIC, { every: 5 });
    run.a.forEach((q, k) => {
      const m = mirror(points[k]!);
      for (let i = 0; i < 3; i++) expect(q[i]).toBeCloseTo(m[i]!, 6);
    });
  });

  it("stretch-fold: the divergence is −(σ + 1 + β) everywhere, and the ball is drawn out far beyond its size", () => {
    for (const [x, y, z] of [[0, 0, 0], [8.5, 8.5, 27], [-3, 7, 40], [12, -5, 2]] as const) {
      const J = lorenzJacobian({ ...CLASSIC }, x, y, z);
      expect(J[0]! + J[4]! + J[8]!).toBeCloseTo(-(sigma + 1 + beta), 12);
    }
    const { centre, frames } = cloud([0, 0.5, 2, 3]);
    for (const q of frames[0]!) expect(Math.hypot(q[0] - centre[0], q[1] - centre[1], q[2] - centre[2])).toBeLessThanOrEqual(1 + 1e-12);
    expect(spread(frames[1]!).longest).toBeGreaterThan(10 * spread(frames[0]!).longest);
    // Part of the cloud on each wing at t = 2.
    expect(frames[2]!.some((q) => q[0] > 2) && frames[2]!.some((q) => q[0] < -2)).toBe(true);
    // The caption's volume after 3 s: e^{−3(σ + 1 + β)} ≈ 10⁻¹⁸.
    expect(Math.round((-3 * (sigma + 1 + beta)) / Math.LN10)).toBe(-18);
  });

  it("projection-crossing: the two passes share x and z but not y", () => {
    const { first, second, times } = projectedCrossing();
    expect(first[0]).toBeCloseTo(second[0], 9);
    expect(first[2]).toBeCloseTo(second[2], 9);
    expect(Math.abs(first[1] - second[1])).toBeGreaterThan(5);
    expect(times[1] - times[0]).toBeGreaterThan(1);
  });

  it("equilibria-branches: O is stable below ρ = 1, C± exist above it at x = √(β(ρ − 1)) and are stable below ρ_H", () => {
    expect(RHO_H).toBeCloseTo((sigma * (sigma + beta + 3)) / (sigma - beta - 1), 12);
    const rows = branches([0.5, 0.99, 1.01, 10, RHO_H - 0.05, RHO_H + 0.05, 28]);
    expect(rows.map((r) => r.origin.stable)).toEqual([true, true, false, false, false, false, false]);
    expect(rows.map((r) => r.c?.stable ?? null)).toEqual([null, null, true, true, true, false, false]);
    for (const r of rows.filter((r) => r.c)) expect(r.c!.x).toBeCloseTo(Math.sqrt(beta * (r.rho - 1)), 9);
  });

  it("origin-eigenvalues: −β and the roots of λ² + (σ + 1)λ + σ(1 − ρ), one of them zero at ρ = 1", () => {
    for (const rho of [0, 0.5, 1, 2, 3]) {
      const root = Math.sqrt((sigma + 1) ** 2 + 4 * sigma * (rho - 1));
      expect(originEigenvalues(rho)).toEqual([
        expect.closeTo((-(sigma + 1) + root) / 2, 9),
        expect.closeTo(-beta, 9),
        expect.closeTo((-(sigma + 1) - root) / 2, 9),
      ]);
    }
    expect(originEigenvalues(1)[0]).toBeCloseTo(0, 9);
  });

  it("hopf-crossing and routh-hurwitz: the pair crosses the imaginary axis at ρ_H, at ω² = a₁, where a₁a₂ = a₀", () => {
    const [pair, , third] = cEigenvalues(RHO_H);
    expect(pair!.re).toBeCloseTo(0, 6);
    expect(pair!.im ** 2).toBeCloseTo(cubic(RHO_H).a1, 5);
    expect(third!.im).toBe(0);
    const { a0, a1, a2 } = cubic(RHO_H);
    expect(a1 * a2).toBeCloseTo(a0, 9);
    expect(cubic(10).a1 * cubic(10).a2).toBeGreaterThan(cubic(10).a0);
    expect(cubic(28).a1 * cubic(28).a2).toBeLessThan(cubic(28).a0);
    expect(cEigenvalues(10)[0]!.re).toBeLessThan(0);
    expect(cEigenvalues(28)[0]!.re).toBeGreaterThan(0);
    // Just above ρ = 1 the roots are real; by ρ = 1.4 two of them have met and become a complex pair.
    expect(cEigenvalues(1.2).every((z) => z.im === 0)).toBe(true);
    expect(Math.abs(cEigenvalues(1.4)[0]!.im)).toBeGreaterThan(0);
    // Vieta: the product of the roots is −a₀.
    for (const rho of [2, 10, 28]) {
      const [p, q, r] = cEigenvalues(rho);
      const re = p!.re * q!.re - p!.im * q!.im;
      expect(re * r!.re).toBeCloseTo(-cubic(rho).a0, 6);
    }
  });

  it("eigen-behaviors: each drawing's matrix has the eigenvalues its title names, and its trajectories do what the text says", () => {
    const eig = (a: readonly number[]) => {
      const tr = a[0]! + a[3]!;
      const det = a[0]! * a[3]! - a[1]! * a[2]!;
      const disc = tr * tr - 4 * det;
      return disc >= 0 ? { real: true, values: [(tr + Math.sqrt(disc)) / 2, (tr - Math.sqrt(disc)) / 2] } : { real: false, values: [tr / 2] };
    };
    const [node, saddle, spiralIn, spiralOut] = LINEAR_CASES.map((c) => eig(c.a));
    expect(node!.real && node!.values.every((v) => v < 0)).toBe(true);
    expect(saddle!.real && saddle!.values[0]! > 0 && saddle!.values[1]! < 0).toBe(true);
    expect(!spiralIn!.real && spiralIn!.values[0]! < 0).toBe(true);
    expect(!spiralOut!.real && spiralOut!.values[0]! > 0).toBe(true);
    // RK4 against the exact solution of the diagonal case, e^{λt} u₀.
    const run = linear2([-0.8, 0, 0, -2.2], [1, 1], 2);
    expect(run.at(-1)![0]).toBeCloseTo(Math.exp(-1.6), 8);
    expect(run.at(-1)![1]).toBeCloseTo(Math.exp(-4.4), 8);
    const size = (u: readonly number[]) => Math.hypot(u[0]!, u[1]!);
    expect(size(linear2([-0.35, -2.2, 2.2, -0.35], [1, 0], 5).at(-1)!)).toBeCloseTo(Math.exp(-0.35 * 5), 6);
    expect(size(linear2([0.28, -2.2, 2.2, 0.28], [0.1, 0], 5).at(-1)!)).toBeCloseTo(0.1 * Math.exp(0.28 * 5), 6);
  });

  it("transient: at ρ = 20 the start wanders between the wings, then settles on a wing center", () => {
    const { t, x, last, c } = transient(20);
    expect(c).toBeCloseTo(Math.sqrt(beta * 19), 12);
    let switches = 0;
    for (let k = 1; k < x.length; k++) if (Math.sign(x[k]!) !== Math.sign(x[k - 1]!)) switches++;
    expect(switches).toBeGreaterThan(5);
    const after = x.filter((_, k) => t[k]! > last);
    expect(after.every((v) => Math.sign(v) === Math.sign(after[0]!))).toBe(true);
    expect(Math.abs(Math.abs(x.at(-1)!) - c)).toBeLessThan(0.5);
  });

  it("log-separation and log-horizon: the drawn line is the laboratory's fit, and t* is 9 ln 10/λ for δ₀ = 10⁻⁹", () => {
    const fit = separationFit();
    expect(fit.slope).toBeCloseTo(lorenzNumbers.rate!, 10);
    expect(fit.ln[0]).toBeCloseTo(Math.log(1e-9), 6);
    expect(-fit.ln[0]! / lorenzNumbers.rate!).toBeCloseTo((9 * Math.LN10) / lorenzNumbers.rate!, 6);
    expect(lorenzNumbers.horizon6).toBeCloseTo((6 * Math.LN10) / fit.slope, 10);
  });
});

describe("Taylor figures agree with the lessons' equations", () => {
  const { text } = UNIT_VALUES["taylor-polynomials"]!(".");
  const factorial = (k: number): number => (k <= 1 ? 1 : k * factorial(k - 1));

  it("tangent-zoom: the gap at the edge is w − sin w, and each fourfold zoom shrinks it, against the window, more than tenfold", () => {
    const views = tangentZoom();
    for (const v of views) expect(v.gap).toBeCloseTo(v.w - Math.sin(v.w), 14);
    for (let i = 1; i < views.length; i++) {
      expect(views[i - 1]!.w / views[i]!.w).toBe(4);
      const shrink = views[i - 1]!.relative / views[i]!.relative;
      // The gap goes as w³/6, so the gap per window width as w²: the factor tends to 16 from below.
      expect(shrink).toBeGreaterThan(10);
      expect(shrink).toBeLessThan(16);
    }
  });

  it("derivative-matching: Tₙ of eˣ about 0 has the value and the first n derivatives of eˣ there, and not the next", () => {
    for (const n of MATCH.orders) {
      const c = taylorCoefficients(MATCH.fn, MATCH.a, n + 1);
      // p^(k)(0) = k! c_k, and every derivative of eˣ at 0 is 1.
      for (let k = 0; k <= n; k++) expect(factorial(k) * c[k]!).toBeCloseTo(1, 14);
      const t = polynomial(MATCH.fn, MATCH.a, n);
      // Tₙ stops at degree n: its (n + 1)-th finite difference vanishes, while eˣ's does not.
      const h = 0.25;
      const diff = (f: (x: number) => number) => Array.from({ length: n + 2 }, (_, j) => (j % 2 ? -1 : 1) * f((n + 1 - j) * h) * (factorial(n + 1) / (factorial(j) * factorial(n + 1 - j)))).reduce((a, b) => a + b, 0);
      expect(Math.abs(diff(t))).toBeLessThan(1e-12);
      expect(diff(Math.exp)).toBeGreaterThan(1e-3);
    }
  });

  it("factorial-diagonal: at x = a, the j-th derivative of (x − a)ᵏ is k! when j = k and 0 otherwise", () => {
    for (let k = 0; k <= 6; k++)
      for (let j = 0; j <= 6; j++) {
        const { coefficient, power } = powerDerivative(k, j);
        if (j <= k) expect(coefficient).toBe(factorial(k) / factorial(k - j));
        expect(power === 0 ? coefficient : 0, `k = ${k}, j = ${j}`).toBe(j === k ? factorial(k) : 0);
      }
  });

  it("digits-per-term: the errors of sin x's polynomials at 0.5, and each new term adds more digits than the last", () => {
    const d = digitsPerTerm();
    expect(d.errors[0]).toBeCloseTo(0.5 - Math.sin(0.5), 15);
    expect(d.errors[1]).toBeCloseTo(Math.abs(Math.sin(0.5) - (0.5 - 0.5 ** 3 / 6)), 15);
    // Past the first terms the error is the first term left out, to within a few percent.
    d.orders.forEach((n, i) => expect(d.errors[i]! / (0.5 ** (n + 2) / factorial(n + 2))).toBeCloseTo(1, 1));
    for (let i = 1; i < d.gains.length; i++) expect(d.gains[i]).toBeGreaterThan(d.gains[i - 1]!);
  });

  it("remainder-xi: R₂(1) for eˣ is the integral of eᵗ(1 − t)²/2!, and its weighted mean is e^ξ with ξ between a and x", () => {
    const r = remainderXi();
    expect(r.remainder).toBeCloseTo(Math.E - 2.5, 14);
    expect(simpson((t) => Math.exp(t) * r.weight(t), 0, 1)).toBeCloseTo(r.remainder, 12);
    expect(simpson(r.weight, 0, 1)).toBeCloseTo(r.weightArea, 12);
    expect(r.weightArea).toBeCloseTo(1 / 6, 15);
    expect(Math.exp(r.xi)).toBeCloseTo(r.mean, 14);
    // The weight is heaviest near a, so ξ sits in the half of the interval next to it.
    expect(r.xi).toBeGreaterThan(0);
    expect(r.xi).toBeLessThan(0.5);
  });

  it("lagrange-band: the error of eˣ's T₂ never leaves ±M|x|³/3!, with M = 1 left of 0 and M = eˣ right of it", () => {
    for (const q of lagrangeBand()) {
      expect(q.error).toBeCloseTo(Math.exp(q.x) - (1 + q.x + q.x ** 2 / 2), 14);
      expect(q.bound).toBeCloseTo(((q.x < 0 ? 1 : Math.exp(q.x)) * Math.abs(q.x) ** 3) / 6, 14);
      expect(Math.abs(q.error)).toBeLessThanOrEqual(q.bound);
    }
  });

  it("bound-vs-error: read as T₄ the bound sits just above the error; read as T₃ it is ten times higher at x = 0.5", () => {
    for (const q of boundVsError(0.04, 1.6)) {
      expect(q.asT3).toBeCloseTo(q.x ** 4 / 24, 15);
      expect(q.asT4).toBeCloseTo(q.x ** 5 / 120, 15);
      expect(q.error).toBeLessThanOrEqual(q.asT4);
      expect(q.error / q.asT4).toBeGreaterThan(0.93);
      expect(q.asT4).toBeLessThan(q.asT3);
    }
    const at = boundVsError(0.5, 0.5, 1)[0]!;
    expect(at.asT3 / at.asT4).toBeCloseTo(10, 12);
    expect(formatScientific(at.error, 2, ".")).toBe(text.sinT3Error);
  });

  it("ln-bound-steps: the bound is (1/2)ⁿ⁺¹/(n + 1), the first order under the target is the lesson's, and the error stays below the bound", () => {
    const { rows, needed } = lnSteps(LN_TARGET);
    for (const r of rows) {
      expect(r.bound).toBeCloseTo(0.5 ** (r.n + 1) / (r.n + 1), 15);
      expect(r.error).toBeLessThanOrEqual(r.bound);
    }
    expect(String(needed)).toBe(text.nNeeded);
    expect(rows[needed]!.bound).toBeLessThanOrEqual(LN_TARGET);
    expect(rows[needed - 1]!.bound).toBeGreaterThan(LN_TARGET);
    expect(formatScientific(rows[needed]!.error, 1, ".")).toBe(text.errorAt);
  });

  it("term-ratio: the k-th term is |x|ᵏ/k, consecutive terms keep a ratio that tends to |x|, and at 1.1 they turn and grow", () => {
    for (const x of [0.7, 0.95, 1.1]) {
      const sizes = termSizes(x);
      sizes.forEach((t) => expect(t.size / (x ** t.k / t.k)).toBeCloseTo(1, 12));
      expect(sizes[39]!.size / sizes[38]!.size).toBeCloseTo((x * 39) / 40, 12);
    }
    const out = termSizes(1.1);
    const smallest = out.reduce((a, t) => (t.size < a.size ? t : a));
    // |x|ᵏ/k is smallest near k = 1/ln|x|.
    expect(Math.abs(smallest.k - 1 / Math.log(1.1))).toBeLessThan(1);
    expect(out.at(-1)!.size).toBeGreaterThan(3 * smallest.size);
  });

  it("interval-ends: at x = 1 the sums close in on ln 2, twenty giving the lesson's number; at x = −1 they are minus the harmonic sums", () => {
    const right = partialSums(1);
    right.forEach((r) => expect(Math.abs(r.sum - Math.LN2)).toBeLessThanOrEqual(1 / (r.n + 1)));
    expect(formatFixed(right[19]!.sum, 6, ".")).toBe(text.lnAtOne20);
    let harmonic = 0;
    for (const r of partialSums(-1)) {
      harmonic += 1 / r.n;
      expect(r.sum).toBeCloseTo(-harmonic, 12);
    }
  });

  it("complex-disk and nearest-singularity: each radius is the distance to the nearest singularity, and the coefficients agree", () => {
    const { poles, radius } = atanPoles();
    expect(poles.map((s) => Math.hypot(s.re, s.im))).toEqual([1, 1]);
    expect(radius).toBe(1);
    const a = 0.5;
    const expected = { ln1p: 1 + a, geometric: 1 - a, atan: Math.sqrt(1 + a * a) };
    for (const { fn, radius: r, singularities } of nearestSingularities(a)) {
      expect(r).toBeCloseTo(expected[fn], 15);
      expect(Math.min(...singularities.map((s) => Math.hypot(s.re - a, s.im)))).toBeCloseTo(r, 15);
      // Cauchy–Hadamard: 1/R is the limit superior of |c_k|^(1/k).
      const c = taylorCoefficients(fn, a, 400);
      let root = 0;
      for (let k = 380; k <= 400; k++) root = Math.max(root, Math.abs(c[k]!) ** (1 / k));
      expect(1 / root / r).toBeGreaterThan(0.97);
      expect(1 / root / r).toBeLessThan(1.03);
    }
  });

  it("pessimistic-bound: at x = −0.6 the bound is 1.5ⁿ⁺¹/(n + 1) and grows, while the true error shrinks at every order", () => {
    const rows = pessimistic();
    rows.forEach((r) => expect(r.bound / (1.5 ** (r.n + 1) / (r.n + 1))).toBeCloseTo(1, 12));
    // 1.5ⁿ⁺¹/(n + 1) is flat from n = 1 to 2 and grows from then on.
    expect(rows[2]!.bound).toBeCloseTo(rows[1]!.bound, 14);
    for (let n = 3; n < rows.length; n++) expect(rows[n]!.bound).toBeGreaterThan(rows[n - 1]!.bound);
    for (let n = 1; n < rows.length; n++) expect(rows[n]!.error).toBeLessThan(rows[n - 1]!.error);
    expect(formatFixed(rows[20]!.bound, 0, ".")).toBe(text.farBound);
    expect(formatScientific(rows[20]!.error, 1, ".")).toBe(text.farError);
  });

  it("flat-function: g is 0 at 0 with flat derivatives, and near 0 it falls below x², x⁶ and x¹⁰", () => {
    expect(flat(0)).toBe(0);
    // Difference quotients of every low order vanish at 0: g(h)/hᵐ → 0.
    for (const m of [1, 2, 5, 10, 20]) expect(flat(0.05) / 0.05 ** m).toBeLessThan(1e-100);
    for (const m of [2, 6, 10]) expect(flat(0.15)).toBeLessThan(0.15 ** m);
    expect(flat(-1.3)).toBeCloseTo(flat(1.3), 15);
  });

  it("cover: sin x's polynomials about 0 have only odd powers, with coefficients (−1)ᵏ/(2k + 1)!", () => {
    const c = taylorCoefficients("sin", 0, 15);
    for (let k = 0; k <= 15; k++) expect(c[k]).toBeCloseTo(k % 2 ? (-1) ** ((k - 1) / 2) / factorial(k) : 0, 15);
  });
});

describe("linear-systems figures agree with the lessons' equations", () => {
  const { text } = UNIT_VALUES["linear-systems-plane"]!(".");
  const presets = linearPlane.presets;

  it("the figures' matrices are the laboratory's presets", () => {
    expect(presets["spiral"]!.params).toMatchObject(SPRING);
    expect(presets["saddle"]!.params).toMatchObject(SADDLE);
    expect(presets["node"]!.params).toMatchObject(NODE);
  });

  it("time-to-plane: the numbered instants are the start, x = 0, y = 0 and x = 0 again, a half period of 2π/β apart", () => {
    const [m0, m1, m2, m3] = springInstants();
    expect(m0!.u).toEqual([2, 0]);
    expect(Math.abs(m1!.u[0])).toBeLessThan(1e-12);
    expect(Math.abs(m2!.u[1])).toBeLessThan(1e-12);
    expect(Math.abs(m3!.u[0])).toBeLessThan(1e-12);
    const beta = Math.sqrt(4 * det(SPRING) - trace(SPRING) ** 2) / 2;
    // Successive zeros of x(t) = Re(c e^{(α + iβ)t}) are π/β apart.
    expect(m3!.t - m1!.t).toBeCloseTo(Math.PI / beta, 10);
    expect(m1!.t).toBeLessThan(m2!.t);
    expect(m2!.t).toBeLessThan(m3!.t);
  });

  it("fast-slow: the start (2.4, 0) is 1.6 v₁ + 0.8 v₂, and the two terms add up to the exact x(t)", () => {
    const split = nodeSplit();
    expect(split.c1).toBeCloseTo(1.6, 14);
    expect(split.c2).toBeCloseTo(0.8, 14);
    expect(text.nodeC1).toBe("1.6");
    expect(text.nodeC2).toBe("0.8");
    for (const t of [0, 0.3, 1, 2.5]) expect(split.slow(t) + split.fast(t)).toBeCloseTo(at(NODE, [2.4, 0], t)[0], 12);
    expect(text.nodeX1).toBe(formatFixed(split.slow(1) + split.fast(1), 3, "."));
  });

  it("saddle-portrait and fast-slow: the drawn eigen-lines are A's eigenvectors, with the lessons' eigenvalues", () => {
    const check = (A: typeof SADDLE, lambdas: number[], dirs: [number, number][]) => {
      const pairs = eigenpairs(A);
      expect(pairs.map((e) => e.lambda)).toEqual(lambdas.map((l) => expect.closeTo(l, 12)));
      pairs.forEach((e, i) => {
        const [x, y] = e.v;
        expect(A.a * x + A.b * y).toBeCloseTo(e.lambda * x, 12);
        expect(A.c * x + A.d * y).toBeCloseTo(e.lambda * y, 12);
        // Parallel to the lesson's eigenvector.
        expect(x * dirs[i]![1] - y * dirs[i]![0]).toBeCloseTo(0, 12);
      });
    };
    check(SADDLE, [3, -1], [[1, 2], [1, -2]]);
    check(NODE, [-1, -4], [[1, 1], [1, -2]]);
  });

  it("two-phase: the drawn phases are PK_MATRIX's eigenvalues, their half-lives are the lesson's, and B(0) = 1", () => {
    const ph = pkPhases();
    expect(ph.fast + ph.slow).toBeCloseTo(trace(PK_MATRIX), 14);
    expect(ph.fast * ph.slow).toBeCloseTo(det(PK_MATRIX), 14);
    expect(ph.cFast + ph.cSlow).toBeCloseTo(1, 14);
    for (const t of [0, 1, 6, 24]) expect(ph.cFast * Math.exp(ph.fast * t) + ph.cSlow * Math.exp(ph.slow * t)).toBeCloseTo(ph.blood(t), 12);
    expect(text.pkHalfFast).toBe(`${formatFixed(Math.LN2 / -ph.fast, 2, ".")}\u00a0h`);
    expect(text.pkHalfSlow).toBe(`${formatFixed(Math.LN2 / -ph.slow, 1, ".")}\u00a0h`);
  });

  it("spiral-center: one turn of A = (α, 2; −2, α) multiplies the distance to the origin by e^(απ), as the caption says", () => {
    for (const [alpha, factor] of [[-0.25, 0.46], [0, 1], [0.25, 2.2]] as const) {
      const A = { a: alpha, b: 2, c: -2, d: alpha };
      const u = at(A, [1, 0], Math.PI);
      expect(u[1]).toBeCloseTo(0, 12);
      expect(u[0]).toBeCloseTo(Math.exp(alpha * Math.PI), 12);
      expect(u[0]).toBeCloseTo(factor, 1);
    }
  });
});

describe("Van der Pol figures agree with the lessons' equations", () => {
  const fixture = JSON.parse(readFileSync(new URL("../../../science/fixtures/van-der-pol-cycle.json", import.meta.url), "utf8")) as {
    cases: { mu: number; period: number; amplitude: number }[];
  };
  const reference = new Map(fixture.cases.map((c) => [c.mu, c]));
  const { numbers } = UNIT_VALUES["van-der-pol"]!(".");

  it("the drawn cycles and the period curve are SciPy's, to within 10⁻⁶", () => {
    for (const mu of [0.25, 1, 5]) {
      const s = settledCycle(mu);
      const c = reference.get(mu)!;
      expect(Math.abs(s.period - c.period) / c.period, `period, μ = ${mu}`).toBeLessThan(1e-6);
      expect(Math.abs(s.amplitude - c.amplitude) / c.amplitude, `amplitude, μ = ${mu}`).toBeLessThan(1e-6);
      // The drawn turn is closed and reaches the measured amplitude.
      expect(s.points[0]).toEqual(s.points[s.points.length - 1]);
      expect(Math.max(...s.points.map((u) => u[0]))).toBeCloseTo(s.amplitude, 3);
    }
    const curve = periodCurve();
    expect(curve[0]!.period).toBeCloseTo(2 * Math.PI, 8);
    let checked = 0;
    for (const p of curve) {
      const c = reference.get(p.mu);
      if (!c) continue;
      expect(Math.abs(p.period - c.period) / c.period, `μ = ${p.mu}`).toBeLessThan(1e-6);
      checked++;
    }
    expect(checked).toBe(8);
    for (let i = 1; i < curve.length; i++) expect(curve[i]!.period).toBeGreaterThan(curve[i - 1]!.period);
  });

  it("energy-bands: along a run, the energy changes at the rate μ(1 − x²)y²", () => {
    const run = vdpFigureRun(1, [0.5, 1], 10, 0.001, 1);
    const h = 0.001;
    const E = (k: number) => (run.points[k]!.u[0] ** 2 + run.points[k]!.u[1] ** 2) / 2;
    for (const k of [500, 2500, 7000]) expect((E(k + 1) - E(k - 1)) / (2 * h)).toBeCloseTo(vdpEnergyRate(1, run.points[k]!.u), 4);
  });

  it("energy-per-turn: the curve πr²(1 − r²/4) is the averaged integral, zero at r = 2", () => {
    for (const r of [0.5, 1.4, 2, 3]) {
      const avg = simpson((t) => (1 - r * r * Math.cos(t) ** 2) * r * r * Math.sin(t) ** 2, 0, 2 * Math.PI);
      expect(gainPerTurn(r)).toBeCloseTo(avg, 10);
    }
    expect(gainPerTurn(2)).toBeCloseTo(0, 14);
    expect(gainPerTurn(1.9)).toBeGreaterThan(0);
    expect(gainPerTurn(2.1)).toBeLessThan(0);
  });

  it("lienard-plane: knees at (±1, ∓2/3), jumps that land at x = ∓2, and a μ = 5 cycle that stays close to the cubic", () => {
    const d = (x: number) => (vdpCubic(x + 1e-6) - vdpCubic(x - 1e-6)) / 2e-6;
    expect(d(1)).toBeCloseTo(0, 8);
    expect(d(-1)).toBeCloseTo(0, 8);
    const { slow, jumps } = limitCycle();
    for (const [from, to] of jumps) {
      expect(Math.abs(from[0])).toBe(1);
      expect(to[1]).toBeCloseTo(from[1], 14);
      expect(to[0]).toBe(-2 * from[0]);
    }
    for (const branch of slow) for (const [x, w] of branch) expect(w).toBeCloseTo(vdpCubic(x), 14);
    // w = y/μ + F(x): on the simulated cycle w never strays far beyond the knees' ±2/3.
    const ws = settledCycle(5).points.map((u) => lienard(5, u)[1]);
    expect(Math.max(...ws)).toBeLessThan(1);
    expect(Math.min(...ws)).toBeGreaterThan(-1);
  });

  it("period-growth: one slow branch takes μ(3/2 − ln 2), so the large-μ line is (3 − 2 ln 2)μ, below every measured dot", () => {
    expect(simpson((x) => (x * x - 1) / x, 1, 2)).toBeCloseTo(1.5 - Math.LN2, 12);
    expect(numbers.branchTime!).toBeCloseTo(4 * simpson((x) => (x * x - 1) / x, 1, 2), 10);
    for (const p of periodCurve().filter((q) => q.mu > 0)) expect(p.period).toBeGreaterThan((3 - 2 * Math.LN2) * p.mu);
  });
});

describe("predator–prey figures agree with the lessons' equations", () => {
  const fixture = JSON.parse(readFileSync(new URL("../../../science/fixtures/lotka-volterra-cycle.json", import.meta.url), "utf8")) as {
    cases: { params: { fishing: number }; start: [number, number]; period: number; meanY: number; xMin: number }[];
  };
  const unfished = fixture.cases.filter((c) => c.params.fishing === 0 && c.start[1] === 2);

  it("period-size: the dots are SciPy's periods, to within 10⁻⁶, and grow with the orbit from 2π", () => {
    const dots = periodBySize(unfished.map((c) => c.start[0]));
    unfished.forEach((c, i) => expect(Math.abs(dots[i]!.period - c.period) / c.period, `x₀ = ${c.start[0]}`).toBeLessThan(1e-6));
    expect(dots[0]!.period / (2 * Math.PI) - 1).toBeLessThan(3e-4);
    for (let i = 1; i < dots.length; i++) expect(dots[i]!.period).toBeGreaterThan(dots[i - 1]!.period);
  });

  it("v-levels and the cover: each drawn loop is closed and lies on one level of V", () => {
    for (const x0 of [4.8, 5, 7, 10, 14]) {
      const { points } = closedOrbit([x0, 2]);
      const v0 = exampleV(x0, 2);
      for (const [x, y] of points) expect(Math.abs(exampleV(x, y) - v0)).toBeLessThan(1e-9);
      expect(Math.hypot(points.at(-2)![0] - x0, points.at(-2)![1] - 2)).toBeLessThan(0.05);
    }
    // The orbit through (10, 2) reaches down to SciPy's least number of prey.
    const ref = unfished.find((c) => c.start[0] === 10)!;
    expect(Math.min(...closedOrbit([10, 2]).points.map((u) => u[0]))).toBeCloseTo(ref.xMin, 2);
  });

  it("mean-orbit: over the drawn period the predators average α/β = 2, below the middle of their swing", () => {
    const { run, period } = closedOrbit([10, 2]);
    const ys = run.points.filter((q) => q.t <= period).map((q) => q.u[1]);
    // The trapezoid rule over the frames, against the exact average.
    const h = run.config.dt * run.config.substeps;
    const integral = ys.slice(1).reduce((s, y, i) => s + ((y + ys[i]!) * h) / 2, 0);
    expect(integral / ((ys.length - 1) * h)).toBeCloseTo(2, 3);
    expect((Math.min(...ys) + Math.max(...ys)) / 2).toBeGreaterThan(2.5);
  });

  it("limited-map: the equilibrium's (τ, Δ), from the model's own Jacobian, lies on Δ = 1 + τ and crosses Δ = τ²/4 near K = 2(√2 + 1)", () => {
    for (const K of [4.5, 10, 40]) {
      const p = { ...lotkaVolterra.defaults, growth: "logistic" as const, capacity: K };
      const co = lvEquilibria(p).find((e) => e.role === "coexistence")!;
      const [a, b, c, d] = lvJacobian(p, co.x, co.y);
      // The figure draws the point (−4/K, 1 − 4/K).
      expect(a + d).toBeCloseTo(-4 / K, 12);
      expect(a * d - b * c).toBeCloseTo(1 - 4 / K, 12);
      expect(co.classification.kind).toBe(K < 4.8 ? "stable-node" : "stable-focus");
    }
    const K = 2 * (Math.SQRT2 + 1);
    expect((4 / K) ** 2 / 4).toBeCloseTo(1 - 4 / K, 12);
  });
});

describe("resonance figures agree with the lessons' equations", () => {
  const { text: v } = UNIT_VALUES.resonance!(".");

  it("drive-sum: the motion is the steady swing plus the transient, which shrinks by e every 2/γ = 5 s", () => {
    const m = motion({}, 30);
    for (const q of m.points) expect(q.x).toBeCloseTo(q.steady + q.transient, 12);
    // The transient's largest size over one free period around t and around t + 5 s.
    const size = (t: number) => Math.max(...m.points.filter((q) => Math.abs(q.t - t) < 1.6).map((q) => Math.abs(q.transient)));
    expect(size(15) / size(10)).toBeCloseTo(Math.exp(-1), 1);
    expect(m.steady!.amplitude.toFixed(3)).toBe(v.exAmp);
  });

  it("three-regimes and q-family: the curves are the derived A(ω) and φ(ω); each relative curve reaches Q at ω₀", () => {
    for (const w of [0.5, 1.5, 2, 3])
      expect(curve({}, w).amplitude).toBeCloseTo(1 / Math.hypot(4 - w * w, 0.4 * w), 14);
    expect((curve({}, 2).phase * 180) / Math.PI).toBeCloseTo(90, 12);
    for (const q of [1, 2, 5, 10]) expect(curve({ omega0: 1, gamma: 1 / q, force: 1 }, 1).amplitude).toBeCloseTo(q, 12);
    expect(drivenResponse({ omega0: 2, gamma: 0.4, force: 1, omega: 1.5 })!.amplitude).toBe(curve({}, 1.5).amplitude);
  });

  it("beats-envelope: the envelope's swells and pinches are the lesson's numbers", () => {
    const m = motion({ gamma: 0.05, omega: 1.8 }, 80, [0, 0], 0.01);
    const env = peaks(peaks(m.points.map((q) => ({ t: q.t, v: q.x }))).map(([t, x]) => ({ t, v: x })));
    expect(env[0]![1].toFixed(2)).toBe(v.beatsMax1);
    expect(env[1]![1].toFixed(2)).toBe(v.beatsMax2);
    // The swells are one beat period apart, a damped-frequency difference away from 2π/0.2.
    expect(env[1]![0] - env[0]![0]).toBeCloseTo(Number(v.beatPeriod), 0);
  });

  it("linear-growth: undamped and in tune, x = (t/4) sin 2t, so its maxima touch the line F t/(2ω₀) = t/4", () => {
    const m = motion({ gamma: 0, omega: 2 }, 30);
    for (const q of m.points) expect(q.x).toBeCloseTo((q.t / 4) * Math.sin(2 * q.t), 9);
    // Each maximum is just below the line, and closer to it the later it comes.
    for (const [t, x] of peaks(m.points.map((q) => ({ t: q.t, v: q.x })))) {
      expect(x).toBeLessThanOrEqual(t / 4 + 1e-6);
      if (t > 5) expect(t / 4 - x).toBeLessThan(0.01);
    }
  });

  it("quiz-lags: A is nearly in step, B a quarter period behind, C nearly opposite and the smallest", () => {
    const [a, b, c] = QUIZ_DRIVES.map((w) => curve({ gamma: 0.8 }, w));
    expect((a!.phase * 180) / Math.PI).toBeLessThan(15);
    expect((b!.phase * 180) / Math.PI).toBeCloseTo(90, 12);
    expect((c!.phase * 180) / Math.PI).toBeGreaterThan(155);
    expect(b!.amplitude).toBeGreaterThan(a!.amplitude);
    expect(a!.amplitude).toBeGreaterThan(c!.amplitude);
  });
});

describe("epidemic figures agree with the lessons' equations", () => {
  const { numbers: n } = UNIT_VALUES.sir!(".");
  const at = (r: ReturnType<typeof sirRun>, t: number) => r.points.find((q) => Math.abs(q.t - t) < 1e-9)!.u[1];
  const label = (id: string, locale: "en" | "es") => {
    const html = renderToStaticMarkup(createElement(FIGURES[id as keyof typeof FIGURES]!, { locale, numbers: UNIT_VALUES.sir!(DECIMAL[locale]).numbers }));
    return /aria-label="([^"]*)"/.exec(html)![1]!;
  };

  it("sir-plane: the field points up to the right of s = 0.4 and down to its left; the run peaks there and ends at the root", () => {
    for (const i of [0.05, 0.2, 0.4]) {
      expect(fieldAt(0.45, i)[1]).toBeGreaterThan(0);
      expect(fieldAt(0.35, i)[1]).toBeLessThan(0);
      expect(fieldAt(0.35, i)[0]).toBeLessThan(0);
    }
    const run = sirRun(START, 160);
    expect(run.outbreak.peakI).toBeCloseTo(n.outbreakPeak!, 10);
    expect(run.points.at(-1)!.u[0]).toBeCloseTo(run.sEnd, 6);
    expect(run.sEnd).toBeCloseTo(n.outbreakSEnd!, 14);
    expect(label("sir-plane", "en")).toContain("a peak of 23.4% on the dashed line");
    expect(label("sir-plane", "es")).toContain("un pico de 23,4\u00a0% sobre la recta discontinua");
  });

  it("early-growth: the run follows i₀e^{λt} within 5% for ten days, then falls below it", () => {
    const run = sirRun(START, 30);
    const lambda = 0.5 * 0.999 - 0.2;
    for (const t of [2, 5, 8, 10]) expect(Math.abs(at(run, t) / (0.001 * Math.exp(lambda * t)) - 1)).toBeLessThan(0.05);
    expect(at(run, 16) / (0.001 * Math.exp(lambda * 16))).toBeLessThan(0.8);
    expect(label("early-growth", "en")).toContain("doubles every 2.3 days");
  });

  it("h-levels: H is constant along every run; each peaks at s = 1/R₀ and the higher it peaks, the farther left it ends", () => {
    const runs = LEVEL_STARTS.map((u) => sirRun(u, 320));
    for (const r of runs) {
      const h0 = exampleH(r.points[0]!.u[0], r.points[0]!.u[1]);
      for (const q of r.points.filter((_, k) => k % 40 === 0)) expect(exampleH(q.u[0], q.u[1])).toBeCloseTo(h0, 8);
      expect(r.sEnd).toBeLessThan(0.4);
    }
    const ordered = [...runs].sort((a, b) => a.outbreak.peakI - b.outbreak.peakI);
    for (let k = 1; k < ordered.length; k++) expect(ordered[k]!.sEnd).toBeLessThan(ordered[k - 1]!.sEnd);
  });

  it("final-size-root: the two sides cross once below 1/R₀, at the root the iteration reaches", () => {
    const eq = finalSizeSides();
    expect(eq.left(eq.root)).toBeCloseTo(eq.right(eq.root), 10);
    expect(eq.root).toBeLessThan(eq.threshold);
    expect(eq.root).toBeCloseTo(n.outbreakSEnd!, 14);
    // Between the root and s₀ the curve lies above the line; the second crossing is beyond s₀.
    for (const x of [0.2, 0.4, 0.7, 0.99]) expect(eq.left(x)).toBeGreaterThan(eq.right(x));
    expect(label("final-size-root", "en")).toContain("at s∞ = 0.107");
  });

  it("vaccination-curves: the three runs are the lesson's, and 65% vaccinated only falls", () => {
    const runs = VACCINATED.map((v) => sirRun(v.start, 150));
    expect(runs[0]!.outbreak.peakI).toBeCloseTo(n.outbreakPeak!, 10);
    expect(runs[1]!.outbreak.peakI).toBeCloseTo(n.vacc40Peak!, 10);
    expect(runs[1]!.outbreak.peakTime).toBeCloseTo(n.vacc40PeakDay!, 10);
    expect(Number.isNaN(runs[2]!.outbreak.peakI)).toBe(true);
    for (let k = 1; k < runs[2]!.points.length; k++) expect(runs[2]!.points[k]!.u[1]).toBeLessThan(runs[2]!.points[k - 1]!.u[1]);
    // The caption: by day 60 and day 120 the first two have fallen back near zero.
    expect(at(runs[0]!, 60)).toBeLessThan(0.005);
    expect(at(runs[1]!, 120)).toBeLessThan(0.002);
    expect(label("vaccination-curves", "en")).toContain("rises slowly to 3.8% on day 52");
  });

  it("fewer-contacts: β = 0.3 peaks a quarter as high, more than a month later, and is above 1% on day 90", () => {
    const fewer = sirRun(START, 200, { beta: 0.3 });
    expect(fewer.outbreak.peakI).toBeCloseTo(n.distPeak!, 10);
    expect(fewer.outbreak.peakTime).toBeCloseTo(n.distPeakDay!, 10);
    expect(at(fewer, 90)).toBeGreaterThan(0.01);
    expect(label("fewer-contacts", "en")).toContain("peaks at 23.4% on day 24");
    expect(label("fewer-contacts", "es")).toContain("hasta 6,4\u00a0% el día 57");
  });

  it("quiz-epidemics: B (R₀ = 4) peaks highest and earliest, C (1.5) lowest and latest, as described", () => {
    const run = (r0: number) => sirRun(START, 120, { beta: r0 * 0.2 }).outbreak;
    const [a, b, c] = [run(QUIZ_R0.a), run(QUIZ_R0.b), run(QUIZ_R0.c)];
    expect(b.peakI).toBeGreaterThan(a.peakI);
    expect(a.peakI).toBeGreaterThan(c.peakI);
    expect(b.peakTime).toBeLessThan(a.peakTime);
    expect(a.peakTime).toBeLessThan(c.peakTime);
    expect([a, b, c].map((o) => Math.round(100 * o.peakI))).toEqual([23, 40, 6]);
    expect([a, b, c].map((o) => Math.round(o.peakTime))).toEqual([24, 14, 57]);
  });
});

describe("matrix figures agree with the lessons' computations", () => {
  const label = (id: string, locale: "en" | "es") => {
    const html = renderToStaticMarkup(createElement(FIGURES[id as keyof typeof FIGURES]!, { locale, numbers: UNIT_VALUES["linear-maps"]!(DECIMAL[locale]).numbers }));
    return [...html.matchAll(/aria-label="([^"]*)"/g)].map((m) => m[1]!).join(" ");
  };
  const { numbers: n } = UNIT_VALUES["linear-maps"]!(".");

  it("maps-columns: the columns (2, 1) and (−1, 1), and v = (2, 1) landing at (3, 3) = 2·Ae₁ + Ae₂", () => {
    expect(apply(COLUMNS, [1, 0])).toEqual([2, 1]);
    expect(apply(COLUMNS, [0, 1])).toEqual([-1, 1]);
    expect(apply(COLUMNS, COLUMNS_V)).toEqual([n.columnsImageX, n.columnsImageY]);
    expect(apply(COLUMNS, COLUMNS_V)).toEqual([2 * 2 - 1, 2 * 1 + 1]);
    expect(label("maps-columns", "en")).toContain("ends at (3, 3), the image of v = (2, 1)");
    expect(label("maps-columns", "es")).toContain("termina en (3; 3), la imagen de v = (2; 1)");
  });

  it("maps-area: the pieces and the parallelogram fill the 4 × 3 rectangle, and the parallelogram's area is ad − bc = 5", () => {
    const pieces = areaPieces(AREA);
    expect(pieces.rectangle).toEqual([4, 3]);
    const parallelogram = polygonArea(square(AREA));
    expect(parallelogram).toBeCloseTo(mapsDet(AREA), 12);
    expect(mapsDet(AREA)).toBe(5);
    const rest = [...pieces.triangles, ...pieces.rectangles].reduce((sum, piece) => sum + Math.abs(polygonArea(piece)), 0);
    expect(parallelogram + rest).toBeCloseTo(12, 12);
    expect(pieces.triangles.map((t) => Math.abs(polygonArea(t)))).toEqual([1.5, 1.5, 1, 1]);
    expect(pieces.rectangles.map((r) => Math.abs(polygonArea(r)))).toEqual([1, 1]);
  });

  it("maps-orientation: the turn keeps the orientation (det > 0, a counterclockwise turn from Ae₁ to Ae₂); the mirror reverses it", () => {
    const cross = (m: readonly [number, number, number, number]) => {
      const [e1, e2] = [apply(m, [1, 0]), apply(m, [0, 1])];
      return e1[0] * e2[1] - e1[1] * e2[0];
    };
    expect(mapsDet(TURNED)).toBeGreaterThan(0);
    expect(cross(TURNED)).toBeGreaterThan(0);
    expect(mapsDet(MIRROR)).toBe(-1);
    expect(cross(MIRROR)).toBeLessThan(0);
    expect(polygonArea(square(MIRROR))).toBeCloseTo(-1, 12);
  });

  it("maps-ellipse: the circle's image has semi-axes 3 along y = x and 1 along y = −x, and area 3π", () => {
    expect(semiAxes(SYMMETRIC)).toEqual([3, 1]);
    const [l1, l2] = eigen(SYMMETRIC);
    expect(l1!.vector[0]).toBeCloseTo(Math.SQRT1_2, 12);
    expect(l1!.vector[1]).toBeCloseTo(Math.SQRT1_2, 12);
    expect(l2!.vector[1]).toBeCloseTo(-Math.SQRT1_2, 12);
    expect(polygonArea(ellipse(SYMMETRIC, 2000))).toBeCloseTo(3 * Math.PI, 3);
    expect(mapsDet(SYMMETRIC)).toBe(3);
    // The stretch preset's ellipse, 2 by 0.5, keeps the circle's area, as the lesson and the laboratory say.
    expect(semiAxes([2, 0, 0, 0.5])).toEqual([2, 0.5]);
    expect(n.stretchEllipse).toBeCloseTo(Math.PI, 2);
  });

  it("maps-eigen: (1, 1) goes to (3, 3), (1, −1) stays, and e₁, e₂ turn to (2, 1) and (1, 2)", () => {
    expect(eigen(SYMMETRIC).map((e) => e.value)).toEqual([3, 1]);
    expect(apply(SYMMETRIC, [1, 1])).toEqual([3, 3]);
    expect(apply(SYMMETRIC, [1, -1])).toEqual([1, -1]);
    expect(apply(SYMMETRIC, [1, 0])).toEqual([2, 1]);
    expect(apply(SYMMETRIC, [0, 1])).toEqual([1, 2]);
    expect(label("maps-eigen", "en")).toContain("(1, 1) slides out along its line to (3, 3)");
  });

  it("maps-composition: RS = (0, −1; 1, 1) and SR = (1, −1; 1, 0), both of determinant 1", () => {
    expect(mul(TURN, SHEAR)).toEqual([0, -1, 1, 1]);
    expect(mul(SHEAR, TURN)).toEqual([1, -1, 1, 0]);
    expect(mapsDet(mul(TURN, SHEAR))).toBe(1);
    expect(mapsDet(mul(SHEAR, TURN))).toBe(1);
    expect(square(mul(TURN, SHEAR))).toEqual([[0, 0], [0, 1], [-1, 2], [-1, 1]]);
    expect(square(mul(SHEAR, TURN))).toEqual([[0, 0], [1, 1], [0, 1], [-1, 0]]);
  });

  it("quiz-maps: the arrows end at the columns of the right answer, and the figure names no coordinates", () => {
    expect(apply(QUIZ, [1, 0])).toEqual([3, 1]);
    expect(apply(QUIZ, [0, 1])).toEqual([-1, 2]);
    const html = renderToStaticMarkup(createElement(FIGURES["quiz-maps"], { locale: "en", numbers: {} }));
    expect(html).not.toMatch(/\(3, 1\)|\(−1, 2\)/);
  });

  it("the cover's map has two real eigen-directions, as its caption says", () => {
    expect(eigen(COVER)).toHaveLength(2);
    expect(mapsDet(COVER)).toBeGreaterThan(0);
  });
});

describe("integration figures agree with the lessons' equations", () => {
  const { numbers: n } = UNIT_VALUES["riemann-sums"]!(".");
  const label = (id: string, locale: "en" | "es") => {
    const html = renderToStaticMarkup(createElement(FIGURES[id as keyof typeof FIGURES]!, { locale, numbers: UNIT_VALUES["riemann-sums"]!(DECIMAL[locale]).numbers }));
    return /aria-label="([^"]*)"/.exec(html)![1]!;
  };
  const area = (strips: ReturnType<typeof levelStrips>) => strips.reduce((s, q) => s + q.height * (q.x1 - q.x0), 0);

  it("riemann-leftright: the left rectangles lie under x², the right ones above it, and they add up to L₄ and R₄", () => {
    const left = levelStrips("square", "left", 4);
    const right = levelStrips("square", "right", 4);
    for (const s of left) expect(s.height).toBeLessThanOrEqual(s.x0 * s.x0 + 1e-12);
    for (const s of right) expect(s.height).toBeGreaterThanOrEqual(s.x1 * s.x1 - 1e-12);
    expect(area(left)).toBeCloseTo(n.left4!, 14);
    expect(area(right)).toBeCloseTo(n.right4!, 14);
    expect(label("riemann-leftright", "en")).toContain("the left sum, 1.75");
    expect(label("riemann-leftright", "es")).toContain("la suma por la derecha, 3,75");
  });

  it("riemann-signed: x³ − 3x is below the axis up to √3, with areas −9/4 and +1/4 adding up to −2", () => {
    const f = (x: number) => x * x * x - 3 * x;
    expect(f(SIGNED_ROOT)).toBeCloseTo(0, 14);
    for (const x of [0.1, 1, 1.7]) expect(f(x)).toBeLessThan(0);
    expect(f(1.8)).toBeGreaterThan(0);
    expect(simpson(f, 0, SIGNED_ROOT, 200)).toBeCloseTo(SIGNED_BELOW, 10);
    expect(simpson(f, SIGNED_ROOT, 2, 200)).toBeCloseTo(SIGNED_ABOVE, 10);
    expect(SIGNED_ABOVE + SIGNED_BELOW).toBe(-2);
  });

  it("riemann-midpoint: the two triangles by the tangent are equal, and the chord lies above the curve", () => {
    const { f, slope, x0, x1 } = BEND;
    const m = (x0 + x1) / 2;
    const tangent = (x: number) => f(m) + slope(m) * (x - m);
    const half = (x1 - x0) / 2;
    expect(f(m) - tangent(x0)).toBeCloseTo(tangent(x1) - f(m), 14);
    expect((half * (f(m) - tangent(x0))) / 2).toBeGreaterThan(0);
    for (let k = 1; k < 20; k++) {
      const x = x0 + ((x1 - x0) * k) / 20;
      const chord = f(x0) + ((f(x1) - f(x0)) * (x - x0)) / (x1 - x0);
      expect(chord).toBeGreaterThan(f(x));
      expect(tangent(x)).toBeLessThanOrEqual(f(x) + 1e-12);
    }
  });

  it("riemann-loglog: slopes −1, −2 and −4, inside the drawn range, with Simpson below 10⁻⁹ at n = 256", () => {
    expect(loglogSlope("left")).toBeCloseTo(-1, 1);
    expect(loglogSlope("midpoint")).toBeCloseTo(-2, 1);
    expect(loglogSlope("simpson")).toBeCloseTo(-4, 1);
    for (const rule of LOGLOG_RULES) {
      for (const { error } of loglogErrors(rule)) {
        expect(Math.log10(error)).toBeGreaterThan(-10.3);
        expect(Math.log10(error)).toBeLessThan(1.3);
      }
    }
    expect(loglogErrors("simpson").at(-1)!.error).toBeLessThan(1e-9);
    expect(label("riemann-loglog", "en")).toContain(`slope −${(-loglogSlope("left")).toFixed(2)}`);
    expect(label("riemann-loglog", "es")).toContain(`pendiente −${(-loglogSlope("midpoint")).toFixed(2).replace(".", ",")}`);
  });

  it("the cover's strips hang below the axis up to √3 and stand above it after", () => {
    expect(COVER_STRIPS).toHaveLength(16);
    for (const s of COVER_STRIPS) expect(s.height < 0).toBe(s.at < SIGNED_ROOT);
  });
});

describe("logistic map figures agree with the lessons' equations", () => {
  const { numbers: n } = UNIT_VALUES["logistic-map"]!(".");
  const label = (id: string, locale: "en" | "es") => {
    const html = renderToStaticMarkup(createElement(FIGURES[id as keyof typeof FIGURES]!, { locale, numbers: UNIT_VALUES["logistic-map"]!(DECIMAL[locale]).numbers }));
    return /aria-label="([^"]*)"/.exec(html)![1]!;
  };
  const f = (r: number) => (x: number) => r * x * (1 - x);

  it("logistic-cobweb: corners alternate between the curve and the diagonal, and wind in to 1 − 1/r", () => {
    const { r, x0, n: steps } = COBWEB;
    const pts = cobweb(r, x0, steps);
    expect(pts[0]).toEqual([x0, 0]);
    for (let k = 1; k < pts.length; k += 2) {
      expect(pts[k]![1]).toBeCloseTo(f(r)(pts[k]![0]), 14);
      expect(pts[k + 1]![0]).toBe(pts[k + 1]![1]);
    }
    expect(Math.abs(pts.at(-1)![0] - (1 - 1 / r))).toBeLessThan(0.02);
    expect(pts[2]![0]).toBeCloseTo(n.iterX1!, 12);
    expect(pts[4]![0]).toBeCloseTo(n.iterX2!, 12);
    expect(label("logistic-cobweb", "en")).toContain(`x = ${n.fixed28!.toFixed(4)}`);
    expect(label("logistic-cobweb", "es")).toContain(`x = ${n.fixed28!.toFixed(4).replace(".", ",")}`);
  });

  it("logistic-sides: r = 1.8 climbs from one side, r = 2.8 lands on alternate sides", () => {
    const [stair, spiral] = SIDES;
    const below = Array.from({ length: stair.n + 1 }, (_, k) => k).reduce<number[]>((xs, k) => [...xs, k ? f(stair.r)(xs[k - 1]!) : stair.x0], []);
    for (let k = 1; k < below.length; k++) {
      expect(below[k]!).toBeGreaterThan(below[k - 1]!);
      expect(below[k]!).toBeLessThan(1 - 1 / stair.r);
    }
    const xs = Array.from({ length: spiral.n + 1 }, (_, k) => k).reduce<number[]>((acc, k) => [...acc, k ? f(spiral.r)(acc[k - 1]!) : spiral.x0], []);
    const star = 1 - 1 / spiral.r;
    for (let k = 2; k < xs.length; k++) expect(Math.sign(xs[k]! - star)).toBe(-Math.sign(xs[k - 1]! - star));
  });

  it("logistic-second: p and q are fixed by f(f(x)), flat there, while the fixed point is steeper than the diagonal", () => {
    const { r } = SECOND;
    const ff = second(r);
    const p = n.cycle32P!;
    const q = n.cycle32Q!;
    expect(ff(p)).toBeCloseTo(p, 12);
    expect(ff(q)).toBeCloseTo(q, 12);
    expect(f(r)(p)).toBeCloseTo(q, 12);
    const slope = (x: number, h = 1e-6) => (ff(x + h) - ff(x - h)) / (2 * h);
    expect(slope(p)).toBeCloseTo(n.cycle32Mult!, 6);
    expect(Math.abs(slope(p))).toBeLessThan(1);
    expect(slope(1 - 1 / r)).toBeCloseTo((2 - r) ** 2, 6);
    expect(label("logistic-second", "en")).toContain(`q = ${q.toFixed(4)}`);
  });

  it("logistic-bifurcation: one branch, then two, then four, chaos past r∞, three in the window; a few kilobytes", () => {
    const { r0, r1, columns, rows, samples } = LOGISTIC_BIFURCATION;
    const runs = bifurcationRuns(r0, r1, columns, rows, samples);
    const at = (r: number) => {
      const column = runs.filter((s) => Math.abs(s.r - r) < (r1 - r0) / columns / 2 + 1e-12);
      return { count: column.length, cover: column.reduce((t, s) => t + s.x1 - s.x0, 0) };
    };
    const col = (r: number) => r0 + ((r1 - r0) * (Math.floor(((r - r0) / (r1 - r0)) * columns) + 0.5)) / columns;
    expect(at(col(2.8)).count).toBe(1);
    expect(at(col(3.2)).count).toBe(2);
    expect(at(col(3.5)).count).toBe(4);
    expect(at(col(3.835)).count).toBe(3);
    expect(at(col(3.999)).cover).toBeGreaterThan(0.9);
    expect(runs.length).toBeLessThan(1000);
    expect(LOGISTIC_MARKS.r2).toBeCloseTo(1 + Math.sqrt(6), 12);
    expect(LOGISTIC_MARKS.rInf).toBeCloseTo(n.rInf!, 12);
    expect(LOGISTIC_MARKS.onset3).toBeCloseTo(n.onset3!, 12);
    const html = renderToStaticMarkup(createElement(FIGURES["logistic-bifurcation"], { locale: "en", numbers: n }));
    expect(html.length).toBeLessThan(30_000);
  });

  it("logistic-twins: the two orbits agree to 0.01 for forty generations and first differ by 0.1 where the lesson says", () => {
    const { a, b } = twins();
    for (let k = 0; k <= 40; k++) expect(Math.abs(a[k]! - b[k]!)).toBeLessThan(0.01);
    const first = a.findIndex((x, k) => Math.abs(x - b[k]!) > 0.1);
    expect(first).toBe(n.chaosApart9);
    for (let k = 62; k < a.length; k++) expect(Math.abs(a[k]! - b[k]!)).toBeGreaterThan(0.05);
  });

  it("logistic-lyapunov: negative before r = 3 and on the cascade, positive in chaos, ln 2 at r = 4, negative in the window", () => {
    const curve = lyapunovCurve();
    const near = (r: number) => curve.reduce((best, p) => (Math.abs(p.r - r) < Math.abs(best.r - r) ? p : best));
    for (const p of curve) if (p.r < 2.99 || (p.r > 3.01 && p.r < 3.44)) expect(p.lambda).toBeLessThan(0);
    expect(near(2.8).lambda).toBeCloseTo(n.lambda28!, 2);
    expect(near(3.7).lambda).toBeCloseTo(n.lambda37!, 1);
    expect(near(4).lambda).toBeCloseTo(Math.LN2, 1);
    expect(near(3.835).lambda).toBeLessThan(0);
  });

  it("the cover's diagram stays inside its range of r", () => {
    const { r0, r1, columns, rows, samples } = COVER_BIFURCATION;
    for (const s of bifurcationRuns(r0, r1, columns, rows, samples)) {
      expect(s.r).toBeGreaterThan(r0);
      expect(s.r).toBeLessThan(r1);
      expect(s.x0).toBeLessThan(s.x1);
    }
  });
});

describe("double-well figures agree with the lessons' equations", () => {
  const { numbers: n } = UNIT_VALUES["equilibria-and-linearization"]!(".");
  const label = (id: string, locale: "en" | "es") => {
    const html = renderToStaticMarkup(createElement(FIGURES[id as keyof typeof FIGURES]!, { locale, numbers: UNIT_VALUES["equilibria-and-linearization"]!(DECIMAL[locale]).numbers }));
    return /aria-label="([^"]*)"/.exec(html)![1]!;
  };

  it("well-landscape: names the flat points of the tilted landscape the lesson computes", () => {
    for (const name of ["tiltLeft", "tiltHump", "tiltRight"]) {
      const v = n[name]!;
      const text = `${v < 0 ? "−" : ""}${Math.abs(v).toFixed(3)}`;
      expect(label("well-landscape", "en")).toContain(text);
      expect(label("well-landscape", "es")).toContain(text.replace(".", ","));
    }
  });

  it("well-zoom: the linearization parts from the double well in the widest window and matches it in the narrowest", () => {
    const gap = (half: number) => {
      const { nonlinear, linear } = zoomPair(half);
      return Math.max(...nonlinear.map((q, i) => Math.hypot(q[0] - linear[i]![0], q[1] - linear[i]![1]))) / half;
    };
    expect(gap(ZOOMS[0])).toBeGreaterThan(0.15);
    // In the narrowest a few hundredths of the window: about two pixels of a panel some 150 wide.
    expect(gap(ZOOMS[2])).toBeLessThan(0.04);
  });

  it("well-borderline: ṙ = −r³ spirals in and ṙ = r³ spirals out, from the circles drawn", () => {
    const radius = (q: readonly [number, number]) => Math.hypot(q[0], q[1]);
    const inward = polar(-1).points;
    const outward = polar(1).points;
    expect(radius(inward[0]!)).toBeCloseTo(1, 12);
    expect(radius(outward[0]!)).toBeCloseTo(0.3, 12);
    for (let i = 1; i < inward.length; i++) expect(radius(inward[i]!)).toBeLessThan(radius(inward[i - 1]!));
    for (let i = 1; i < outward.length; i++) expect(radius(outward[i]!)).toBeGreaterThan(radius(outward[i - 1]!));
  });

  it("well-fold: the hump meets a valley at F = ±2/(3√3), and the branches are roots of x − x³ + F", () => {
    const { left, hump, right } = foldBranches();
    for (const [F, x] of [...left, ...hump, ...right]) expect(x - x * x * x + F).toBeCloseTo(0, 12);
    expect(Math.max(...left.map(([F]) => F))).toBeCloseTo(n.criticalForce!, 9);
    expect(Math.min(...right.map(([F]) => F))).toBeCloseTo(-n.criticalForce!, 9);
    expect(hump[0]![0]).toBeCloseTo(n.criticalForce!, 9);
  });

  it("well-energy: the energy never rises and falls below the hump when the lesson says", () => {
    const { curve, trapped } = energyCurve();
    for (let i = 1; i < curve.length; i++) expect(curve[i]![1]).toBeLessThanOrEqual(curve[i - 1]![1] + 1e-12);
    expect(trapped).toBeCloseTo(n.wellsTrapped!, 9);
  });

  it("well-basins: the starts of the basins preset end where the module says, and the separatrices start at the saddle", () => {
    for (const [gamma, x] of [[0.15, -1.9], [0.15, -1.8], [0.15, -1.6], [0.3, -1.9], [0.3, -1.8], [0.3, -1.6], [0.15, -1.7]] as const) {
      const run = wellModuleRun("basins", { gamma }, [x, 0]);
      const tl = run.timeline[0]!;
      const k = run.config.frames;
      expect(endsRight(gamma, x, 0), `γ = ${gamma}, x = ${x}`).toBe(wellFate(run.config.params, tl[2 * k]!, tl[2 * k + 1]!) === "right");
    }
    const rows = basins(0.15);
    expect(rows).toHaveLength(64);
    for (const gamma of [0.3, 0.15]) {
      const { stable } = separatrices(gamma);
      expect(stable).toHaveLength(2);
      for (const branch of stable) expect(Math.hypot(branch[0]![0], branch[0]![1])).toBeLessThan(1e-9);
    }
  });
});

describe("orbit figures agree with the lessons' equations", () => {
  const { numbers: n } = UNIT_VALUES["orbits-and-keplers-laws"]!(".");
  const label = (id: string, locale: "en" | "es") => {
    const html = renderToStaticMarkup(createElement(FIGURES[id as keyof typeof FIGURES]!, { locale, numbers: UNIT_VALUES["orbits-and-keplers-laws"]!(DECIMAL[locale]).numbers }));
    return /aria-label="([^"]*)"/.exec(html)![1]!;
  };
  /** The area of a closed polygon (the shoelace formula). */
  const area = (pts: readonly (readonly [number, number])[]) =>
    Math.abs(pts.reduce((s, [x, y], i) => s + x * pts[(i + 1) % pts.length]![1] - pts[(i + 1) % pts.length]![0] * y, 0)) / 2;

  it("orbit-cannon: the three slower balls land, the circle keeps its height, and the faster ball comes back to the mountain", () => {
    for (const f of CANNON) {
      const { points, lands } = cannonball(f);
      expect(lands, `${f}`).toBe(f < 1);
      if (f === 1) for (const [x, y] of points) expect(Math.hypot(x, y)).toBeCloseTo(MOUNTAIN, 6);
      if (f > 1) {
        const [x, y] = points[points.length - 1]!;
        expect(Math.hypot(x, y - MOUNTAIN)).toBeLessThan(0.05);
      }
    }
  });

  it("orbit-family: every orbit passes through the start, the middle one is a circle, and √2 times circular is a parabola", () => {
    for (const o of family()) {
      expect(o.points.some(([x, y]) => Math.hypot(x - 1, y) < 1e-9), `${o.f}`).toBe(true);
      expect(o.orbit.eccentricity).toBeCloseTo(Math.abs(o.f * o.f - 1), 12);
    }
    expect(familyParabola().orbit.kind).toBe("parabola");
  });

  it("orbit-ellipse: names the perihelion and aphelion distances the lesson computes", () => {
    expect(label("orbit-ellipse", "en")).toContain(`Q, ${n.ellipseQ!.toFixed(3)} AU`);
    expect(label("orbit-ellipse", "es")).toContain(`Q, ${n.ellipseQ!.toFixed(3).replace(".", ",")} UA`);
  });

  it("orbit-third-law: every planet Kepler knew is within 1 % of T = a^(3/2)", () => {
    for (const pl of KEPLER_PLANETS) expect(Math.abs(pl.T / pl.a ** 1.5 - 1), pl.name.en).toBeLessThan(0.01);
  });

  it("orbit-potential: the bottom is the circle of lesson 4, and the preset's energy turns at q = 1 and Q", () => {
    const bottom = wellBottom();
    expect(bottom.r).toBeCloseTo(n.ellipseCircleR!, 9);
    expect(bottom.U).toBeCloseTo(n.ellipseUmin!, 9);
    const E = potentialEnergies();
    expect(E.ellipse).toBeCloseTo(n.ellipseEnergy!, 9);
    const [q, Q] = turningPoints(E.ellipse);
    expect(q).toBeCloseTo(1, 9);
    expect(Q).toBeCloseTo(n.ellipseQ!, 9);
    for (const r of [q!, Q!, ...turningPoints(E.parabola), ...turningPoints(E.hyperbola)]) expect(potentialAt(r)).toBeLessThan(Math.max(E.hyperbola, 0) + 1e-9);
    expect(turningPoints(E.parabola)).toHaveLength(1);
    expect(turningPoints(E.hyperbola)).toHaveLength(1);
  });

  it("cover: the comet's twelve wedges of equal time have equal areas, |L| T/24 each", () => {
    const { orbit } = cometCover();
    const T = orbit.period;
    const expected = (orbit.arealVelocity * T) / 12;
    for (let k = 0; k < 12; k++) expect(area([[0, 0], ...cometArc((k * T) / 12, ((k + 1) * T) / 12, 400)])).toBeCloseTo(expected, 3);
  });
});

describe("coupled-oscillator figures agree with the lessons' equations", () => {
  const { numbers: n } = UNIT_VALUES["coupled-oscillators-and-normal-modes"]!(".");
  const label = (id: string, locale: "en" | "es") => {
    const html = renderToStaticMarkup(createElement(FIGURES[id as keyof typeof FIGURES]!, { locale, numbers: UNIT_VALUES["coupled-oscillators-and-normal-modes"]!(DECIMAL[locale]).numbers }));
    return /aria-label="([^"]*)"/.exec(html)![1]!;
  };
  const both = (id: string, v: number, digits: number) => {
    expect(label(id, "en")).toContain(v.toFixed(digits));
    expect(label(id, "es")).toContain(v.toFixed(digits).replace(".", ","));
  };
  const start = startOf("exchange");
  const env = envelopes(EXCHANGE, start);

  it("coupled-exchange: mass 1's envelope is empty at the transfer time and full again one beat later, as mass 2's does the opposite", () => {
    const T = n.exchangeTransfer!;
    expect(env(0)[0]).toBeCloseTo(1, 12);
    expect(env(0)[1]).toBeCloseTo(0, 12);
    expect(env(Math.PI / (modeFrequencies(EXCHANGE)[1] - modeFrequencies(EXCHANGE)[0]))[0]).toBeCloseTo(0, 9);
    expect(env(T)[0]).toBeLessThan(0.01);
    expect(env(T)[1]).toBeGreaterThan(0.99);
    expect(env(n.exchangeBeat!)[0]).toBeGreaterThan(0.99);
    // The drawn swing never leaves its envelope.
    for (const s of coupledMotion(EXCHANGE, start, 32)) {
      expect(Math.abs(s.x1)).toBeLessThanOrEqual(env(s.t)[0] + 1e-9);
      expect(Math.abs(s.x2)).toBeLessThanOrEqual(env(s.t)[1] + 1e-9);
    }
    both("coupled-exchange", n.exchangeTransfer!, 1);
    both("coupled-exchange", n.exchangeBeat!, 1);
  });

  it("coupled-mode-plane: the two starts stay on their diagonals and reach the opposite end", () => {
    for (const [name, sign] of [
      ["together", 1],
      ["opposite", -1],
    ] as const) {
      const p = coupledPreset(name);
      const u0 = startOf(name);
      expect([u0[0], u0[2]]).toEqual([0.8, 0.8 * sign]);
      const run = coupledMotion(p, u0, 6);
      for (const s of run) expect(s.x2 - sign * s.x1).toBeCloseTo(0, 9);
      expect(Math.min(...run.map((s) => s.x1))).toBeCloseTo(-0.8, 3);
    }
  });

  it("coupled-beats: the two parts are half a meter each at ω₁ and ω₂, half a turn apart at the transfer time", () => {
    const [w1, w2] = modeFrequencies(EXCHANGE);
    expect(w1).toBeCloseTo(n.togetherOmega!, 12);
    expect(w2).toBeCloseTo(n.exOmega2!, 2);
    const run = coupledMotion(EXCHANGE, start, 32);
    for (const s of run) {
      expect((s.x1 + s.x2) / 2).toBeCloseTo(0.5 * Math.cos(w1 * s.t), 9);
      expect((s.x1 - s.x2) / 2).toBeCloseTo(0.5 * Math.cos(w2 * s.t), 9);
    }
    expect((w2 - w1) * n.exchangeTransfer!).toBeCloseTo(Math.PI, 1);
    expect(label("coupled-beats", "en")).toContain("15.7 s");
    expect(label("coupled-beats", "es")).toContain("15,7 s");
  });

  it("coupled-mode-energy: each mode keeps its energy while the masses trade theirs, and the two add to the total", () => {
    const run = coupledMotion(EXCHANGE, start, 32).map((s) => energiesOf(EXCHANGE, s));
    for (const e of run) {
      expect(e.mode1).toBeCloseTo(n.exchangeMode1!, 9);
      expect(e.mode2).toBeCloseTo(n.exchangeMode2!, 9);
      expect(e.mass1 + e.mass2 + e.coupling).toBeCloseTo(n.startTotal!, 9);
    }
    expect(run[0]!.mass1).toBeCloseTo(n.startE1!, 12);
    expect(n.exchangeMode1! + n.exchangeMode2!).toBeCloseTo(n.startTotal!, 12);
    expect(Math.min(...run.map((e) => e.mass1))).toBeLessThan(0.01);
    both("coupled-mode-energy", n.exchangeMode2!, 2);
    both("coupled-mode-energy", n.startTotal!, 2);
  });

  it("coupled-response: the peaks sit at the modes, and mass 1's dip at √(ω₀² + κ) is the absorber's swing", () => {
    const [w1, w2] = modeFrequencies(DRIVEN);
    expect([w1, w2]).toEqual([n.togetherOmega!, n.oppositeOmega!]);
    const ws = Array.from({ length: 4001 }, (_, i) => 0.02 + (i * 4.98) / 4000);
    const amp = ws.map((w) => steadyAt(DRIVEN, w).map((s) => s.amplitude));
    const argmax = (k: 0 | 1, lo: number, hi: number) => {
      let best = -1;
      ws.forEach((w, i) => {
        if (w > lo && w < hi && (best < 0 || amp[i]![k]! > amp[best]![k]!)) best = i;
      });
      return { w: ws[best]!, a: amp[best]![k]! };
    };
    for (const k of [0, 1] as const) {
      expect(Math.abs(argmax(k, 1.5, 2.3).w - w1)).toBeLessThan(0.05);
      expect(Math.abs(argmax(k, 2.7, 3.3).w - w2)).toBeLessThan(0.05);
    }
    expect(argmax(0, 1.5, 2.3).a).toBeCloseTo(0.64, 2);
    expect(argmax(0, 2.7, 3.3).a).toBeCloseTo(0.43, 2);
    expect(argmax(1, 1.5, 2.3).a).toBeCloseTo(0.62, 2);
    expect(argmax(1, 2.7, 3.3).a).toBeCloseTo(0.42, 2);
    expect(amp[0]![0]).toBeCloseTo(0.09, 2);
    let dip = -1;
    ws.forEach((w, i) => {
      if (w > 2.3 && w < 2.7 && (dip < 0 || amp[i]![0]! < amp[dip]![0]!)) dip = i;
    });
    expect(Math.abs(ws[dip]! - n.antiresonance!)).toBeLessThan(0.01);
    const [s1, s2] = steadyAt(DRIVEN, n.antiresonance!);
    expect(s1.amplitude).toBeCloseTo(n.absorberA1!, 3);
    expect(s2.amplitude).toBeCloseTo(n.absorberA2!, 3);
    both("coupled-response", n.antiresonance!, 2);
  });

  it("coupled-absorber: the drive and the coupling spring's pull nearly cancel on mass 1, and mass 2 swings against the drive near F/κ", () => {
    const w = Math.sqrt(DRIVEN.omega0 ** 2 + DRIVEN.kappa);
    const [s1, s2] = steadyAt(DRIVEN, w);
    const x = (s: { amplitude: number; phase: number }, t: number) => s.amplitude * Math.cos(w * t - s.phase);
    // What the two leave over is what mass 1's own spring, damping and inertia need, (ω₀² − ω²)x₁ + γẋ₁: a fifth of F at most.
    const left = Math.hypot(DRIVEN.omega0 ** 2 - w * w, DRIVEN.gamma * w) * s1.amplitude;
    expect(left).toBeLessThan(DRIVEN.force / 5);
    for (let i = 0; i <= 200; i++) {
      const t = (i / 200) * ((4 * Math.PI) / w);
      const residual = DRIVEN.force * Math.cos(w * t) + DRIVEN.kappa * (x(s2, t) - x(s1, t));
      expect(Math.abs(residual)).toBeLessThanOrEqual(left + 1e-9);
    }
    expect(Math.abs((s2.phase * 180) / Math.PI - n.absorberLag2!)).toBeLessThan(1);
    expect(Math.abs(s2.amplitude - DRIVEN.force / DRIVEN.kappa)).toBeLessThan(0.01);
    expect(s1.amplitude).toBeLessThan(0.04);
  });

  it("cover: the exchange it draws is the lessons' preset", () => {
    expect(EXCHANGE).toEqual(coupledPreset("exchange"));
    expect(env(n.exchangeTransfer!)[0]).toBeLessThan(0.01);
  });
});

describe("waves-on-a-string figures agree with the lessons' equations", () => {
  const { numbers: n } = UNIT_VALUES["waves-on-a-string"]!(".");
  const label = (id: string, locale: "en" | "es") => {
    const html = renderToStaticMarkup(createElement(FIGURES[id as keyof typeof FIGURES]!, { locale, numbers: UNIT_VALUES["waves-on-a-string"]!(DECIMAL[locale]).numbers }));
    return /aria-label="([^"]*)"/.exec(html)![1]!;
  };
  const both = (id: string, en: string, es: string) => {
    expect(label(id, "en")).toContain(en);
    expect(label(id, "es")).toContain(es);
  };
  const peak = (pts: readonly (readonly [number, number])[]) => pts.reduce((a, b) => (Math.abs(b[1]) > Math.abs(a[1]) ? b : a));
  const xs = Array.from({ length: 201 }, (_, i) => i / 200);

  it("string-pulse: half-height bumps at 0.25 and 0.75 m at t = 0.25 s, and the whole bump upside down at 1 s", () => {
    expect([...PULSE_TIMES]).toEqual([0, 0.25, 0.45, 0.75, 1]);
    const quarter = stringAt(STRING_BUMP, 0.25);
    expect(Math.max(...quarter.map(([, y]) => y))).toBeCloseTo(STRING_BUMP.height / 2, 12);
    for (const x of [0.25, 0.75]) expect(stringExact(STRING_BUMP, x, 0.25)).toBeCloseTo(STRING_BUMP.height / 2, 12);
    for (const x of xs) {
      expect(stringExact(STRING_BUMP, x, 1)).toBeCloseTo(-stringStart(STRING_BUMP, x), 12);
      expect(stringExact(STRING_BUMP, x, 0.75)).toBeCloseTo(-stringExact(STRING_BUMP, x, 0.25), 12);
    }
    expect(n.bumpMeet).toBe(1);
    both("string-pulse", "t = 0.45 s", "t = 0,45 s");
    both("string-pulse", "0.25 and 0.75 m", "0,25 y 0,75 m");
  });

  it("string-element: the pulls at the two ends add up to a force that points almost straight up", () => {
    const html = renderToStaticMarkup(createElement(FIGURES["string-element"], { locale: "en", numbers: {} }));
    expect(html.match(/<polygon/g)!.length).toBe(3);
    // The drawn string y = 0.4x² between x = −0.4375 and 0.75: slopes −0.35 and 0.6.
    const pull = (s: number, side: number) => [side / Math.hypot(1, s), (side * s) / Math.hypot(1, s)];
    const [a, b] = [pull(-0.35, -1), pull(0.6, 1)];
    const net = [a[0]! + b[0]!, a[1]! + b[1]!];
    expect(net[1]).toBeGreaterThan(0.8);
    expect(Math.abs(net[0]!)).toBeLessThan(0.15 * net[1]!);
  });

  it("string-halves: the string is the sum of the two halves, flat at half the height where they overlap", () => {
    const [right, left] = halvesAt(STRING_OFFCENTER, HALVES_TIME);
    const string = stringAt(STRING_OFFCENTER, HALVES_TIME, 600);
    string.forEach(([, y], i) => expect(y).toBeCloseTo(right[i]![1] + left[i]![1], 14));
    expect(peak(right)[0]).toBeCloseTo(0.35, 2);
    expect(peak(left)[0]).toBeCloseTo(0.25, 2);
    for (let x = 0.25; x <= 0.35 + 1e-9; x += 0.01) expect(stringExact(STRING_OFFCENTER, x, HALVES_TIME)).toBeCloseTo(STRING_OFFCENTER.height / 2, 12);
    both("string-halves", "flat at 2.5 cm from 0.25 to 0.35 m", "plana a 2,5 cm entre 0,25 y 0,35 m");
  });

  it("string-images: the continued copies cancel at both ends at every moment, and their ghosts sit where the label says", () => {
    for (const t of [0.05, 0.25, 0.6, 1.3]) {
      const [right, left] = halvesAt(STRING_OFFCENTER, t, 0, 1, 10);
      expect(right[0]![1] + left[0]![1]).toBeCloseTo(0, 14);
      expect(right[10]![1] + left[10]![1]).toBeCloseTo(0, 14);
    }
    const [right, left] = halvesAt(STRING_OFFCENTER, IMAGES_TIME, -1, 2, 3000);
    const extreme = (pts: typeof right, a: number, b: number) => peak(pts.filter(([x]) => x >= a && x <= b));
    expect(extreme(right, 0.3, 0.8)).toEqual([expect.closeTo(0.55, 3), expect.closeTo(0.025, 6)]);
    expect(extreme(right, -0.3, 0.1)).toEqual([expect.closeTo(-0.05, 3), expect.closeTo(-0.025, 6)]);
    expect(extreme(right, 1.7, 2)).toEqual([expect.closeTo(1.95, 3), expect.closeTo(-0.025, 6)]);
    expect(extreme(left, -0.1, 0.2)[0]).toBeCloseTo(0.05, 3);
    expect(extreme(left, -0.8, -0.3)).toEqual([expect.closeTo(-0.55, 3), expect.closeTo(-0.025, 6)]);
    expect(extreme(left, 1.2, 1.7)).toEqual([expect.closeTo(1.45, 3), expect.closeTo(-0.025, 6)]);
    both("string-images", "t = 0.25 s", "t = 0,25 s");
    both("string-images", "−0.05 m and 1.95 m", "−0,05 m y 1,95 m");
  });

  it("string-modes: harmonic n has n − 1 nodes between the ends", () => {
    for (const k of [1, 2, 3, 4]) {
      for (let j = 0; j <= k; j++) expect(stringMode(k, j / k)).toBeCloseTo(0, 12);
      let changes = 0;
      for (let i = 1; i < xs.length - 1; i++) if (Math.sign(stringMode(k, xs[i]! + 0.0025)) !== Math.sign(stringMode(k, xs[i - 1]! + 0.0025))) changes++;
      expect(changes).toBe(k - 1);
    }
  });

  it("string-pluck-sum: one harmonic is an arch of height B₁, ten round the corner, and the series converges to the pluck", () => {
    expect(STRING_GUITAR).toEqual(stringPreset("guitar"));
    expect(100 * partialSum(STRING_GUITAR, 1, 0.5)).toBeCloseTo(3.72, 2);
    expect(100 * partialSum(STRING_GUITAR, 10, 0.2)).toBeCloseTo(4.69, 2);
    for (const x of xs) expect(partialSum(STRING_GUITAR, 2000, x)).toBeCloseTo(stringStart(STRING_GUITAR, x), 4);
    both("string-pluck-sum", "3.7 cm", "3,7 cm");
    both("string-pluck-sum", "4.7 cm", "4,7 cm");
  });

  it("string-spectrum: the middle pluck holds 8/π² in the first harmonic and none in the even ones; the pluck at 0.2 m none in the 5th and 10th", () => {
    const middle = sharesOf(STRING_PLUCK);
    const guitar = sharesOf(STRING_GUITAR);
    expect(middle[0]).toBeCloseTo((100 * 8) / Math.PI ** 2, 10);
    expect(middle[0]).toBeCloseTo(n.pluckShare1!, 10);
    expect(guitar[0]).toBeCloseTo(n.guitarShare1!, 10);
    for (const i of [1, 3, 5, 7, 9]) expect(middle[i]).toBeLessThan(1e-20);
    for (const i of [4, 9]) expect(guitar[i]).toBeLessThan(1e-20);
    for (const s of [middle, guitar]) {
      const sum = s.reduce((a, b) => a + b, 0);
      expect(sum).toBeGreaterThan(93);
      expect(sum).toBeLessThan(100);
    }
    const en = label("string-spectrum", "en");
    for (const i of [2, 4, 6, 8]) expect(en).toContain(`${middle[i]!.toFixed(1)}%`);
    for (const i of [0, 1, 2, 3, 5, 6, 7, 8]) expect(en).toContain(`${guitar[i]!.toFixed(1)}%`);
    expect(label("string-spectrum", "es")).toContain("43,8 %");
  });

  it("string-fade: the laboratory's run follows e^(−γt), and ends with the share the lesson prints", () => {
    const dots = energyLeft(STRING_DAMPED, 10, 0.5);
    expect(dots).toHaveLength(21);
    for (const [t, e] of dots) expect(Math.abs(e / Math.exp(-STRING_DAMPED.gamma * t) - 1)).toBeLessThan(0.01);
    expect(100 * dots[20]![1]).toBeCloseTo(n.dampedLeft!, 9);
    for (const [t, v] of [
      [2, 0.45],
      [5, 0.14],
      [10, 0.018],
    ] as const) {
      expect(Math.exp(-STRING_DAMPED.gamma * t).toFixed(t === 10 ? 3 : 2)).toBe(v.toString());
      both("string-fade", `${v} at ${t} s`, `${String(v).replace(".", ",")} en ${t} s`);
    }
  });
});

describe("projectile figures agree with the lessons' equations", () => {
  const { numbers: n } = UNIT_VALUES["projectile-motion"]!(".");
  const label = (id: string, locale: "en" | "es") => {
    const html = renderToStaticMarkup(createElement(FIGURES[id as keyof typeof FIGURES]!, { locale, numbers: UNIT_VALUES["projectile-motion"]!(DECIMAL[locale]).numbers }));
    return /aria-label="([^"]*)"/.exec(html)![1]!;
  };
  const both = (id: string, en: string, es: string) => {
    expect(label(id, "en")).toContain(en);
    expect(label(id, "es")).toContain(es);
  };
  const g = 9.81;

  it("projectile-strobe: the thrown ball is level with the dropped one at every moment, and its ticks are 2 m apart", () => {
    const dropped = projPreset("cliff", { speed: 0 });
    for (let k = 0; k <= 10; k++) {
      const t = 0.2 * k;
      expect(projStateAt(PROJ_CLIFF, t)[1]).toBeCloseTo(projStateAt(dropped, t)[1], 12);
      expect(projStateAt(PROJ_CLIFF, t)[0]).toBeCloseTo(2 * k, 12);
    }
    expect(projFlight(PROJ_CLIFF).time).toBeCloseTo(Math.sqrt(40 / g), 9);
    both("projectile-strobe", `lands ${n.cliffRange!.toFixed(2)} m away after ${n.cliffTime!.toFixed(2)} s`, `llega al suelo a ${n.cliffRange!.toFixed(2).replace(".", ",")} m`);
  });

  it("projectile-velocity: the part across never changes, the part up vanishes at the top, and the velocity is their sum along the path", () => {
    const T = projFlight(PROJ_BASIC).time;
    for (let k = 0; k <= 8; k++) expect(projStateAt(PROJ_BASIC, (k * T) / 8)[2]).toBeCloseTo(20 * Math.SQRT1_2, 12);
    expect(projStateAt(PROJ_BASIC, T / 2)[3]).toBeCloseTo(0, 9);
    expect(projStateAt(PROJ_BASIC, T)[3]).toBeCloseTo(-20 * Math.SQRT1_2, 9);
    both("projectile-velocity", "14.14 m/s", "14,14 m/s");
    both("projectile-velocity", `at ${n.basicTopTime!.toFixed(2)} s and ${n.basicTop!.toFixed(2)} m`, `en ${n.basicTopTime!.toFixed(2).replace(".", ",")} s y ${n.basicTop!.toFixed(2).replace(".", ",")} m`);
  });

  it("projectile-parabola: the top is halfway, at H = v₀² sin²θ/2g, and the ball lands at R = v₀² sin 2θ/g", () => {
    const f = projFlight(PROJ_BASIC);
    expect(f.apexX).toBeCloseTo(f.range / 2, 9);
    expect(f.apexHeight).toBeCloseTo(400 / 2 / (2 * g), 9);
    expect(f.range).toBeCloseTo(400 / g, 9);
    both("projectile-parabola", "H = 10.19 m", "H = 10,19 m");
    both("projectile-parabola", "R = 40.77 m after T = 2.88 s", "R = 40,77 m tras T = 2,88 s");
  });

  it("projectile-angles: complementary throws land together, 45° farthest", () => {
    const r = PROJ_ANGLES.map((a) => projFlight(projPreset("basic", { angle: a })).range);
    expect(r[0]).toBeCloseTo(r[4]!, 9);
    expect(r[1]).toBeCloseTo(r[3]!, 9);
    expect(Math.max(...r)).toBe(r[2]);
    both("projectile-angles", "at 75°, 19.02 m high, landing at 20.39 m", "a 75°, de 19,02 m de alto, que cae en 20,39 m");
  });

  it("projectile-linear: the top is past the middle and the path never passes x∞ = v₀ cos θ/k", () => {
    const f = projFlight(PROJ_LINEAR);
    const asym = projStateAt(PROJ_LINEAR, 0)[2] / (g / 20);
    expect(f.apexX).toBeGreaterThan(f.range / 2);
    expect(f.apexX).toBeCloseTo(n.linearTopX!, 9);
    expect(asym).toBeCloseTo(n.linearAsymptote!, 12);
    for (const { u } of projTrace(PROJ_LINEAR)) expect(u[0]).toBeLessThan(asym);
    both("projectile-linear", "x∞ = 28.83 m", "x∞ = 28,83 m");
    both("projectile-linear", "7.03 m high landing at 20.02 m", "7,03 m de alto que cae en 20,02 m");
  });

  it("projectile-steps: coarse steps land short, quarter-second steps within 6 cm, and the laboratory's steps where the results table says", () => {
    const fine = projFlight(PROJ_LIGHT);
    const coarse = projFlight(PROJ_LIGHT, 0.5);
    const quarter = projFlight(PROJ_LIGHT, 0.25);
    expect(fine.range).toBeCloseTo(n.lightRange!, 12);
    expect(fine.range - coarse.range).toBeGreaterThan(1.5);
    expect(fine.range - coarse.range).toBeLessThan(2);
    expect(Math.abs(fine.range - quarter.range)).toBeLessThan(0.06);
    expect(Math.abs(fine.range - projFlight(PROJ_LIGHT, 0.0005).range)).toBeLessThan(1e-9);
    both("projectile-steps", `lands ${coarse.range.toFixed(2)} m away`, `cae a ${coarse.range.toFixed(2).replace(".", ",")} m`);
  });

  it("projectile-ranges: more drag lowers the hump and moves its best angle further below 45°", () => {
    const base = projPreset("light", { speed: 25, angle: 45, law: "quadratic" });
    const best = RANGE_TERMINALS.map((vt) => projRangeCurve({ ...base, terminal: vt }).best);
    for (let i = 1; i < best.length; i++) {
      expect(best[i]!.angle).toBeLessThan(best[i - 1]!.angle);
      expect(best[i]!.range).toBeLessThan(best[i - 1]!.range);
    }
    expect(best[0]!.angle).toBeLessThan(45);
    expect(best[2]!.angle).toBeCloseTo(n.lightBest!, 9);
    both("projectile-ranges", `for vₜ = 10 m/s the best angle is ${n.lightBest!.toFixed(1)}°`, `para vₜ = 10 m/s el mejor ángulo es ${n.lightBest!.toFixed(1).replace(".", ",")}°`);
  });
});

describe("uniformly accelerated motion figures agree with the lessons' equations", () => {
  const { numbers: n } = UNIT_VALUES["uniform-acceleration"]!(".");
  const label = (id: string, locale: "en" | "es") => {
    const html = renderToStaticMarkup(createElement(FIGURES[id as keyof typeof FIGURES]!, { locale, numbers: UNIT_VALUES["uniform-acceleration"]!(DECIMAL[locale]).numbers }));
    return /aria-label="([^"]*)"/.exec(html)![1]!;
  };
  const both = (id: string, en: string, es: string) => {
    expect(label(id, "en")).toContain(en);
    expect(label(id, "es")).toContain(es);
  };
  const g = 9.81;

  it("accel-strobe: from rest at 2 m/s² the car is at t² every second, and the gaps are the odd numbers", () => {
    for (let t = 0; t <= 5; t++) expect(amStateA(AM_START, t)[0]).toBeCloseTo(t * t, 12);
    both("accel-strobe", "at 0, 1, 4, 9, 16 and 25 m", "a 0, 1, 4, 9, 16 y 25 m");
    both("accel-strobe", "1, 3, 5, 7 and 9 m", "1, 3, 5, 7 y 9 m");
  });

  it("accel-velocity: the ramp turns at 3 s and is back at 6 s, the braking car stops at 4 s", () => {
    both("accel-velocity", "zero at 3 s", "cero a los 3 s");
    both("accel-velocity", "bottom at 6 s", "rampa a los 6 s");
    both("accel-velocity", "zero at 4 s", "cero a los 4 s");
    both("accel-velocity", "10 + 1.5t", "10 + 1,5t");
  });

  it("accel-area: the rectangle v₀t and the triangle ½at² add up to the distance", () => {
    expect(10 * 8 + 0.5 * 1.5 * 64).toBeCloseTo(amStateA(AM_MOVING, 8)[0], 12);
    expect(n.movingRect).toBe(80);
    expect(n.movingTriangle).toBe(48);
    both("accel-area", "128 m", "128 m");
    both("accel-area", "v₀t = 80 m", "v₀t = 80 m");
    both("accel-area", "½at² = 48 m", "½at² = 48 m");
  });

  it("accel-tangent: the slope of x = t² at t is 2t", () => {
    for (const t of [2, 5, 8]) {
      const h = 1e-4;
      const slope = (amStateA(AM_START, t + h)[0] - amStateA(AM_START, t - h)[0]) / (2 * h);
      expect(slope).toBeCloseTo(2 * t, 6);
      expect(amStateA(AM_START, t)[1]).toBe(2 * t);
    }
    both("accel-tangent", "at 8 s, where x = 64 m, with slope 16 m/s", "a los 8 s, donde x = 64 m, con pendiente 16 m/s");
  });

  it("accel-stopping: d = v₀t_r + v₀²/2|a| for every speed", () => {
    for (const v of STOP_SPEEDS) {
      const s = amStopping(v);
      expect(s.reaction).toBeCloseTo(v, 12);
      expect(s.total).toBeCloseTo(v + (v * v) / 10, 9);
    }
    expect(amStopping(25).total).toBeCloseTo(n.reactionX!, 9);
    both("accel-stopping", "from 30 m/s, 30 m and then 90 m", "desde 30 m/s, 30 m y luego 90 m");
    both("accel-stopping", "from 15 m/s, 15 m and then 22.5 m", "desde 15 m/s, 15 m y luego 22,5 m");
  });

  it("accel-chase: they meet at 16 s, 384 m on, and the gap is widest, 96 m, at 8 s, where the tangent is parallel to the truck", () => {
    const s = amScene(AM_CHASE);
    const meet = s.meetings[s.meetings.length - 1]!;
    expect(meet.time).toBeCloseTo(n.chaseMeet!, 9);
    expect(s.equalSpeeds[0]!.gap).toBeCloseTo(n.chaseGap!, 9);
    expect(amStateA(AM_CHASE, 8)[1]).toBeCloseTo(amStateB(AM_CHASE, 8)[1], 12);
    expect(amCurve(AM_CHASE, 0, { mover: "B" }).every(([t, x]) => Math.abs(x - 24 * t) < 1e-9)).toBe(true);
    both("accel-chase", "meet again at 16 s, 384 m on", "se encuentran otra vez a los 16 s, a 384 m");
    both("accel-chase", "the widest gap, 96 m", "la mayor separación, 96 m");
  });

  it("accel-throw: the top at v₀/g and v₀²/2g, the pairs before and after it at the same height, and the landing at −v₀", () => {
    const s = amScene(AM_THROW);
    expect(s.turnA!.time).toBeCloseTo(15 / g, 12);
    for (const d of MIRROR_OFFSETS) expect(amStateA(AM_THROW, s.turnA!.time - d)[0]).toBeCloseTo(amStateA(AM_THROW, s.turnA!.time + d)[0], 9);
    both("accel-throw", "H = 11.47 m at t = 1.53 s", "H = 11,47 m en t = 1,53 s");
    both("accel-throw", "ground at 3.06 s", "suelo a los 3,06 s");
    both("accel-throw", "down to −15 m/s", "hasta −15 m/s");
  });
});

describe("Newton's laws figures agree with the lessons' equations", () => {
  const { numbers: n } = UNIT_VALUES["newtons-laws"]!(".");
  const label = (id: string, locale: "en" | "es") => {
    const html = renderToStaticMarkup(createElement(FIGURES[id as keyof typeof FIGURES]!, { locale, numbers: UNIT_VALUES["newtons-laws"]!(DECIMAL[locale]).numbers }));
    return /aria-label="([^"]*)"/.exec(html)![1]!;
  };
  const both = (id: string, en: string, es: string) => {
    expect(label(id, "en")).toContain(en);
    expect(label(id, "es")).toContain(es);
  };
  const g = 9.81;

  it("newton-inertia: no force keeps the velocity, a push of 8 N for 1 s leaves FT/m, friction stops the block at v₀/μₖg", () => {
    for (const t of [0, 2, 4, 6]) expect(nlState(NL_COAST, t)[1]).toBe(3);
    expect(nlState(NL_NUDGE, 1)[1]).toBeCloseTo((8 * 1) / 2, 12);
    expect(nlState(NL_NUDGE, 5)[1]).toBeCloseTo(4, 12);
    const stop = nlScene(NL_ROUGH).stops[0]!;
    expect(stop.time).toBeCloseTo(3 / (0.15 * g), 12);
    expect(stop.time).toBeCloseTo(n.roughStopTime!, 12);
    both("newton-inertia", "keeps its 3 m/s", "conserva sus 3 m/s");
    both("newton-inertia", "rises to 4 m/s at 1 s", "sube hasta 4 m/s en 1 s");
    both("newton-inertia", "zero at 2.04 s", "cero a los 2,04 s");
  });

  it("newton-mass: a = ΣF/m for every mass", () => {
    for (const m of [1, 2, 4]) for (const F of [2, 10, 12]) expect(nlAcceleration(m, F)).toBeCloseTo(F / m, 12);
    expect(nlAcceleration(2, 10)).toBe(n.pushA);
    both("newton-mass", "10 m/s² for 1 kg, 5 m/s² for 2 kg, 2.5 m/s² for 4 kg", "10 m/s² para 1 kg, 5 m/s² para 2 kg, 2,5 m/s² para 4 kg");
  });

  it("newton-pairs: on a level floor the normal force equals the weight of the 5 kg block", () => {
    const f = nlForces(NL_HOLD);
    expect(f.normal).toBe(f.weight);
    expect(f.weight).toBeCloseTo(5 * g, 12);
    expect(f.weight).toBeCloseTo(n.holdNormal!, 12);
    both("newton-pairs", "49.1 N each", "de 49,1 N cada una");
  });

  it("newton-slope: N balances mg cos θ and static friction balances mg sin θ on the 20° slope", () => {
    const f = nlForces(NL_PERCH);
    const th = (20 * Math.PI) / 180;
    expect(f.along).toBeCloseTo(2 * g * Math.sin(th), 12);
    expect(f.normal).toBeCloseTo(2 * g * Math.cos(th), 12);
    const first = nlScene(NL_PERCH).pieces[0]!;
    expect(first.motion).toBe(0);
    expect(first.friction).toBeCloseTo(f.along, 12);
    expect(f.along).toBeCloseTo(n.perchAlong!, 12);
    both("newton-slope", "mg = 19.6 N", "mg = 19,6 N");
    both("newton-slope", "mg sin θ = 6.7 N down the slope and mg cos θ = 18.4 N", "mg sen θ = 6,7 N pendiente abajo y mg cos θ = 18,4 N");
    both("newton-slope", "f = 6.7 N up the slope", "f = 6,7 N pendiente arriba");
  });

  it("newton-friction: static friction matches the push up to μₛN, then kinetic friction stays at μₖN", () => {
    const max = 0.4 * 5 * g;
    for (const F of [0, 5, 15, 19.6]) expect(frictionFor(F)).toEqual({ friction: F, slides: false });
    expect(frictionFor(max).slides).toBe(false);
    for (const F of [max + 1e-9, 20, 25, 30]) {
      expect(frictionFor(F).slides).toBe(true);
      expect(frictionFor(F).friction).toBeCloseTo(0.3 * 5 * g, 12);
    }
    expect(nlScene(NL_HOLD).holdMax).toBeCloseTo(n.holdMax!, 12);
    both("newton-friction", "μₛN = 19.6 N", "μₛN = 19,6 N");
    both("newton-friction", "μₖN = 14.7 N", "μₖN = 14,7 N");
    both("newton-friction", "a push of 15 N", "un empujón de 15 N");
  });
});

describe("mechanical work figures agree with the lessons' equations", () => {
  const { numbers: n } = UNIT_VALUES.work!(".");
  const label = (id: string, locale: "en" | "es") => {
    const html = renderToStaticMarkup(createElement(FIGURES[id as keyof typeof FIGURES]!, { locale, numbers: UNIT_VALUES.work!(DECIMAL[locale]).numbers }));
    return /aria-label="([^"]*)"/.exec(html)![1]!;
  };
  const both = (id: string, en: string, es: string) => {
    expect(label(id, "en")).toContain(en);
    expect(label(id, "es")).toContain(es);
  };
  const g = 9.81;

  it("work-angle: W = F d cos φ, positive below 90°, zero at 90°, negative beyond", () => {
    for (const phi of [0, 30, 60, 90, 120, 180]) expect(ropeWork(WK_PULL, phi)).toBeCloseTo(10 * 5 * Math.cos((phi * Math.PI) / 180), 12);
    expect(ropeWork(WK_PULL, 0)).toBe(n.pullW);
    expect(ropeWork(WK_PULL, 60)).toBeCloseTo(n.angleW!, 12);
    both("work-angle", "starts at 50 J, falls through 25 J at 60°", "empieza en 50 J, baja por 25 J a 60°");
    both("work-angle", "ends at −50 J at 180°", "termina en −50 J a 180°");
  });

  it("work-round-trip: gravity's work returns to zero at the start, friction's only falls", () => {
    const s = wkScene(WK_UPDOWN);
    const turn = s.turns[0]!;
    const back = s.returns[0]!;
    const th = (30 * Math.PI) / 180;
    expect(worksAt(WK_UPDOWN, turn.time).gravity).toBeCloseTo(-g * turn.x * Math.sin(th), 12);
    expect(worksAt(WK_UPDOWN, back.time).gravity).toBeCloseTo(0, 9);
    expect(worksAt(WK_UPDOWN, back.time).friction).toBeCloseTo(n.updownWf!, 9);
    const { friction } = workCurves(WK_UPDOWN);
    for (let i = 1; i < friction.length; i++) expect(friction[i]![1]).toBeLessThanOrEqual(friction[i - 1]![1] + 1e-12);
    // The net work is the change in kinetic energy at every sample.
    for (const t of [0.3, turn.time, 1.4, back.time]) {
      const w = worksAt(WK_UPDOWN, t);
      expect(w.net).toBeCloseTo(w.dK, 10);
    }
    both("work-round-trip", "falls to −10.7 J at 0.87 s", "baja a −10,7 J a los 0,87 s");
    both("work-round-trip", "back to zero at 1.90 s", "vuelve a cero a los 1,90 s");
    both("work-round-trip", "to −3.7 J at the return", "hasta −3,7 J al regreso");
  });

  it("work-braking: d = v₀²/(2μₖg), whatever the mass", () => {
    for (const mu of [0.4, 0.8]) for (const v of [1, 4, 8, 9]) expect(brakingDistance(v, mu)).toBeCloseTo((v * v) / (2 * mu * g), 10);
    expect(brakingDistance(WK_BRAKE.v0, WK_BRAKE.muK)).toBeCloseTo(n.brakeX!, 12);
    expect(brakingDistance(8, WK_BRAKE.muK)).toBeCloseTo(n.labFastX!, 10);
    both("work-braking", "2.04 m at 4 m/s and 8.15 m at 8 m/s", "2,04 m a 4 m/s y 8,15 m a 8 m/s");
  });

  it("work-area: the spring's work is the triangle under −kx, and the midpoint strips fill it exactly", () => {
    const x0 = WK_LAUNCH.x0;
    expect(wkSpring(WK_LAUNCH, x0)).toBeCloseTo(200 * 0.1, 12);
    expect(wkSpring(WK_LAUNCH, 0)).toBe(0);
    let strips = 0;
    for (let i = 0; i < 5; i++) strips += wkSpring(WK_LAUNCH, x0 + 0.02 * i + 0.01) * 0.02;
    expect(strips).toBeCloseTo(0.5 * 200 * 0.1 * 0.1, 12);
    expect(worksAt(WK_LAUNCH, wkScene(WK_LAUNCH).contacts[0]!.time).spring).toBeCloseTo(n.launchWe!, 12);
    both("work-area", "pushes with 20 N", "empuja con 20 N");
    both("work-area", "its area, 1 J", "su área, 1 J");
  });
});

describe("kinetic and potential energy figures agree with the lessons' equations", () => {
  const { numbers: n } = UNIT_VALUES["kinetic-potential-energy"]!(".");
  const label = (id: string, locale: "en" | "es") => {
    const html = renderToStaticMarkup(createElement(FIGURES[id as keyof typeof FIGURES]!, { locale, numbers: UNIT_VALUES["kinetic-potential-energy"]!(DECIMAL[locale]).numbers }));
    return /aria-label="([^"]*)"/.exec(html)![1]!;
  };
  const both = (id: string, en: string, es: string) => {
    expect(label(id, "en")).toContain(en);
    expect(label(id, "es")).toContain(es);
  };
  const g = 9.81;

  it("energy-square: K = ½mv², twice the speed four times the energy", () => {
    expect(EN_SPEEDS[1]).toBe(2 * EN_SPEEDS[0]);
    expect(enK(EN_CRUISE.m, EN_SPEEDS[0])).toBe(n.squareLow);
    expect(enK(EN_CRUISE.m, EN_SPEEDS[1])).toBe(n.squareHigh);
    expect(enE(EN_CRUISE)).toBe(n.cruiseK);
    both("energy-square", "16 J at 4 m/s and 64 J at 8 m/s", "16 J a 4 m/s y 64 J a 8 m/s");
  });

  it("energy-steps: the drops of the pieces add up to the whole height, whatever their slopes", () => {
    const parts = enPieces(EN_SLIDE);
    expect(parts).toHaveLength(5);
    for (let i = 1; i < parts.length; i++) expect(parts[i]!.drop).toBeLessThan(parts[i - 1]!.drop);
    expect(parts.reduce((s, q) => s + q.drop, 0)).toBeCloseTo(5, 12);
    expect(EN_SLIDE.m * g * 5).toBeCloseTo(n.slideU!, 12);
    both("energy-steps", "they add up to 5 m", "suman 5 m");
    both("energy-steps", "= 49.05 J", "= 49,05 J");
  });

  it("energy-zero: moving the zero shifts U_g and E by m g h_ref, and the turning points stay at 3 m and 9 m", () => {
    for (const x of [0, 2, 3, 6, 9, 12]) expect(enU(EN_ZERO, x)).toBeCloseTo(enU(EN_VALLEY, x) - g * 5, 12);
    expect(enE(EN_VALLEY)).toBeCloseTo(n.valleyE!, 12);
    expect(enE(EN_ZERO)).toBeCloseTo(0, 12);
    for (const p of [EN_VALLEY, EN_ZERO]) {
      expect(enReach(p).left).toBeCloseTo(3, 9);
      expect(enReach(p).right).toBeCloseTo(9, 9);
    }
    both("energy-zero", "from 98.1 J at the ends", "de 98,1 J en los extremos");
    both("energy-zero", "from 49.05 J down to −49.05 J", "de 49,05 J a −49,05 J");
  });

  it("energy-spring: U_e = ½kx² starts at 20 J and K = E − U_e grows to all of it at x = 0", () => {
    expect(enU(EN_LAUNCH, -0.2)).toBeCloseTo(0.5 * 1000 * 0.04, 12);
    expect(enE(EN_LAUNCH)).toBeCloseTo(n.launchU!, 12);
    expect(enE(EN_LAUNCH) - enU(EN_LAUNCH, -0.1)).toBeCloseTo(15, 12);
    expect(enU(EN_LAUNCH, 0)).toBe(0);
    expect(enU(EN_LAUNCH, 0.05)).toBe(0);
    both("energy-spring", "a black line at 20 J", "una recta negra en 20 J");
    both("energy-spring", "the kinetic energy there, 15 J", "la energía cinética ahí, 15 J");
  });

  it("energy-diagram: turning points where E meets U, and stable valleys around an unstable hilltop", () => {
    expect(enE(EN_TRAPPED)).toBe(n.trappedE);
    expect(enE(EN_OVER)).toBe(n.overE);
    expect(enReach(EN_TRAPPED).left).toBeCloseTo(n.trappedLeft!, 12);
    expect(enReach(EN_TRAPPED).right).toBeCloseTo(n.trappedRight!, 12);
    expect(enReach(EN_OVER).left).toBeCloseTo(n.overLeft!, 12);
    expect(enReach(EN_OVER).right).toBeCloseTo(n.overRight!, 12);
    for (const p of [EN_TRAPPED, EN_OVER]) for (const x of [enReach(p).left, enReach(p).right]) expect(enU(p, x)).toBeCloseTo(enE(p), 9);
    expect(enU(EN_TRAPPED, 6)).toBeCloseTo(n.hillU!, 12);
    expect(enRests(EN_TRAPPED).map((e) => e.kind)).toEqual(["stable", "unstable", "stable"]);
    both("energy-diagram", "whose top has U = 58.86 J", "cuya cima tiene U = 58,86 J");
    both("energy-diagram", "x = 1.49 m and x = 5.05 m", "x = 1,49 m y x = 5,05 m");
    both("energy-diagram", "x = 1.16 m and x = 10.74 m", "x = 1,16 m y x = 10,74 m");
  });
});

describe("conservation of energy figures agree with the lessons' equations", () => {
  const { numbers: n } = UNIT_VALUES["energy-conservation"]!(".");
  const label = (id: string, locale: "en" | "es") => {
    const html = renderToStaticMarkup(createElement(FIGURES[id as keyof typeof FIGURES]!, { locale, numbers: UNIT_VALUES["energy-conservation"]!(DECIMAL[locale]).numbers }));
    return /aria-label="([^"]*)"/.exec(html)![1]!;
  };
  const both = (id: string, en: string, es: string) => {
    expect(label(id, "en")).toContain(en);
    expect(label(id, "es")).toContain(es);
  };
  const g = 9.81;

  it("conservation-ledger: K + Q stays 18 J, and the patch takes μmg per meter", () => {
    const rows = csLedger();
    for (const r of rows) expect(r.K + r.Q).toBeCloseTo(18, 9);
    expect(rows[1].Q).toBeCloseTo(0.2 * g * 2, 9);
    expect(rows[2].Q).toBeCloseTo(n.patchQ!, 9);
    expect(rows[2].K).toBeCloseTo(n.patchK!, 9);
    both("conservation-ledger", "K = 14.08 J with Q = 3.92 J", "K = 14,08 J con Q = 3,92 J");
    both("conservation-ledger", "K = 10.15 J and Q = 7.85 J", "K = 10,15 J y Q = 7,85 J");
  });

  it("conservation-stopping: K falls in a straight line, μmg per meter, to zero at v₀²/(2μg)", () => {
    const { pts, d, perMeter } = csStopping();
    expect(d).toBeCloseTo(n.stopD!, 12);
    for (const [x, K] of pts) expect(K).toBeCloseTo(18 - perMeter * x, 9);
    expect(perMeter).toBeCloseTo(n.stopF!, 12);
    both("conservation-stopping", "down to zero at 6.12 m", "hasta cero en 6,12 m");
    both("conservation-stopping", "falling 2.94 J in each meter", "baja 2,94 J en cada metro");
  });

  it("conservation-swings: each turn lower than the one before, until friction holds the car", () => {
    const hs = csSwings();
    expect(hs[0]).toBe(5);
    expect(hs[1]).toBeCloseTo(n.valleyTurnH!, 12);
    expect(hs[2]).toBeCloseTo(n.valleyTurnH2!, 12);
    expect(hs[3]).toBeCloseTo(n.valleyTurnH3!, 12);
    for (let i = 1; i < hs.length; i++) expect(hs[i]).toBeLessThan(hs[i - 1]!);
    for (let i = 2; i < 6; i++) expect(hs[i]! / hs[i - 1]!).toBeLessThan(hs[i - 1]! / hs[i - 2]!);
    expect(hs).toHaveLength(7);
    expect(hs[6]).toBeCloseTo(n.valleyStopH!, 2);
    both("conservation-swings", "2.78, 1.52, 0.80, 0.37, 0.12 m", "2,78, 1,52, 0,80, 0,37, 0,12 m");
  });

  it("conservation-power: Q rises as K falls, at μmg|v|, and K is a parabola in t", () => {
    const d = csDissipation();
    expect(d.stop).toBeCloseTo(n.stopTime!, 12);
    expect(d.P0).toBeCloseTo(n.stopP0!, 12);
    d.K.forEach(([t, K], i) => {
      expect(K + d.Q[i]![1]).toBeCloseTo(18, 9);
      const v = t < d.stop ? 6 - 0.3 * g * t : 0;
      expect(K).toBeCloseTo(0.5 * v * v, 9);
    });
    both("conservation-power", "zero at 2.04 s", "cero en 2,04 s");
    both("conservation-power", "has the slope 17.66 W", "tiene la pendiente 17,66 W");
  });
});
