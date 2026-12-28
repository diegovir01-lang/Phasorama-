"use client";

import type { SimId } from "@phasorama/sims";
import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { PlayerProps } from "./Player";

type LoadedProps = Omit<PlayerProps, "mod">;

// One chunk per simulation, so a page downloads only the simulation it shows. Each call is written out in
// full because Next.js preloads a dynamic import rendered on the server only when it can read the path here.
const PLAYERS: Record<SimId, ComponentType<LoadedProps>> = {
  "accelerated-motion": dynamic(() => import("./players/accelerated-motion")),
  "coupled-oscillators": dynamic(() => import("./players/coupled-oscillators")),
  "double-well": dynamic(() => import("./players/double-well")),
  "driven-oscillator": dynamic(() => import("./players/driven-oscillator")),
  "linear-maps": dynamic(() => import("./players/linear-maps")),
  "linear-plane": dynamic(() => import("./players/linear-plane")),
  lorenz: dynamic(() => import("./players/lorenz")),
  "lotka-volterra": dynamic(() => import("./players/lotka-volterra")),
  "newton-block": dynamic(() => import("./players/newton-block")),
  "work-block": dynamic(() => import("./players/work-block")),
  "energy-track": dynamic(() => import("./players/energy-track")),
  "friction-track": dynamic(() => import("./players/friction-track")),
  orbits: dynamic(() => import("./players/orbits")),
  pendulum: dynamic(() => import("./players/pendulum")),
  projectile: dynamic(() => import("./players/projectile")),
  riemann: dynamic(() => import("./players/riemann")),
  "logistic-map": dynamic(() => import("./players/logistic-map")),
  sir: dynamic(() => import("./players/sir")),
  taylor: dynamic(() => import("./players/taylor")),
  "van-der-pol": dynamic(() => import("./players/van-der-pol")),
  "vibrating-string": dynamic(() => import("./players/vibrating-string")),
};

/** A Player for the simulation with this id, rendered on the server and loaded on the client by id. */
export function SimPlayer({ simId, ...props }: LoadedProps & { simId: SimId }) {
  const Loaded = PLAYERS[simId];
  return <Loaded {...props} />;
}
