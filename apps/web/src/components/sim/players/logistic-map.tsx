"use client";

import { logisticMap } from "@phasorama/sims/logistic-map";
import { Player, type PlayerProps } from "../Player";
import { LogisticReadout } from "../readouts/logistic-map";

/** The player with this one simulation's code: SimPlayer loads it as its own chunk. */
export default function Loaded(props: Omit<PlayerProps, "mod">) {
  return <Player mod={logisticMap} Readout={LogisticReadout} {...props} />;
}
