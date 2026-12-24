"use client";

import { linearMaps } from "@phasorama/sims/linear-maps";
import { Player, type PlayerProps } from "../Player";
import { LinearMapsReadout } from "../readouts/linear-maps";

/** The player with this one simulation's code: SimPlayer loads it as its own chunk. */
export default function Loaded(props: Omit<PlayerProps, "mod">) {
  return <Player mod={linearMaps} Readout={LinearMapsReadout} {...props} />;
}
