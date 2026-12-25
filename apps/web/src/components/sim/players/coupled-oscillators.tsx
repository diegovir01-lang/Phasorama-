"use client";

import { coupledOscillators } from "@phasorama/sims/coupled-oscillators";
import { Player, type PlayerProps } from "../Player";
import { CoupledReadout } from "../readouts/coupled-oscillators";

/** The player with this one simulation's code: SimPlayer loads it as its own chunk. */
export default function Loaded(props: Omit<PlayerProps, "mod">) {
  return <Player mod={coupledOscillators} Readout={CoupledReadout} {...props} />;
}
