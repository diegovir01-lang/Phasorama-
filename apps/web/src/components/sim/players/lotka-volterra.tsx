"use client";

import { lotkaVolterra } from "@phasorama/sims/lotka-volterra";
import { Player, type PlayerProps } from "../Player";
import { LvReadout } from "../readouts/lotka-volterra";

/** The player with this one simulation's code: SimPlayer loads it as its own chunk. */
export default function Loaded(props: Omit<PlayerProps, "mod">) {
  return <Player mod={lotkaVolterra} Readout={LvReadout} {...props} />;
}
