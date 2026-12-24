"use client";

import { riemann } from "@phasorama/sims/riemann";
import { Player, type PlayerProps } from "../Player";
import { RiemannReadout } from "../readouts/riemann";

/** The player with this one simulation's code: SimPlayer loads it as its own chunk. */
export default function Loaded(props: Omit<PlayerProps, "mod">) {
  return <Player mod={riemann} Readout={RiemannReadout} {...props} />;
}
