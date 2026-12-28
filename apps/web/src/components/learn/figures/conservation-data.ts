import { frictionFollow, frictionHeightAt, frictionProfile, frictionTrack, type FrictionParams } from "@phasorama/sims";

/**
 * The numbers behind the conservation of energy unit's figures, from the simulation's own model: the car followed
 * step by step (`follow`, the laboratory's RK4 at its 0.5 ms step), its events (where it enters and leaves the rough
 * stretch, turns back and stops) and the track's height (`profile`, `heightAt`). The parameters are the laboratory's
 * presets.
 */

export type Pt = readonly [number, number];

/** The laboratory's RK4 step, s. */
export const STEP = 0.0005;

/** A preset's parameters, with some changed. */
export function preset(name: string, params: Partial<FrictionParams> = {}): FrictionParams {
  return { ...frictionTrack.defaults, ...frictionTrack.presets[name]!.params, ...params };
}

export const PATCH = preset("patch");
export const STOP = preset("stop");
export const VALLEY = preset("valley");

export interface Sample {
  t: number;
  x: number;
  v: number;
  Q: number;
}

/** A preset's run: a sample every `every` steps, and its events. */
export function journey(p: FrictionParams, every = 20) {
  const samples: Sample[] = [];
  const { events, exit } = frictionFollow(p, STEP, p.duration, (n, x, v, Q) => {
    if (n % every === 0) samples.push({ t: n * STEP, x, v, Q });
  });
  return { samples, events, exit };
}

/** ½ m v². */
export const kinetic = (p: FrictionParams, v: number) => 0.5 * p.m * v * v;

/** The track's height at x. */
export function height(p: FrictionParams, x: number): number {
  return frictionHeightAt(frictionProfile(p), x);
}

/** m g h at x. */
export const gravity = (p: FrictionParams, x: number) => p.m * 9.81 * height(p, x);

/**
 * The patch preset's energies at three moments: at the start, as the car passes the patch's middle and once it has
 * left the patch. On level ground Q grows in step with x on the patch, so the middle is found between two steps.
 */
export function ledger() {
  const p = PATCH;
  const { samples, events } = journey(p, 1);
  const mid = (p.xa + p.xb) / 2;
  const k = samples.findIndex((s) => s.x >= mid);
  const a = samples[k - 1]!;
  const b = samples[k]!;
  const Qm = a.Q + ((b.Q - a.Q) * (mid - a.x)) / (b.x - a.x);
  const out = events.find((e) => e.kind === "smooth")!;
  const E0 = kinetic(p, p.v0);
  return [
    { K: E0, Q: 0 },
    { K: E0 - Qm, Q: Qm },
    { K: kinetic(p, out.v), Q: out.Q },
  ] as const;
}

/** The stop preset's kinetic energy against the distance slid, up to where it stops. */
export function stopping() {
  const p = STOP;
  const { samples, events } = journey(p);
  const stop = events.find((e) => e.kind === "stop")!;
  const pts: Pt[] = samples.filter((s) => s.t < stop.time).map((s) => [s.x - p.x0, kinetic(p, s.v)] as const);
  pts.push([stop.x - p.x0, 0]);
  return { pts, d: stop.x - p.x0, K0: kinetic(p, p.v0), perMeter: p.mu * p.m * 9.81 };
}

/** The valley preset's height at the start and at each turn, m. */
export function swings() {
  const p = VALLEY;
  const { events } = journey(p);
  return [height(p, p.x0), ...events.filter((e) => e.kind === "turn").map((e) => height(p, e.x))];
}

/** The stop preset's K and Q against time, its stopping time and the power at the start, μ m g v₀. */
export function dissipation() {
  const p = STOP;
  const { samples, events } = journey(p);
  const stop = events.find((e) => e.kind === "stop")!;
  return {
    K: samples.map((s) => [s.t, kinetic(p, s.v)] as const),
    Q: samples.map((s) => [s.t, s.Q] as const),
    stop: stop.time,
    E0: kinetic(p, p.v0),
    P0: p.mu * p.m * 9.81 * Math.abs(p.v0),
    duration: p.duration,
  };
}

/** The valley preset's U_g, K and Q against time, for the cover. */
export function valleyBands() {
  const p = VALLEY;
  const { samples } = journey(p, 40);
  return samples.map((s) => ({ t: s.t, Ug: gravity(p, s.x), K: kinetic(p, s.v), Q: s.Q, x: s.x }));
}
