"use client";

import { acceleratedMotion } from "@phasorama/sims/accelerated-motion";
import { Player, type PlayerProps } from "../Player";
import { AcceleratedMotionReadout } from "../readouts/accelerated-motion";

/** The player with this one simulation's code: SimPlayer loads it as its own chunk. */
export default function Loaded(props: Omit<PlayerProps, "mod">) {
  return <Player mod={acceleratedMotion} Readout={AcceleratedMotionReadout} {...props} />;
}
