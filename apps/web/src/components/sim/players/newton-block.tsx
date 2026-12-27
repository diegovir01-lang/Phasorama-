"use client";

import { newtonBlock } from "@phasorama/sims/newton-block";
import { Player, type PlayerProps } from "../Player";
import { NewtonBlockReadout } from "../readouts/newton-block";

/** The player with this one simulation's code: SimPlayer loads it as its own chunk. */
export default function Loaded(props: Omit<PlayerProps, "mod">) {
  return <Player mod={newtonBlock} Readout={NewtonBlockReadout} {...props} />;
}
