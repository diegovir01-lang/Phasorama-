/** The interactive graphs a lesson can show with <InteractiveGraph id="…" /> (registry.tsx draws them). */
export const GRAPH_IDS = ["oscillation", "small-angle", "period-amplitude", "period-length", "hopf", "damping"] as const;
export type GraphId = (typeof GRAPH_IDS)[number];
