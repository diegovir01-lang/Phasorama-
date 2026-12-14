import type { AnySimModule } from "@phasorama/sim-core";
import { vanDerPol } from "./van-der-pol";

/**
 * Every simulation in the catalogue. Adding one means adding its folder and one line here; nothing else in
 * the repository changes. Keys are the modules' ids.
 */
export const registry = {
  "van-der-pol": vanDerPol,
} as const satisfies Record<string, AnySimModule>;

export type SimId = keyof typeof registry;

export function isSimId(id: string): id is SimId {
  return Object.prototype.hasOwnProperty.call(registry, id);
}
