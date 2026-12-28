"use client";

import { frictionTrack } from "@phasorama/sims/friction-track";
import { Player, type PlayerProps } from "../Player";
import { FrictionTrackReadout } from "../readouts/friction-track";

/** The player with this one simulation's code: SimPlayer loads it as its own chunk. */
export default function Loaded(props: Omit<PlayerProps, "mod">) {
  return <Player mod={frictionTrack} Readout={FrictionTrackReadout} {...props} />;
}
