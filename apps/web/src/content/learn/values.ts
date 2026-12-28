import { dmath, ellipticK, formatFixed, formatScientific, frameTime, parseRunConfig, type Complex } from "@phasorama/sim-core";
import {
  hopfRho,
  lagrangeBounds,
  linearMeasuredPeriod,
  linearMeasuredRate,
  linearExactError,
  linearPlane,
  type LinearParams,
  lorenz,
  lorenzEquilibria,
  pendulum,
  powerLabel,
  separationAt,
  separationRate,
  swingPeriod,
  taylor,
  taylorCoefficients,
  taylorEvaluate,
  taylorRadius,
  taylorTruncationError,
  taylorValue,
  type LorenzParams,
  largeMuPeriod,
  measureCycle,
  smallMuPeriod,
  vanDerPol,
  type VdpParams,
  lotkaVolterra,
  lvEquilibria,
  lvJacobian,
  lvLyapunov,
  lvMeasureCycle,
  type LvParams,
  drivenOscillator,
  halfPowerPoints,
  measureSwing,
  peakOf,
  response,
  swingSoFar,
  type DrivenParams,
  finalSusceptible,
  herdThreshold,
  measureOutbreak,
  reproductionNumber,
  sir,
  sirGrowthRate,
  sirPeak,
  type SirParams,
} from "@phasorama/sims";
import { newtonBlock, workBlock, type BlockParams, type WorkParams } from "@phasorama/sims";
import { energyTrack, energyHeightAt, type EnergyParams } from "@phasorama/sims";
import { frictionTrack, frictionHeightAt, type FrictionParams } from "@phasorama/sims";
import type { RunConfig } from "@phasorama/sim-core";
import { linearMaps, mapsApply, mapsEllipseArea, mapsMeasureVector, type MapParams } from "@phasorama/sims";
import { LYAPUNOV_N } from "@phasorama/sims/logistic-map";
import { doubleWell, wellEnergy, wellEquilibria, wellMeasurePeriod, wellTrappedFrame, WELL_CRITICAL_FORCE, type WellParams } from "@phasorama/sims";
import { orbitCircularSpeed, orbitEscapeSpeed, orbitGM, orbitMeasurePeriod, orbitOf, orbits, orbitSweptArea, type OrbitParams } from "@phasorama/sims";
import {
  coupledEnergies,
  coupledExchange,
  coupledMeasureSwing,
  coupledModes,
  coupledNormal,
  coupledOscillators,
  coupledSteady,
  type CoupledParams,
} from "@phasorama/sims";
import { RIEMANN_DEFS, riemannLeadingError, riemannMeasuredOrder, riemannSum, type RiemannFunction, type RiemannRule } from "@phasorama/sims";
import {
  stringEnergies,
  stringStartEnergy,
  stringTiming,
  vibratingString,
  type StringParams,
} from "@phasorama/sims";
import { exact as projExact, launch as projLaunch, projectile, vacuumBest as projVacuumBest, type ProjectileParams } from "@phasorama/sims/projectile";
import { acceleratedMotion, type MotionParams } from "@phasorama/sims/accelerated-motion";
import {
  LOGISTIC_DOUBLINGS,
  LOGISTIC_ONSET_3,
  logisticAccumulation,
  logisticCycle2,
  logisticLyapunov,
  logisticMap,
  logisticOrbit,
  logisticPeriodOf,
  logisticSettle,
  logisticStep,
  type LogisticParams,
} from "@phasorama/sims";

/**
 * The numbers of each unit (ADR-030), computed from the same models the simulations run: lessons print them
 * with <Value of="name" />, questions with {{name}}, and numeric questions are graded against `numbers`.
 * Nothing in a lesson or a question is typed by hand, so a changed model cannot leave a stale number.
 */
export interface UnitValues {
  /** Formatted for a language's decimal mark, units included. */
  text: Record<string, string>;
  /** Raw values in SI units, for grading. */
  numbers: Record<string, number>;
}

const NBSP = "\u00a0";
const rad = (deg: number) => (deg * Math.PI) / 180;

/**
 * The pendulum unit's numbers: a 1 m pendulum on Earth (g = 9.81 m/s²) unless a name says otherwise, the Moon
 * at g = 1.62 m/s², and the wrong answers the questions expect from common mistakes (named *Mistake*).
 */
function pendulumValues(decimal: "." | ","): UnitValues {
  const earth = { g: 9.81, L: 1 };
  const moon = { g: 1.62, L: 1 };
  const f = (x: number, digits: number) => formatFixed(x, digits, decimal);
  // A space before % in Spanish, none in English.
  const pct = (x: number, digits: number) => `${f(x * 100, digits)}${decimal === "," ? `${NBSP}%` : "%"}`;
  const unit = (x: number, digits: number, u: string) => `${f(x, digits)}${NBSP}${u}`;
  const T0 = 2 * Math.PI * Math.sqrt(earth.L / earth.g);
  const ratio = (deg: number) => swingPeriod(earth, rad(deg)) / T0;
  const m170 = Math.sin(rad(170) / 2) ** 2;
  const T170 = swingPeriod(earth, rad(170));
  const T90 = swingPeriod(earth, rad(90));
  const T0Moon = 2 * Math.PI * Math.sqrt(moon.L / moon.g);
  const sinError = (deg: number) => (rad(deg) - Math.sin(rad(deg))) / Math.sin(rad(deg));
  const pushes = pendulum.presets["swing-or-spin"]?.initial ?? [];
  const step = pendulum.presets.large?.dt ?? Number.NaN;
  const secondsL = earth.g / Math.PI ** 2; // T0 = 2 s
  // The amplitude (degrees) where the exact period first exceeds T0 by a fraction `excess`.
  const amplitudeFor = (excess: number) => {
    let lo = 0.1;
    let hi = 179;
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      if (ratio(mid) - 1 < excess) lo = mid;
      else hi = mid;
    }
    return lo;
  };
  // The graph read in lesson 1 (figure "oscillation-reading"): its amplitude and period are inputs, chosen to be
  // read off its grid; the answers follow from them.
  const readAmplitude = 15;
  const readPeriod = 1.6;
  const L3s = earth.g * (3 / (2 * Math.PI)) ** 2;
  const spinPush = 7;
  const m60 = Math.sin(rad(60) / 2) ** 2;
  // Lesson 3's worked example: a pendulum a quarter of a meter long.
  const quarter = { g: earth.g, L: 0.25 };
  // The laboratory's presets: how long the small swing runs, and the damped preset's small-angle twin.
  const small = pendulum.presets.small!;
  const damped = pendulum.presets.damped!;
  const dampedGamma = damped.params?.gamma ?? Number.NaN;
  const dampedTwinPeriod = (2 * Math.PI) / Math.sqrt(earth.g / earth.L - dampedGamma ** 2 / 4);
  const numbers = {
    g: earth.g,
    gMoon: moon.g,
    L: earth.L,
    T0,
    omega0: Math.sqrt(earth.g / earth.L),
    f0: 1 / T0,
    T0NoTwoPiMistake: Math.sqrt(earth.L / earth.g),
    T0InvertedMistake: 2 * Math.PI * Math.sqrt(earth.g / earth.L),
    T0NoRootMistake: (2 * Math.PI * earth.L) / earth.g,
    secondsL,
    secondsLNoSquareMistake: (earth.g * 2) / (2 * Math.PI),
    secondsLNoPiSquaredMistake: (earth.g * 4) / (2 * Math.PI),
    T0Moon,
    moonRatio: T0Moon / T0,
    moonGRatioMistake: earth.g / moon.g,
    moonInverseMistake: T0 / T0Moon,
    T0MoonLinearMistake: (T0 * earth.g) / moon.g,
    T0MoonInvertedMistake: T0 * Math.sqrt(moon.g / earth.g),
    T0FourMetres: 2 * Math.PI * Math.sqrt(4 / earth.g),
    T0FourMetresLinearMistake: 4 * T0,
    ratio10: ratio(10),
    ratio30: ratio(30),
    ratio60: ratio(60),
    ratio90: ratio(90),
    ratio90SeriesMistake: 1 + rad(90) ** 2 / 16,
    ratio90NoFourMistake: ellipticK(0.5) / (2 * Math.PI),
    ratio120: ratio(120),
    ratio150: ratio(150),
    ratio170: T170 / T0,
    series30: 1 + rad(30) ** 2 / 16,
    T90,
    K90: ellipticK(0.5),
    T90SmallAngleMistake: T0,
    T90NoFourMistake: Math.sqrt(earth.L / earth.g) * ellipticK(0.5),
    m170,
    K170: ellipticK(m170),
    T170,
    sinError10: sinError(10),
    sinError30: sinError(30),
    tension60: 3 - 2 * Math.cos(rad(60)),
    tension60WeightMistake: 1,
    bottomSpeed60: Math.sqrt(2 * earth.g * earth.L * (1 - Math.cos(rad(60)))),
    separatrixSpeed: 2 * Math.sqrt(earth.g / earth.L),
    separatrixEnergy: 2 * earth.g * earth.L,
    push1: pushes[0]?.[1] ?? Number.NaN,
    push2: pushes[1]?.[1] ?? Number.NaN,
    presetStep: step,
    readAmplitude,
    readPeriod,
    readFrequency: 1 / readPeriod,
    readFrequencyHalfMistake: 1 / (readPeriod / 2),
    readFrequencyPeriodMistake: readPeriod,
    readFrequencyOmegaMistake: (2 * Math.PI) / readPeriod,
    sinError20: sinError(20),
    bottomSpeed60NoCosMistake: Math.sqrt(2 * earth.g * earth.L),
    amplitudeFor1pct: amplitudeFor(0.01),
    amplitudeFor01pct: amplitudeFor(0.001),
    L3s,
    L3sNoSquareMistake: (earth.g * 3) / (2 * Math.PI),
    L3sTwoPiNotSquaredMistake: (earth.g * 9) / (2 * Math.PI),
    series60: 1 + rad(60) ** 2 / 16,
    tension90: 3 - 2 * Math.cos(rad(90)),
    tension90WeightMistake: 1,
    tension90HalfMistake: 2 - Math.cos(rad(90)),
    spinPush,
    comparisonAmplitude: 120,
    m60,
    K60: ellipticK(m60),
    ratioSmallAngleMistake: 1,
    T10: T0 * ratio(10),
    smallRun: (small.frames ?? Number.NaN) * (small.substeps ?? Number.NaN) * (small.dt ?? Number.NaN),
    dampedGamma,
    dampedTwinPeriod,
    dampedTwinExcess: dampedTwinPeriod / T0 - 1,
    quarterL: quarter.L,
    omega0Quarter: Math.sqrt(quarter.g / quarter.L),
    T0Quarter: 2 * Math.PI * Math.sqrt(quarter.L / quarter.g),
    f0Quarter: 1 / (2 * Math.PI * Math.sqrt(quarter.L / quarter.g)),
  };
  const n = numbers;
  const text = {
    g: unit(n.g, 2, "m/s²"),
    gMoon: unit(n.gMoon, 2, "m/s²"),
    T0: unit(n.T0, 3, "s"),
    omega0: unit(n.omega0, 2, "rad/s"),
    f0: unit(n.f0, 3, "Hz"),
    secondsL: unit(n.secondsL, 3, "m"),
    secondsLcm: unit(n.secondsL * 100, 1, "cm"),
    T0Moon: unit(n.T0Moon, 2, "s"),
    moonRatio: f(n.moonRatio, 2),
    T0FourMetres: unit(n.T0FourMetres, 2, "s"),
    ratio10: f(n.ratio10, 4),
    ratio30: f(n.ratio30, 4),
    ratio60: f(n.ratio60, 3),
    ratio90: f(n.ratio90, 3),
    ratio120: f(n.ratio120, 3),
    ratio150: f(n.ratio150, 3),
    ratio170: f(n.ratio170, 2),
    error10: pct(n.ratio10 - 1, 2),
    error30: pct(n.ratio30 - 1, 1),
    error90: pct(n.ratio90 - 1, 0),
    series30: f(n.series30, 4),
    T90: unit(n.T90, 3, "s"),
    K90: f(n.K90, 4),
    m170: f(n.m170, 4),
    K170: f(n.K170, 4),
    T170: unit(n.T170, 3, "s"),
    sinError10: pct(n.sinError10, 2),
    sinError30: pct(n.sinError30, 1),
    tension60: f(n.tension60, 1),
    bottomSpeed60: unit(n.bottomSpeed60, 2, "m/s"),
    separatrixSpeed: unit(n.separatrixSpeed, 2, "rad/s"),
    separatrixEnergy: unit(n.separatrixEnergy, 2, "J/kg"),
    push1: unit(n.push1, 1, "rad/s"),
    push2: unit(n.push2, 1, "rad/s"),
    presetStep: unit(n.presetStep * 1000, 0, "ms"),
    readFrequency: unit(n.readFrequency, 3, "Hz"),
    readAmplitude: `${f(n.readAmplitude, 0)}°`,
    readPeriod: unit(n.readPeriod, 1, "s"),
    sinError20: pct(n.sinError20, 1),
    bottomSpeed60NoCos: unit(n.bottomSpeed60NoCosMistake, 2, "m/s"),
    amplitudeFor1pct: `${f(n.amplitudeFor1pct, 0)}°`,
    amplitudeFor01pct: `${f(n.amplitudeFor01pct, 0)}°`,
    L3s: unit(n.L3s, 2, "m"),
    series60: f(n.series60, 4),
    ratio60long: f(n.ratio60, 4),
    tension90: f(n.tension90, 1),
    spinPush: unit(n.spinPush, 1, "rad/s"),
    omegaMoon: unit(Math.sqrt(moon.g / moon.L), 2, "rad/s"),
    comparisonAmplitude: `${f(n.comparisonAmplitude, 0)}°`,
    ratio120long: f(n.ratio120, 3),
    T0Moon3: unit(n.T0Moon, 3, "s"),
    m60: f(n.m60, 2),
    K60: f(n.K60, 4),
    T10: unit(n.T10, 3, "s"),
    smallRun: unit(n.smallRun, 0, "s"),
    dampedGamma: unit(n.dampedGamma, 1, "s⁻¹"),
    dampedTwinPeriod: unit(n.dampedTwinPeriod, 3, "s"),
    dampedTwinExcess: pct(n.dampedTwinExcess, 2),
    quarterL: unit(n.quarterL, 2, "m"),
    omega0Quarter: unit(n.omega0Quarter, 2, "rad/s"),
    T0Quarter: unit(n.T0Quarter, 3, "s"),
    f0Quarter: unit(n.f0Quarter, 3, "Hz"),
  };
  return { text, numbers };
}

/** One run of the butterfly preset with another separation: when |δ| first reaches 1, and its growth rate. */
function lorenzDivergence(separation: number): { firstAboveOne: number; rate: number } {
  const preset = lorenz.presets["butterfly"]!;
  const params: LorenzParams = { ...lorenz.defaults, ...preset.params, separation };
  const run = lorenz.simulate(parseRunConfig(lorenz, { simId: lorenz.id, simVersion: lorenz.version, seed: 0, ...preset, params }));
  const tl = run.timeline[0]!;
  const d = Array.from({ length: run.frameCount }, (_, k) => separationAt(tl, k));
  const t = Array.from({ length: run.frameCount }, (_, k) => frameTime(run.config, k));
  const above = d.findIndex((v) => v >= 1);
  return { firstAboveOne: above < 0 ? Number.NaN : t[above]!, rate: separationRate(t, d) };
}

/**
 * The butterfly preset's start with another ρ: how many times the trajectory crosses from one wing to
 * the other (x changes sign) before it spirals in, and when it crosses for the last time.
 */
function lorenzWandering(rho: number): { switches: number; last: number } {
  const preset = lorenz.presets["butterfly"]!;
  const run = lorenz.simulate(parseRunConfig(lorenz, { simId: lorenz.id, simVersion: lorenz.version, seed: 0, ...preset, params: { ...lorenz.defaults, rho } }));
  const tl = run.timeline[0]!;
  let switches = 0;
  let last = 0;
  for (let k = 1; k < run.frameCount; k++) {
    if (Math.sign(tl[k * run.dim]!) !== Math.sign(tl[(k - 1) * run.dim]!)) {
      switches++;
      last = frameTime(run.config, k);
    }
  }
  return { switches, last };
}

/** Starts 10⁻¹ to 10⁻¹² apart (HORIZON_DIGITS), each run like the butterfly preset. */
export const HORIZON_DIGITS = Array.from({ length: 12 }, (_, i) => i + 1);

/**
 * The unit's numbers: the classic parameters, σ = 10, ρ = 28, β = 8/3 (a test pins them), unless a name says
 * otherwise; ρ = 10 and ρ = 0.5 are the spiral and rest presets. Wrong answers the questions expect from
 * common mistakes are named *Mistake*. The equations are dimensionless, so times and rates carry no unit: the
 * lessons count time in the model's time units (ADR-043).
 */
function lorenzValues(decimal: "." | ","): UnitValues {
  const f = (x: number, digits: number) => formatFixed(x, digits, decimal);
  const list = (xs: number[], digits: number) => xs.map((x) => f(x, digits)).join(decimal === "," ? "; " : ", ");
  const classic = lorenz.defaults;
  const eqs = lorenzEquilibria(classic);
  const cPlus = eqs.find((e) => e.id === "cPlus")!;
  const origin = eqs.find((e) => e.id === "origin")!;
  const real = (zs: Complex[]) => zs.filter((z) => z.im === 0).map((z) => z.re);
  const upper = (zs: Complex[]) => zs.find((z) => z.im > 0)!;
  const pair = upper(cPlus.eigenvalues);
  const nine = lorenzDivergence(-9);
  const twelve = lorenzDivergence(-12);
  const s = f;
  const spiralParams = { ...classic, ...lorenz.presets["spiral"]!.params };
  const restParams = { ...classic, ...lorenz.presets["rest"]!.params };
  const spiral = lorenzEquilibria(spiralParams).find((e) => e.id === "cPlus")!;
  const spiralPair = upper(spiral.eigenvalues);
  const rest = lorenzEquilibria(restParams).find((e) => e.id === "origin")!;
  const contraction = classic.sigma + 1 + classic.beta;
  const wander = lorenzWandering(20);
  const butterfly = lorenz.presets["butterfly"]!;
  // The prediction horizon: when |δ| first reaches 1 for each starting separation, and a least-squares line.
  const reach = HORIZON_DIGITS.map((d) => lorenzDivergence(-d).firstAboveOne);
  const meanD = HORIZON_DIGITS.reduce((a, d) => a + d, 0) / HORIZON_DIGITS.length;
  const meanT = reach.reduce((a, t) => a + t, 0) / reach.length;
  const perDigit =
    HORIZON_DIGITS.reduce((a, d, i) => a + (d - meanD) * (reach[i]! - meanT), 0) / HORIZON_DIGITS.reduce((a, d) => a + (d - meanD) ** 2, 0);
  const ln10 = dmath.ln(10);
  const numbers: Record<string, number> = {
    rhoH: hopfRho(classic),
    hopf16: hopfRho({ sigma: 16, beta: 4 }),
    hopf16NoThreeMistake: (16 * (16 + 4)) / (16 - 4 - 1),
    hopf16DenominatorMistake: (16 * (16 + 4 + 3)) / (16 + 4 + 1),
    c28: cPlus.point[0],
    c28NoBetaMistake: Math.sqrt(classic.rho - 1),
    c28NoRootMistake: classic.beta * (classic.rho - 1),
    rate: nine.rate,
    doubling: dmath.ln(2) / nine.rate,
    doublingEfoldMistake: 1 / nine.rate,
    doublingDecadeMistake: ln10 / nine.rate,
    horizon6: (6 * ln10) / nine.rate,
    horizon6NoLnMistake: 6 / nine.rate,
    horizon6TimesMistake: 6 * ln10 * nine.rate,
    turn10: (2 * Math.PI) / spiralPair.im,
    turn10NoTwoPiMistake: 1 / spiralPair.im,
    turn10InverseMistake: spiralPair.im / (2 * Math.PI),
    perDigit,
    perDigitIntercept: meanT - perDigit * meanD,
    ...Object.fromEntries(reach.map((t, i) => [`reach${HORIZON_DIGITS[i]}`, t])),
  };
  const text: Record<string, string> = {
    duration: s(butterfly.frames! * butterfly.substeps! * butterfly.dt!, 0),
    delta9: powerLabel(-9),
    delta12: powerLabel(-12),
    c28: f(cPlus.point[0], 2),
    z28: f(cPlus.point[2], 0),
    rhoH: f(numbers.rhoH!, 2),
    hopf16: f(numbers.hopf16!, 2),
    eigCReal: f(real(cPlus.eigenvalues)[0]!, 2),
    eigCRe: f(pair.re, 3),
    eigCIm: f(pair.im, 2),
    turn28: s((2 * Math.PI) / pair.im, 2),
    eigOrigin: list(real(origin.eigenvalues), 2),
    spiralC: `(${[spiral.point[0], spiral.point[1]].map((v) => f(v, 2)).concat(f(spiral.point[2], 0)).join(decimal === "," ? "; " : ", ")})`,
    eig10Real: f(real(spiral.eigenvalues)[0]!, 2),
    eig10Re: f(spiralPair.re, 3),
    eig10Im: f(spiralPair.im, 2),
    turn10: s(numbers.turn10!, 2),
    eigRest: list(real(rest.eigenvalues), 2),
    contraction: f(contraction, 2),
    volumePerTime: formatScientific(Math.exp(-contraction), 1, decimal),
    switches20: String(wander.switches),
    lastSwitch20: s(wander.last, 1),
    rate: f(nine.rate, 2),
    doubling: s(numbers.doubling!, 2),
    efold: s(1 / nine.rate, 2),
    perDecade: s(ln10 / nine.rate, 1),
    horizon6: s(numbers.horizon6!, 1),
    predicted9: s((9 * ln10) / nine.rate, 1),
    measured9: s(nine.firstAboveOne, 1),
    gain: s((3 * ln10) / nine.rate, 1),
    measured12: s(twelve.firstAboveOne, 1),
    later: s(twelve.firstAboveOne - nine.firstAboveOne, 1),
    perDigit: s(perDigit, 1),
    perDigitRate: f(ln10 / perDigit, 2),
    step: f(butterfly.dt!, 3),
    roundingFloor: powerLabel(Math.floor(dmath.log10(Number.EPSILON * spiral.point[2]))),
  };
  return { text, numbers };
}

/** The tolerance of the first worked example: ln 1.5 to six decimals. */
export const LN_TARGET = 5e-7;

/**
 * The unit's numbers. The worked examples: how many terms give ln 1.5 to six decimals (Lagrange's bound, then
 * the true error); the interval of convergence of arctan about a = 1/2; where Lagrange's bound gives up for
 * ln(1 + x). The questions' inputs (x = 0.1, 0.2, 0.5; a = 1) are chosen in the questions; the answers, and the
 * wrong answers that common mistakes give (named *Mistake*), are computed here.
 */
function taylorValues(decimal: "." | ","): UnitValues {
  const f = (x: number, digits: number) => formatFixed(x, digits, decimal);
  const sci = (x: number, digits = 1) => formatScientific(x, digits, decimal);
  const at = (fn: Parameters<typeof taylorCoefficients>[0], a: number, x: number, n: number) => taylorValue(taylorCoefficients(fn, a, n), a, x, n);
  const bounds = new Float64Array(21);
  lagrangeBounds("ln1p", 0, 0.5, 20, bounds, 1, 0);
  const n = bounds.findIndex((b) => b <= LN_TARGET);
  const tn = at("ln1p", 0, 0.5, n);
  const r = taylorRadius("atan", 0.5);
  // Left of −1/2 the bound for ln(1 + x) grows with n although the series converges: at x = −0.6, order 20.
  const far = new Float64Array(21);
  lagrangeBounds("ln1p", 0, -0.6, 20, far, 1, 0);
  const farError = Math.abs(taylorEvaluate("ln1p", -0.6) - at("ln1p", 0, -0.6, 20));
  const log = taylor.presets["log"]!;
  // sin x ≈ x − x³/6 at x = 1/2 and 1/4: the error, and Lagrange's bound with n = 3 and with n = 4 (T₃ = T₄).
  const sinBounds = new Float64Array(5);
  lagrangeBounds("sin", 0, 0.5, 4, sinBounds, 1, 0);
  const sinError = (x: number, order: number) => taylorTruncationError("sin", 0, x, order);
  // The smallest order whose bound (1/2)^(n+1)/(n+1) for ln 1.5 is below 10⁻³, and with the exponent off by one.
  const order3 = bounds.findIndex((b) => b <= 1e-3);
  const offByOne = Array.from({ length: 21 }, (_, k) => 0.5 ** k / k).findIndex((b, k) => k > 0 && b <= 1e-3);
  const cos = taylorCoefficients("cos", 0, 4);
  const ln = taylorCoefficients("ln1p", 0, 5);
  const numbers: Record<string, number> = {
    expT2: at("exp", 0, 0.1, 2),
    expT1Mistake: at("exp", 0, 0.1, 1),
    expNoFactorialMistake: 1 + 0.1 + 0.1 ** 2,
    sqrtT2: at("sqrt1p", 0, 0.2, 2),
    sqrtT1Mistake: at("sqrt1p", 0, 0.2, 1),
    sqrtSignMistake: 2 * at("sqrt1p", 0, 0.2, 1) - at("sqrt1p", 0, 0.2, 2),
    cosC4: cos[4]!,
    cosC4SignMistake: -cos[4]!,
    cosC4NoFactorialMistake: cos[4]! * 24,
    lnC5: ln[5]!,
    lnC5SignMistake: -ln[5]!,
    lnC5NoFactorialMistake: ln[5]! * 120,
    atanR1: taylorRadius("atan", 1),
    atanR1ZeroMistake: taylorRadius("atan", 0),
    geomR05: taylorRadius("geometric", 0.5),
    geomR05ZeroMistake: taylorRadius("geometric", 0),
    lnOrder3: order3,
    lnOrder3OffByOneMistake: offByOne,
    atanTo: 0.5 + r,
    atanToOldRadiusMistake: 0.5 + taylorRadius("atan", 0),
    atanToRadiusOnlyMistake: r,
  };
  const text: Record<string, string> = {
    logOrder: String(log.params?.order),
    nBefore: String(n - 1),
    nNeeded: String(n),
    boundBefore: sci(bounds[n - 1]!),
    boundAt: sci(bounds[n]!),
    errorAt: sci(taylorTruncationError("ln1p", 0, 0.5, n)),
    ln15: f(taylorEvaluate("ln1p", 0.5), 6),
    tn: f(tn, 6),
    atanR: f(r, 3),
    atanFrom: f(0.5 - r, 3),
    atanTo: f(0.5 + r, 3),
    atanR1: f(numbers.atanR1!, 3),
    farBound: f(far[20]!, 0),
    farError: sci(farError),
    sineError: sci(taylorTruncationError("sin", 0, 1, 15)),
    sinHalf: f(Math.sin(0.5), 6),
    sinT3Half: f(at("sin", 0, 0.5, 3), 6),
    sinT1Error: sci(sinError(0.5, 1)),
    sinT3Error: sci(sinError(0.5, 3), 2),
    sinT3QuarterError: sci(sinError(0.25, 3)),
    sinErrorRatio: f(sinError(0.5, 3) / sinError(0.25, 3), 0),
    sinBound3: sci(sinBounds[3]!, 2),
    sinBound4: sci(sinBounds[4]!, 2),
    errorBefore: sci(taylorTruncationError("ln1p", 0, 0.5, n - 1)),
    cosC4: f(numbers.cosC4!, 4),
    geomR05: f(numbers.geomR05!, 1),
    expT2: f(numbers.expT2!, 3),
    exp01: f(Math.exp(0.1), 6),
    sqrtT2: f(numbers.sqrtT2!, 3),
    sqrt12: f(Math.sqrt(1.2), 6),
    lnOrder3: String(order3),
    lnBoundOrder3: sci(bounds[order3]!),
    lnBoundBeforeOrder3: sci(bounds[order3 - 1]!),
    ln2: f(Math.LN2, 6),
    lnAtOne20: f(at("ln1p", 0, 1, 20), 6),
    // Past R: ln(1 + x) at x = 1.5, where every new term makes the polynomial worse.
    logError1At15: f(taylorTruncationError("ln1p", 0, 1.5, 1), 2),
    logError20At15: f(taylorTruncationError("ln1p", 0, 1.5, 20), 0),
  };
  return { text, numbers };
}

/** A preset of the linear-systems laboratory run as the laboratory runs it, with optional changes. */
function linearRun(preset: string, params: Partial<LinearParams> = {}, start?: readonly [number, number]) {
  const p = linearPlane.presets[preset]!;
  const initial = start ? [[...start], ...(p.initial ?? []).slice(1)] : p.initial;
  const config = parseRunConfig(linearPlane, {
    simId: linearPlane.id,
    simVersion: linearPlane.version,
    seed: 0,
    ...p,
    initial,
    params: { ...linearPlane.defaults, ...p.params, ...params },
  });
  return { config, run: linearPlane.simulate(config) };
}

/**
 * The linear-systems unit's numbers. The matrices are the laboratory's presets (a test checks that the lessons
 * print the same ones); the questions' own matrices and starts are their inputs. Answers, and the wrong answers
 * that common mistakes give (named *Mistake*), are computed here.
 */
function linearValues(decimal: "." | ","): UnitValues {
  const f = (x: number, digits: number) => formatFixed(x, digits, decimal);
  const list = (xs: number[], digits: number) => xs.map((x) => f(x, digits)).join(decimal === "," ? "; " : ", ");
  const pct = (x: number, digits: number) => `${f(x * 100, digits)}${decimal === "," ? `${NBSP}%` : "%"}`;
  const hours = (x: number, digits: number) => `${f(x, digits)}${NBSP}h`;
  const perHour = (x: number, digits: number) => `${f(x, digits)}${NBSP}h⁻¹`;
  const roots = (tau: number, det: number) => {
    const disc = tau * tau - 4 * det;
    return [(tau + Math.sqrt(disc)) / 2, (tau - Math.sqrt(disc)) / 2] as const;
  };

  // Lesson 1: the damped spring's velocity at (1, 2), and the check's at (−1, 1).
  const spring = linearPlane.presets["spiral"]!.params as LinearParams;
  const velocity = (u: readonly [number, number], A: LinearParams) => [A.a * u[0] + A.b * u[1], A.c * u[0] + A.d * u[1]] as const;
  const [vx, vy] = velocity([1, 2], spring);
  const [cx, cy] = velocity([-1, 1], spring);
  const [tx, ty] = velocity([-1, 1], { a: spring.a, b: spring.c, c: spring.b, d: spring.d });

  // Lesson 2: the node's followed start split along v₁ = (1, 1) and v₂ = (1, −2).
  const node = linearRun("node");
  const [x0, y0] = node.config.initial[0]!;
  const c2 = (x0! - y0!) / 3;
  const c1 = x0! - c2;
  const slow = c1 * Math.exp(-1);
  const fast = c2 * Math.exp(-4);
  // The check: A = [[3, 2], [2, 0]], τ = 3, Δ = −4.
  const [eigBig] = roots(3, -4);

  // Lesson 3: the damped spring, x'' + x' + 4x = 0, and the check's x'' + 2x' + 9x = 0.
  const tauS = spring.a + spring.d;
  const detS = spring.a * spring.d - spring.b * spring.c;
  const alpha = tauS / 2;
  const beta = Math.sqrt(4 * detS - tauS * tauS) / 2;
  const beta9 = Math.sqrt(4 * 9 - 2 * 2) / 2;

  // Lesson 4: the two-compartment model, rates per hour.
  const k12 = 0.5;
  const k21 = 0.25;
  const k10 = 0.3;
  const pkTau = -(k10 + k12) - k21;
  const pkDet = (k10 + k12) * k21 - k12 * k21;
  const [pkSlow, pkFast] = roots(pkTau, pkDet);

  // Lesson 5: what the laboratory measures.
  const saddle = linearRun("saddle");
  const line = linearRun("saddle", {}, [-1.2, 2.4]);
  const over = linearRun("node", { a: 0, b: 1, c: -4, d: -5 }, [1, 0]);
  const center = linearRun("center");
  const negative = linearRun("spiral", { d: 1 }, [0.2, 0]);
  const negBeta = Math.sqrt(4 * 4 - 1) / 2;
  const worstExact = Math.max(
    ...Object.keys(linearPlane.presets).flatMap((name) => {
      const { config, run } = linearRun(name);
      return run.timeline.map((_, i) => {
        const tl = run.timeline[i]!;
        return linearExactError(tl, config);
      });
    }),
  );

  // Final assessment: x'' + 2x' + 10x = 0 (λ = −1 ± 3i), and the spring's envelope e^{−t/2} down to 1 %.
  const numbers: Record<string, number> = {
    velocityCheck: Math.hypot(cx, cy),
    velocityCheckTransposeMistake: Math.hypot(tx, ty),
    velocityCheckSumMistake: Math.abs(cx) + Math.abs(cy),
    eigBig,
    eigBigNoHalfMistake: 2 * eigBig,
    eigBigSignMistake: (-3 + Math.sqrt(9 + 16)) / 2,
    springPeriod9: (2 * Math.PI) / beta9,
    springPeriod9UndampedMistake: (2 * Math.PI) / 3,
    springPeriod9NoTwoPiMistake: 1 / beta9,
    critical9: 2 * Math.sqrt(9),
    critical9NoTwoMistake: Math.sqrt(9),
    critical9SquareMistake: 4 * 9,
    finalPeriod: (2 * Math.PI) / 3,
    finalPeriodUndampedMistake: (2 * Math.PI) / Math.sqrt(10),
    finalPeriodInverseMistake: 3 / (2 * Math.PI),
    finalDecay: Math.log(100) / -alpha,
    finalDecayNoAlphaMistake: Math.log(100),
    finalDecayLog10Mistake: 2 / -alpha,
  };
  const text: Record<string, string> = {
    speedAt: f(Math.hypot(vx, vy), 2),
    velocityCheck: f(numbers.velocityCheck!, 2),
    nodeStart: `(${list([x0!, y0!], 1)})`,
    nodeC1: f(c1, 1),
    nodeC2: f(c2, 1),
    nodeX1: f(slow + fast, 3),
    nodeFastShare: pct(fast / (slow + fast), 1),
    eigBig: f(eigBig, 0),
    spiralAlpha: f(alpha, 1),
    spiralBeta: f(beta, 3),
    spiralPeriod: f((2 * Math.PI) / beta, 2),
    centerPeriod: f(Math.PI, 2),
    spiralShrink: f(Math.exp((2 * Math.PI * alpha) / beta), 3),
    springPeriod9: f(numbers.springPeriod9!, 2),
    beta9: f(beta9, 3),
    critical9: f(numbers.critical9!, 0),
    pkTrace: perHour(pkTau, 2),
    pkDet: `${f(pkDet, 3)}${NBSP}h⁻²`,
    pkDisc: `${f(pkTau * pkTau - 4 * pkDet, 4)}${NBSP}h⁻²`,
    pkFast: perHour(pkFast, 3),
    pkSlow: perHour(pkSlow, 4),
    pkHalfFast: hours(Math.LN2 / -pkFast, 2),
    pkHalfSlow: hours(Math.LN2 / -pkSlow, 1),
    saddleRate: f(linearMeasuredRate(saddle.run.timeline[0]!, saddle.config), 2),
    lineRate: f(linearMeasuredRate(line.run.timeline[0]!, line.config), 3),
    nodeRate: f(linearMeasuredRate(node.run.timeline[0]!, node.config), 2),
    overEig: list(over.run.scene.eigenvalues.map((z) => z.re), 0),
    centerMeasured: f(linearMeasuredPeriod(center.run.timeline[0]!, center.config), 4),
    negGrowth: f(Math.exp((2 * Math.PI * 0.5) / negBeta), 1),
    negRate: f(linearMeasuredRate(negative.run.timeline[0]!, negative.config), 2),
    worstExact: formatScientific(worstExact, 0, decimal),
    finalPeriod: f(numbers.finalPeriod!, 2),
    finalDecay: f(numbers.finalDecay!, 2),
  };
  return { text, numbers };
}

/** A preset of the Van der Pol laboratory run as the laboratory runs it, with optional changes of μ. */
export function vdpRun(preset: string, params: Partial<VdpParams> = {}) {
  const p = vanDerPol.presets[preset]!;
  const config = parseRunConfig(vanDerPol, {
    simId: vanDerPol.id,
    simVersion: vanDerPol.version,
    seed: 0,
    ...p,
    params: { ...vanDerPol.defaults, ...p.params, ...params },
  });
  const run = vanDerPol.simulate(config);
  return { config, run, cycles: run.timeline.map((tl) => measureCycle(tl, config)) };
}

/**
 * The settled cycle at any μ, the slider's range or beyond it (μ = 10 for lesson 3): from (2, 0), next to the
 * cycle, for 100 time units, measured on the last turn. The laboratory never runs μ > 5, so this builds the run
 * configuration itself rather than through the schema; a test checks every value against SciPy.
 */
export function vdpCycle(mu: number) {
  const config: RunConfig<VdpParams> = {
    simId: vanDerPol.id,
    simVersion: vanDerPol.version,
    seed: 0,
    params: { mu },
    initial: [[2, 0]],
    dt: 0.002,
    substeps: 10,
    frames: 5000,
  };
  return measureCycle(vanDerPol.simulate(config).timeline[0]!, config);
}

/**
 * The Van der Pol unit's numbers. The energy rate E' = μ(1 − x²)y², the eigenvalues (μ ± √(μ² − 4))/2 at the
 * origin, the averaged amplitude 2 and the period estimates are worked by hand in the lessons; the periods and
 * amplitudes the laboratory shows are measured on its runs. Wrong answers that common mistakes give are named
 * *Mistake*.
 */
function vdpValues(decimal: "." | ","): UnitValues {
  const f = (x: number, digits: number) => formatFixed(x, digits, decimal);
  const list = (xs: number[], digits: number) => xs.map((x) => f(x, digits)).join(decimal === "," ? "; " : ", ");
  const pct = (x: number, digits: number) => `${f(x * 100, digits)}${decimal === "," ? `${NBSP}%` : "%"}`;
  const rel = (a: number, b: number) => Math.abs(a - b) / b;
  const energyRate = (mu: number, x: number, y: number) => mu * (1 - x * x) * y * y;
  const eig = (mu: number) => {
    const d = mu * mu - 4;
    return d >= 0 ? [(mu + Math.sqrt(d)) / 2, (mu - Math.sqrt(d)) / 2] : [mu / 2, Math.sqrt(-d) / 2];
  };
  const growthPerTurn = (mu: number) => {
    const [a, b] = eig(mu);
    return Math.exp((2 * Math.PI * a!) / b!);
  };
  const slope = 3 - 2 * Math.LN2;

  // Lesson 1 and experiment 1: the weak preset, one start inside the cycle and one outside.
  const weak = vdpRun("weak");
  const [inner, outer] = weak.cycles;
  // Lesson 2: the portrait preset (μ = 1.5) and the origin at μ = 3.
  const portrait = vdpRun("portrait");
  const muP = portrait.config.params.mu;
  const [eRe, eIm] = eig(muP);
  // Lesson 3 and experiment 6: the relaxation preset (μ = 4), its estimate, and μ = 5 and 10.
  const relax = vdpRun("relaxation");
  const muR = relax.config.params.mu;
  const relax5 = vdpRun("relaxation", { mu: 5 });
  const cycle10 = vdpCycle(10);
  // Experiments 2 to 5.
  const harmonic = vdpRun("harmonic");
  const amp3 = vdpRun("portrait", { mu: 3 });
  const amp5 = vdpRun("portrait", { mu: 5 });
  const node = vdpRun("portrait", { mu: 2.5 });
  const weak15 = vdpRun("weak", { mu: 1.5 });
  const weak3 = vdpRun("weak", { mu: 3 });

  const numbers: Record<string, number> = {
    // Lesson 1's check: μ = 1 at (1.5, 2).
    energyRate: energyRate(1, 1.5, 2),
    energyRateNoSquareMistake: 1 * (1 - 1.5 * 1.5) * 2,
    energyRateSignMistake: -energyRate(1, 1.5, 2),
    // Lesson 2's checks: growth per turn of a small swing at μ = 0.5, and the cycle of ẍ − μ(1 − x²/9)ẋ + x = 0.
    smallGrowth: growthPerTurn(0.5),
    smallGrowthNoTwoPiMistake: Math.exp(eig(0.5)[0]! / eig(0.5)[1]!),
    smallGrowthBetaOneMistake: Math.exp(2 * Math.PI * eig(0.5)[0]!),
    scaledAmplitude: 6,
    scaledAmplitudeKneeMistake: 3,
    scaledAmplitudeVdpMistake: 2,
    // Lesson 3's check: one slow branch at μ = 4.
    branchTime: 4 * (1.5 - Math.LN2),
    branchTimeNoLogMistake: 4 * 1.5,
    branchTimeWholeMistake: 4 * slope,
    branchTimeLogSignMistake: 4 * (1.5 + Math.LN2),
    // Final assessment: μ = 2 at (0.5, −2); the relaxation estimate at μ = 8; doubling time at μ = 0.4.
    finalEnergy: energyRate(2, 0.5, -2),
    finalEnergyNoSquareMistake: 2 * (1 - 0.25) * -2,
    finalEnergySignMistake: -energyRate(2, 0.5, -2),
    finalRelax: largeMuPeriod(8),
    finalRelaxBranchMistake: largeMuPeriod(8) / 2,
    finalRelaxNoLogMistake: 3 * 8,
    finalDouble: Math.LN2 / 0.2,
    finalDoubleNoHalfMistake: Math.LN2 / 0.4,
    finalDoubleEfoldMistake: 1 / 0.2,
  };
  const text: Record<string, string> = {
    // Lesson 1.
    rateIn: f(energyRate(1, 0.5, 1), 2),
    rateOut: f(energyRate(1, 1.5, 1), 2),
    energyRate: f(numbers.energyRate!, 0),
    weakMu: f(weak.config.params.mu, 2),
    weakOuterStart: f(weak.config.initial[1]![0]!, 1),
    weakOuterFirst: f(outer!.peaks[0]!, 2),
    weakInnerFirst: f(inner!.peaks[0]!, 2),
    weakInnerAmp: f(inner!.amplitude, 3),
    weakOuterAmp: f(outer!.amplitude, 3),
    weakDuration: f(frameTime(weak.config, weak.config.frames), 0),
    // The readout's "change over the last turn" of the inner start: still growing at the end of the run.
    weakChange: `${inner!.change > 0 ? "+" : "−"}${f(Math.abs(inner!.change), 3)}`,
    // Lesson 2.
    portraitMu: f(muP, 1),
    portraitEig: `${f(eRe!, 2)} ± ${f(eIm!, 2)}i`,
    eig3: list(eig(3), 2),
    smallGrowth: f(numbers.smallGrowth!, 2),
    portraitAmp: f(portrait.cycles[0]!.amplitude, 3),
    portraitPeriod: f(portrait.cycles[0]!.period, 3),
    portraitEstimate: f(smallMuPeriod(muP), 3),
    portraitDiff: pct(rel(smallMuPeriod(muP), portrait.cycles[0]!.period), 1),
    weakPeriod: f(inner!.period, 3),
    weakEstimate: f(smallMuPeriod(weak.config.params.mu), 3),
    // Lesson 3.
    relaxMu: f(muR, 0),
    relaxPeriod: f(relax.cycles[0]!.period, 2),
    relaxEstimate: f(largeMuPeriod(muR), 2),
    relaxAmp: f(relax.cycles[0]!.amplitude, 3),
    slope: f(slope, 3),
    branchFactor: f(1.5 - Math.LN2, 3),
    branchTime: f(numbers.branchTime!, 2),
    period5: f(relax5.cycles[0]!.period, 2),
    estimate5: f(largeMuPeriod(5), 2),
    excess5: pct(relax5.cycles[0]!.period / largeMuPeriod(5) - 1, 0),
    period10: f(cycle10.period, 2),
    estimate10: f(largeMuPeriod(10), 2),
    excess10: pct(cycle10.period / largeMuPeriod(10) - 1, 0),
    // Laboratory.
    harmonicAmps: list(harmonic.cycles.map((c) => c.amplitude), 3),
    harmonicPeriod: f(harmonic.cycles[0]!.period, 3),
    twoPi: f(2 * Math.PI, 3),
    amp3: f(amp3.cycles[0]!.amplitude, 3),
    amp5: f(amp5.cycles[0]!.amplitude, 3),
    // Experiment 4 sets μ = 1.5 and then 3 on the weak preset; the differences are the readout's, |estimate − T| / T.
    weakDiff: formatScientific(rel(smallMuPeriod(weak.config.params.mu), inner!.period), 1, decimal),
    weakDiff15: pct(rel(smallMuPeriod(1.5), weak15.cycles[0]!.period), 1),
    weakDiff3: pct(rel(smallMuPeriod(3), weak3.cycles[0]!.period), 0),
    nodeEig: list(node.run.scene.equilibrium.eigenvalues.map((z) => z.re), 1),
    nodePeriod: f(node.cycles[0]!.period, 2),
    relaxDiff: pct(rel(largeMuPeriod(muR), relax.cycles[0]!.period), 0),
    relaxDiff5: pct(rel(largeMuPeriod(5), relax5.cycles[0]!.period), 0),
    // Questions.
    scaledAmplitude: f(numbers.scaledAmplitude!, 0),
    // Final assessment.
    finalEnergy: f(numbers.finalEnergy!, 0),
    finalRelax: f(numbers.finalRelax!, 2),
    finalDouble: f(numbers.finalDouble!, 2),
  };
  return { text, numbers };
}

/** A preset of the predator–prey laboratory run as the laboratory runs it, with optional changes of the rates or of the first start. */
export function lvRun(preset: string, params: Partial<LvParams> = {}, start?: readonly [number, number]) {
  const p = lotkaVolterra.presets[preset]!;
  const config = parseRunConfig(lotkaVolterra, {
    simId: lotkaVolterra.id,
    simVersion: lotkaVolterra.version,
    seed: 0,
    ...p,
    params: { ...lotkaVolterra.defaults, ...p.params, ...params },
    initial: start ? [start, ...p.initial!.slice(1)] : p.initial,
  });
  const run = lotkaVolterra.simulate(config);
  return { config, run, cycles: run.timeline.map((tl) => lvMeasureCycle(tl, config)) };
}

/**
 * The predator–prey unit's numbers. The rates at a point, V, the equilibria, the periods 2π/√(αγ) and the fished
 * and limited equilibria are worked by hand in the lessons; the periods, lags, averages, maxima and changes of V
 * the laboratory shows are measured on its runs, the way its results table measures them. Wrong answers that
 * common mistakes give are named *Mistake*.
 */
function lvValues(decimal: "." | ","): UnitValues {
  const f = (x: number, digits: number) => formatFixed(x, digits, decimal);
  // Up to `digits` decimals, without trailing zeros: 4, 1.2, 0.22.
  const g = (x: number, digits: number) => {
    const s = f(x, digits);
    return s.includes(decimal) ? s.replace(/0+$/, "").replace(/[.,]$/, "") : s;
  };
  // Spanish lists use "; ", because the comma is the decimal mark.
  const list = (xs: string[]) => xs.join(decimal === "," ? "; " : ", ");
  const pair = (a: number, b: number, digits = 2) => (decimal === "," ? `(${g(a, digits)}; ${g(b, digits)})` : `(${g(a, digits)}, ${g(b, digits)})`);
  const eig = (z: Complex) => `${Math.abs(z.re) < 5e-13 ? "" : f(z.re, 2)} ± ${f(Math.abs(z.im), 2)}i`;
  // The readout's "change of V over the run" for the first start.
  const vChange = (r: ReturnType<typeof lvRun>) => {
    const V = lvLyapunov(r.config.params)!;
    const tl = r.run.timeline[0]!;
    const n = r.config.frames;
    return V(tl[2 * n]!, tl[2 * n + 1]!) - V(tl[0]!, tl[1]!);
  };
  const vText = (dv: number) => (Math.abs(dv) < 1e-3 ? formatScientific(dv, 1, decimal) : `${dv > 0 ? "+" : "−"}${f(Math.abs(dv), 3)}`);
  const coexistence = (p: Partial<LvParams>) => lvEquilibria({ ...lotkaVolterra.defaults, ...p }).find((e) => e.role === "coexistence")!;

  // The example: α = 1, β = 0.5, γ = 1, δ = 0.25.
  const ex = lotkaVolterra.defaults;
  const xDot = (x: number, y: number) => x * (ex.alpha - ex.beta * y);
  const yDot = (x: number, y: number) => y * (ex.delta * x - ex.gamma);
  const V = lvLyapunov(ex)!;

  // Lessons 1 and 2, experiment 1: three closed orbits; the first start moved to (5, 2) and to (14, 2).
  const cycles = lvRun("cycles");
  const byStart = [...cycles.cycles.keys()].sort((a, b) => cycles.config.initial[a]![0]! - cycles.config.initial[b]![0]!);
  // The least prey on the orbit through (10, 2), read off the frames: within 10⁻³ of SciPy's minimum.
  const xMin10 = Math.min(...cycles.run.timeline[0]!.filter((_, i) => i % 2 === 0));
  const at5 = lvRun("cycles", {}, [5, 2]);
  const big = lvRun("cycles", {}, [14, 2]);
  const bigX = big.run.timeline[0]!.filter((_, i) => i % 2 === 0);
  // Lesson 2, experiment 2: the small orbit, and a start closer still.
  const small = lvRun("small");
  const at41 = lvRun("small", {}, [4.1, 2]);
  // Lesson 3, experiment 4: fishing at f = 0.3, and the equilibrium at f = 0.6.
  const fishing = lvRun("fishing");
  const fish = coexistence(fishing.config.params);
  const fish06 = coexistence({ ...fishing.config.params, fishing: 0.6 });
  const fishF = fishing.config.params.fishing;
  // Lesson 4, experiments 5 and 6: limited prey at K = 10, 40, 4.5 and 3.
  const limited = lvRun("limited");
  const lim = coexistence(limited.config.params);
  const k40 = coexistence({ ...limited.config.params, capacity: 40 });
  const k45 = coexistence({ ...limited.config.params, capacity: 4.5 });
  const starved = lvRun("limited", { capacity: 3 });
  const [j11, j12, j21, j22] = lvJacobian(limited.config.params, lim.x, lim.y);
  const limTau = j11 + j22;
  const limDet = j11 * j22 - j12 * j21;
  const limitedDv = vChange(limited);
  const yStar = (K: number) => (ex.alpha / ex.beta) * (1 - ex.gamma / ex.delta / K);
  // The final assessment's pair: α = 2, β = 0.4, γ = 0.6, δ = 0.1.
  const fin = { alpha: 2, beta: 0.4, gamma: 0.6, delta: 0.1 };

  const numbers: Record<string, number> = {
    // Lesson 1's check: the prey's rate at (6, 3).
    rate63x: xDot(6, 3),
    rate63xPerAnimalMistake: ex.alpha - ex.beta * 3,
    rate63xNoPredationMistake: ex.alpha * 6,
    // Lesson 2's check: small oscillations with α = 4 and γ = 1.
    smallT4: (2 * Math.PI) / Math.sqrt(4 * 1),
    smallT4NoRootMistake: (2 * Math.PI) / (4 * 1),
    smallT4InvertedMistake: 2 * Math.PI * Math.sqrt(4 * 1),
    // Lesson 3's check: the average prey when fishing at f = 0.5.
    fishPrey: (ex.gamma + 0.5) / ex.delta,
    fishPreySignMistake: (ex.gamma - 0.5) / ex.delta,
    fishPreyUnchangedMistake: ex.gamma / ex.delta,
    fishPreyPredatorMistake: (ex.alpha - 0.5) / ex.beta,
    // Lesson 4's check: the predators at the equilibrium with K = 20.
    coexistY: yStar(20),
    coexistNoLimitMistake: ex.alpha / ex.beta,
    coexistRatioMistake: (ex.alpha / ex.beta) * (ex.gamma / ex.delta / 20),
    coexistPreyMistake: ex.gamma / ex.delta,
    // Final assessment.
    finalPrey: fin.gamma / fin.delta,
    finalPreySwapMistake: fin.alpha / fin.beta,
    finalPreyInvertedMistake: fin.delta / fin.gamma,
    finalPeriod: (2 * Math.PI) / Math.sqrt(0.9 * 0.4),
    finalPeriodNoRootMistake: (2 * Math.PI) / (0.9 * 0.4),
    finalPeriodInvertedMistake: 2 * Math.PI * Math.sqrt(0.9 * 0.4),
    finalPeriodSumMistake: (2 * Math.PI) / (0.9 + 0.4),
    finalFish: (fin.alpha - 0.4) / fin.beta,
    finalFishSignMistake: (fin.alpha + 0.4) / fin.beta,
    finalFishUnchangedMistake: fin.alpha / fin.beta,
    finalFishPreyMistake: (fin.gamma + 0.4) / fin.delta,
    finalLimited: yStar(12),
    finalLimitedNoLimitMistake: ex.alpha / ex.beta,
    finalLimitedRatioMistake: (ex.alpha / ex.beta) * (ex.gamma / ex.delta / 12),
  };
  const text: Record<string, string> = {
    // Lesson 1.
    rate10x: g(xDot(10, 2), 2),
    rate10y: g(yDot(10, 2), 2),
    rate3x: g(xDot(3, 1), 2),
    rate3y: g(yDot(3, 1), 2),
    cyclesPeriod: f(cycles.cycles[0]!.period, 2),
    cyclesLag: f(cycles.cycles[0]!.lag, 2),
    rate63x: g(numbers.rate63x!, 2),
    // Lesson 2.
    v10: f(V(10, 2), 3),
    v45: f(V(4, 5), 3),
    vStar: f(V(ex.gamma / ex.delta, ex.alpha / ex.beta), 3),
    twoPi: f(2 * Math.PI, 3),
    smallPeriod: f(small.cycles[0]!.period, 3),
    // The three orbits of the cycles preset, smallest first: through (5, 2), (7, 2) and (10, 2).
    ...Object.fromEntries(byStart.flatMap((i, k) => [
      [`period${k + 1}`, f(cycles.cycles[i]!.period, 3)],
      [`meanX${k + 1}`, f(cycles.cycles[i]!.meanX, 3)],
      [`meanY${k + 1}`, f(cycles.cycles[i]!.meanY, 3)],
    ])),
    v82: f(V(8, 2), 3),
    v44: f(V(4, 4), 3),
    v43: f(V(4, 3), 3),
    v84: f(V(8, 4), 3),
    v22: f(V(2, 2), 3),
    smallT4: f(numbers.smallT4!, 2),
    // Lesson 3.
    xMin10: f(xMin10, 2),
    xMid10: f((xMin10 + cycles.config.initial[0]![0]!) / 2, 2),
    fishMeanX: g((ex.gamma + fishF) / ex.delta, 2),
    fishMeanY: g((ex.alpha - fishF) / ex.beta, 2),
    fishRunX: f(fishing.cycles[0]!.meanX, 3),
    fishRunY: f(fishing.cycles[0]!.meanY, 3),
    fishPrey: g(numbers.fishPrey!, 2),
    // Lesson 4.
    limitedX: g(lim.x, 2),
    limitedY: g(lim.y, 2),
    limitedTau: g(limTau, 2),
    limitedDet: g(limDet, 2),
    limitedEig: eig(lim.eigenvalues[0]),
    limitedPeaks: list(limited.cycles[0]!.preyPeaks.map((x) => f(x, 2))),
    limitedVChange: vText(limitedDv),
    coexistY: g(numbers.coexistY!, 2),
    // Laboratory.
    cyclesVChange: vText(vChange(cycles)),
    period5: f(at5.cycles[0]!.period, 2),
    smallLag: f(small.cycles[0]!.lag, 2),
    period41: f(at41.cycles[0]!.period, 3),
    bigXMin: f(Math.min(...bigX), 2),
    bigMeanX: f(big.cycles[0]!.meanX, 3),
    bigMeanY: f(big.cycles[0]!.meanY, 3),
    fishEq: pair(fish.x, fish.y),
    fishEqSwapped: pair((ex.gamma - fishF) / ex.delta, (ex.alpha + fishF) / ex.beta),
    fish06Eq: pair(fish06.x, fish06.y),
    limitedVDrop: f(-limitedDv, 3),
    k40Eq: pair(k40.x, k40.y),
    k40Eig: eig(k40.eigenvalues[0]),
    k45Eq: pair(k45.x, k45.y),
    starvedY: formatScientific(starved.run.timeline[0]!.at(-1)!, 1, decimal),
    // Final assessment.
    finalPrey: g(numbers.finalPrey!, 2),
    finalPeriod: f(numbers.finalPeriod!, 2),
    finalFish: g(numbers.finalFish!, 2),
    finalLimited: f(numbers.finalLimited!, 2),
  };
  return { text, numbers };
}

/** A preset of the driven oscillator's laboratory run as the laboratory runs it, with optional changes of the parameters or of the first start. */
export function resRun(preset: string, params: Partial<DrivenParams> = {}, start?: readonly [number, number]) {
  const p = drivenOscillator.presets[preset]!;
  const config = parseRunConfig(drivenOscillator, {
    simId: drivenOscillator.id,
    simVersion: drivenOscillator.version,
    seed: 0,
    ...p,
    params: { ...drivenOscillator.defaults, ...p.params, ...params },
    initial: start ? [start, ...p.initial!.slice(1)] : p.initial,
  });
  const run = drivenOscillator.simulate(config);
  return { config, run, swing: measureSwing(run.timeline[0]!, config) };
}

/**
 * The resonance unit's numbers. The amplitudes, lags, peaks, widths and beat periods are worked by hand in the
 * lessons from the formulas they derive; the amplitudes, lags and swings the laboratory shows are measured on its
 * runs, the way its results table measures them. Wrong answers that common mistakes give are named *Mistake*.
 */
function resValues(decimal: "." | ","): UnitValues {
  const f = (x: number, digits: number) => formatFixed(x, digits, decimal);
  // Up to `digits` decimals, without trailing zeros: 5, 0.25, 1.75.
  const g = (x: number, digits: number) => {
    const s = f(x, digits);
    return s.includes(decimal) ? s.replace(/0+$/, "").replace(/[.,]$/, "") : s;
  };
  const deg = (rad: number) => (rad * 180) / Math.PI;
  const amp = (p: DrivenParams, w = p.omega) => response(p, w)!.amplitude;
  const lag = (p: DrivenParams, w = p.omega) => deg(response(p, w)!.phase);
  const omegaD = (p: DrivenParams) => Math.sqrt(p.omega0 * p.omega0 - (p.gamma * p.gamma) / 4);
  const xs = (r: ReturnType<typeof resRun>, i = 0) => r.run.timeline[i]!.filter((_, j) => j % 2 === 0);
  const at = (r: ReturnType<typeof resRun>, t: number) => Math.round(t / (r.config.dt * r.config.substeps));

  // The example: ω₀ = 2 rad/s, γ = 0.4 s⁻¹, F = 1 m/s², ω = 1.5 rad/s, the transient preset.
  const ex = drivenOscillator.defaults;
  const wd = omegaD(ex);
  const trans = resRun("transient");
  // The gap between the two starts, largest over one free period around t = 20 s.
  const h = trans.config.dt * trans.config.substeps;
  const [x0, x1] = [xs(trans, 0), xs(trans, 1)];
  const half = Math.ceil(Math.PI / wd / h);
  let gap20 = 0;
  for (let k = at(trans, 20) - half; k <= at(trans, 20) + half; k++) gap20 = Math.max(gap20, Math.abs(x0[k]! - x1[k]!));
  const transNeg = resRun("transient", {}, [-1.5, 0]);
  // Lesson 2: the fast drive, ω = 2ω₀.
  const fast = resRun("fast");
  const fast6 = { ...fast.config.params, omega: 6 };
  // Lesson 3: the peak of the example's curve, its half-power points, and the resonance preset (Q = 10).
  const peak = peakOf(ex)!;
  const [lo, hi] = halfPowerPoints(ex);
  const res = resRun("resonance");
  const resP = res.config.params;
  const res19 = { ...resP, omega: 1.9 };
  const damp04 = resRun("resonance", { gamma: 0.4 });
  const damp01 = resRun("resonance", { gamma: 0.1 });
  // Lesson 4: beats from rest at ω = 1.8 with γ = 0.05; the envelope read off the swing's maxima.
  const beats = resRun("beats");
  const bP = beats.config.params;
  const beatPeriod = (2 * Math.PI) / (omegaD(bP) - bP.omega);
  const maxIn = (t0: number, t1: number) => Math.max(...beats.swing.maxima.filter((_, i) => beats.swing.maxTimes[i]! >= t0 && beats.swing.maxTimes[i]! < t1));
  const minIn = (t0: number, t1: number) => Math.min(...beats.swing.maxima.filter((_, i) => beats.swing.maxTimes[i]! >= t0 && beats.swing.maxTimes[i]! < t1));
  const undamped = resRun("resonance", { gamma: 0 });
  const uLast = undamped.swing.maxTimes.length - 1;
  const undamped19 = resRun("resonance", { gamma: 0, omega: 1.9 });
  const end = (r: ReturnType<typeof resRun>) => r.config.frames * r.config.dt * r.config.substeps;

  const numbers: Record<string, number> = {
    // Lesson 1's check: the transient's time to shrink by e with γ = 0.5 s⁻¹.
    decayCheck: 2 / 0.5,
    decayCheckInverseMistake: 1 / 0.5,
    decayCheckRateMistake: 0.5 / 2,
    // Lesson 2's check: ω₀ = 2, γ = 1, F = 3, ω = 1.5.
    ampCheck: 3 / Math.hypot(4 - 2.25, 1.5),
    ampCheckNoDampingMistake: 3 / (4 - 2.25),
    ampCheckNoRootMistake: 3 / (Math.pow(4 - 2.25, 2) + Math.pow(1.5, 2)),
    ampCheckOmegaMistake: 3 / Math.hypot(4 - 1.5, 1.5),
    // Lesson 3's check: ω₀ = 1000 rad/s, half-power width 20 rad/s.
    qCheck: 1000 / 20,
    qCheckInvertedMistake: 20 / 1000,
    qCheckHalfWidthMistake: 1000 / 10,
    // Lesson 4's check: ω₀ = 10 rad/s, ω = 9.5 rad/s, light damping.
    beatCheck: (2 * Math.PI) / 0.5,
    beatCheckSumMistake: (2 * Math.PI) / 19.5,
    beatCheckNoTwoPiMistake: 1 / 0.5,
    beatCheckEnvelopeMistake: (4 * Math.PI) / 0.5,
    // Final assessment.
    finalAmp: 2 / (0.8 * 4),
    finalAmpStaticMistake: 2 / 16,
    finalAmpNoOmegaMistake: 2 / 0.8,
    finalAmpSquareMistake: 2 / (0.8 * 16),
    finalWidth: 10 / 20,
    finalWidthInvertedMistake: 20 / 10,
    finalWidthProductMistake: 10 * 20,
    finalWidthHalfMistake: 10 / 20 / 2,
    finalBeat: (2 * Math.PI) / 0.3,
    finalBeatNoTwoPiMistake: 1 / 0.3,
    finalBeatSumMistake: (2 * Math.PI) / 12.3,
    finalBeatEnvelopeMistake: (4 * Math.PI) / 0.3,
  };
  const text: Record<string, string> = {
    // Lesson 1.
    exOmegaD: f(wd, 3),
    exFreePeriod: f((2 * Math.PI) / wd, 2),
    decayTime: g(2 / ex.gamma, 2),
    exAmp: f(amp(ex), 3),
    exPhase: f(lag(ex), 1),
    gap20: f(gap20, 3),
    fade25: f(Math.exp(-5), 4),
    decayCheck: g(numbers.decayCheck!, 2),
    // Lesson 2.
    exReal: g(ex.omega0 ** 2 - ex.omega ** 2, 2),
    exImag: g(ex.gamma * ex.omega, 2),
    exModulus: f(Math.hypot(ex.omega0 ** 2 - ex.omega ** 2, ex.gamma * ex.omega), 2),
    staticAmp: g(ex.force / ex.omega0 ** 2, 3),
    resAmp: g(amp(ex, ex.omega0), 3),
    fastAmp: f(amp(fast.config.params), 4),
    fastPhase: f(lag(fast.config.params), 1),
    fastNoDamp: f(ex.force / (fast.config.params.omega ** 2 - ex.omega0 ** 2), 4),
    ampCheck: f(numbers.ampCheck!, 3),
    // Lesson 3.
    peakOmega: f(peak.omega, 3),
    peakAmp: f(peak.amplitude, 3),
    qEx: g(ex.omega0 / ex.gamma, 2),
    halfLo: f(lo, 3),
    halfHi: f(hi, 3),
    width: g(hi - lo, 3),
    powerMax: g((ex.force * ex.force) / (2 * ex.gamma), 3),
    noPeakGamma: f(Math.SQRT2 * ex.omega0, 2),
    resQ: g(resP.omega0 / resP.gamma, 2),
    resPresetAmp: g(amp(resP), 3),
    resPresetDecay: g(2 / resP.gamma, 2),
    resMeasuredAmp: f(res.swing.amplitude, 3),
    resMeasuredPhase: f(deg(res.swing.phase), 1),
    qCheck: g(numbers.qCheck!, 2),
    // Lesson 4.
    beatsAmp: f(amp(bP), 3),
    beatsTwoA: f(2 * amp(bP), 3),
    beatPeriod: f(beatPeriod, 1),
    beatHalf: f(beatPeriod / 2, 1),
    beatsMax1: f(maxIn(0, beatPeriod), 2),
    beatsMin1: f(minIn(0.5 * beatPeriod, 1.5 * beatPeriod), 2),
    beatsMax2: f(maxIn(beatPeriod, 2 * beatPeriod), 2),
    beatsEndAmp: f(beats.swing.amplitude, 3),
    beatsLeft: f(Math.exp((-bP.gamma * end(beats)) / 2), 2),
    undampedSlope: g(resP.force / (2 * resP.omega0), 3),
    undamped60: g((resP.force * end(undamped)) / (2 * resP.omega0), 2),
    reach95: f((2 * Math.log(20)) / resP.gamma, 0),
    resAt30: f(swingSoFar(res.run, at(res, 30)), 2),
    beatCheck: f(numbers.beatCheck!, 2),
    // Laboratory.
    transMeasuredAmp: f(trans.swing.amplitude, 3),
    transMeasuredPhase: f(deg(trans.swing.phase), 1),
    transNegAmp: f(transNeg.swing.amplitude, 3),
    res19Amp: f(amp(res19), 3),
    res19Phase: f(lag(res19), 1),
    fastMeasuredAmp: f(fast.swing.amplitude, 4),
    fastMeasuredPhase: f(deg(fast.swing.phase), 1),
    fast6Amp: f(amp(fast6), 4),
    fast6Phase: f(lag(fast6), 1),
    beatPeriod19: f((2 * Math.PI) / (omegaD(bP) - 1.9), 0),
    damp04Amp: f(damp04.swing.amplitude, 3),
    damp01Theory: g(amp({ ...resP, gamma: 0.1 }), 2),
    damp01Amp: f(damp01.swing.amplitude, 2),
    undampedLastMax: f(undamped.swing.maxima[uLast]!, 2),
    undampedLastT: f(undamped.swing.maxTimes[uLast]!, 1),
    undampedEnvLast: f((resP.force * undamped.swing.maxTimes[uLast]!) / (2 * resP.omega0), 2),
    undamped19Bound: f((2 * resP.force) / (resP.omega0 ** 2 - 1.9 ** 2), 2),
    undamped19Max: f(Math.max(...xs(undamped19).map(Math.abs)), 2),
    // Final assessment.
    finalAmp: g(numbers.finalAmp!, 3),
    finalWidth: g(numbers.finalWidth!, 2),
    finalBeat: f(numbers.finalBeat!, 1),
  };
  return { text, numbers };
}

/** A run of one of the epidemic's presets, with the first start's s₀ moved if asked, and each start's outbreak measured. */
export function sirRun(preset: string, params: Partial<SirParams> = {}, s0?: number) {
  const p = sir.presets[preset]!;
  const initial = s0 === undefined ? p.initial! : [[s0, p.initial![0]![1]!], ...p.initial!.slice(1)];
  const config = parseRunConfig(sir, {
    simId: sir.id,
    simVersion: sir.version,
    seed: 0,
    ...p,
    params: { ...sir.defaults, ...p.params, ...params },
    initial,
  });
  const run = sir.simulate(config);
  return { config, run, outbreaks: run.timeline.map((tl) => measureOutbreak(tl, config)) };
}

/**
 * The epidemic unit's numbers. Shares of the population are printed as percentages, and numeric answers in
 * percent are graded in percent. The rates, the peak formula, the final-size equation and the thresholds are
 * worked by hand in the lessons; the peak days, the peaks and the shares infected the laboratory shows are
 * measured on its runs, the way its results table measures them. Wrong answers that common mistakes give are
 * named *Mistake*.
 */
function sirValues(decimal: "." | ","): UnitValues {
  const f = (x: number, digits: number) => formatFixed(x, digits, decimal);
  const pct = (x: number, digits = 1) => `${f(x * 100, digits)}${decimal === "," ? `${NBSP}%` : "%"}`;
  const ex = sir.defaults;
  const R0 = reproductionNumber(ex);
  const R = (r0: number): SirParams => ({ beta: r0 * 0.2, gamma: 0.2 });
  // "Nearly everyone susceptible": the formulas' limit i₀ → 0, s₀ → 1.
  const fresh = (r0: number) => ({ peak: sirPeak(R(r0), 1 - 1e-12, 1e-12).i, infected: 1 - finalSusceptible(R(r0), 1 - 1e-12, 1e-12) });

  // Lesson 1 and experiment 1: the outbreak, 0.1 % infectious at the start.
  const outbreak = sirRun("outbreak");
  const ob = outbreak.outbreaks[0]!;
  const [s0, i0] = outbreak.config.initial[0]! as [number, number];
  const sEnd = finalSusceptible(ex, s0, i0);
  // Lesson 2: the early growth, and the day the infectious share first doubles, read off the frames (exact for
  // exponential growth between two frames).
  const lambda = sirGrowthRate(ex, s0);
  const tl = outbreak.run.timeline[0]!;
  const h = frameTime(outbreak.config, 1);
  let doubled = Number.NaN;
  for (let k = 0; k < outbreak.config.frames; k++)
    if (tl[2 * k + 3]! >= 2 * i0) {
      doubled = (k + Math.log((2 * i0) / tl[2 * k + 1]!) / Math.log(tl[2 * k + 3]! / tl[2 * k + 1]!)) * h;
      break;
    }
  // Lesson 3: the final-size equation solved by repeating x ← s₀ exp(−R₀(s₀ + i₀ − x)) from x = 0.
  const iterate: number[] = [0];
  for (let n = 0; n < 4; n++) iterate.push(s0 * Math.exp(-R0 * (s0 + i0 - iterate[n]!)));
  const pk = sirPeak(ex, s0, i0);
  // Lesson 4 and experiments 3 to 6.
  const vacc = sirRun("vaccination");
  const [v0, v40, v65] = vacc.outbreaks as [ReturnType<typeof measureOutbreak>, ReturnType<typeof measureOutbreak>, ReturnType<typeof measureOutbreak>];
  const s65 = vacc.config.initial[2]![0]!;
  const dist = sirRun("distancing");
  const slow = sirRun("slow");
  const beta06 = sirRun("outbreak", { beta: 0.6 }).outbreaks[0]!;
  const peaks = sirRun("peaks").outbreaks;
  const s35 = sirRun("outbreak", {}, 0.35).outbreaks[0]!;
  const s50 = sirRun("outbreak", {}, 0.5).outbreaks[0]!;

  const numbers: Record<string, number> = {
    // Lesson 1: the rates at (0.9, 0.05), and the check's at (0.6, 0.1), per day.
    rateNew: ex.beta * 0.9 * 0.05,
    rateRecover: ex.gamma * 0.05,
    rateI: ex.beta * 0.9 * 0.05 - ex.gamma * 0.05,
    rateCheck: ex.beta * 0.6 * 0.1 - ex.gamma * 0.1,
    rateCheckNoRecoveryMistake: ex.beta * 0.6 * 0.1,
    rateCheckPerCaseMistake: ex.beta * 0.6 - ex.gamma,
    outbreakPeakDay: ob.peakTime,
    outbreakPeak: ob.peakI,
    outbreakInfected: ob.infected,
    outbreakSEnd: sEnd,
    // Lesson 2: R₀ of the check (β = 0.3, γ = 0.1), and the doubling times.
    growth: lambda,
    doubling: Math.LN2 / lambda,
    doublingMeasured: doubled,
    r0Check: 0.3 / 0.1,
    r0CheckInvertedMistake: 0.1 / 0.3,
    r0CheckDifferenceMistake: 0.3 - 0.1,
    doublingCheck: Math.LN2 / (0.6 - 0.25),
    doublingCheckEFoldMistake: 1 / (0.6 - 0.25),
    doublingCheckNoRecoveryMistake: Math.LN2 / 0.6,
    lowEffective: R0 * 0.35,
    // Lesson 3: the peak, the overshoot and the final size, and the checks at R₀ = 2 (graded in percent).
    peakFormula: pk.i,
    peakRecovered: 1 - pk.s - pk.i,
    iterate1: iterate[1]!,
    iterate2: iterate[2]!,
    iterate3: iterate[3]!,
    iterate4: iterate[4]!,
    overshoot: pk.s - sEnd,
    peakCheck: 100 * fresh(2).peak,
    peakCheckHerdMistake: 100 * (1 - 1 / 2),
    peakCheckNoOneMistake: 100 * (1 - Math.log(2) / 2),
    finalCheck: fresh(2).infected,
    finalCheckS: 1 - fresh(2).infected,
    // Lesson 4: vaccinating 0 %, 40 % and 65 %; fewer contacts; a longer infection; the check at R₀ = 4.
    herd: herdThreshold(ex),
    vacc40Peak: v40.peakI,
    vacc40PeakDay: v40.peakTime,
    vacc40Infected: v40.infected,
    vacc65Effective: R0 * s65,
    vacc65Infected: v65.infected,
    vacc65Chain: i0 / (1 - R0 * s65),
    vacc0Infected: v0.infected,
    distR0: reproductionNumber(dist.config.params),
    distPeak: dist.outbreaks[0]!.peakI,
    distPeakDay: dist.outbreaks[0]!.peakTime,
    distInfected: dist.outbreaks[0]!.infected,
    distHerd: herdThreshold(dist.config.params),
    distSEnd: finalSusceptible(dist.config.params, s0, i0),
    slowPeak: slow.outbreaks[0]!.peakI,
    slowPeakDay: slow.outbreaks[0]!.peakTime,
    herdCheck: 100 * (1 - 1 / 4),
    herdCheckInvertedMistake: 100 / 4,
    // The laboratory.
    beta06Peak: beta06.peakI,
    beta06PeakDay: beta06.peakTime,
    peaks2Peak: peaks[1]!.peakI,
    peaks2PeakDay: peaks[1]!.peakTime,
    peaks3Peak: peaks[2]!.peakI,
    peaks3PeakDay: peaks[2]!.peakTime,
    s35Infected: s35.infected,
    s50Peak: s50.peakI,
    s50PeakDay: s50.peakTime,
    s50EndI: s50.end.i,
    // The final assessment: β = 0.45, γ = 0.15, so R₀ = 3; halving β of the example gives R₀ = 1.25.
    finalR0: 0.45 / 0.15,
    finalR0InvertedMistake: 0.15 / 0.45,
    finalHerd: 100 * (1 - 1 / 3),
    finalHerdInvertedMistake: 100 / 3,
    finalPeak: 100 * fresh(3).peak,
    finalPeakHerdMistake: 100 * (1 - 1 / 3),
    finalInfected3: fresh(3).infected,
    halvedInfected: fresh(1.25).infected,
  };
  const text: Record<string, string> = {
    rateNew: f(numbers.rateNew!, 4),
    rateRecover: f(numbers.rateRecover!, 2),
    rateI: f(numbers.rateI!, 4),
    rateCheck: f(numbers.rateCheck!, 2),
    outbreakPeakDay: f(ob.peakTime, 1),
    outbreakPeak: pct(ob.peakI),
    outbreakInfected: pct(ob.infected),
    outbreakSEnd: pct(sEnd),
    growth: f(lambda, 4),
    doubling: f(numbers.doubling!, 2),
    doublingMeasured: f(doubled, 2),
    r0Check: f(3, 0),
    doublingCheck: f(numbers.doublingCheck!, 2),
    lowEffective: f(numbers.lowEffective!, 3),
    peakFormula: pct(pk.i),
    peakRecovered: pct(numbers.peakRecovered!),
    iterate1: f(iterate[1]!, 4),
    iterate2: f(iterate[2]!, 4),
    iterate3: f(iterate[3]!, 4),
    iterate4: f(iterate[4]!, 4),
    sEndDigits: f(sEnd, 4),
    overshoot: pct(numbers.overshoot!),
    peakCheck: pct(fresh(2).peak),
    finalCheck: pct(fresh(2).infected, 0),
    finalCheckS: f(1 - fresh(2).infected, 3),
    herd: pct(numbers.herd!, 0),
    vacc40Peak: pct(v40.peakI),
    vacc40PeakDay: f(v40.peakTime, 1),
    vacc40Infected: pct(v40.infected, 0),
    vacc65Effective: f(numbers.vacc65Effective!, 2),
    vacc65Infected: pct(v65.infected, 2),
    vacc65Chain: pct(numbers.vacc65Chain!, 2),
    vacc0Infected: pct(v0.infected, 0),
    distR0: f(numbers.distR0!, 1),
    distPeak: pct(numbers.distPeak!),
    distPeakDay: f(numbers.distPeakDay!, 1),
    distInfected: pct(numbers.distInfected!, 0),
    distHerd: pct(numbers.distHerd!, 0),
    distSEnd: pct(numbers.distSEnd!),
    slowPeak: pct(numbers.slowPeak!),
    slowPeakDay: f(numbers.slowPeakDay!, 1),
    herdCheck: pct(0.75, 0),
    beta06Peak: pct(beta06.peakI),
    beta06PeakDay: f(beta06.peakTime, 1),
    peaks2Peak: pct(peaks[1]!.peakI),
    peaks2PeakDay: f(peaks[1]!.peakTime, 1),
    peaks3Peak: pct(peaks[2]!.peakI),
    peaks3PeakDay: f(peaks[2]!.peakTime, 1),
    s35Infected: pct(s35.infected, 2),
    s50Peak: pct(s50.peakI),
    s50PeakDay: f(s50.peakTime, 0),
    s50EndI: pct(s50.end.i, 2),
    finalR0: f(3, 0),
    finalHerd: pct(2 / 3),
    finalPeak: pct(fresh(3).peak),
    finalInfected3: pct(fresh(3).infected, 0),
    halvedInfected: pct(fresh(1.25).infected, 0),
  };
  return { text, numbers };
}

/** A run of the matrix laboratory: a preset, with entries or the first vector changed if asked. */
export function mapsRun(preset: string, params: Partial<MapParams> = {}, start?: readonly [number, number]) {
  const p = linearMaps.presets[preset]!;
  const initial = start === undefined ? p.initial! : [[...start], ...p.initial!.slice(1)];
  const config = parseRunConfig(linearMaps, {
    simId: linearMaps.id,
    simVersion: linearMaps.version,
    seed: 0,
    ...p,
    params: { ...linearMaps.defaults, ...p.params, ...params },
    initial,
  });
  const run = linearMaps.simulate(config);
  return { config, run, vectors: run.timeline.map((tl) => mapsMeasureVector(tl, config.frames)) };
}

/**
 * The matrix unit's numbers. Points print as (3, 3), or (3; 3) in Spanish, with as few decimals as they need.
 * Hand computations of the lessons (images, determinants, eigenvalues, products, inverses) are worked here from
 * their entries; where a vector lands, how far it turned and the ellipse's area are measured on the laboratory's
 * runs, as its results table measures them. Wrong answers that common mistakes give are named *Mistake*.
 */
function mapsValues(decimal: "." | ","): UnitValues {
  const f = (x: number, digits: number) => formatFixed(x, digits, decimal);
  const short = (x: number) => f(x, Number.isInteger(Math.round(x * 1e9) / 1e9) ? 0 : Math.abs(x * 10 - Math.round(x * 10)) < 1e-9 ? 1 : 2);
  const point = (x: number, y: number) => `(${short(x)}${decimal === "," ? ";" : ","} ${short(y)})`;
  const deg = (x: number) => `${f(x, 1)}°`;
  const det = ([a, b, c, d]: readonly number[]) => a! * d! - b! * c!;

  const columns = mapsRun("columns");
  const [cx, cy] = columns.vectors[0]!.end;
  const shear = mapsRun("shear").vectors[0]!.end;
  const stretched = mapsRun("stretch", { d: 1 });
  const singular = mapsRun("singular");
  const kernel = mapsRun("singular", {}, [2, -1]).vectors[0]!.end;
  const eigen = mapsRun("eigen").vectors;
  const swapped = mapsRun("eigen", { b: -1, c: -1 }).vectors;
  const rs = mapsRun("shearturn").vectors[0]!.end;
  const sr = mapsRun("turnshear").vectors[0]!.end;
  const reflection = mapsRun("reflection").vectors[0]!.end;
  const reflectionX = mapsRun("reflection", { a: 1, b: 0, c: 0, d: -1 }).vectors[0]!.end;
  // Lesson 3's check: A = (4, 1; 2, 3), τ = 7, Δ = 10, λ² − 7λ + 10 = 0.
  const tau = 7;
  const delta = 10;
  const root = Math.sqrt((tau * tau) / 4 - delta);

  const numbers: Record<string, number> = {
    // Lesson 1: A = (2, −1; 1, 1) and v = (2, 1); the check's A = (3, 1; −2, 4) and v = (1, 2).
    columnsImageX: cx,
    columnsImageY: cy,
    imageCheck: mapsApply([3, 1, -2, 4], 1, 2)[1],
    imageCheckTransposeMistake: mapsApply([3, -2, 1, 4], 1, 2)[1],
    imageCheckFirstMistake: mapsApply([3, 1, -2, 4], 1, 2)[0],
    // Lesson 2: the example's determinant and ellipse, and the checks.
    columnsDet: det([2, -1, 1, 1]),
    columnsEllipse: Math.PI * Math.abs(det([2, -1, 1, 1])),
    detCheck: det([3, 1, -2, 4]),
    detCheckSumMistake: 3 * 4 + 1 * -2,
    detCheckDiagonalMistake: 3 * 4,
    areaCheck: 5 * 3,
    areaCheckSignedMistake: 5 * -3,
    areaCheckDivideMistake: 5 / 3,
    stretchEllipse: mapsEllipseArea([2, 0, 0, 0.5]),
    // Lesson 3: the check's larger eigenvalue, and the mistakes.
    eigenCheck: tau / 2 + root,
    eigenCheckTraceMistake: tau,
    eigenCheckSignMistake: -tau / 2 + root,
    eigenOffAngle: eigen[2]!.angle,
    // Lesson 4: determinants multiply; the check's inverse of (3, 1; 5, 2), whose determinant is 1.
    composeDet: 2 * -3,
    composeDetSumMistake: 2 + -3,
    composeDetAbsMistake: Math.abs(2 * -3),
    inverseCheck: -5 / det([3, 1, 5, 2]),
    inverseCheckSignMistake: 5 / det([3, 1, 5, 2]),
    inverseCheckDetMistake: -5 / (3 * 2 + 1 * 5),
    // The laboratory, measured on its runs.
    columnsAngle: columns.vectors[0]!.angle,
    columnsRatio: columns.vectors[0]!.ratio,
    stretchArea: mapsEllipseArea([2, 0, 0, 0.5]),
    stretchDoubleArea: mapsEllipseArea([2, 0, 0, 1]),
    eigenStretch: eigen[0]!.ratio,
    // The final assessment: a triangle of area 2 under (1, 2; 3, −1), and the eigenvalues of (1, 2; 2, 1).
    finalArea: 2 * Math.abs(det([1, 2, 3, -1])),
    finalAreaSignedMistake: 2 * det([1, 2, 3, -1]),
    finalAreaSumMistake: 2 * (1 * -1 + 2 * 3),
    finalEigen: 1 - 2,
    finalEigenDiagonalMistake: 1,
    finalEigenSignMistake: -3,
  };
  const text: Record<string, string> = {
    columnsImage: point(cx, cy),
    shearImage: point(shear[0], shear[1]),
    imageCheck: short(numbers.imageCheck!),
    columnsDet: short(numbers.columnsDet!),
    columnsEllipse: f(numbers.columnsEllipse!, 2),
    detCheck: short(numbers.detCheck!),
    areaCheck: short(numbers.areaCheck!),
    stretchEllipse: f(numbers.stretchEllipse!, 2),
    eigenCheck: short(numbers.eigenCheck!),
    eigenOffAngle: deg(numbers.eigenOffAngle!),
    eigenOffImage: point(eigen[2]!.end[0], eigen[2]!.end[1]),
    eigenImage: point(eigen[0]!.end[0], eigen[0]!.end[1]),
    eigenStill: point(eigen[1]!.end[0], eigen[1]!.end[1]),
    swappedFirst: point(swapped[0]!.end[0], swapped[0]!.end[1]),
    swappedSecond: point(swapped[1]!.end[0], swapped[1]!.end[1]),
    composeDet: short(numbers.composeDet!),
    inverseCheck: short(numbers.inverseCheck!),
    shearturnImage: point(rs[0], rs[1]),
    turnshearImage: point(sr[0], sr[1]),
    reflectionImage: point(reflection[0], reflection[1]),
    reflectionXImage: point(reflectionX[0], reflectionX[1]),
    columnsAngle: deg(numbers.columnsAngle!),
    columnsRatio: f(numbers.columnsRatio!, 2),
    stretchArea: f(numbers.stretchArea!, 2),
    stretchDoubleArea: f(numbers.stretchDoubleArea!, 2),
    singularImage: point(singular.vectors[0]!.end[0], singular.vectors[0]!.end[1]),
    kernelImage: point(kernel[0], kernel[1]),
    eigenStretch: f(numbers.eigenStretch!, 2),
    finalArea: short(numbers.finalArea!),
    finalEigen: short(numbers.finalEigen!),
    stretchedDet: short(stretched.run.scene.det),
  };
  return { text, numbers };
}

/** A rule's sum with n strips for any f on [a, b]: the questions' own functions, worked as a learner would. */
export function stripSum(f: (x: number) => number, a: number, b: number, n: number, rule: RiemannRule): number {
  const h = (b - a) / n;
  let total = 0;
  for (let i = 0; i < n; i++) {
    const x0 = a + i * h;
    const x1 = a + (i + 1) * h;
    const xm = (x0 + x1) / 2;
    total +=
      rule === "left"
        ? f(x0)
        : rule === "right"
          ? f(x1)
          : rule === "midpoint"
            ? f(xm)
            : rule === "trapezoid"
              ? (f(x0) + f(x1)) / 2
              : (f(x0) + 4 * f(xm) + f(x1)) / 6;
  }
  return h * total;
}

/** The smallest n whose error is at most `target`, searched upward from 1. */
function stripsFor(fn: RiemannFunction, rule: RiemannRule, target: number): number {
  const exact = RIEMANN_DEFS[fn].exact;
  let n = 1;
  while (Math.abs(exact - riemannSum(fn, rule, n)) > target) n++;
  return n;
}

/**
 * The Riemann unit's numbers. Sums of the six functions of the laboratory come from the module that runs it;
 * sums of the questions' own functions are worked here strip by strip. Errors are I − Sₙ: positive when the sum
 * falls short. Wrong answers that common mistakes give are named *Mistake*.
 */
function riemannValues(decimal: "." | ","): UnitValues {
  const f = (x: number, digits: number) => formatFixed(x, digits, decimal);
  const sci = (x: number, digits = 2) => formatScientific(x, digits, decimal);
  // An error as the lessons print it: four decimals while that shows it, scientific notation below 10⁻³.
  const err = (x: number) => (Math.abs(x) >= 1e-3 ? f(x, 4) : sci(x));
  const grouped = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  const sum = riemannSum;
  const E = (fn: RiemannFunction, rule: RiemannRule, n: number) => RIEMANN_DEFS[fn].exact - sum(fn, rule, n);
  const target = 1e-6;
  const gaussJump = Math.abs(1 - Math.exp(-4));

  const numbers: Record<string, number> = {
    // Lesson 1: x² on [0, 2] with four strips; the force 4/x² from 1 to 4 with three; the check, x² + 1 on [0, 2].
    left4: sum("square", "left", 4),
    right4: sum("square", "right", 4),
    workLeft3: stripSum((x) => 4 / (x * x), 1, 4, 3, "left"),
    workRight3: stripSum((x) => 4 / (x * x), 1, 4, 3, "right"),
    checkLeft: stripSum((x) => x * x + 1, 0, 2, 4, "left"),
    checkLeftRightMistake: stripSum((x) => x * x + 1, 0, 2, 4, "right"),
    checkLeftNoWidthMistake: stripSum((x) => x * x + 1, 0, 2, 4, "left") / 0.5,
    leftError8: E("square", "left", 8),
    leftError16: E("square", "left", 16),
    signedSum: sum("cubic", "left", 16),
    // Lesson 2: the midpoint and trapezoid sums of x² with four strips; the check, x³ on [0, 2] with two.
    mid4: sum("square", "midpoint", 4),
    trap4: sum("square", "trapezoid", 4),
    midCheck: stripSum((x) => x * x * x, 0, 2, 2, "midpoint"),
    midCheckLeftMistake: stripSum((x) => x * x * x, 0, 2, 2, "left"),
    midCheckTrapMistake: stripSum((x) => x * x * x, 0, 2, 2, "trapezoid"),
    midError8: E("square", "midpoint", 8),
    midError16: E("square", "midpoint", 16),
    // Lesson 3: the force with 30 strips, predicted and true; the checks.
    workLead30: riemannLeadingError("force", "left", 30),
    workError30: E("force", "left", 30),
    workMidLead30: riemannLeadingError("force", "midpoint", 30),
    workMidError30: E("force", "midpoint", 30),
    orderCheck: 0.012 / 16,
    orderCheckFirstMistake: 0.012 / 4,
    orderCheckOnceMistake: 0.012 / 2,
    leadCheck: (0.01 / 2) * (Math.E - 1),
    leadCheckNoHalfMistake: 0.01 * (Math.E - 1),
    leadCheckEndMistake: (0.01 / 2) * Math.E,
    // Lesson 4: x² with one parabola; e^(−x²) with four strips; the check, x³ on [0, 2] with one parabola.
    simpsonSquare1: sum("square", "simpson", 1),
    gaussMid4: sum("gauss", "midpoint", 4),
    gaussTrap4: sum("gauss", "trapezoid", 4),
    gaussSimpson4: sum("gauss", "simpson", 4),
    simpsonCheck: stripSum((x) => x * x * x, 0, 2, 1, "simpson"),
    simpsonCheckTrapMistake: stripSum((x) => x * x * x, 0, 2, 1, "trapezoid"),
    simpsonCheckWeightsMistake: (2 / 6) * (0 + 1 + 8),
    // The final assessment.
    finalLeft: stripSum((x) => 1 / x, 1, 3, 4, "left"),
    finalLeftRightMistake: stripSum((x) => 1 / x, 1, 3, 4, "right"),
    finalLeftNoWidthMistake: stripSum((x) => 1 / x, 1, 3, 4, "left") / 0.5,
    finalTrap: stripSum((x) => x * x, 0, 3, 3, "trapezoid"),
    finalTrapNoHalvesMistake: 0 + 1 + 4 + 9,
    finalTrapLeftMistake: stripSum((x) => x * x, 0, 3, 3, "left"),
    finalCost: 50 * Math.sqrt(4e-4 / 1e-6),
    finalCostFirstMistake: 50 * (4e-4 / 1e-6),
    finalCostFourthMistake: 50 * Math.sqrt(Math.sqrt(4e-4 / 1e-6)),
    finalWork: 1 * (2 / 2 + 3 + 4 + 3 + 1 / 2),
    finalWorkNoHalvesMistake: 2 + 3 + 4 + 3 + 1,
    finalWorkLeftMistake: 2 + 3 + 4 + 3,
  };
  const text: Record<string, string> = {
    left4: f(numbers.left4!, 2),
    right4: f(numbers.right4!, 2),
    workLeft3: f(numbers.workLeft3!, 2),
    workRight3: f(numbers.workRight3!, 2),
    checkLeft: f(numbers.checkLeft!, 2),
    leftError8: err(numbers.leftError8!),
    leftError16: err(numbers.leftError16!),
    leftRatio: f(numbers.leftError8! / numbers.leftError16!, 2),
    signedSum: f(numbers.signedSum!, 5),
    signedError: err(E("cubic", "left", 16)),
    mid4: f(numbers.mid4!, 3),
    trap4: f(numbers.trap4!, 2),
    mid4Error: err(E("square", "midpoint", 4)),
    trap4Error: err(E("square", "trapezoid", 4)),
    left4Error: err(E("square", "left", 4)),
    midCheck: f(numbers.midCheck!, 1),
    midError8: err(numbers.midError8!),
    midError16: err(numbers.midError16!),
    midRatio: f(numbers.midError8! / numbers.midError16!, 2),
    workLead30: err(numbers.workLead30!),
    workError30: err(numbers.workError30!),
    workMidLead30: err(numbers.workMidLead30!),
    workMidError30: err(numbers.workMidError30!),
    orderCheck: f(numbers.orderCheck!, 5),
    leadCheck: f(numbers.leadCheck!, 5),
    nLeft: grouped(Math.ceil(gaussJump / target)),
    nMid: String(stripsFor("gauss", "midpoint", target)),
    nTrap: String(stripsFor("gauss", "trapezoid", target)),
    nSimpson: String(stripsFor("gauss", "simpson", target)),
    nSimpsonEvaluations: String(2 * stripsFor("gauss", "simpson", target) + 1),
    simpsonSquare1: f(numbers.simpsonSquare1!, 5),
    gaussExact: f(RIEMANN_DEFS.gauss.exact, 6),
    gaussMid4: f(numbers.gaussMid4!, 6),
    gaussTrap4: f(numbers.gaussTrap4!, 6),
    gaussSimpson4: f(numbers.gaussSimpson4!, 6),
    gaussBlend4: f((2 * numbers.gaussMid4! + numbers.gaussTrap4!) / 3, 6),
    gaussMid4Error: err(E("gauss", "midpoint", 4)),
    gaussTrap4Error: err(E("gauss", "trapezoid", 4)),
    gaussSimpson4Error: err(E("gauss", "simpson", 4)),
    gaussSimpson8Error: err(E("gauss", "simpson", 8)),
    gaussSimpsonRatio: f(E("gauss", "simpson", 4) / E("gauss", "simpson", 8), 1),
    // Seventeen evaluations of f each: the midpoint rule with 17 strips, the trapezoid rule with 16, Simpson's with 8.
    fairMid: err(E("gauss", "midpoint", 17)),
    fairTrap: err(E("gauss", "trapezoid", 16)),
    fairSimpson: err(E("gauss", "simpson", 8)),
    simpsonCheck: f(numbers.simpsonCheck!, 0),
    // The laboratory, as its runs and results table give it.
    leftSum16: f(sum("square", "left", 16), 5),
    rightSum16: f(sum("square", "right", 16), 5),
    rightError16: err(E("square", "right", 16)),
    trapSum16: f(sum("square", "trapezoid", 16), 5),
    trapError16: err(E("square", "trapezoid", 16)),
    leftLead16: err(riemannLeadingError("square", "left", 16)),
    gaussTrapError8: err(E("gauss", "trapezoid", 8)),
    gaussMidError8: err(E("gauss", "midpoint", 8)),
    gaussMidTrapRatio: f(E("gauss", "trapezoid", 8) / E("gauss", "midpoint", 8), 2),
    workError32: err(E("force", "left", 32)),
    workError64: err(E("force", "left", 64)),
    workOrder: f(riemannMeasuredOrder("force", "left", 32), 2),
    workRatio: f(E("force", "left", 32) / E("force", "left", 64), 2),
    workMidRatio: f(E("force", "midpoint", 32) / E("force", "midpoint", 64), 2),
    workSimpsonRatio: f(E("force", "simpson", 32) / E("force", "simpson", 64), 2),
    cubicMid2: f(sum("cubic", "midpoint", 2), 2),
    cubicMid2Error: err(E("cubic", "midpoint", 2)),
    sineSum16: f(sum("sine", "left", 16), 5),
    sineError16: err(E("sine", "left", 16)),
    sineOrder: f(riemannMeasuredOrder("sine", "left", 16), 2),
    sqrtError64: err(E("sqrt", "simpson", 64)),
    sqrtRatio: f(E("sqrt", "simpson", 32) / E("sqrt", "simpson", 64), 2),
    sqrtOrder: f(riemannMeasuredOrder("sqrt", "simpson", 32), 2),
    sqrtLeftOrder: f(riemannMeasuredOrder("sqrt", "left", 32), 2),
    finalLeft: f(numbers.finalLeft!, 4),
    finalTrap: f(numbers.finalTrap!, 1),
    finalCost: f(numbers.finalCost!, 0),
    finalWork: f(numbers.finalWork!, 1),
  };
  return { text, numbers };
}

/** A run of the logistic laboratory: a preset, with parameters and start A changed as an experiment asks. */
export function logisticRun(preset: string, params: Partial<LogisticParams> = {}, x0?: number) {
  const p = logisticMap.presets[preset]!;
  const config = parseRunConfig(logisticMap, {
    simId: logisticMap.id,
    simVersion: logisticMap.version,
    seed: 0,
    ...p,
    params: { ...logisticMap.defaults, ...p.params, ...params },
    initial: x0 === undefined ? p.initial! : [[x0]],
  });
  return logisticMap.simulate(config);
}

/**
 * The logistic map unit's numbers, from the module the laboratory runs. Iterates and fixed points print with
 * four decimals, multipliers with two or three, Lyapunov exponents with three, generations as whole numbers.
 * The predicted generations ln(0.1/δ₀)/λ use the exponent the laboratory measures, not a longer reference.
 */
function logisticValues(decimal: "." | ","): UnitValues {
  const f = (x: number, digits: number) => formatFixed(x, digits, decimal);
  const step = logisticStep;
  const orbit28 = logisticOrbit(2.8, 0.2, 40);
  const fixed28 = 1 - 1 / 2.8;
  const [r1, r2, r3, r4, r5, r6, r7] = LOGISTIC_DOUBLINGS as unknown as [number, number, number, number, number, number, number];
  const rs = [r1, r2, r3, r4, r5, r6, r7];
  const gaps = rs.slice(1).map((r, k) => r - rs[k]!);
  const ratios = gaps.slice(1).map((g, k) => gaps[k]! / g);
  const rInf = logisticAccumulation(LOGISTIC_DOUBLINGS);
  const c32 = logisticCycle2(3.2)!;
  const c34 = logisticCycle2(3.4)!;
  const lam = (r: number) => logisticLyapunov(r, 0.2);
  const period = (r: number) => logisticPeriodOf(r, logisticSettle(r, 0.2));
  const chaos = logisticRun("chaos").scene;
  const chaos12 = logisticRun("chaos", { separation: -12 }).scene;
  const chaos6 = logisticRun("chaos", { separation: -6 }).scene;
  const full = logisticRun("full").scene;
  const full6 = logisticRun("full", { separation: -6 }).scene;
  const three = logisticRun("three").scene;
  const four = logisticRun("four").scene;
  const horizon = (delta0: number, l: number) => Math.log(0.1 / delta0) / l;
  const sorted = (xs: readonly number[]) => [...xs].sort((a, b) => a - b);
  const fourValues = sorted(four.attractor);
  const threeValues = sorted(three.attractor);

  const numbers: Record<string, number> = {
    // Lesson 1: r = 2.8 from x₀ = 0.2, by hand; the check, r = 3 from x₀ = 0.5.
    iterX1: orbit28[1]!,
    iterX2: orbit28[2]!,
    iterX3: orbit28[3]!,
    fixed28,
    iterCheck: step(3, step(3, 0.5)),
    iterCheckOneStepMistake: step(3, 0.5),
    iterCheckMixMistake: 3 * step(3, 0.5) * (1 - 0.5),
    growthFixed: 1 - 1 / 1.8,
    growthX5: logisticOrbit(1.8, 0.05, 5)[5]!,
    extinctionX10: logisticOrbit(0.8, 0.5, 10)[10]!,
    // Lesson 2: the fixed points' multipliers; r = 2.8's deviation, shrinking by 0.8 a generation; the checks.
    fixedCheck: 1 - 1 / 2.5,
    fixedCheckInverseMistake: 1 / 2.5,
    settleMultiplier: 2 - 2.8,
    settleRatio: (orbit28[31]! - fixed28) / (orbit28[30]! - fixed28),
    settleShrink10: 0.8 ** 10,
    growthMultiplier: 2 - 1.8,
    generationsCheck: Math.log(10) / Math.log(1 / 0.9),
    generationsCheckLinearMistake: 10,
    // Lesson 3: the period-2 orbit at r = 3.2 and r = 3.4; the doublings and Feigenbaum's ratio; the checks.
    cycle32P: c32.p,
    cycle32Q: c32.q,
    cycle32Root: Math.sqrt((3.2 + 1) * (3.2 - 3)),
    cycle32Mult: c32.multiplier,
    cycleCheck: c34.q,
    cycleCheckFixedMistake: 1 - 1 / 3.4,
    cycleCheckSmallMistake: c34.p,
    multCheck: c34.multiplier,
    multCheckFixedMistake: 2 - 3.4,
    r1, r2, r3, r4, r5, r6, r7,
    gap1: gaps[0]!, gap2: gaps[1]!, gap3: gaps[2]!, gap4: gaps[3]!, gap5: gaps[4]!, gap6: gaps[5]!,
    ratio1: ratios[0]!, ratio2: ratios[1]!, ratio3: ratios[2]!, ratio4: ratios[3]!, ratio5: ratios[4]!,
    rInf,
    feigenbaumCheck: r2 + (r2 - r1) / 4.669,
    feigenbaumCheckTimesMistake: r2 + (r2 - r1) * 4.669,
    feigenbaumCheckGapMistake: r2 + (r2 - r1),
    four1: fourValues[0]!, four2: fourValues[1]!, four3: fourValues[2]!, four4: fourValues[3]!,
    // Lesson 4: the exponents; two starts 10⁻⁹ apart at r = 3.7 and at r = 4; the window of period 3.
    lambda28: lam(2.8),
    lyapunovN: LYAPUNOV_N,
    lambda32: lam(3.2),
    lambda35: lam(3.5),
    lambda37: chaos.lyapunov,
    lambda4: full.lyapunov,
    ln2: Math.log(2),
    chaosApart9: chaos.apart,
    chaosPredicted9: horizon(1e-9, chaos.lyapunov),
    chaosApart12: chaos12.apart,
    chaosPredicted12: horizon(1e-12, chaos.lyapunov),
    chaosApart6: chaos6.apart,
    chaosPredicted6: horizon(1e-6, chaos.lyapunov),
    chaosExtra: Math.log(1000) / chaos.lyapunov,
    fullApart9: full.apart,
    fullPredicted9: horizon(1e-9, full.lyapunov),
    fullApart6: full6.apart,
    fullPredicted6: horizon(1e-6, full.lyapunov),
    lyapCheck: 0.5 * Math.log(Math.abs(c32.multiplier)),
    lyapCheckNoHalfMistake: Math.log(Math.abs(c32.multiplier)),
    lyapCheckLogTenMistake: 0.5 * Math.log10(Math.abs(c32.multiplier)),
    horizonCheck: horizon(1e-6, Math.log(2)),
    horizonCheckNoTargetMistake: Math.log(1e6) / Math.log(2),
    horizonCheckLogTenMistake: Math.log10(0.1 / 1e-6) / Math.log(2),
    onset3: LOGISTIC_ONSET_3,
    lambda3835: three.lyapunov,
    three1: threeValues[0]!, three2: threeValues[1]!, three3: threeValues[2]!,
    threeApart: three.apart,
    // The laboratory.
    lambda34: lam(3.4),
    period346: period(3.46),
    lambda355: lam(3.55),
    period355: period(3.55),
    period3565: period(3.565),
    lambda3828: lam(3.828),
    lambda39: lam(3.9),
    period383: period(3.83),
    lambda383: lam(3.83),
    // The final assessment: r = 2.6 and r = 3.3; a hundredfold better start at r = 3.7.
    finalFixed: 2 - 2.6,
    finalFixedZeroMistake: 2.6,
    finalFixedPointMistake: 1 - 1 / 2.6,
    finalCycle: logisticCycle2(3.3)!.multiplier,
    finalCycleFixedMistake: 2 - 3.3,
    finalExtra: Math.log(100) / chaos.lyapunov,
    finalExtraLogTenMistake: 2 / chaos.lyapunov,
  };
  // Decimals per value: four for states and doublings, three for exponents, one for predicted generations.
  const DIGITS: Record<string, number> = {
    iterX1: 3, iterCheckOneStepMistake: 2, iterCheckMixMistake: 3, fixedCheck: 1, fixedCheckInverseMistake: 1,
    settleMultiplier: 1, settleRatio: 3, growthMultiplier: 1,
    generationsCheck: 1, generationsCheckLinearMistake: 0,
    cycle32Mult: 2, multCheck: 2, multCheckFixedMistake: 1,
    r1: 0, gap4: 6, gap5: 6, gap6: 6, r5: 6, r6: 6, r7: 6,
    ratio1: 3, ratio2: 3, ratio3: 3, ratio4: 3, ratio5: 3,
    feigenbaumCheckTimesMistake: 3,
    lambda28: 3, lambda32: 3, lambda35: 3, lambda37: 3, lambda4: 3, ln2: 3, lambda3835: 3, lambda34: 3, lambda355: 3, lambda3828: 3, lambda383: 3, lambda39: 3,
    lyapCheck: 3, lyapCheckNoHalfMistake: 3, lyapCheckLogTenMistake: 3,
    chaosApart9: 0, chaosApart12: 0, chaosApart6: 0, fullApart9: 0, fullApart6: 0, threeApart: 0,
    chaosPredicted9: 1, chaosPredicted12: 1, chaosPredicted6: 1, chaosExtra: 1, fullPredicted9: 1, fullPredicted6: 1,
    horizonCheck: 1, horizonCheckNoTargetMistake: 1, horizonCheckLogTenMistake: 1,
    period346: 0, period355: 0, period3565: 0, period383: 0,
    finalFixed: 1, finalFixedZeroMistake: 1, finalFixedPointMistake: 4, finalCycle: 2, finalCycleFixedMistake: 1,
    finalExtra: 1, finalExtraLogTenMistake: 1,
  };
  // A true minus sign, as the lessons' TeX prints one.
  const text = Object.fromEntries(Object.entries(numbers).map(([name, x]) => [name, (x < 0 ? "−" : "") + f(Math.abs(x), DIGITS[name] ?? 4)]));
  text.lyapunovN = String(LYAPUNOV_N).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  return { text, numbers };
}

/** A run of the double-well laboratory: a preset, with parameters and the followed start changed as an experiment asks. */
export function wellRun(preset: string, params: Partial<WellParams> = {}, start?: readonly [number, number]) {
  const p = doubleWell.presets[preset]!;
  const initial = start ? [[start[0], start[1]], ...(p.initial ?? []).slice(1)] : p.initial!;
  const config = parseRunConfig(doubleWell, {
    simId: doubleWell.id,
    simVersion: doubleWell.version,
    seed: 0,
    ...p,
    params: { ...doubleWell.defaults, ...p.params, ...params },
    initial,
  });
  return doubleWell.simulate(config);
}

/**
 * The double-well unit's numbers, from the module the laboratory runs: its equilibria, eigenvalues, separatrices and
 * the runs of its presets, timed and measured as the results table does. Positions print with three decimals, energies
 * with three or four, eigenvalues and determinants with two or three, times with two.
 */
const wellCache = new Map<string, UnitValues>();
function wellValues(decimal: "." | ","): UnitValues {
  const cached = wellCache.get(decimal);
  if (cached) return cached;
  const f = (x: number, digits: number) => formatFixed(x, digits, decimal);
  const run = wellRun;
  const tl0 = (r: ReturnType<typeof run>, i = 0) => r.timeline[i]!;
  const energyOf = (r: ReturnType<typeof run>, i: number, k: number) => wellEnergy(r.config.params, tl0(r, i)[2 * k]!, tl0(r, i)[2 * k + 1]!);
  const trapped = (r: ReturnType<typeof run>, i = 0) => frameTime(r.config, wellTrappedFrame(r.config.params, tl0(r, i), r.config.frames));
  const period = (r: ReturnType<typeof run>, i = 0) => wellMeasurePeriod(r.config.params, tl0(r, i), r.config).period;
  const crossings = (r: ReturnType<typeof run>, x: number, i = 0) => {
    const tl = tl0(r, i);
    let n = 0;
    for (let k = 1; k <= r.config.frames; k++) if (Math.sign(tl[2 * k]! - x) !== Math.sign(tl[2 * k - 2]! - x)) n++;
    return n;
  };
  const closest = (r: ReturnType<typeof run>, i = 0) => {
    const tl = tl0(r, i);
    let d = Infinity;
    for (let k = 0; k <= r.config.frames; k++) d = Math.min(d, Math.hypot(tl[2 * k]! - (r.scene.saddle?.x ?? 0), tl[2 * k + 1]!));
    return d;
  };
  const V = (F: number, x: number) => (x * x * x * x) / 4 - (x * x) / 2 - F * x;

  const wells = run("wells");
  const tilt = run("tilt");
  const [tL, tH, tR] = tilt.scene.equilibria as [typeof tilt.scene.equilibria[0], typeof tilt.scene.equilibria[0], typeof tilt.scene.equilibria[0]];
  const spiral = run("spiral");
  const node = run("node");
  const center = run("center");
  const saddle = run("saddle");
  const basins = run("basins");
  const snap = run("snap");
  const pumped = run("pumped");
  const omega = (g: number) => Math.sqrt(2 - (g * g) / 4);
  const plus = (g: number) => (-g + Math.sqrt(g * g + 4)) / 2;
  const minusEig = (g: number) => (-g - Math.sqrt(g * g + 4)) / 2;

  // Where the saddle's incoming separatrix crosses x = −1.5 above the axis closest to it (its first turn), by linear interpolation.
  let sepCross = Infinity;
  for (const b of saddle.scene.stable) {
    for (let i = 2; i < b.length; i += 2) {
      const xa = b[i - 2]!;
      const xb = b[i]!;
      if ((xa + 1.5) * (xb + 1.5) > 0 || xa === xb) continue;
      const y = b[i - 1]! + ((b[i + 1]! - b[i - 1]!) * (-1.5 - xa)) / (xb - xa);
      if (y > 0) sepCross = Math.min(sepCross, y);
    }
  }
  const tiltRightX = tR.x;
  // The borders between the basins along the axis y = 0 with γ = 0.15, found by bisection on the ending of a start at rest.
  const endsRight = (x: number) => {
    const r = run("basins", {}, [x, 0]);
    return tl0(r)[2 * r.config.frames]! > 0;
  };
  const edge = (a: number, b: number) => {
    const right = endsRight(a);
    for (let k = 0; k < 14; k++) {
      const m = (a + b) / 2;
      if (endsRight(m) === right) a = m;
      else b = m;
    }
    return (a + b) / 2;
  };
  const numbers: Record<string, number> = {
    // Lesson 1: the equilibria with and without the push; the barrier; the check.
    tiltLeft: tL.x,
    tiltHump: tH.x,
    tiltRight: tiltRightX,
    tiltLeftV: tL.energy,
    tiltHumpV: tH.energy,
    tiltRightV: tR.energy,
    tiltBarrier: tH.energy - tL.energy,
    barrierZero: V(0, 0) - V(0, 1),
    barrierZeroSignMistake: V(0, 1) - V(0, 0),
    barrierZeroHalfMistake: 0.5,
    wellsE0: energyOf(wells, 0, 0),
    // Lesson 2: the linearization at the valleys and the hump; the measured turn; the checks.
    omega03: omega(0.3),
    turn03: (2 * Math.PI) / omega(0.3),
    shrink03: Math.exp(-0.15 * ((2 * Math.PI) / omega(0.3))),
    wellsPeriod: period(wells),
    saddlePlus03: plus(0.3),
    saddleMinus03: minusEig(0.3),
    saddleNoFrictionMistake: 1,
    nodeFriction: 2 * Math.SQRT2,
    detCheck: 3 * tiltRightX * tiltRightX - 1,
    detCheckSignMistake: 1 - 3 * tiltRightX * tiltRightX,
    detCheckNoThreeMistake: tiltRightX * tiltRightX - 1,
    tiltRightNode: 2 * Math.sqrt(3 * tiltRightX * tiltRightX - 1),
    spiralOmega: omega(0.5),
    spiralCrossings: crossings(spiral, 1),
    spiralPeriod: period(spiral),
    spiralLinear: (2 * Math.PI) / omega(0.5),
    nodeCrossings: crossings(node, 1),
    // Lesson 3: the center; the energy balance; the saddle-node.
    centerLinear: (2 * Math.PI) / Math.SQRT2,
    centerPeriod13: period(center),
    centerPeriod105: period(run("center", {}, [1.05, 0])),
    centerPeriod11: period(run("center", {}, [1.1, 0])),
    centerE13: energyOf(center, 0, 0),
    energyRateCheck: -0.3 * 0.8 * 0.8,
    energyRateCheckLinearMistake: -0.3 * 0.8,
    energyRateCheckSignMistake: 0.3 * 0.8 * 0.8,
    criticalForce: WELL_CRITICAL_FORCE,
    criticalForceXMistake: 1 / Math.sqrt(3),
    criticalForceNoRootMistake: 2 / 3,
    foldX: -1 / Math.sqrt(3),
    foldV: V(WELL_CRITICAL_FORCE, -1 / Math.sqrt(3)),
    snapRight: snap.scene.equilibria[0]!.x,
    snapEnd: tl0(snap)[2 * snap.config.frames]!,
    tiltEscapeE: energyOf(tilt, 0, 0),
    tiltStayE: energyOf(tilt, 1, 0),
    pumpedE0: energyOf(pumped, 0, 0),
    pumpedE1: energyOf(pumped, 0, pumped.config.frames),
    nodeSaddlePlus: plus(3),
    nodeSaddleMinus: minusEig(3),
    centerPeriod16: period(run("center", {}, [1.6, 0])),
    tilt038Left: wellEquilibria({ gamma: 0.3, force: 0.38 })[0]!.x,
    pumpedGrowth: Math.exp(0.05 * ((2 * Math.PI) / omega(-0.1))),
    // Lesson 4: the separatrix and the two starts beside it; the basins preset; the checks.
    wellsTrapped: trapped(wells),
    basinEdgeOuter: edge(-1.86, -1.85),
    basinEdgeInner: edge(-1.67, -1.66),
    basinEdgeThird: edge(-1.49, -1.48),
    sepCross,
    saddleClosest0: closest(saddle, 0),
    saddleClosest1: closest(saddle, 1),
    saddleTrapped0: trapped(saddle, 0),
    saddleTrapped1: trapped(saddle, 1),
    basinsE0: energyOf(basins, 0, 0),
    basinsE1: energyOf(basins, 1, 0),
    basinsE2: energyOf(basins, 2, 0),
    basinsTrapped0: trapped(basins, 0),
    basinsTrapped1: trapped(basins, 1),
    basinsTrapped2: trapped(basins, 2),
    startEnergyCheck: V(0, -1.9),
    startEnergyCheckQuarterMistake: (-1.9) ** 4 - 1.9 ** 2 / 2,
    startEnergyCheckSignMistake: (-1.9) ** 4 / 4 + 1.9 ** 2 / 2,
    // Laboratory.
    gamma28Crossings: crossings(run("spiral", { gamma: 2.8 }), 1),
    gamma28Re: -1.4,
    gamma28Im: Math.sqrt(2 - 1.96),
    basins17Trapped: trapped(run("basins", {}, [-1.7, 0])),
    saddle52Closest: closest(run("saddle", {}, [-1.5, 0.52])),
    saddle52Trapped: trapped(run("saddle", {}, [-1.5, 0.52])),
    tilt04End: tl0(run("tilt", { force: 0.4 }), 1)[2 * tilt.config.frames]!,
    // Final assessment: friction 1.5 in a valley and at the hump; the energy rate at γ = 0.5, y = 1.2.
    finalOmega: omega(1.5),
    finalOmegaNoFrictionMistake: Math.SQRT2,
    finalOmegaRealMistake: 0.75,
    finalSaddle: plus(1.5),
    finalSaddleSignMistake: (1.5 + Math.sqrt(1.5 * 1.5 + 4)) / 2,
    finalSaddleOtherMistake: minusEig(1.5),
    finalRate: -0.5 * 1.2 * 1.2,
    finalRateLinearMistake: -0.5 * 1.2,
    finalRateSignMistake: 0.5 * 1.2 * 1.2,
  };
  // Decimals per value: three for positions and most energies, two for times and eigenvalue parts.
  const DIGITS: Record<string, number> = {
    tiltLeftV: 4, tiltHumpV: 4, tiltRightV: 4, tiltBarrier: 4, barrierZero: 2, barrierZeroSignMistake: 2, barrierZeroHalfMistake: 1,
    omega03: 3, turn03: 2, shrink03: 2, wellsPeriod: 2, saddlePlus03: 3, saddleMinus03: 3, saddleNoFrictionMistake: 0, nodeFriction: 2,
    detCheck: 2, detCheckSignMistake: 2, detCheckNoThreeMistake: 2, tiltRightNode: 2, spiralOmega: 3, spiralCrossings: 0, spiralPeriod: 2, spiralLinear: 2, nodeCrossings: 0,
    centerLinear: 2, centerPeriod13: 2, centerPeriod105: 2, centerPeriod11: 2,
    energyRateCheck: 3, energyRateCheckLinearMistake: 2, energyRateCheckSignMistake: 3,
    nodeSaddlePlus: 3, nodeSaddleMinus: 3, centerPeriod16: 2, tilt038Left: 3, pumpedGrowth: 2, wellsTrapped: 2, basinEdgeOuter: 3, basinEdgeInner: 3, basinEdgeThird: 3,
    foldV: 4, snapRight: 3, snapEnd: 2, tiltEscapeE: 3, tiltStayE: 4,
    saddleClosest0: 2, saddleClosest1: 2, saddleTrapped0: 2, saddleTrapped1: 2,
    basinsTrapped0: 2, basinsTrapped1: 2, basinsTrapped2: 2, startEnergyCheckQuarterMistake: 2, startEnergyCheckSignMistake: 2,
    gamma28Crossings: 0, gamma28Re: 1, gamma28Im: 1, basins17Trapped: 2, saddle52Closest: 3, saddle52Trapped: 2, tilt04End: 2,
    finalOmega: 3, finalOmegaNoFrictionMistake: 3, finalOmegaRealMistake: 2, finalSaddle: 1, finalSaddleSignMistake: 1, finalSaddleOtherMistake: 1,
    finalRate: 2, finalRateLinearMistake: 1, finalRateSignMistake: 2,
  };
  const text = Object.fromEntries(Object.entries(numbers).map(([name, x]) => [name, (x < 0 ? "−" : "") + f(Math.abs(x), DIGITS[name] ?? 3)]));
  const values = { text, numbers };
  wellCache.set(decimal, values);
  return values;
}

/** A run of the orbits laboratory: a preset, with the star's mass and the followed start changed as an experiment asks. */
export function orbitRun(preset: string, params: Partial<OrbitParams> = {}, start?: readonly number[]) {
  const p = orbits.presets[preset]!;
  const initial = start ? [[...start], ...(p.initial ?? []).slice(1)] : p.initial!;
  const config = parseRunConfig(orbits, {
    simId: orbits.id,
    simVersion: orbits.version,
    seed: 0,
    ...p,
    params: { ...orbits.defaults, ...p.params, ...params },
    initial,
  });
  return orbits.simulate(config);
}

/** One astronomical unit in meters (exact, by definition) and one Julian year in seconds. */
const AU_M = 149_597_870_700;
const YEAR_S = 365.25 * 86_400;

/**
 * The orbits unit's numbers, from the module the laboratory runs: each preset's orbit (energy, angular momentum,
 * eccentricity, perihelion, aphelion, period), the laboratory's runs measured as the results table measures them, and
 * the checks' answers. Distances print with three decimals, speeds and periods with two.
 */
const orbitCache = new Map<string, UnitValues>();
function orbitValues(decimal: "." | ","): UnitValues {
  const cached = orbitCache.get(decimal);
  if (cached) return cached;
  const f = (x: number, digits: number) => formatFixed(x, digits, decimal);
  const run = orbitRun;
  const SUN: OrbitParams = { mass: 1 };
  const elementsOf = (r: ReturnType<typeof run>, i = 0) => r.scene.orbits[i]!;
  const timed = (r: ReturnType<typeof run>, i = 0) => orbitMeasurePeriod(r.config, r.timeline[i]!) ?? Number.NaN;
  const areasOf = (r: ReturnType<typeof run>) => {
    const span = r.scene.sectorFrames[0]!;
    const out: number[] = [];
    for (let s = 0; (s + 1) * span <= r.config.frames; s++) out.push(orbitSweptArea(r.config, r.timeline[0]!, s * span, (s + 1) * span));
    return out;
  };
  const vc = (r: number, M = 1) => orbitCircularSpeed({ mass: M }, r);
  const across = (r: number, v: number, M = 1) => orbitOf({ mass: M }, r, 0, 0, v);

  const planets = run("planets");
  const ellipse = run("ellipse");
  const areas = run("areas");
  const comet = run("comet");
  const oblique = run("oblique");
  const heavy = run("heavy");
  const escape = run("escape");
  const eO = elementsOf(ellipse);
  const aO = elementsOf(areas);
  const cO = elementsOf(comet);
  const oO = elementsOf(oblique);
  const hO = elementsOf(heavy);
  const xO = elementsOf(escape, 1);
  const earthSpeedSI = (2 * Math.PI * AU_M) / YEAR_S;
  const areaSpan = areas.scene.sectorFrames[0]! * areas.config.dt * areas.config.substeps;
  const areaList = areasOf(areas);
  const cometAreas = areasOf(comet);

  // The laboratory's variations.
  const slow = run("ellipse", {}, [1, 0, 0, 5]);
  const slowO = elementsOf(slow);
  const areas10 = elementsOf(run("areas", {}, [0.5, 0, 0, 10]));
  const far = run("planets", {}, [2.5, 0, 0, 3.97]);
  const turned = run("oblique", {}, [1, 0, 0, 6.71]);
  const heavy4 = run("heavy", { mass: 4 });
  const nearEscape = across(1, 8.8);
  const wide = across(2, orbitEscapeSpeed(SUN, 1));

  const numbers: Record<string, number> = {
    // Lesson 1: circular orbits, the Earth in SI units and in AU and years, Venus and Mars.
    earthSpeedKms: earthSpeedSI / 1000,
    gmSunSI: (earthSpeedSI * earthSpeedSI * AU_M) / 1e20,
    gmSun: orbitGM(SUN),
    earthSpeed: vc(1),
    venusSpeed: vc(0.723),
    marsSpeed: vc(1.524),
    venusPeriod: elementsOf(planets, 1).period,
    marsPeriod: elementsOf(planets, 2).period,
    venusTimed: timed(planets, 1),
    marsTimed: timed(planets, 2),
    earthAreal: elementsOf(planets).arealVelocity,
    speedCheck: vc(4),
    speedCheckLinearMistake: 2 * Math.PI * 4,
    speedCheckInverseMistake: (2 * Math.PI) / 4,
    periodCheck: Math.pow(4, 1.5),
    periodCheckSquareMistake: 16,
    periodCheckLinearMistake: 4,
    // Lesson 2: the ellipse from 1 AU at 7.5 AU/yr; the slow start; the turned ellipse; the check.
    ellipseRatio: 7.5 / vc(1),
    ellipseE: eO.eccentricity,
    ellipseQ: eO.apoapsis,
    ellipseA: eO.semiMajor,
    ellipseB: eO.semiMajor * Math.sqrt(1 - eO.eccentricity * eO.eccentricity),
    ellipseP: eO.semiLatus,
    ellipseAspect: Math.sqrt(1 - eO.eccentricity * eO.eccentricity),
    ellipsePeriod: eO.period,
    obliqueE: oO.eccentricity,
    obliqueQ: oO.periapsis,
    obliqueFar: oO.apoapsis,
    obliqueAngle: (-oO.periapsisAngle * 180) / Math.PI,
    obliquePeriod: oO.period,
    eccCheck: 0.5,
    eccCheckFocusMistake: 1,
    eccCheckOverQMistake: 2 / 3,
    // Lesson 3: the comet, the sectors of equal time, the check.
    cometL: cO.angularMomentum,
    cometQ: cO.apoapsis,
    cometA: cO.semiMajor,
    cometE: cO.eccentricity,
    cometSlow: cO.speedApoapsis,
    cometFastKms: (cO.speedPeriapsis * AU_M) / YEAR_S / 1000,
    cometSlowKms: (cO.speedApoapsis * AU_M) / YEAR_S / 1000,
    cometRatio: cO.speedPeriapsis / cO.speedApoapsis,
    cometPeriod: cO.period,
    cometSpan: comet.scene.sectorFrames[0]! * comet.config.dt * comet.config.substeps,
    cometSector: cO.arealVelocity * comet.scene.sectorFrames[0]! * comet.config.dt * comet.config.substeps,
    cometAreaMin: Math.min(...cometAreas),
    cometAreaMax: Math.max(...cometAreas),
    areasL: aO.angularMomentum,
    areasAreal: aO.arealVelocity,
    areasSpan: areaSpan,
    areasSector: aO.arealVelocity * areaSpan,
    areasAreaMin: Math.min(...areaList),
    areasAreaMax: Math.max(...areaList),
    areasQ: aO.apoapsis,
    areasE: aO.eccentricity,
    areasSlow: aO.speedApoapsis,
    areasPeriod: aO.period,
    areasEllipseArea: Math.PI * aO.semiMajor * aO.semiMajor * Math.sqrt(1 - aO.eccentricity * aO.eccentricity),
    aphelionCheck: 2.5,
    aphelionCheckInvertedMistake: 40,
    aphelionCheckRootMistake: 5,
    // Lesson 4: energy, the third law, escape, the effective potential.
    ellipseEnergy: eO.energy,
    ellipseL: eO.angularMomentum,
    ellipseCircleR: eO.semiLatus,
    ellipseUmin: -(orbitGM(SUN) ** 2) / (2 * eO.angularMomentum * eO.angularMomentum),
    escapeSpeed: orbitEscapeSpeed(SUN, 1),
    escapeSpeedKms: (Math.SQRT2 * earthSpeedSI) / 1000,
    hyperbolaE: xO.eccentricity,
    hyperbolaEnergy: xO.energy,
    hyperbolaFar: Math.sqrt(2 * xO.energy),
    heavyE: hO.eccentricity,
    heavyQ: hO.periapsis,
    heavyPeriod: hO.period,
    heavyCirclePeriod: elementsOf(heavy, 1).period,
    thirdCheck: Math.pow(2, 1.5),
    thirdCheckFarMistake: Math.pow(3, 1.5),
    thirdCheckLinearMistake: 2,
    // Laboratory.
    slowE: slowO.eccentricity,
    slowQ: slowO.periapsis,
    slowPeriod: slowO.period,
    slowTimed: timed(slow),
    ellipseTimed: timed(ellipse),
    areasRatio: aO.apoapsis / aO.periapsis,
    sectorCheck: aO.arealVelocity * areaSpan,
    sectorCheckWholeMistake: aO.angularMomentum * areaSpan,
    sectorCheckArcMistake: 11 * areaSpan,
    areas10E: areas10.eccentricity,
    areas10Q: areas10.apoapsis,
    areas10Ratio: areas10.apoapsis / areas10.periapsis,
    farCheck: Math.pow(2.5, 1.5),
    farCheckSquareMistake: 2.5 * 2.5,
    farCheckLinearMistake: 2.5,
    farTimed: timed(far),
    farE: elementsOf(far).eccentricity,
    turnedE: elementsOf(turned).eccentricity,
    turnedPeriod: elementsOf(turned).period,
    turnedTimed: timed(turned),
    obliqueTimed: timed(oblique),
    heavy4E: elementsOf(heavy4).eccentricity,
    heavy4Q: elementsOf(heavy4).periapsis,
    heavy4Period: elementsOf(heavy4).period,
    heavy4Timed: timed(heavy4),
    escapeCheck: orbitEscapeSpeed(SUN, 2),
    escapeCheckSameMistake: orbitEscapeSpeed(SUN, 1),
    escapeCheckHalfMistake: orbitEscapeSpeed(SUN, 1) / 2,
    nearEscapeE: nearEscape.eccentricity,
    nearEscapeQ: nearEscape.apoapsis,
    nearEscapePeriod: nearEscape.period,
    wideE: wide.eccentricity,
    // Final assessment.
    finalSpeed: vc(9, 1),
    finalSpeedLinearMistake: 2 * Math.PI * 9,
    finalSpeedSquareMistake: (2 * Math.PI) / 9,
    finalPeriod: Math.pow(9, 1.5),
    finalPeriodLinearMistake: 9,
    finalPeriodSquareMistake: 81,
  };
  // Decimals per value: three for distances and eccentricities, two for speeds, periods and energies.
  const DIGITS: Record<string, number> = {
    earthSpeedKms: 1, gmSunSI: 3, gmSun: 2, earthSpeed: 2, venusSpeed: 2, marsSpeed: 2, venusPeriod: 3, marsPeriod: 3, venusTimed: 3, marsTimed: 3,
    earthAreal: 2, speedCheck: 2, speedCheckLinearMistake: 2, speedCheckInverseMistake: 2, periodCheck: 0, periodCheckSquareMistake: 0, periodCheckLinearMistake: 0,
    ellipseRatio: 3, ellipsePeriod: 2, obliqueAngle: 1, obliquePeriod: 2, eccCheck: 1, eccCheckFocusMistake: 0, eccCheckOverQMistake: 2,
    cometL: 2, cometSlow: 2, cometFastKms: 0, cometSlowKms: 1, ellipseAspect: 2, cometRatio: 1, cometPeriod: 2, cometSpan: 2, cometSector: 3, cometAreaMin: 3, cometAreaMax: 3,
    areasL: 1, areasAreal: 2, areasSpan: 2, areasSector: 4, areasAreaMin: 4, areasAreaMax: 4, areasSlow: 2, areasPeriod: 2, areasEllipseArea: 2,
    aphelionCheck: 1, aphelionCheckInvertedMistake: 0, aphelionCheckRootMistake: 0,
    ellipseEnergy: 2, ellipseL: 2, ellipseUmin: 2, escapeSpeed: 2, escapeSpeedKms: 1, hyperbolaEnergy: 2, hyperbolaFar: 2,
    heavyE: 2, heavyPeriod: 3, heavyCirclePeriod: 3, thirdCheck: 2, thirdCheckFarMistake: 2, thirdCheckLinearMistake: 0,
    slowPeriod: 3, slowTimed: 3, ellipseTimed: 2, areasRatio: 2, sectorCheck: 4, sectorCheckWholeMistake: 3, sectorCheckArcMistake: 2, areas10Ratio: 2, farCheck: 2, farCheckSquareMistake: 2, farCheckLinearMistake: 1, farTimed: 2, farE: 4,
    turnedPeriod: 3, turnedTimed: 3, obliqueTimed: 3, heavy4E: 2, heavy4Period: 3, heavy4Timed: 3,
    escapeCheck: 2, escapeCheckSameMistake: 2, escapeCheckHalfMistake: 2, nearEscapeE: 3, nearEscapeQ: 0, nearEscapePeriod: 0, wideE: 0,
    finalSpeed: 2, finalSpeedLinearMistake: 2, finalSpeedSquareMistake: 2, finalPeriod: 0, finalPeriodLinearMistake: 0, finalPeriodSquareMistake: 0,
  };
  const text = Object.fromEntries(Object.entries(numbers).map(([name, x]) => [name, (x < 0 ? "−" : "") + f(Math.abs(x), DIGITS[name] ?? 3)]));
  const values = { text, numbers };
  orbitCache.set(decimal, values);
  return values;
}

/** A run of the coupled-oscillators laboratory: a preset, with parameters and the start changed as an experiment asks. */
export function coupledRun(preset: string, params: Partial<CoupledParams> = {}, start?: readonly number[]) {
  const p = coupledOscillators.presets[preset]!;
  const config = parseRunConfig(coupledOscillators, {
    simId: coupledOscillators.id,
    simVersion: coupledOscillators.version,
    seed: 0,
    ...p,
    params: { ...coupledOscillators.defaults, ...p.params, ...params },
    initial: start ? [[...start]] : p.initial,
  });
  return coupledOscillators.simulate(config);
}

/**
 * The coupled oscillators unit's numbers, from the module the laboratory runs: the modes of each preset, the exchange
 * on the runs (when mass 1 is stillest, and with how much of the energy), the energy of each mode, the steady swings
 * with a drive, the laboratory's runs measured as the results table measures them, and the checks' answers.
 * Frequencies and times print with two decimals, energies and swings with three.
 */
const coupledCache = new Map<string, UnitValues>();
function coupledValues(decimal: "." | ","): UnitValues {
  const cached = coupledCache.get(decimal);
  if (cached) return cached;
  const f = (x: number, digits: number) => formatFixed(x, digits, decimal);
  const run = coupledRun;
  type R = ReturnType<typeof run>;
  const P = (preset: string, params: Partial<CoupledParams> = {}): CoupledParams => ({
    ...coupledOscillators.defaults,
    ...coupledOscillators.presets[preset]!.params,
    ...params,
  });
  const state = (r: R, k: number) => r.timeline[0]!.subarray(4 * k, 4 * k + 4);
  /** The moment on the run when mass 1 holds the least energy. */
  const stillest = (r: R) => {
    const p = r.config.params;
    let low = Infinity;
    let at = 0;
    for (let k = 1; k <= r.config.frames; k++) {
      const e = coupledEnergies(p, state(r, k)).mass1;
      if (e < low) [low, at] = [e, k];
    }
    return frameTime(r.config, at);
  };
  /** The largest relative change of each mode's energy over the run. */
  const modeDrift = (r: R) => {
    const p = r.config.params;
    const e0 = r.scene.start;
    let d = 0;
    for (let k = 0; k <= r.config.frames; k++) {
      const e = coupledEnergies(p, state(r, k));
      if (e0.mode1 > 0) d = Math.max(d, Math.abs(e.mode1 - e0.mode1) / e0.mode1);
      if (e0.mode2 > 0) d = Math.max(d, Math.abs(e.mode2 - e0.mode2) / e0.mode2);
    }
    return d;
  };
  const swing = (r: R, mass: 0 | 1 = 0) => coupledMeasureSwing(r.timeline[0]!, r.config, mass);
  const steadyOf = (p: CoupledParams) => coupledSteady(p)!;
  /** The lag of mass 2 behind mass 1 in the steady swing, in degrees from 0 to 360. */
  const gapDeg = (p: CoupledParams) => {
    const [a, b] = steadyOf(p);
    return ((((b.phase - a.phase) * 180) / Math.PI) % 360 + 360) % 360;
  };
  const omega2 = (w0: number, k: number) => Math.sqrt(w0 * w0 + 2 * k);
  const transfer = (w0: number, k: number) => Math.PI / (omega2(w0, k) - w0);
  /** One mass on its own spring, damped and driven: its steady amplitude, from the resonance unit. */
  const alone = (p: CoupledParams) => p.force / Math.hypot(p.omega0 * p.omega0 - p.omega * p.omega, p.gamma * p.omega);

  const exchange = run("exchange");
  const together = run("together");
  const opposite = run("opposite");
  const mixed = run("mixed");
  const pEx = P("exchange");
  const pFirst = P("first");
  const pSecond = P("second");
  const pAbs = P("absorber");
  const [m1, m2] = coupledModes(pEx);
  const ex = coupledExchange(pEx);
  const exStill = stillest(exchange);
  const mixedStill = stillest(mixed);
  const exEnd = coupledEnergies(pEx, state(exchange, exchange.config.frames));
  let exUMax = 0;
  for (let k = 0; k <= exchange.config.frames; k++) exUMax = Math.max(exUMax, coupledEnergies(pEx, state(exchange, k)).coupling);
  const sFirst = steadyOf(pFirst);
  const sSecond = steadyOf(pSecond);
  const sAbs = steadyOf(pAbs);

  // The laboratory's variations.
  const weaker = run("exchange", { kappa: 0.21 });
  const stiffTogether = run("together", { kappa: 4 });
  const stiffOpposite = run("together", { kappa: 4 }, [0.8, 0, -0.8, 0]);
  const uneven = run("mixed", {}, [1, 0, 0.5, 0]);
  const sharper = run("second", { gamma: 0.1 });
  const pSharp = P("second", { gamma: 0.1 });
  const pAbove = P("first", { omega: 4 });
  const pFaster = P("absorber", { omega: 2.83 });
  const pRetuned = P("absorber", { omega: 2.83, kappa: 4 });
  const unevenMaxima = swing(uneven).maxima;

  const numbers: Record<string, number> = {
    // Lesson 1: two masses, three springs; the exchange.
    releaseA1: pEx.omega0 ** 2 + pEx.kappa,
    releaseA2: pEx.kappa,
    startE1: exchange.scene.start.mass1,
    startU: exchange.scene.start.coupling,
    startTotal: exchange.scene.start.total,
    exchangeTransfer: ex.transfer,
    exchangeStillAt: exStill,
    exchangeUMaxShare: (100 * exUMax) / exchange.scene.start.total,
    exchangeSwings: ex.transfer / ((4 * Math.PI) / (m1.omega + m2.omega)),
    accelCheck: 9 * 0.5 + 1 * (0.5 - 0.2),
    accelCheckSignMistake: 9 * 0.5 - 1 * (0.5 - 0.2),
    accelCheckAloneMistake: 9 * 0.5,
    // Lesson 2: the modes.
    togetherOmega: coupledModes(P("together"))[0].omega,
    togetherPeriod: coupledModes(P("together"))[0].period,
    togetherTimed: swing(together).period,
    oppositeOmega: coupledModes(P("opposite"))[1].omega,
    oppositePeriod: coupledModes(P("opposite"))[1].period,
    oppositeTimed: swing(opposite).period,
    exOmega2: m2.omega,
    exOmega2Approx: pEx.omega0 + pEx.kappa / pEx.omega0,
    modeCheck: omega2(1.5, 1),
    modeCheckNoTwoMistake: Math.sqrt(1.5 * 1.5 + 1),
    modeCheckRootMistake: 1.5 * 1.5 + 2,
    // Lesson 3: every motion is a sum of modes.
    exchangeBeat: ex.beat,
    exchangeDelta: m2.omega - m1.omega,
    exchangeMode1: exchange.scene.start.mode1,
    exchangeMode2: exchange.scene.start.mode2,
    exchangeMode1End: exEnd.mode1,
    exchangeMode2End: exEnd.mode2,
    exchangeModeDrift: modeDrift(exchange),
    mixedTransfer: coupledExchange(P("mixed")).transfer,
    mixedStillAt: mixedStill,
    transferCheck: transfer(3, 0.6),
    transferCheckBeatMistake: 2 * transfer(3, 0.6),
    transferCheckSquaresMistake: Math.PI / (2 * 0.6),
    // Lesson 4: damping and a drive.
    firstA1: sFirst[0].amplitude,
    firstA2: sFirst[1].amplitude,
    firstGap: gapDeg(pFirst),
    firstMeasured1: swing(run("first")).amplitude,
    secondA1: sSecond[0].amplitude,
    secondA2: sSecond[1].amplitude,
    secondGap: gapDeg(pSecond),
    secondMeasured1: swing(run("second")).amplitude,
    antiresonance: Math.sqrt(pAbs.omega0 ** 2 + pAbs.kappa),
    absorberA1: sAbs[0].amplitude,
    absorberA2: sAbs[1].amplitude,
    absorberLag1: (sAbs[0].phase * 180) / Math.PI,
    absorberLag2: (sAbs[1].phase * 180) / Math.PI,
    absorberMeasured1: swing(run("absorber")).amplitude,
    absorberMeasured2: swing(run("absorber"), 1).amplitude,
    absorberUndampedA2: pAbs.force / pAbs.kappa,
    absorberAlone: alone(pAbs),
    absorberCut: alone(pAbs) / sAbs[0].amplitude,
    absorberCheck: 2.5 * 2.5 - 2 * 2,
    absorberCheckHalfMistake: (2.5 * 2.5 - 2 * 2) / 2,
    absorberCheckLinearMistake: 2.5 - 2,
    // Lesson 5: the laboratory.
    weakerOmega2: omega2(2, 0.21),
    weakerTransfer: transfer(2, 0.21),
    weakerStillAt: stillest(weaker),
    stiffTogetherTimed: swing(stiffTogether).period,
    stiffOmega2: omega2(2, 4),
    stiffPeriod2: (2 * Math.PI) / omega2(2, 4),
    stiffTimed2: swing(stiffOpposite).period,
    unevenQ1: coupledNormal([1, 0, 0.5, 0])[0],
    unevenQ2: coupledNormal([1, 0, 0.5, 0])[2],
    unevenMode1: uneven.scene.start.mode1,
    unevenMode2: uneven.scene.start.mode2,
    unevenLeast: Math.min(...unevenMaxima),
    unevenMost: Math.max(...unevenMaxima),
    sharpA1: steadyOf(pSharp)[0].amplitude,
    sharpA2: steadyOf(pSharp)[1].amplitude,
    sharpMeasured1: swing(sharper).amplitude,
    sharpRatio: steadyOf(pSharp)[0].amplitude / sSecond[0].amplitude,
    aboveA1: steadyOf(pAbove)[0].amplitude,
    aboveA2: steadyOf(pAbove)[1].amplitude,
    aboveGap: gapDeg(pAbove),
    aboveRatio: steadyOf(pAbove)[0].amplitude / steadyOf(pAbove)[1].amplitude,
    fasterA1: steadyOf(pFaster)[0].amplitude,
    fasterA2: steadyOf(pFaster)[1].amplitude,
    fasterKappa: 2.83 * 2.83 - 2 * 2,
    retunedAnti: Math.sqrt(2 * 2 + 4),
    retunedA1: steadyOf(pRetuned)[0].amplitude,
    retunedA2: steadyOf(pRetuned)[1].amplitude,
    retunedUndampedA2: pRetuned.force / pRetuned.kappa,
    // Lesson 6: the final assessment.
    finalModes: omega2(1, 0.5),
    finalModesNoTwoMistake: Math.sqrt(1 + 0.5),
    finalModesRootMistake: 1 + 2 * 0.5,
    finalTransfer: transfer(2, 0.84),
    finalTransferBeatMistake: 2 * transfer(2, 0.84),
    finalTransferSquaresMistake: Math.PI / (2 * 0.84),
    finalAbsorber: 3.5 * 3.5 - 3 * 3,
    finalAbsorberHalfMistake: (3.5 * 3.5 - 3 * 3) / 2,
    finalAbsorberLinearMistake: 3.5 - 3,
    finalStart: coupledNormal([0.7, 0, 0.1, 0])[2],
    finalStartMode1Mistake: coupledNormal([0.7, 0, 0.1, 0])[0],
    finalStartDifferenceMistake: 0.7 - 0.1,
  };
  const DIGITS: Record<string, number> = {
    releaseA1: 2, releaseA2: 2, startE1: 2, startU: 2, startTotal: 2, exchangeTransfer: 1, exchangeStillAt: 1, exchangeSwings: 1, exchangeUMaxShare: 0,
    accelCheck: 1, accelCheckSignMistake: 1, accelCheckAloneMistake: 1,
    togetherOmega: 0, togetherPeriod: 2, togetherTimed: 2, oppositeOmega: 0, oppositePeriod: 2, oppositeTimed: 2, exOmega2: 2, exOmega2Approx: 2,
    modeCheck: 2, modeCheckNoTwoMistake: 2, modeCheckRootMistake: 2,
    exchangeBeat: 1, exchangeDelta: 2, exchangeMode1: 2, exchangeMode2: 2, exchangeMode1End: 3, exchangeMode2End: 3, exchangeModeDrift: 0,
    mixedTransfer: 2, mixedStillAt: 2, transferCheck: 1, transferCheckBeatMistake: 1, transferCheckSquaresMistake: 2,
    firstGap: 0, secondGap: 0, antiresonance: 2, absorberLag1: 0, absorberLag2: 0, absorberUndampedA2: 1, absorberCut: 1, absorberCheck: 2, absorberCheckHalfMistake: 3, absorberCheckLinearMistake: 1,
    weakerOmega2: 3, weakerTransfer: 1, weakerStillAt: 1, stiffTogetherTimed: 2, stiffOmega2: 2, stiffPeriod2: 2, stiffTimed2: 2,
    unevenQ1: 2, unevenQ2: 2, unevenMode1: 2, unevenMode2: 2, unevenLeast: 2, unevenMost: 2, sharpRatio: 1, aboveGap: 0, aboveRatio: 1, fasterKappa: 2, retunedAnti: 2, retunedUndampedA2: 3,
    finalModes: 2, finalModesNoTwoMistake: 2, finalModesRootMistake: 2, finalTransfer: 1, finalTransferBeatMistake: 1, finalTransferSquaresMistake: 2,
    finalAbsorber: 2, finalAbsorberHalfMistake: 3, finalAbsorberLinearMistake: 1, finalStart: 1, finalStartMode1Mistake: 1, finalStartDifferenceMistake: 1,
  };
  const text = Object.fromEntries(Object.entries(numbers).map(([name, x]) => [name, (x < 0 ? "−" : "") + f(Math.abs(x), DIGITS[name] ?? 3)]));
  const values = { text, numbers };
  coupledCache.set(decimal, values);
  return values;
}

/** A run of the string laboratory: a preset, with parameters changed as an experiment asks. */
export function stringRun(preset: string, params: Partial<StringParams> = {}) {
  const p = vibratingString.presets[preset]!;
  const config = parseRunConfig(vibratingString, {
    simId: vibratingString.id,
    simVersion: vibratingString.version,
    seed: 0,
    ...p,
    params: { ...vibratingString.defaults, ...p.params, ...params },
  });
  return vibratingString.simulate(config);
}

/**
 * The waves-on-a-string unit's numbers, from the module the laboratory runs: the presets' speeds, frequencies and
 * times, each measured on its run as the results table measures it, the harmonics' shares of the energy, the
 * laboratory's variations, and the checks' answers. Times and frequencies print with two decimals, shares in percent.
 */
const stringCache = new Map<string, UnitValues>();
function stringValues(decimal: "." | ","): UnitValues {
  const cached = stringCache.get(decimal);
  if (cached) return cached;
  const f = (x: number, digits: number) => formatFixed(x, digits, decimal);
  const run = stringRun;
  type R = ReturnType<typeof run>;
  const P = (preset: string, params: Partial<StringParams> = {}): StringParams => ({ ...vibratingString.defaults, ...vibratingString.presets[preset]!.params, ...params });
  const at = (r: R, k: number) => r.timeline[0]!.subarray(k * r.dim, (k + 1) * r.dim);
  /** The share of the energy the points still hold at the end of the run. */
  const left = (r: R) => stringEnergies(r.config.params, at(r, r.config.frames)).total / stringEnergies(r.config.params, at(r, 0)).total;
  const timed = (r: R) => stringTiming(r).period;
  const duration = (r: R) => r.config.frames * r.config.dt * r.config.substeps;
  const steel = Math.sqrt(72 / 5e-4);

  const bump = run("bump");
  const offcenter = run("offcenter");
  const fundamental = run("fundamental");
  const third = run("third");
  const pluck = run("pluck");
  const guitar = run("guitar");
  const damped = run("damped");
  const tight = run("bump", { tension: 4 });
  const heavy = run("pluck", { density: 4 });
  const tall = run("fundamental", { height: 0.1 });
  const second = run("fundamental", { n: 2 });
  const quarter = run("guitar", { at: 0.25 });
  const double = run("damped", { gamma: 0.8 });
  const c = (r: R) => r.scene.speed;

  const numbers: Record<string, number> = {
    // Lesson 1: a wave on a string.
    steelSpeed: steel,
    steelCross: (1000 * 0.65) / steel,
    bumpHalf: (100 * P("bump").height) / 2,
    bumpReach: P("bump").at / c(bump),
    bumpMeet: 1 / c(bump),
    bumpBack: bump.scene.period,
    speedCheck: Math.sqrt(9 / 0.04),
    speedCheckNoRoot: 9 / 0.04,
    speedCheckFlipped: Math.sqrt(0.04 / 9),
    // Lesson 2: the wave equation.
    offLeft: P("offcenter").at / c(offcenter),
    offRight: (1 - P("offcenter").at) / c(offcenter),
    offMirror: stringTiming(offcenter).mirror,
    returnCheck: (2 * 0.8) / 40,
    returnCheckMirror: 0.8 / 40,
    returnCheckHalf: 0.8 / (2 * 40),
    // Lesson 3: standing waves and harmonics.
    fundamentalFrequency: fundamental.scene.fundamental,
    fundamentalPeriod: fundamental.scene.period,
    fundamentalTimed: timed(fundamental),
    thirdTimed: timed(third),
    steelF1: steel / (2 * 0.65),
    steelF2: (2 * steel) / (2 * 0.65),
    steelF3: (3 * steel) / (2 * 0.65),
    frequencyCheck: (3 * 200) / (2 * 0.5),
    frequencyCheckFundamental: 200 / (2 * 0.5),
    frequencyCheckNoTwo: (3 * 200) / 0.5,
    // Lesson 4: every shape is a sum of harmonics.
    pluckEnergy: 1000 * stringStartEnergy(P("pluck")),
    pluckShare1: pluck.scene.shares[0]!,
    pluckShare3: pluck.scene.shares[2]!,
    pluckShare5: pluck.scene.shares[4]!,
    guitarShare1: guitar.scene.shares[0]!,
    guitarShare2: guitar.scene.shares[1]!,
    guitarShare3: guitar.scene.shares[2]!,
    guitarShare4: guitar.scene.shares[3]!,
    guitarPeriod: guitar.scene.period,
    guitarTimed: timed(guitar),
    energyCheck: (4 * (Math.sin(Math.PI / 2) / 4) ** 2) / Math.sin(Math.PI / 4) ** 2,
    energyCheckAmplitude: Math.sin(Math.PI / 2) / 4 / Math.sin(Math.PI / 4),
    energyCheckSquare: (Math.sin(Math.PI / 2) / 4 / Math.sin(Math.PI / 4)) ** 2,
    dampedPredicted: Math.exp(-P("damped").gamma * duration(damped)),
    dampedLeft: left(damped),
    // Lesson 5: the laboratory.
    bumpTimed: timed(bump),
    tightSpeed: c(tight),
    tightReach: P("bump").at / c(tight),
    tightTimed: timed(tight),
    pluckF1: pluck.scene.fundamental,
    pluckTimed: timed(pluck),
    heavySpeed: c(heavy),
    heavyF1: heavy.scene.fundamental,
    heavyTimed: timed(heavy),
    fundamentalEnergy: 1000 * stringStartEnergy(P("fundamental")),
    tallTimed: timed(tall),
    tallEnergy: 1000 * stringStartEnergy(P("fundamental", { height: 0.1 })),
    secondTimed: timed(second),
    quarterShare1: quarter.scene.shares[0]!,
    quarterShare2: quarter.scene.shares[1]!,
    quarterShare3: quarter.scene.shares[2]!,
    dampedTimed: timed(damped),
    doubleLeft: left(double),
    doublePredicted: Math.exp(-0.8 * duration(double)),
    // Lesson 6: the final assessment.
    finalSpeed: Math.sqrt(50 / 0.02),
    finalSpeedNoRoot: 50 / 0.02,
    finalSpeedFlipped: Math.sqrt(0.02 / 50),
    finalFrequency: (2 * Math.sqrt(50 / 0.02)) / (2 * 0.6),
    finalFrequencyFirst: Math.sqrt(50 / 0.02) / (2 * 0.6),
    finalFrequencyNoTwo: (2 * Math.sqrt(50 / 0.02)) / 0.6,
    finalTuning: (330 / 220) ** 2,
    finalTuningLinear: 330 / 220,
    finalTuningRoot: Math.sqrt(330 / 220),
  };
  const SHARES = new Set(["pluckShare1", "pluckShare3", "pluckShare5", "guitarShare1", "guitarShare2", "guitarShare3", "guitarShare4", "dampedPredicted", "dampedLeft", "quarterShare1", "quarterShare2", "quarterShare3", "doubleLeft", "doublePredicted"]);
  const DIGITS: Record<string, number> = {
    steelSpeed: 0, steelCross: 1, bumpHalf: 1, speedCheck: 0, speedCheckNoRoot: 0, speedCheckFlipped: 3,
    steelF1: 0, steelF2: 0, steelF3: 0, frequencyCheck: 0, frequencyCheckFundamental: 0, frequencyCheckNoTwo: 0,
    energyCheck: 2, energyCheckAmplitude: 2, energyCheckSquare: 3, finalSpeed: 0, finalSpeedNoRoot: 0, finalSpeedFlipped: 2,
    finalFrequency: 1, finalFrequencyFirst: 1, finalFrequencyNoTwo: 1, finalTuning: 2, finalTuningLinear: 2, finalTuningRoot: 2,
    doubleLeft: 3, doublePredicted: 3, dampedLeft: 1, dampedPredicted: 1,
  };
  // A space before % in Spanish, none in English.
  const pct = (x: number, digits: number) => `${f(100 * x, digits)}${decimal === "," ? `${NBSP}%` : "%"}`;
  const text = Object.fromEntries(
    Object.entries(numbers).map(([name, x]) => [name, SHARES.has(name) ? pct(x, DIGITS[name] ?? 1) : (x < 0 ? "−" : "") + f(Math.abs(x), DIGITS[name] ?? 2)]),
  );
  // Shares are graded in percent, as their text reads.
  for (const name of SHARES) numbers[name] = 100 * numbers[name]!;
  const values = { text, numbers };
  stringCache.set(decimal, values);
  return values;
}

/** A run of the projectile laboratory: a preset, with parameters changed as an experiment asks. */
export function projectileRun(preset: string, params: Partial<ProjectileParams> = {}) {
  const p = projectile.presets[preset]!;
  const config = parseRunConfig(projectile, {
    simId: projectile.id,
    simVersion: projectile.version,
    seed: 0,
    ...p,
    params: { ...projectile.defaults, ...p.params, ...params },
  });
  return projectile.simulate(config);
}

/**
 * The projectile unit's numbers, from the module the laboratory runs: each preset's flight as the results table
 * measures it (time, range, top, landing), the flights without air in closed form, the best angles, the laboratory's
 * variations, and the checks' answers. Times and lengths print with two decimals, angles with one, shares in percent.
 */
const projectileCache = new Map<string, UnitValues>();
function projectileValues(decimal: "." | ","): UnitValues {
  const cached = projectileCache.get(decimal);
  if (cached) return cached;
  const f = (x: number, digits: number) => formatFixed(x, digits, decimal);
  const run = projectileRun;
  const P = (preset: string, params: Partial<ProjectileParams> = {}): ProjectileParams => ({ ...projectile.defaults, ...projectile.presets[preset]!.params, ...params });
  const flight = (preset: string, params: Partial<ProjectileParams> = {}) => run(preset, params).scene.flight;
  const g = 9.81;
  const deg = Math.PI / 180;

  const basic = run("basic").scene;
  const cliff = run("cliff").scene;
  const moon = run("moon").scene;
  const linear = run("linear").scene;
  const fast = run("fast").scene;
  const light = run("light").scene;
  const vertical = run("vertical").scene;
  const at1 = projExact(P("basic"), 1);
  const a30 = flight("basic", { angle: 30 });
  const a60 = flight("basic", { angle: 60 });
  const cliffFast = flight("cliff", { speed: 20 });
  const linear10 = run("linear", { terminal: 10 }).scene;
  const verticalVacuum = run("vertical", { law: "none" }).scene.flight;
  const light30 = flight("light", { angle: 30 });

  const numbers: Record<string, number> = {
    // Lesson 1: two motions at once.
    basicVx: projLaunch(P("basic"))[0],
    basicVy: projLaunch(P("basic"))[1],
    oneSecondX: at1[0],
    oneSecondY: at1[1],
    oneSecondVy: at1[3],
    componentsCheck: 25 * Math.sin(37 * deg),
    componentsCheckCos: 25 * Math.cos(37 * deg),
    componentsCheckTan: 25 * Math.tan(37 * deg),
    cliffTime: cliff.flight.time,
    cliffRange: cliff.flight.range,
    cliffImpact: cliff.flight.impactSpeed,
    cliffFastTime: cliffFast.time,
    cliffFastRange: cliffFast.range,
    cliffCheck: Math.sqrt((2 * 45) / g),
    cliffCheckNoTwo: Math.sqrt(45 / g),
    cliffCheckNoRoot: (2 * 45) / g,
    // Lesson 2: the parabola.
    basicTime: basic.flight.time,
    basicTopTime: basic.flight.apexTime,
    basicTop: basic.flight.apexHeight,
    basicRange: basic.flight.range,
    rangeCheck: (15 * 15 * Math.sin(60 * deg)) / g,
    rangeCheckSin: (15 * 15 * Math.sin(30 * deg)) / g,
    rangeCheckTwoG: (15 * 15 * Math.sin(60 * deg)) / (2 * g),
    angle30Range: a30.range,
    angle60Range: a60.range,
    angle30Time: a30.time,
    angle60Time: a60.time,
    angle30Top: a30.apexHeight,
    angle60Top: a60.apexHeight,
    cliffBest: projVacuumBest(P("cliff")).angle,
    cliffBestRange: projVacuumBest(P("cliff")).range,
    moonRatio: g / 1.62,
    moonTime: moon.flight.time,
    moonTop: moon.flight.apexHeight,
    moonRange: moon.flight.range,
    marsCheck: (20 * 20) / 3.71,
    marsCheckInverted: (basic.flight.range * 3.71) / g,
    marsCheckRoot: basic.flight.range * Math.sqrt(g / 3.71),
    // Lesson 3: drag proportional to the speed.
    terminalCheck: g / 0.5,
    terminalCheckInverted: 0.5 / g,
    terminalCheckProduct: g * 0.5,
    linearK: linear.drag,
    linearAsymptote: projLaunch(P("linear"))[0] / linear.drag,
    linearTopTime: linear.flight.apexTime,
    linearTopX: linear.flight.apexX,
    linearTop: linear.flight.apexHeight,
    linearTime: linear.flight.time,
    linearDown: linear.flight.time - linear.flight.apexTime,
    linearRange: linear.flight.range,
    linearHalfRange: linear.flight.range / 2,
    linearImpact: linear.flight.impactSpeed,
    linearImpactAngle: linear.flight.impactAngle,
    linearBest: linear.best.angle,
    linear10Best: linear10.best.angle,
    linear10Range: linear10.flight.range,
    // Lesson 4: drag that grows as v².
    verticalUp: vertical.flight.apexTime,
    verticalDown: vertical.flight.time - vertical.flight.apexTime,
    verticalTop: vertical.flight.apexHeight,
    verticalImpact: vertical.flight.impactSpeed,
    verticalVacuumUp: verticalVacuum.apexTime,
    verticalVacuumTop: verticalVacuum.apexHeight,
    topQuadCheck: ((15 * 15) / (2 * g)) * Math.log(1 + (30 * 30) / (15 * 15)),
    topQuadCheckVacuum: (30 * 30) / (2 * g),
    topQuadCheckLinearLog: ((15 * 15) / (2 * g)) * Math.log(1 + 30 / 15),
    lightRange: light.flight.range,
    lightVacuumRange: light.vacuum.range,
    lightBest: light.best.angle,
    lightBestRange: light.best.range,
    light30Range: light30.range,
    lightImpact: light.flight.impactSpeed,
    lightImpactAngle: light.flight.impactAngle,
    fastRange: fast.flight.range,
    fastVacuumRange: fast.vacuum.range,
    fastImpact: fast.flight.impactSpeed,
    fastBest: fast.best.angle,
    fastLost: 1 - (fast.flight.impactSpeed / 40) ** 2,
    fastLostLinear: 1 - fast.flight.impactSpeed / 40,
    fastLeft: (fast.flight.impactSpeed / 40) ** 2,
    // Lesson 6: the final assessment.
    finalRange: (18 * 18 * Math.sin(80 * deg)) / g,
    finalRangeSin: (18 * 18 * Math.sin(40 * deg)) / g,
    finalRangeTwoG: (18 * 18 * Math.sin(80 * deg)) / (2 * g),
    finalHeight: (15 * 15 * Math.sin(60 * deg) ** 2) / (2 * g),
    finalHeightSin: (15 * 15 * Math.sin(60 * deg)) / (2 * g),
    finalHeightG: (15 * 15 * Math.sin(60 * deg) ** 2) / g,
    finalTerminal: g / 0.25,
    finalTerminalInverted: 0.25 / g,
    finalTerminalProduct: g * 0.25,
  };
  const SHARES = new Set(["fastLost", "fastLostLinear", "fastLeft"]);
  const DIGITS: Record<string, number> = {
    componentsCheck: 1, componentsCheckCos: 1, componentsCheckTan: 1, cliffImpact: 1,
    cliffBest: 1, moonRatio: 2, moonTop: 1, moonRange: 1, marsCheck: 1, marsCheckInverted: 1, marsCheckRoot: 1,
    terminalCheckInverted: 3, linearK: 3, linearImpact: 1, linearImpactAngle: 1, linearBest: 1, linear10Best: 1,
    verticalImpact: 1, lightBest: 1, lightImpact: 1, lightImpactAngle: 1, fastImpact: 1, fastBest: 1,
    fastLost: 0, fastLostLinear: 0, fastLeft: 0, finalTerminalInverted: 4,
  };
  const pct = (x: number, digits: number) => `${f(100 * x, digits)}${decimal === "," ? `${NBSP}%` : "%"}`;
  const text = Object.fromEntries(
    Object.entries(numbers).map(([name, x]) => [name, SHARES.has(name) ? pct(x, DIGITS[name] ?? 1) : (x < 0 ? "−" : "") + f(Math.abs(x), DIGITS[name] ?? 2)]),
  );
  for (const name of SHARES) numbers[name] = 100 * numbers[name]!;
  const values = { text, numbers };
  projectileCache.set(decimal, values);
  return values;
}

/** A run of the accelerated-motion laboratory: a preset, with parameters changed as an experiment asks. */
export function motionRun(preset: string, params: Partial<MotionParams> = {}) {
  const p = acceleratedMotion.presets[preset]!;
  const config = parseRunConfig(acceleratedMotion, {
    simId: acceleratedMotion.id,
    simVersion: acceleratedMotion.version,
    seed: 0,
    ...p,
    params: { ...acceleratedMotion.defaults, ...p.params, ...params },
  });
  return acceleratedMotion.simulate(config);
}

/**
 * The uniformly accelerated motion unit's numbers, from the module the laboratory runs: each preset's state at the
 * times the lessons read (A's position x and velocity v), where A stops or turns, when A and B meet and when their
 * velocities are equal, the laboratory's variations, and the checks' answers. Each prints with the decimals its
 * lesson uses: whole meters where the motion makes them whole, two decimals for falls.
 */
const motionCache = new Map<string, UnitValues>();
function motionValues(decimal: "." | ","): UnitValues {
  const cached = motionCache.get(decimal);
  if (cached) return cached;
  const f = (x: number, digits: number) => formatFixed(x, digits, decimal);
  const g = 9.81;
  type MRun = ReturnType<typeof motionRun>;
  /** A's state [t, x, v, a] at time t, read from the frame there (frames are 0.02 s apart). */
  const at = (run: MRun, t: number) => {
    const k = Math.min(run.frameCount - 1, Math.round(t / 0.02));
    return Array.from(run.timeline[0]!.subarray(k * run.dim, k * run.dim + 4));
  };
  const end = (run: MRun) => Array.from(run.timeline[0]!.subarray((run.frameCount - 1) * run.dim, run.frameCount * run.dim));

  const start = motionRun("start");
  const moving = motionRun("moving");
  const brake = motionRun("brake").scene;
  const reaction = motionRun("reaction").scene;
  const ramp = motionRun("ramp");
  const drop = motionRun("drop");
  const thrown = motionRun("throw");
  const chase = motionRun("chase").scene;
  const startX = (t: number) => at(start, t)[1]!;
  const fall = motionRun("drop", { duration: 3 });
  const fallX = (t: number) => 45 - at(fall, t)[1]!;
  const double = motionRun("start", { a: 4 });
  const doubleX = (t: number) => at(double, t)[1]!;
  const triangle = end(motionRun("moving", { v0: 0 }));
  const half = motionRun("brake", { v0: 10 }).scene;
  const slow = motionRun("reaction", { reaction: 2 }).scene;
  const up = motionRun("drop", { v0: 10 });
  const down = motionRun("drop", { v0: -10 });
  const slowTruck = motionRun("chase", { vB: 12 }).scene;

  const numbers: Record<string, number> = {
    // Lesson 1: velocity that changes steadily.
    startV: end(start)[2]!,
    startX: end(start)[1]!,
    movingV4: at(moving, 4)[2]!,
    movingV: end(moving)[2]!,
    velocityCheck: 4 + 2.5 * 6,
    velocityCheckNoStart: 2.5 * 6,
    velocityCheckNoTime: 4 + 2.5,
    velocityCheckSquare: 4 + 2.5 * 36,
    startGap1: startX(1) - startX(0),
    startGap2: startX(2) - startX(1),
    startGap3: startX(3) - startX(2),
    startGap4: startX(4) - startX(3),
    startGapStep: startX(2) - 2 * startX(1) + startX(0),
    gapsCheck: 0.5 * 9,
    gapsCheckTotal: 0.5 * 25,
    gapsCheckLinear: 0.5 * 5,
    gapsCheckFourth: 0.5 * 7,
    rampTurnTime: ramp.scene.turnA!.time,
    // Lesson 2: position, the area under v(t).
    movingX: end(moving)[1]!,
    movingRect: 10 * 8,
    movingTriangle: end(moving)[1]! - 10 * 8,
    movingAverage: end(moving)[1]! / 8,
    startX1: startX(1),
    startX2: startX(2),
    startX3: startX(3),
    startX4: startX(4),
    areaCheck: ((6 + 14) / 2) * 4,
    areaCheckTop: 14 * 4,
    areaCheckBottom: 6 * 4,
    areaCheckSum: (6 + 14) * 4,
    runwayLength: (80 * 80) / (2 * 2),
    runwayTime: 80 / 2,
    timelessCheck: (30 * 30 - 10 * 10) / (2 * 100),
    timelessCheckNoTwo: (30 * 30 - 10 * 10) / 100,
    timelessCheckLinear: (30 - 10) / 100,
    // Lesson 3: braking, turning back and catching up.
    brakeTime: brake.stopA!.time,
    brakeX: brake.stopA!.x,
    brakeCheck: (30 * 30) / (2 * 6),
    brakeCheckNoTwo: (30 * 30) / 6,
    brakeCheckTime: 30 / 6,
    reactionThinking: 25 * 1,
    reactionBraking: reaction.stopA!.x - 25 * 1,
    reactionX: reaction.stopA!.x,
    reactionTime: reaction.stopA!.time,
    rampTurnX: ramp.scene.turnA!.x,
    rampBackTime: ramp.scene.end,
    rampBackV: end(ramp)[2]!,
    rampCheck: (4 * 4) / (2 * 0.5),
    rampCheckTime: 4 / 0.5,
    rampCheckNoTwo: (4 * 4) / 0.5,
    chaseMeet: chase.meetings[0]!.time,
    chaseMeetX: chase.meetings[0]!.x,
    chaseMeetV: 3 * chase.meetings[0]!.time,
    chaseEqual: chase.equalSpeeds[0]!.time,
    chaseGap: chase.equalSpeeds[0]!.gap,
    chaseCheck: (2 * 20) / 2,
    chaseCheckEqual: 20 / 2,
    chaseCheckX: 20 * ((2 * 20) / 2),
    // Lesson 4: free fall.
    dropTime: drop.scene.end,
    dropV: end(drop)[2]!,
    fallFirst: fallX(1) - fallX(0),
    fallSecond: fallX(2) - fallX(1),
    fallThird: fallX(3) - fallX(2),
    dropCheck: 0.5 * g * 9,
    dropCheckNoHalf: g * 9,
    dropCheckSpeed: g * 3,
    dropCheckLinear: 0.5 * g * 3,
    throwTopTime: thrown.scene.turnA!.time,
    throwTop: thrown.scene.turnA!.x,
    throwTime: thrown.scene.end,
    throwV: end(thrown)[2]!,
    throwCheck: (20 * 20) / (2 * g),
    throwCheckNoTwo: (20 * 20) / g,
    throwCheckTime: 20 / g,
    // Lesson 5: the laboratory.
    labDoubleX: doubleX(10),
    labDoubleGap1: doubleX(1) - doubleX(0),
    labDoubleGap2: doubleX(2) - doubleX(1),
    labDoubleGap3: doubleX(3) - doubleX(2),
    labDoubleGap4: doubleX(4) - doubleX(3),
    labTriangleX: triangle[1]!,
    labTriangleV: triangle[2]!,
    labTriangleNoHalf: 2 * triangle[1]!,
    labHalfTime: half.stopA!.time,
    labHalfX: half.stopA!.x,
    labReactionX: slow.stopA!.x,
    labReactionTime: slow.stopA!.time,
    labReactionAll: 2 * reaction.stopA!.x,
    labReactionDouble: reaction.stopA!.x + 2 * 25,
    labUpTime: up.scene.end,
    labDownTime: down.scene.end,
    labUpV: end(up)[2]!,
    labDownV: end(down)[2]!,
    labChaseMeet: slowTruck.meetings[0]!.time,
    labChaseMeetX: slowTruck.meetings[0]!.x,
    labChaseEqual: slowTruck.equalSpeeds[0]!.time,
    labChaseGap: slowTruck.equalSpeeds[0]!.gap,
    labChaseRoot: chase.meetings[0]!.time / Math.SQRT2,
    // Lesson 6: the final assessment.
    finalDistance: 5 * 4 + 0.5 * 3 * 16,
    finalDistanceNoHalf: 5 * 4 + 3 * 16,
    finalDistanceV: 5 + 3 * 4,
    finalDistanceAccel: 0.5 * 3 * 16,
    finalStopping: 15 * 0.8 + (15 * 15) / (2 * 7.5),
    finalStoppingBraking: (15 * 15) / (2 * 7.5),
    finalStoppingReaction: 15 * 0.8,
    finalStoppingNoHalf: 15 * 0.8 + (15 * 15) / 7.5,
    finalTimeless: (20 * 20 - 8 * 8) / (2 * 56),
    finalTimelessNoTwo: (20 * 20 - 8 * 8) / 56,
    finalTimelessLinear: (20 - 8) / 56,
    finalThrow: (2 * 12) / g,
    finalThrowTop: 12 / g,
    finalThrowHeight: (12 * 12) / (2 * g),
  };
  // Whole numbers where the motion makes them whole; one decimal for halves; two for falls and divisions by g.
  const ONE = new Set(["velocityCheckNoTime", "gapsCheck", "gapsCheckTotal", "gapsCheckLinear", "gapsCheckFourth", "reactionBraking", "reactionX", "labReactionX", "labReactionDouble", "timelessCheckLinear"]);
  const TWO = new Set([
    "dropTime", "dropV", "fallFirst", "fallSecond", "fallThird", "dropCheck", "dropCheckNoHalf", "dropCheckSpeed", "dropCheckLinear",
    "throwTopTime", "throwTop", "throwTime", "throwCheck", "throwCheckNoTwo", "throwCheckTime",
    "labUpTime", "labDownTime", "labUpV", "labDownV", "labChaseRoot", "finalTimelessLinear", "finalThrow", "finalThrowTop", "finalThrowHeight",
  ]);
  const digits = (name: string) => (TWO.has(name) ? 2 : ONE.has(name) ? 1 : 0);
  const text = Object.fromEntries(Object.entries(numbers).map(([name, x]) => [name, (x < -1e-12 ? "−" : "") + f(Math.abs(x), digits(name))]));
  const values = { text, numbers };
  motionCache.set(decimal, values);
  return values;
}

/** A run of the newton-block laboratory: a preset, with parameters changed as an experiment asks. */
export function blockRun(preset: string, params: Partial<BlockParams> = {}) {
  const p = newtonBlock.presets[preset]!;
  const config = parseRunConfig(newtonBlock, {
    simId: newtonBlock.id,
    simVersion: newtonBlock.version,
    seed: 0,
    ...p,
    params: { ...newtonBlock.defaults, ...p.params, ...params },
  });
  return newtonBlock.simulate(config);
}

/**
 * The Newton's laws unit's numbers, from the module the laboratory runs: each preset's state at the times the lessons
 * read, its forces (the weight, the normal force, the friction, the net force), where the block stops or turns back,
 * the laboratory's variations, and the checks' answers. Forces print with one decimal, accelerations with two.
 */
const blockCache = new Map<string, UnitValues>();
function blockValues(decimal: "." | ","): UnitValues {
  const cached = blockCache.get(decimal);
  if (cached) return cached;
  const f = (x: number, digits: number) => formatFixed(x, digits, decimal);
  const g = 9.81;
  const deg = (x: number) => (x * Math.PI) / 180;
  type BRun = ReturnType<typeof blockRun>;
  /** The state [t, x, v, a, F, f] at time t, read from the frame there (frames are 0.02 s apart). */
  const at = (run: BRun, t: number) => {
    const k = Math.min(run.frameCount - 1, Math.round(t / 0.02));
    return Array.from(run.timeline[0]!.subarray(k * run.dim, (k + 1) * run.dim));
  };
  const end = (run: BRun) => at(run, Infinity);

  const push = blockRun("push");
  const coast = blockRun("coast");
  const nudge = blockRun("nudge");
  const rough = blockRun("rough");
  const hold = blockRun("hold");
  const slide = blockRun("slide");
  const release = blockRun("release");
  const perch = blockRun("perch");
  const slope = blockRun("slope");
  const upslope = blockRun("upslope");
  const heavy = blockRun("push", { m: 4 });
  const longer = blockRun("nudge", { push: 2 });
  const harder = blockRun("hold", { F: 20 });
  const halfFriction = blockRun("rough", { muK: 0.075 });
  const heavySlope = blockRun("slope", { m: 10 });
  const steep = blockRun("perch", { theta: 30 });
  const almost = blockRun("perch", { theta: 25 });

  const numbers: Record<string, number> = {
    // Lesson 1: the first law.
    coastV: end(coast)[2]!,
    coastX: end(coast)[1]!,
    nudgeA: nudge.scene.pieces[0]!.a,
    nudgeV: at(nudge, 1)[2]!,
    nudgeV3: at(nudge, 3)[2]!,
    nudgeX: end(nudge)[1]!,
    roughStopTime: rough.scene.stops[0]!.time,
    roughStopX: rough.scene.stops[0]!.x,
    roughFriction: -rough.scene.pieces[0]!.friction,
    // Lesson 2: the second law.
    pushA: push.scene.pieces[0]!.a,
    pushV: end(push)[2]!,
    pushX: end(push)[1]!,
    heavyA: heavy.scene.pieces[0]!.a,
    secondCheck: 3000 / 1200,
    secondCheckInverse: 1200 / 3000,
    slideWeight: slide.scene.weight,
    slideFriction: -slide.scene.pieces[0]!.friction,
    slideNet: 5 * slide.scene.pieces[0]!.a,
    slideA: slide.scene.pieces[0]!.a,
    slideV: end(slide)[2]!,
    netExample: (20 - 8) / 3,
    netCheck: (30 - 6) / 4,
    netCheckNoFriction: 30 / 4,
    netCheckAdd: (30 + 6) / 4,
    impulseCheck: (6 * 2) / 3,
    impulseCheckAccel: 6 / 3,
    impulseCheckNoMass: 6 * 2,
    // Lesson 3: the third law and the normal force.
    holdWeight: hold.scene.weight,
    holdNormal: hold.scene.normal,
    perchWeight: perch.scene.weight,
    perchNormal: perch.scene.normal,
    perchAlong: perch.scene.along,
    perchFriction: end(perch)[5]!,
    normalCheck: 8 * g * Math.cos(deg(30)),
    normalCheckWeight: 8 * g,
    normalCheckSin: 8 * g * Math.sin(deg(30)),
    // Lesson 4: friction.
    holdMax: hold.scene.holdMax,
    holdFriction: -end(hold)[5]!,
    slideMax: slide.scene.holdMax,
    roughDecel: -rough.scene.pieces[0]!.a,
    releaseV: at(release, 2)[2]!,
    releaseDecel: -release.scene.pieces[1]!.a,
    releaseStopTime: release.scene.stops[0]!.time,
    releaseStopX: release.scene.stops[0]!.x,
    staticCheck: 45,
    staticCheckMax: 0.5 * 10 * g,
    staticCheckKinetic: 0.4 * 10 * g,
    stopCheck: (6 * 6) / (2 * 0.1 * g),
    stopCheckNoTwo: (6 * 6) / (0.1 * g),
    stopCheckNoG: (6 * 6) / (2 * 0.1),
    reposeAngle: (Math.atan(0.5) * 180) / Math.PI,
    slopeA: -slope.scene.pieces[0]!.a,
    slopeAlong: slope.scene.along,
    slopeFriction: slope.scene.pieces[0]!.friction,
    slopeX: -end(slope)[1]!,
    upslopeDecel: -upslope.scene.pieces[0]!.a,
    upslopeTurnTime: upslope.scene.turns[0]!.time,
    upslopeTurnX: upslope.scene.turns[0]!.x,
    angleCheck: (Math.atan(0.7) * 180) / Math.PI,
    angleCheckSin: (Math.asin(0.7) * 180) / Math.PI,
    angleCheckCos: (Math.acos(0.7) * 180) / Math.PI,
    // Lesson 5: the laboratory.
    labHeavyA: heavy.scene.pieces[0]!.a,
    labHeavyV: end(heavy)[2]!,
    labHeavyX: end(heavy)[1]!,
    labMassSame: end(push)[1]!,
    labMassQuarter: end(push)[1]! / 4,
    labLongerV: at(longer, 2)[2]!,
    labLongerX: end(longer)[1]!,
    labLongerSquare: 4 * at(nudge, 1)[2]!,
    labLongerSame: at(nudge, 1)[2]!,
    labHarderNet: 5 * harder.scene.pieces[0]!.a,
    labHarderA: harder.scene.pieces[0]!.a,
    labHarderV: end(harder)[2]!,
    labHalfTime: halfFriction.scene.stops[0]!.time,
    labHalfX: halfFriction.scene.stops[0]!.x,
    labHalfRoot: rough.scene.stops[0]!.x * Math.SQRT2,
    labHalfFour: 4 * rough.scene.stops[0]!.x,
    labHeavySlopeA: -heavySlope.scene.pieces[0]!.a,
    labHeavySlopeWeight: heavySlope.scene.weight,
    labSteepA: -steep.scene.pieces[0]!.a,
    labSteepX: -end(steep)[1]!,
    labAlmostFriction: end(almost)[5]!,
    labAlmostMax: almost.scene.holdMax,
    // Lesson 6: the final assessment.
    finalNet: (600 - 200) / 80,
    finalNetNoFriction: 600 / 80,
    finalNetAdd: (600 + 200) / 80,
    finalNormal: 12 * g * Math.cos(deg(25)),
    finalNormalWeight: 12 * g,
    finalNormalSin: 12 * g * Math.sin(deg(25)),
    finalStatic: 50,
    finalStaticMax: 0.4 * 20 * g,
    finalStaticKinetic: 0.3 * 20 * g,
    finalStop: (20 * 20) / (2 * 0.7 * g),
    finalStopNoTwo: (20 * 20) / (0.7 * g),
    finalStopLinear: 20 / (2 * 0.7 * g),
  };
  // Forces with one decimal, accelerations, times and distances with two; whole numbers where the setup makes them whole.
  const WHOLE = new Set(["coastV", "coastX", "nudgeA", "nudgeV", "nudgeV3", "nudgeX", "pushA", "pushV", "pushX", "netExample", "netCheck", "netCheckAdd", "labMassSame", "labMassQuarter", "labLongerSquare", "labLongerSame", "impulseCheck", "impulseCheckAccel", "impulseCheckNoMass", "staticCheck", "finalStatic", "labHeavyX", "labHeavyV", "labLongerV", "labLongerX", "holdFriction", "stopCheckNoG", "finalNet", "finalNetAdd"]);
  const ONE = new Set([
    "roughFriction", "heavyA", "secondCheck", "secondCheckInverse", "slideWeight", "slideFriction", "slideNet", "holdWeight", "holdNormal", "perchWeight", "perchNormal", "perchAlong", "perchFriction",
    "normalCheck", "normalCheckWeight", "normalCheckSin", "holdMax", "slideMax", "finalNetNoFriction", "netCheckNoFriction", "staticCheckMax", "staticCheckKinetic", "reposeAngle", "slopeAlong", "slopeFriction",
    "angleCheck", "angleCheckSin", "angleCheckCos", "labHeavyA", "labHarderNet", "labHeavySlopeWeight", "labAlmostFriction", "labAlmostMax",
    "finalNormal", "finalNormalWeight", "finalNormalSin", "finalStaticMax", "finalStaticKinetic",
  ]);
  const digits = (name: string) => (WHOLE.has(name) ? 0 : ONE.has(name) ? 1 : 2);
  const text = Object.fromEntries(Object.entries(numbers).map(([name, x]) => [name, (x < -1e-12 ? "−" : "") + f(Math.abs(x), digits(name))]));
  const values = { text, numbers };
  blockCache.set(decimal, values);
  return values;
}

/** A run of the work-block laboratory: a preset, with parameters changed as an experiment asks. */
export function workRun(preset: string, params: Partial<WorkParams> = {}) {
  const p = workBlock.presets[preset]!;
  const config = parseRunConfig(workBlock, {
    simId: workBlock.id,
    simVersion: workBlock.version,
    seed: 0,
    ...p,
    params: { ...workBlock.defaults, ...p.params, ...params },
  });
  return workBlock.simulate(config);
}

/**
 * The mechanical work unit's numbers, from the module the laboratory runs: each preset's works, kinetic energy and
 * motion at the moments the lessons read, where the block leaves the rope's stretch, comes to rest, turns back, passes
 * back through its start and compresses the spring, the laboratory's variations, and the checks' answers. Works and
 * forces print with one decimal, speeds, times and distances with two.
 */
const workCache = new Map<string, UnitValues>();
function workValues(decimal: "." | ","): UnitValues {
  const cached = workCache.get(decimal);
  if (cached) return cached;
  const f = (x: number, digits: number) => formatFixed(x, digits, decimal);
  const g = 9.81;
  const deg = (x: number) => (x * Math.PI) / 180;
  type WRun = ReturnType<typeof workRun>;
  /** The last frame [t, x, v, a, P, N, f, Fₑ, W_F, W_g, W_f, W_e, K]. */
  const end = (run: WRun) => Array.from(run.timeline[0]!.subarray((run.frameCount - 1) * run.dim, run.frameCount * run.dim));

  const pull = workRun("pull");
  const angle = workRun("angle");
  const hold = workRun("hold");
  const drag = workRun("drag");
  const tilt = workRun("tilt");
  const letgo = workRun("letgo");
  const brake = workRun("brake");
  const updown = workRun("updown");
  const launch = workRun("launch");
  const caught = workRun("catch");
  const bounce = workRun("bounce");
  const angled = workRun("pull", { phi: 45 });
  const longer = workRun("pull", { reach: 10 });
  const fast = workRun("brake", { v0: 8 });
  const deeper = workRun("launch", { x0: -0.2 });
  const sooner = workRun("letgo", { reach: 2 });
  const smooth = workRun("updown", { muS: 0, muK: 0 });

  const turnX = updown.scene.turns[0]!.x;
  const numbers: Record<string, number> = {
    // Lesson 1: the work of a constant force.
    pullW: end(pull)[8]!,
    pullReleaseTime: pull.scene.releases[0]!.time,
    pullReleaseV: pull.scene.releases[0]!.v,
    pullX: end(pull)[1]!,
    angleAlong: angle.scene.pullAlong,
    angleLift: angle.scene.lift,
    angleW: end(angle)[8]!,
    angleReleaseV: angle.scene.releases[0]!.v,
    holdMax: hold.scene.holdMax,
    angleCheck: 50 * 20 * Math.cos(deg(30)),
    angleCheckNoCos: 50 * 20,
    angleCheckSin: 50 * 20 * Math.sin(deg(30)),
    // Lesson 2: the work of several forces.
    dragX: end(drag)[1]!,
    dragV: end(drag)[2]!,
    dragFriction: -drag.scene.pieces[0]!.friction,
    dragWF: end(drag)[8]!,
    dragWf: end(drag)[10]!,
    dragNet: end(drag)[8]! + end(drag)[10]!,
    tiltAlong: tilt.scene.pullAlong,
    tiltLift: tilt.scene.lift,
    tiltNormal: tilt.scene.pieces[0]!.normal,
    tiltFriction: -tilt.scene.pieces[0]!.friction,
    tiltWF: end(tilt)[8]!,
    tiltWf: end(tilt)[10]!,
    tiltNet: end(tilt)[8]! + end(tilt)[10]!,
    tiltV: end(tilt)[2]!,
    updownTurnX: turnX,
    updownTurnTime: updown.scene.turns[0]!.time,
    updownHeight: turnX * Math.sin(deg(30)),
    updownWgTop: -1 * g * turnX * Math.sin(deg(30)),
    updownFriction: -updown.scene.pieces[0]!.friction,
    updownBackTime: updown.scene.returns[0]!.time,
    updownBackV: -updown.scene.returns[0]!.v,
    updownPath: 2 * turnX,
    updownWf: -updown.scene.pieces[0]!.friction * -2 * turnX,
    frictionCheck: -0.2 * 10 * g * 7,
    frictionCheckSign: 0.2 * 10 * g * 7,
    frictionCheckNoG: -0.2 * 10 * 7,
    gravityCheck: -3 * g * 4,
    gravityCheckSign: 3 * g * 4,
    gravityCheckNoG: -3 * 4,
    exWF: 60 * 5,
    exWf: -0.4 * 10 * g * 5,
    exNet: 60 * 5 - 0.4 * 10 * g * 5,
    // Lesson 3: the work–energy theorem.
    theoremCheck: Math.sqrt((2 * 900) / 50),
    theoremCheckNoRoot: (2 * 900) / 50,
    theoremCheckNoTwo: Math.sqrt(900 / 50),
    brakeK0: brake.scene.K0,
    brakeFriction: -brake.scene.pieces[0]!.friction,
    brakeX: brake.scene.stops[0]!.x,
    brakeTime: brake.scene.stops[0]!.time,
    brakeDouble: 4 * brake.scene.stops[0]!.x,
    letgoWF: end(letgo)[8]!,
    letgoFriction: -letgo.scene.pieces[0]!.friction,
    letgoReleaseTime: letgo.scene.releases[0]!.time,
    letgoReleaseV: letgo.scene.releases[0]!.v,
    letgoStopX: letgo.scene.stops[0]!.x,
    letgoStopTime: letgo.scene.stops[0]!.time,
    letgoWf: end(letgo)[10]!,
    letgoCheck: (100 * 3) / (0.25 * 20 * g),
    letgoCheckAfter: (100 * 3) / (0.25 * 20 * g) - 3,
    letgoCheckNoMu: (100 * 3) / (20 * g),
    // Lesson 4: variable forces and power.
    launchWe: end(launch)[11]!,
    launchV: launch.scene.contacts[0]!.v,
    launchTime: launch.scene.contacts[0]!.time * 1000, // in ms
    catchK: caught.scene.K0,
    catchHitTime: caught.scene.contacts[0]!.time,
    catchC: caught.scene.compression,
    catchLeaveV: caught.scene.contacts[1]!.v,
    bounceC: bounce.scene.compression,
    springCheck: 0.5 * 400 * 0.05 * 0.05,
    springCheckNoHalf: 400 * 0.05 * 0.05,
    springCheckCm: 0.5 * 400 * 5 * 5,
    dragPower: drag.scene.pullAlong * end(drag)[2]!,
    dragAvgPower: end(drag)[8]! / 4,
    powerCheck: 1500 * 2,
    powerCheckDivide: 1500 / 2,
    // Lesson 5: the laboratory.
    labAngleW: end(angled)[8]!,
    labAngleV: angled.scene.releases[0]!.v,
    labAngleSame: pull.scene.releases[0]!.v,
    labAngleHalf: pull.scene.releases[0]!.v / 2,
    labLongerW: end(longer)[8]!,
    labLongerV: longer.scene.releases[0]!.v,
    labLongerDouble: 2 * pull.scene.releases[0]!.v,
    labFastK0: fast.scene.K0,
    labFastX: fast.scene.stops[0]!.x,
    labFastDouble: 2 * brake.scene.stops[0]!.x,
    labFastSame: brake.scene.stops[0]!.x,
    labDeeperW: end(deeper)[11]!,
    labDeeperV: deeper.scene.contacts[0]!.v,
    labDeeperFour: 4 * launch.scene.contacts[0]!.v,
    labDeeperRoot: Math.SQRT2 * launch.scene.contacts[0]!.v,
    labSoonerWF: end(sooner)[8]!,
    labSoonerX: sooner.scene.stops[0]!.x,
    labSoonerSame: letgo.scene.stops[0]!.x,
    labSoonerQuarter: letgo.scene.stops[0]!.x / 4,
    labSmoothTurnX: smooth.scene.turns[0]!.x,
    labSmoothV: -smooth.scene.returns[0]!.v,
    labSmoothFriction: -updown.scene.returns[0]!.v,
    // Lesson 6: the final assessment.
    finalAngle: 200 * 15 * Math.cos(deg(40)),
    finalAngleNoCos: 200 * 15,
    finalAngleSin: 200 * 15 * Math.sin(deg(40)),
    // In kJ: a car of 1000 kg from 10 to 30 m/s.
    finalTheorem: (0.5 * 1000 * (30 * 30 - 10 * 10)) / 1000,
    finalTheoremDv: (0.5 * 1000 * 20 * 20) / 1000,
    finalTheoremFinal: (0.5 * 1000 * 30 * 30) / 1000,
    finalSpring: 0.2 * Math.sqrt(2000 / 0.5),
    finalSpringSquare: (0.2 * 0.2 * 2000) / 0.5,
    finalSpringHalf: 0.2 * Math.sqrt(2000 / (2 * 0.5)),
    // In kW: a lift of 800 kg rising at 1.5 m/s.
    finalPower: (800 * g * 1.5) / 1000,
    finalPowerNoG: (800 * 1.5) / 1000,
    finalPowerNoV: (800 * g) / 1000,
  };
  // Works and forces with one decimal; speeds, times and distances with two; whole numbers where the setup makes them whole.
  const WHOLE = new Set([
    "pullW", "angleAlong", "angleW", "angleReleaseV", "angleCheckNoCos", "angleCheckSin", "frictionCheckNoG", "gravityCheckNoG", "exWF", "theoremCheck", "theoremCheckNoRoot",
    "brakeK0", "letgoWF", "letgoWf", "catchK", "springCheckCm", "powerCheck", "powerCheckDivide", "labLongerW", "labLongerV", "labFastK0", "labSoonerWF",
    "launchWe", "launchV", "catchLeaveV", "labDeeperW", "labDeeperV", "labDeeperFour", "labSmoothV",
    "finalAngleNoCos", "finalTheorem", "finalTheoremDv", "finalTheoremFinal", "finalSpringSquare",
  ]);
  const ONE = new Set([
    "holdMax", "angleCheck", "dragFriction", "dragWF", "dragWf", "dragNet", "tiltLift", "tiltFriction", "tiltWF", "tiltWf", "tiltNet", "updownWgTop",
    "frictionCheck", "frictionCheckSign", "gravityCheck", "gravityCheckSign", "exWf", "exNet", "brakeFriction", "letgoFriction", "labAngleW", "finalAngle", "finalAngleSin",
    "angleLift", "tiltAlong", "tiltNormal", "updownWf", "springCheck", "springCheckNoHalf", "launchTime", "dragPower", "dragAvgPower", "finalPower", "finalPowerNoG", "finalPowerNoV",
  ]);
  const digits = (name: string) => (WHOLE.has(name) ? 0 : ONE.has(name) ? 1 : 2);
  const text = Object.fromEntries(Object.entries(numbers).map(([name, x]) => [name, (x < -1e-12 ? "−" : "") + f(Math.abs(x), digits(name))]));
  const values = { text, numbers };
  workCache.set(decimal, values);
  return values;
}

/** A run of the energy-track laboratory: a preset, with parameters changed as an experiment asks. */
export function energyRun(preset: string, params: Partial<EnergyParams> = {}) {
  const p = energyTrack.presets[preset]!;
  const config = parseRunConfig(energyTrack, {
    simId: energyTrack.id,
    simVersion: energyTrack.version,
    seed: 0,
    ...p,
    params: { ...energyTrack.defaults, ...p.params, ...params },
  });
  return energyTrack.simulate(config);
}

/**
 * The kinetic and potential energy unit's numbers, from the module the laboratory runs: each preset's energies at the
 * start, where the car first passes a level point of its track, turns back, leaves the spring and reaches an end of the
 * track, the laboratory's variations, and the checks' answers. Energies and speeds print with two decimals, as the
 * laboratory shows them; whole numbers where the setup makes them whole.
 */
const energyCache = new Map<string, UnitValues>();
function energyValues(decimal: "." | ","): UnitValues {
  const cached = energyCache.get(decimal);
  if (cached) return cached;
  const f = (x: number, digits: number) => formatFixed(x, digits, decimal);
  const g = 9.81;
  type ERun = ReturnType<typeof energyRun>;
  const first = (run: ERun, kind: string, nth = 0) => run.scene.events.filter((e) => e.kind === kind)[nth]!;
  const heightOf = (run: ERun, x: number) => energyHeightAt(run.scene.profile, x);

  const cruise = energyRun("cruise");
  const climb = energyRun("climb");
  const slide = energyRun("slide");
  const drop = energyRun("drop");
  const valley = energyRun("valley");
  const zero = energyRun("zero");
  const launch = energyRun("launch");
  const launchup = energyRun("launchup");
  const bounce = energyRun("bounce");
  const trapped = energyRun("trapped");
  const over = energyRun("over");
  const nudge = energyRun("nudge");
  const fast = energyRun("climb", { v0: 12 });
  const heavy = energyRun("slide", { m: 2 });
  const half = energyRun("slide", { H: 5 });
  const stiff = energyRun("bounce", { k: 800 });
  const deeper = energyRun("launch", { x0: -0.4 });

  const hillU = 1 * g * 6;
  const overTop = over.scene.events.find((e) => e.kind === "pass" && e.x === 6)!;
  const numbers: Record<string, number> = {
    // Lesson 1: kinetic energy.
    cruiseK: cruise.scene.start.K,
    cruiseExit: cruise.scene.exit!.time,
    squareLow: 0.5 * 2 * 4 * 4,
    squareHigh: 0.5 * 2 * 8 * 8,
    climbK: climb.scene.start.K,
    climbH: heightOf(climb, first(climb, "turn").x),
    climbTurnTime: first(climb, "turn").time,
    climbBackV: Math.abs(first(climb, "pass", 1).v),
    kinCheck: 0.5 * 0.145 * 40 * 40,
    kinCheckNoHalf: 0.145 * 40 * 40,
    kinCheckNoSquare: 0.5 * 0.145 * 40,
    heightCheck: (15 * 15) / (2 * g),
    heightCheckNoTwo: (15 * 15) / g,
    heightCheckTime: 15 / g,
    // Lesson 2: gravitational potential energy.
    ugCheck: (60 * g * 500) / 1000,
    ugCheckNoG: (60 * 500) / 1000,
    ugCheckPath: (60 * g * 2000) / 1000,
    slideU: slide.scene.start.gravity,
    slideV: first(slide, "pass").v,
    slideTime: first(slide, "pass").time,
    dropV: first(drop, "pass").v,
    dropTime: first(drop, "pass").time,
    dropCheck: Math.sqrt(2 * g * 20),
    dropCheckNoRoot: 2 * g * 20,
    dropCheckNoTwo: Math.sqrt(g * 20),
    valleyV: first(valley, "pass").v,
    valleyTurnX: first(valley, "turn").x,
    valleyTurnH: heightOf(valley, first(valley, "turn").x),
    valleyTurnTime: first(valley, "turn").time,
    valleyE: valley.scene.start.E,
    zeroBottomU: 1 * g * (0 - zero.config.params.href),
    zeroE: zero.scene.start.E,
    // Lesson 3: elastic potential energy.
    launchU: launch.scene.start.spring,
    launchTime: first(launch, "leave").time * 1000, // in ms
    launchV: first(launch, "leave").v,
    launchCheck: Math.sqrt((2 * (0.5 * 400 * 0.1 * 0.1)) / 0.5),
    launchCheckNoHalf: Math.sqrt((2 * (400 * 0.1 * 0.1)) / 0.5),
    launchCheckNoSquare: Math.sqrt((2 * (0.5 * 400 * 0.1)) / 0.5),
    launchupH: heightOf(launchup, first(launchup, "turn").x),
    launchupBackTime: first(launchup, "turn", 1).time,
    bounceU: bounce.scene.start.gravity,
    bounceC: bounce.scene.compression,
    // In cm: a 2 kg cart at 3 m/s into a spring of 800 N/m.
    bounceCheck: 100 * 3 * Math.sqrt(2 / 800),
    bounceCheckNoRoot: (100 * 2 * 3 * 3) / 800,
    bounceCheckHalf: 100 * 3 * Math.sqrt(2 / (2 * 800)),
    // Lesson 4: energy diagrams.
    trappedE: trapped.scene.start.E,
    hillU,
    trappedH: heightOf(trapped, first(trapped, "turn").x),
    trappedLeft: trapped.scene.region.left,
    trappedRight: trapped.scene.region.right,
    trappedCheck: Math.sqrt(2 * g * 6),
    trappedCheckNoRoot: 2 * g * 6,
    trappedCheckNoTwo: Math.sqrt(g * 6),
    overE: over.scene.start.E,
    overTopV: overTop.v,
    overTopTime: overTop.time,
    overH: heightOf(over, first(over, "turn").x),
    overLeft: over.scene.region.left,
    overRight: over.scene.region.right,
    nudgeK: nudge.scene.start.K,
    nudgeV: first(nudge, "pass").v,
    nudgeH: heightOf(nudge, first(nudge, "turn").x),
    // Lesson 5: the laboratory.
    labFastK: fast.scene.start.K,
    labFastH: heightOf(fast, first(fast, "turn").x),
    labFastDouble: 2 * heightOf(climb, first(climb, "turn").x),
    labHeavyU: heavy.scene.start.gravity,
    labHeavyV: first(heavy, "pass").v,
    labHeavyMore: Math.SQRT2 * first(slide, "pass").v,
    labHeavyLess: first(slide, "pass").v / Math.SQRT2,
    labHalfU: half.scene.start.gravity,
    labHalfV: first(half, "pass").v,
    labHalfHalf: first(slide, "pass").v / 2,
    labStiffC: stiff.scene.compression,
    labStiffQuarter: bounce.scene.compression / 4,
    labDeeperU: deeper.scene.start.spring,
    labDeeperV: first(deeper, "leave").v,
    labDeeperFour: 4 * first(launch, "leave").v,
    labDeeperRoot: Math.SQRT2 * first(launch, "leave").v,
    labOverDiff: 12 - Math.sqrt(2 * g * 6),
    labOverNoTwo: Math.sqrt(144 - g * 6),
    // Lesson 6: the final assessment.
    finalSpeed: Math.sqrt((2 * 240000) / 1200),
    finalSpeedNoRoot: (2 * 240000) / 1200,
    finalSpeedNoTwo: Math.sqrt(240000 / 1200),
    finalPendulum: Math.sqrt(2 * g * 0.45),
    finalPendulumNoRoot: 2 * g * 0.45,
    finalPendulumNoTwo: Math.sqrt(g * 0.45),
    // In cm: a 0.2 kg ball pressed 5 cm into a spring of 500 N/m.
    finalSpring: (100 * (0.5 * 500 * 0.05 * 0.05)) / (0.2 * g),
    finalSpringNoHalf: (100 * (500 * 0.05 * 0.05)) / (0.2 * g),
    finalSpringNoSquare: (100 * (0.5 * 500 * 0.05)) / (0.2 * g),
  };
  // Energies, speeds, heights and times with two decimals, as the laboratory shows them; whole numbers where the setup makes them whole.
  const WHOLE = new Set([
    "cruiseK", "squareLow", "squareHigh", "climbK", "climbBackV", "kinCheck", "kinCheckNoHalf", "ugCheckNoG", "launchU", "trappedE", "overE", "labFastK", "labDeeperU",
    "finalSpeed", "finalSpeedNoRoot",
  ]);
  const ONE = new Set(["kinCheckNoSquare", "ugCheck", "ugCheckPath", "dropCheckNoRoot", "launchTime", "bounceCheck", "finalSpringNoSquare"]);
  const THREE = new Set(["nudgeK"]);
  const digits = (name: string) => (WHOLE.has(name) ? 0 : ONE.has(name) ? 1 : THREE.has(name) ? 3 : 2);
  const text = Object.fromEntries(Object.entries(numbers).map(([name, x]) => [name, (x < -1e-12 ? "−" : "") + f(Math.abs(x), digits(name))]));
  const values = { text, numbers };
  energyCache.set(decimal, values);
  return values;
}

/** A run of the friction-track laboratory: a preset, with parameters changed as an experiment asks. */
export function conservationRun(preset: string, params: Partial<FrictionParams> = {}) {
  const p = frictionTrack.presets[preset]!;
  const config = parseRunConfig(frictionTrack, {
    simId: frictionTrack.id,
    simVersion: frictionTrack.version,
    seed: 0,
    ...p,
    params: { ...frictionTrack.defaults, ...p.params, ...params },
  });
  return frictionTrack.simulate(config);
}

/**
 * The conservation of energy unit's numbers, from the module the laboratory runs: each preset's energy at the start,
 * where the car passes the bottom, turns back, enters and leaves the rough stretch, stops or reaches an end of the
 * track, the heat friction has taken there, the laboratory's variations, and the checks' answers. Energies, speeds,
 * distances and times print with two decimals, as the laboratory shows them; whole numbers where the setup makes them
 * whole.
 */
const conservationCache = new Map<string, UnitValues>();
function conservationValues(decimal: "." | ","): UnitValues {
  const cached = conservationCache.get(decimal);
  if (cached) return cached;
  const f = (x: number, digits: number) => formatFixed(x, digits, decimal);
  const g = 9.81;
  type CRun = ReturnType<typeof conservationRun>;
  const first = (run: CRun, kind: string, nth = 0) => run.scene.events.filter((e) => e.kind === kind)[nth]!;
  const heightOf = (run: CRun, x: number) => frictionHeightAt(run.scene.profile, x);
  const lastOf = (run: CRun, i: number) => run.timeline[0]![(run.frameCount - 1) * run.dim + i]!;

  const smooth = conservationRun("smooth");
  const valley = conservationRun("valley");
  const patch = conservationRun("patch");
  const stop = conservationRun("stop");
  const slide = conservationRun("slide");
  const launch = conservationRun("launch");
  const rough = conservationRun("rough");
  const slip = conservationRun("slip");
  const hill = conservationRun("hill");
  const coaster = conservationRun("coaster");
  const longer = conservationRun("patch", { xb: 12 });
  const heavy = conservationRun("stop", { m: 4 });
  const slow = conservationRun("stop", { v0: 3 });
  const rougher = conservationRun("slide", { mu: 0.8 });
  const softer = conservationRun("launch", { x0: -0.1 });
  const faster = conservationRun("hill", { v0: 11 });

  const valleyTurns = valley.scene.events.filter((e) => e.kind === "turn");
  const coasterOver = coaster.scene.events.filter((e) => e.kind === "pass" && e.x === 6);
  const rad = Math.PI / 180;
  const numbers: Record<string, number> = {
    // Lesson 1: where the energy goes.
    smoothE: smooth.scene.start.E,
    smoothV: first(smooth, "pass").v,
    smoothTurnH: heightOf(smooth, first(smooth, "turn").x),
    smoothTurnX: first(smooth, "turn").x,
    valleyV: first(valley, "pass").v,
    valleyQ1: first(valley, "pass").Q,
    valleyTurnH: heightOf(valley, valleyTurns[0]!.x),
    valleyTurnX: valleyTurns[0]!.x,
    valleyStopTime: valley.scene.stop!.time,
    valleyStopX: valley.scene.stop!.x,
    valleyStopH: heightOf(valley, valley.scene.stop!.x),
    valleyQ: lastOf(valley, 7),
    valleyEnd: lastOf(valley, 8),
    patchK0: patch.scene.start.K,
    patchF: 0.2 * 1 * g,
    patchQ: first(patch, "smooth").Q,
    patchW: -first(patch, "smooth").Q,
    patchV: first(patch, "smooth").v,
    patchK: 0.5 * first(patch, "smooth").v ** 2,
    patchEnter: first(patch, "rough").time,
    patchLeave: first(patch, "smooth").time,
    heatCheck: 0.4 * 5 * g * 3,
    heatCheckNoG: 0.4 * 5 * 3,
    heatCheckNoMu: 5 * g * 3,
    puckCheck: Math.sqrt(25 - 2 * 0.25 * g * 3),
    puckCheckNoRoot: 25 - 2 * 0.25 * g * 3,
    puckCheckNoTwo: Math.sqrt(25 - 0.25 * g * 3),
    // Lesson 2: the work of friction and stopping distances.
    stopF: 0.3 * 1 * g,
    stopD: stop.scene.stop!.x,
    stopTime: stop.scene.stop!.time,
    stopQ: lastOf(stop, 7),
    slideH: slide.scene.h0,
    slideE: slide.scene.start.E,
    slideV: first(slide, "rough").v,
    slideD: slide.scene.stop!.x - 6,
    slideStopX: slide.scene.stop!.x,
    slideStopTime: slide.scene.stop!.time,
    launchU: launch.scene.start.spring,
    launchV: first(launch, "leave").v,
    launchD: launch.scene.stop!.x,
    launchTime: launch.scene.stop!.time,
    brakeCheck: (20 * 20) / (2 * 0.7 * g),
    brakeCheckNoTwo: (20 * 20) / (0.7 * g),
    brakeCheckNoSquare: 20 / (2 * 0.7 * g),
    sledCheck: 1.5 / 0.3,
    sledCheckTimes: 1.5 * 0.3,
    sledCheckHalf: 1.5 / (2 * 0.3),
    // Lesson 3: friction on slopes and curves.
    roughV: first(rough, "pass").v,
    roughFree: Math.sqrt(2 * g * 5),
    roughQ: first(rough, "pass").Q,
    roughFlat: 0.1 * 1 * g * 3,
    slipExitV: slip.scene.exit!.v,
    slipExitTime: slip.scene.exit!.time,
    hillE: hill.scene.start.E,
    hillFree: Math.sqrt(2 * g * 4),
    hillTurnH: heightOf(hill, first(hill, "turn").x),
    hillTurnX: first(hill, "turn").x,
    hillTurnQ: first(hill, "turn").Q,
    hillExitV: Math.abs(hill.scene.exit!.v),
    rampCheck: 0.2 * 2 * g * Math.cos(30 * rad) * 4,
    rampCheckNoCos: 0.2 * 2 * g * 4,
    rampCheckSin: 0.2 * 2 * g * Math.sin(30 * rad) * 4,
    // Lesson 4: dissipation over time, and power.
    valleyTurnH2: heightOf(valley, valleyTurns[1]!.x),
    valleyTurnH3: heightOf(valley, valleyTurns[2]!.x),
    stopP0: 0.3 * 1 * g * 6,
    stopPMean: lastOf(stop, 7) / stop.scene.stop!.time,
    coasterE: coaster.scene.start.E,
    coasterOverV: coasterOver[0]!.v,
    coasterBackV: Math.abs(coasterOver[1]!.v),
    coasterBackTime: coasterOver[1]!.time,
    coasterQ: lastOf(coaster, 7),
    coasterEnd: lastOf(coaster, 8),
    powerCheck: (6000 * 25) / 1000,
    powerCheckDivide: 6000 / 25,
    powerCheckHalf: (6000 * 25) / 2000,
    bounceCheck: 100 * (1 - 1.5 / 2),
    bounceCheckKept: 100 * (1.5 / 2),
    bounceCheckRoot: 100 * (1 - Math.sqrt(1.5 / 2)),
    // Lesson 5: the laboratory.
    labLongerQ: first(longer, "smooth").Q,
    labLongerV: first(longer, "smooth").v,
    labLongerLinear: 6 - 2 * (6 - first(patch, "smooth").v),
    labHeavyD: heavy.scene.stop!.x,
    labHeavyQ: lastOf(heavy, 7),
    labHeavyQuarter: stop.scene.stop!.x / 4,
    labHeavyFour: 4 * stop.scene.stop!.x,
    labSlowD: slow.scene.stop!.x,
    labSlowTime: slow.scene.stop!.time,
    labSlowHalf: stop.scene.stop!.x / 2,
    labRougherD: rougher.scene.stop!.x - 6,
    labRougherStopX: rougher.scene.stop!.x,
    labRougherDouble: 2 * (slide.scene.stop!.x - 6),
    labRougherQuarter: (slide.scene.stop!.x - 6) / 4,
    labSofterU: softer.scene.start.spring,
    labSofterD: softer.scene.stop!.x,
    labSofterHalf: launch.scene.stop!.x / 2,
    labFasterTopV: first(faster, "pass").v,
    labFasterTopQ: first(faster, "pass").Q,
    labFasterFree: Math.sqrt(11 * 11 - 2 * g * 4),
    labFasterExitV: faster.scene.exit!.v,
    // Lesson 6: the final assessment.
    finalBrake: (30 * 30) / (2 * 0.8 * g),
    finalBrakeNoTwo: (30 * 30) / (0.8 * g),
    finalBrakeNoSquare: 30 / (2 * 0.8 * g),
    finalHeat: 40 * g * 10 - 0.5 * 40 * 12 * 12,
    finalHeatSum: 40 * g * 10 + 0.5 * 40 * 12 * 12,
    finalHeatK: 0.5 * 40 * 12 * 12,
    finalPower: (0.7 * 1000 * g * 20) / 1000,
    finalPowerHalf: (0.7 * 1000 * g * 20) / 2000,
    finalPowerNoG: (0.7 * 1000 * 20) / 1000,
  };
  // Energies, speeds, distances and times with two decimals, as the laboratory shows them; whole numbers where the setup makes them whole.
  const WHOLE = new Set(["patchK0", "stopQ", "launchU", "powerCheck", "powerCheckDivide", "bounceCheck", "bounceCheckKept", "finalHeat", "finalHeatSum", "finalHeatK", "labSofterU", "slideH"]);
  const ONE = new Set(["sledCheck", "powerCheckHalf"]);
  const digits = (name: string) => (WHOLE.has(name) ? 0 : ONE.has(name) ? 1 : 2);
  const text = Object.fromEntries(Object.entries(numbers).map(([name, x]) => [name, (x < -1e-12 ? "−" : "") + f(Math.abs(x), digits(name))]));
  const values = { text, numbers };
  conservationCache.set(decimal, values);
  return values;
}

/** Each unit's numbers, by unit id. A test checks every name the unit's lessons and questions use. */
export const UNIT_VALUES: Record<string, (decimal: "." | ",") => UnitValues> = {
  "simple-pendulum": pendulumValues,
  "lorenz-attractor": lorenzValues,
  "taylor-polynomials": taylorValues,
  "linear-systems-plane": linearValues,
  "van-der-pol": vdpValues,
  "lotka-volterra": lvValues,
  resonance: resValues,
  sir: sirValues,
  "linear-maps": mapsValues,
  "riemann-sums": riemannValues,
  "logistic-map": logisticValues,
  "equilibria-and-linearization": wellValues,
  "orbits-and-keplers-laws": orbitValues,
  "coupled-oscillators-and-normal-modes": coupledValues,
  "waves-on-a-string": stringValues,
  "projectile-motion": projectileValues,
  "uniform-acceleration": motionValues,
  "newtons-laws": blockValues,
  work: workValues,
  "kinetic-potential-energy": energyValues,
  "energy-conservation": conservationValues,
};
