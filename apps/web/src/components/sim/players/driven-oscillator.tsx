"use client";

import { drivenOscillator } from "@phasorama/sims/driven-oscillator";
import { Player, type PlayerProps } from "../Player";
import { DrivenReadout } from "../readouts/driven-oscillator";

/** The player with this one simulation's code: SimPlayer loads it as its own chunk. */
export default function Loaded(props: Omit<PlayerProps, "mod">) {
  return <Player mod={drivenOscillator} Readout={DrivenReadout} {...props} />;
}
