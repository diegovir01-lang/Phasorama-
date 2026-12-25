"use client";

import { orbits } from "@phasorama/sims/orbits";
import { Player, type PlayerProps } from "../Player";
import { OrbitReadout } from "../readouts/orbits";

/** The player with this one simulation's code: SimPlayer loads it as its own chunk. */
export default function Loaded(props: Omit<PlayerProps, "mod">) {
  return <Player mod={orbits} Readout={OrbitReadout} {...props} />;
}
