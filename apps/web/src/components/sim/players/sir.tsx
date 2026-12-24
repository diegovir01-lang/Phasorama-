"use client";

import { sir } from "@phasorama/sims/sir";
import { Player, type PlayerProps } from "../Player";
import { SirReadout } from "../readouts/sir";

/** The player with this one simulation's code: SimPlayer loads it as its own chunk. */
export default function Loaded(props: Omit<PlayerProps, "mod">) {
  return <Player mod={sir} Readout={SirReadout} {...props} />;
}
