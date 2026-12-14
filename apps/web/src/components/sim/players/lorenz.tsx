"use client";

import { lorenz } from "@phasorama/sims/lorenz";
import { Player, type PlayerProps } from "../Player";

/** The player with this one simulation's code: SimPlayer loads it as its own chunk. */
export default function Loaded(props: Omit<PlayerProps, "mod">) {
  return <Player mod={lorenz} {...props} />;
}
