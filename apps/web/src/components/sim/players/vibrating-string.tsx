"use client";

import { vibratingString } from "@phasorama/sims/vibrating-string";
import { Player, type PlayerProps } from "../Player";
import { StringReadout } from "../readouts/vibrating-string";

/** The player with this one simulation's code: SimPlayer loads it as its own chunk. */
export default function Loaded(props: Omit<PlayerProps, "mod">) {
  return <Player mod={vibratingString} Readout={StringReadout} {...props} />;
}
