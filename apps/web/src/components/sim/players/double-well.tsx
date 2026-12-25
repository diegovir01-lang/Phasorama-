"use client";

import { doubleWell } from "@phasorama/sims/double-well";
import { Player, type PlayerProps } from "../Player";
import { WellReadout } from "../readouts/double-well";

/** The player with this one simulation's code: SimPlayer loads it as its own chunk. */
export default function Loaded(props: Omit<PlayerProps, "mod">) {
  return <Player mod={doubleWell} Readout={WellReadout} {...props} />;
}
