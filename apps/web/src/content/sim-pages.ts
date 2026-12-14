import { ellipticK, formatFixed } from "@phasorama/sim-core";
import { pendulum, swingPeriod, type SimId } from "@phasorama/sims";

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

export const SIM_PAGES: readonly SimPage[] = [
  {
    simId: "pendulum",
    lab: "physics",
    preset: "large",
    presets: ["large", "small", "damped", "swing-or-spin"],
    values: pendulumValues,
  },
];

export function simPage(simId: SimId): SimPage | undefined {
  return SIM_PAGES.find((p) => p.simId === simId);
}
