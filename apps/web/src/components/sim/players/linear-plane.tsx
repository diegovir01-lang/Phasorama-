"use client";

import { linearPlane } from "@phasorama/sims/linear-plane";
import { Player, type PlayerProps } from "../Player";
import { LinearPlaneReadout } from "../readouts/linear-plane";

/** The player with this one simulation's code: SimPlayer loads it as its own chunk. */
export default function Loaded(props: Omit<PlayerProps, "mod">) {
  return <Player mod={linearPlane} Readout={LinearPlaneReadout} {...props} />;
}
