"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { GraphId } from "./ids";

// One chunk per graph family, so a lesson downloads only the graphs it shows. Rendered on the server too.
const GRAPHS: Record<GraphId, ComponentType> = {
  oscillation: dynamic(() => import("./pendulum").then((m) => m.OscillationGraph)),
  "small-angle": dynamic(() => import("./pendulum").then((m) => m.SmallAngleGraph)),
  "period-amplitude": dynamic(() => import("./pendulum").then((m) => m.PeriodAmplitudeGraph)),
  "period-length": dynamic(() => import("./pendulum").then((m) => m.PeriodLengthGraph)),
  hopf: dynamic(() => import("./lorenz").then((m) => m.HopfGraph)),
  damping: dynamic(() => import("./linear").then((m) => m.DampingGraph)),
};

/** An interactive graph by id (ids.ts). */
export function InteractiveGraph({ id }: { id: string }) {
  const Graph = GRAPHS[id as GraphId];
  if (!Graph) throw new Error(`No interactive graph named "${id}"`);
  return <Graph />;
}
