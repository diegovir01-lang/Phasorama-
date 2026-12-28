import type { AnySimModule } from "@phasorama/sim-core";
import { acceleratedMotion } from "./accelerated-motion";
import { coupledOscillators } from "./coupled-oscillators";
import { doubleWell } from "./double-well";
import { energyTrack } from "./energy-track";
import { frictionTrack } from "./friction-track";
import { drivenOscillator } from "./driven-oscillator";
import { linearMaps } from "./linear-maps";
import { linearPlane } from "./linear-plane";
import { logisticMap } from "./logistic-map";
import { lorenz } from "./lorenz";
import { lotkaVolterra } from "./lotka-volterra";
import { newtonBlock } from "./newton-block";
import { orbits } from "./orbits";
import { pendulum } from "./pendulum";
import { projectile } from "./projectile";
import { riemann } from "./riemann";
import { sir } from "./sir";
import { taylor } from "./taylor";
import { vanDerPol } from "./van-der-pol";
import { vibratingString } from "./vibrating-string";
import { workBlock } from "./work-block";

/**
 * Every simulation in the catalogue. Adding one means adding its folder and one line here; nothing else in
 * the repository changes. Keys are the modules' ids.
 */
export const registry = {
  "accelerated-motion": acceleratedMotion,
  "coupled-oscillators": coupledOscillators,
  "double-well": doubleWell,
  "energy-track": energyTrack,
  "friction-track": frictionTrack,
  "driven-oscillator": drivenOscillator,
  "linear-maps": linearMaps,
  "linear-plane": linearPlane,
  "logistic-map": logisticMap,
  lorenz,
  "lotka-volterra": lotkaVolterra,
  "newton-block": newtonBlock,
  orbits,
  pendulum,
  projectile,
  riemann,
  sir,
  taylor,
  "van-der-pol": vanDerPol,
  "vibrating-string": vibratingString,
  "work-block": workBlock,
} as const satisfies Record<string, AnySimModule>;

export type SimId = keyof typeof registry;

/**
 * The catalogue as a list, for code that treats every simulation alike (the golden harness, sitemaps).
 * Typed as `AnySimModule` because a union of modules cannot be passed to a generic `SimModule<P, S>`.
 */
export const catalogue: readonly AnySimModule[] = Object.values(registry);

export function isSimId(id: string): id is SimId {
  return Object.prototype.hasOwnProperty.call(registry, id);
}
