"use client";

import { pendulum } from "@phasorama/sims/pendulum";
import { Player, type PlayerProps } from "../Player";
import { PendulumReadout } from "../readouts/pendulum";

/** The player with this one simulation's code: SimPlayer loads it as its own chunk. */
export default function Loaded(props: Omit<PlayerProps, "mod">) {
  return <Player mod={pendulum} Readout={PendulumReadout} {...props} />;
}
