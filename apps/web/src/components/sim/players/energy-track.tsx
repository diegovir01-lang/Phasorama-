"use client";

import { energyTrack } from "@phasorama/sims/energy-track";
import { Player, type PlayerProps } from "../Player";
import { EnergyTrackReadout } from "../readouts/energy-track";

/** The player with this one simulation's code: SimPlayer loads it as its own chunk. */
export default function Loaded(props: Omit<PlayerProps, "mod">) {
  return <Player mod={energyTrack} Readout={EnergyTrackReadout} {...props} />;
}
