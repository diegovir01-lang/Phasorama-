/**
 * How a laboratory's experiments drive its player (ADR-030): an experiment's button sends this event with a
 * preset, optional parameter values and optional starting-state values in the controls' own units (degrees for
 * θ₀), and the lesson's full player loads them. A window event keeps the experiments, which the server
 * renders inside the lesson's prose, independent of where the player sits on the page.
 */
export const LAB_EVENT = "phasorama:lab";

export interface LabRequest {
  preset: string;
  params?: Record<string, number | string>;
  start?: Record<string, number>;
}

export function sendToLab(request: LabRequest): void {
  window.dispatchEvent(new CustomEvent<LabRequest>(LAB_EVENT, { detail: request }));
}
