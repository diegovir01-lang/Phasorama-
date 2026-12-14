import { integrateTrajectory, type Derivative } from "@phasorama/sim-core";

/**
 * The brand's Van der Pol phase portrait (docs/brand), computed with sim-core at build time and drawn as SVG.
 * x' = y,  y' = mu (1 - x^2) y - x.  Three starts approach the same limit cycle.
 */
export const PORTRAIT = {
  mu: 1.5,
  dt: 0.002,
  substeps: 25,
  frames: 400,
  starts: [
    [0.1, 0],
    [-3.2, 4.2],
    [3.2, -4.2],
  ],
  window: { x0: -3.6, x1: 3.6, y0: -4.8, y1: 4.8 },
} as const;

export interface PortraitPaths {
  width: number;
  height: number;
  /** One SVG path per trajectory. */
  paths: string[];
  /** Start points in SVG coordinates. */
  starts: Array<[number, number]>;
  /** Unstable equilibrium at the origin, in SVG coordinates. */
  origin: [number, number];
}

const round = (v: number) => Math.round(v * 10) / 10;

export function vanDerPolPortrait(width = 360, height = 480): PortraitPaths {
  const { mu, dt, substeps, frames, starts, window: w } = PORTRAIT;
  const f: Derivative = (_t, y, out) => {
    out[0] = y[1]!;
    out[1] = mu * (1 - y[0]! * y[0]!) * y[1]! - y[0]!;
  };
  const sx = (x: number) => round(((x - w.x0) / (w.x1 - w.x0)) * width);
  const sy = (y: number) => round(height - ((y - w.y0) / (w.y1 - w.y0)) * height);

  const paths = starts.map((y0) => {
    const tl = integrateTrajectory({ f, dim: 2, y0, t0: 0, dt, substeps, frames });
    let d = "";
    for (let k = 0; k <= frames; k++) d += `${k === 0 ? "M" : "L"}${sx(tl[2 * k]!)} ${sy(tl[2 * k + 1]!)}`;
    return d;
  });

  return {
    width,
    height,
    paths,
    starts: starts.map(([x, y]) => [sx(x), sy(y)] as [number, number]),
    origin: [sx(0), sy(0)],
  };
}
