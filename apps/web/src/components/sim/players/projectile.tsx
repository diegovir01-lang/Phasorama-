"use client";

import { projectile } from "@phasorama/sims/projectile";
import { Player, type PlayerProps } from "../Player";
import { ProjectileReadout } from "../readouts/projectile";

/** The player with this one simulation's code: SimPlayer loads it as its own chunk. */
export default function Loaded(props: Omit<PlayerProps, "mod">) {
  return <Player mod={projectile} Readout={ProjectileReadout} {...props} />;
}
