import { dmath, ellipticK, formatFixed, formatScientific, frameTime, parseRunConfig, type Complex } from "@phasorama/sim-core";
import {
  hopfRho,
  lagrangeBounds,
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
  type SimId,
} from "@phasorama/sims";

/** The lab a simulation page belongs to (labels: labs.<lab>.title). */
export type Lab = "dynamics" | "physics" | "math";

/**
 * A simulation with a public page. The page's URL comes from the module's meta.slug; its article is
 * content/sims/<simId>/<locale>.mdx (see articles.ts). Numbers in the article are never typed by hand: the
 * article writes <Value of="name" /> and `values` computes and formats each one for the locale.
 */
export interface SimPage {
  simId: SimId;
  lab: Lab;
  /** The preset shown first. */
  preset: string;
  /** Presets offered as buttons, in order. */
  presets: readonly string[];
  /** The article's numbers, formatted with the locale's decimal separator; units included. */
  values: (decimal: "." | ",") => Record<string, string>;
}

const NBSP = "\u00a0";
const rad = (deg: number) => (deg * Math.PI) / 180;

/** The worked example: a 1 m pendulum on Earth. */
function pendulumValues(decimal: "." | ","): Record<string, string> {
  const earth = { g: 9.81, L: 1 };
  const f = (x: number, digits: number) => formatFixed(x, digits, decimal);
  const T0 = 2 * Math.PI * Math.sqrt(earth.L / earth.g);
  const m170 = Math.sin(rad(170) / 2) ** 2;
  const T170 = swingPeriod(earth, rad(170));
  const ratio10 = swingPeriod(earth, rad(10)) / T0;
  // A space before % in Spanish, none in English.
  const percent = decimal === "," ? `${NBSP}%` : "%";
  const pushes = pendulum.presets["swing-or-spin"]?.initial ?? [];
  const step = pendulum.presets.large?.dt ?? Number.NaN;
  return {
    push1: `${f(pushes[0]?.[1] ?? Number.NaN, 1)}${NBSP}rad/s`,
    push2: `${f(pushes[1]?.[1] ?? Number.NaN, 1)}${NBSP}rad/s`,
    presetStep: `${f(step * 1000, 0)}${NBSP}ms`,
    separatrixSpeed: `${f(2 * Math.sqrt(earth.g / earth.L), 2)}${NBSP}rad/s`,
    T0: `${f(T0, 3)}${NBSP}s`,
    m170: f(m170, 4),
    K170: f(ellipticK(m170), 4),
    T170: `${f(T170, 3)}${NBSP}s`,
    ratio170: f(T170 / T0, 2),
    ratio10: f(ratio10, 4),
    error10: `${f((ratio10 - 1) * 100, 2)}${percent}`,
  };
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

/** The worked example: the classic parameters, σ = 10, ρ = 28, β = 8/3 (a test pins them). */
function lorenzValues(decimal: "." | ","): Record<string, string> {
  const f = (x: number, digits: number) => formatFixed(x, digits, decimal);
  const classic = lorenz.defaults;
  const eqs = lorenzEquilibria(classic);
  const cPlus = eqs.find((e) => e.id === "cPlus")!;
  const origin = eqs.find((e) => e.id === "origin")!;
  const real = (zs: Complex[]) => zs.filter((z) => z.im === 0).map((z) => z.re);
  const pair = cPlus.eigenvalues.find((z) => z.im > 0)!;
  const nine = lorenzDivergence(-9);
  const twelve = lorenzDivergence(-12);
  const s = (x: number, digits: number) => `${f(x, digits)}\u00a0s`;
  const spiral = lorenzEquilibria({ ...classic, ...lorenz.presets["spiral"]!.params }).find((e) => e.id === "cPlus")!;
  return {
    duration: s(lorenz.presets["butterfly"]!.frames! * lorenz.presets["butterfly"]!.substeps! * lorenz.presets["butterfly"]!.dt!, 0),
    delta9: powerLabel(-9),
    delta12: powerLabel(-12),
    c28: f(cPlus.point[0], 2),
    z28: f(cPlus.point[2], 0),
    rhoH: f(hopfRho(classic), 2),
    eigCReal: f(real(cPlus.eigenvalues)[0]!, 2),
    eigCRe: f(pair.re, 3),
    eigCIm: f(pair.im, 2),
    eigOrigin: real(origin.eigenvalues).map((x) => f(x, 2)).join(decimal === "," ? "; " : ", "),
    spiralC: `(${[spiral.point[0], spiral.point[1]].map((v) => f(v, 2)).concat(f(spiral.point[2], 0)).join(decimal === "," ? "; " : ", ")})`,
    rate: `${f(nine.rate, 2)}\u00a0s⁻¹`,
    doubling: s(dmath.ln(2) / nine.rate, 2),
    perDecade: s(dmath.ln(10) / nine.rate, 1),
    predicted9: s((9 * dmath.ln(10)) / nine.rate, 1),
    measured9: s(nine.firstAboveOne, 1),
    gain: s((3 * dmath.ln(10)) / nine.rate, 1),
    measured12: s(twelve.firstAboveOne, 1),
    later: s(twelve.firstAboveOne - nine.firstAboveOne, 1),
    step: `${f(lorenz.presets["butterfly"]!.dt! * 1000, 0)}\u00a0ms`,
    roundingFloor: powerLabel(Math.floor(dmath.log10(Number.EPSILON * spiral.point[2]))),
  };
}

/** The tolerance of the first worked example: ln 1.5 to six decimals. */
export const LN_TARGET = 5e-7;

/**
 * The worked examples: how many terms give ln 1.5 to six decimals (Lagrange's bound, then the true error);
 * the interval of convergence of arctan about a = 1/2; and where Lagrange's bound gives up for ln(1 + x).
 */
function taylorValues(decimal: "." | ","): Record<string, string> {
  const f = (x: number, digits: number) => formatFixed(x, digits, decimal);
  const sci = (x: number) => formatScientific(x, 1, decimal);
  const bounds = new Float64Array(21);
  lagrangeBounds("ln1p", 0, 0.5, 20, bounds, 1, 0);
  const n = bounds.findIndex((b) => b <= LN_TARGET);
  const tn = taylorValue(taylorCoefficients("ln1p", 0, n), 0, 0.5, n);
  const r = taylorRadius("atan", 0.5);
  // Left of −1/2 the bound for ln(1 + x) grows with n although the series converges: at x = −0.6, order 20.
  const far = new Float64Array(21);
  lagrangeBounds("ln1p", 0, -0.6, 20, far, 1, 0);
  const farError = Math.abs(taylorEvaluate("ln1p", -0.6) - taylorValue(taylorCoefficients("ln1p", 0, 20), 0, -0.6, 20));
  const log = taylor.presets["log"]!;
  return {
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
    farBound: f(far[20]!, 0),
    farError: sci(farError),
    sineError: sci(taylorTruncationError("sin", 0, 1, 15)),
  };
}

export const SIM_PAGES: readonly SimPage[] = [
  {
    simId: "pendulum",
    lab: "physics",
    preset: "large",
    presets: ["large", "small", "damped", "swing-or-spin"],
    values: pendulumValues,
  },
  {
    simId: "lorenz",
    lab: "dynamics",
    preset: "butterfly",
    presets: ["butterfly", "spiral", "rest"],
    values: lorenzValues,
  },
  {
    simId: "taylor",
    lab: "math",
    preset: "log",
    presets: ["log", "arctan", "sine"],
    values: taylorValues,
  },
];

export function simPage(simId: SimId): SimPage | undefined {
  return SIM_PAGES.find((p) => p.simId === simId);
}
