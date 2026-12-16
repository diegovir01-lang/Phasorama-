"use client";

import { vanDerPol } from "@phasorama/sims/van-der-pol";
import { Player, type PlayerProps } from "../Player";
import { VdpReadout } from "../readouts/van-der-pol";

/** The player with this one simulation's code: SimPlayer loads it as its own chunk. */
export default function Loaded(props: Omit<PlayerProps, "mod">) {
  return <Player mod={vanDerPol} Readout={VdpReadout} {...props} />;
}
