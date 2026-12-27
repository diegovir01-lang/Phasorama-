"use client";

import { workBlock } from "@phasorama/sims/work-block";
import { Player, type PlayerProps } from "../Player";
import { WorkBlockReadout } from "../readouts/work-block";

/** The player with this one simulation's code: SimPlayer loads it as its own chunk. */
export default function Loaded(props: Omit<PlayerProps, "mod">) {
  return <Player mod={workBlock} Readout={WorkBlockReadout} {...props} />;
}
