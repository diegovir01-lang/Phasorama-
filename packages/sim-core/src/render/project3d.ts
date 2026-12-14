import type { Camera } from "../contract";
import { dmath } from "../numerics/dmath";

/**
 * Orthographic projection of 3D world coordinates (z up) to drawing units. `yaw` turns the scene about the
 * vertical axis and `pitch` tilts it towards the viewer, both in radians; `zoom` multiplies `scale`. The
 * sines and cosines are computed once with dmath, so every engine projects to the same bits.
 */
export interface Projection {
  readonly camera: Camera;
  /** Writes [x, y, depth] into out; larger depth is farther from the viewer. */
  project(x: number, y: number, z: number, out: Float64Array | number[]): void;
}

export interface ProjectionOptions {
  /** World point drawn at `origin`. */
  center: readonly [number, number, number];
  /** Drawing units per world unit at zoom 1. */
  scale: number;
  /** Where `center` lands, in drawing units. */
  origin: readonly [number, number];
}

export function createProjection(camera: Camera, opts: ProjectionOptions): Projection {
  if (![camera.yaw, camera.pitch, camera.zoom, opts.scale].every(Number.isFinite) || !(camera.zoom > 0) || !(opts.scale > 0)) {
    throw new RangeError("invalid camera or scale");
  }
  const cy = dmath.cos(camera.yaw);
  const sy = dmath.sin(camera.yaw);
  const cp = dmath.cos(camera.pitch);
  const sp = dmath.sin(camera.pitch);
  const k = opts.scale * camera.zoom;
  const [x0, y0, z0] = opts.center;
  const [ox, oy] = opts.origin;
  return {
    camera: { ...camera },
    project(x, y, z, out) {
      const dx = x - x0;
      const dy = y - y0;
      const dz = z - z0;
      // Yaw about z, then pitch about the screen's horizontal axis.
      const u = cy * dx - sy * dy;
      const w = sy * dx + cy * dy;
      const v = sp * w + cp * dz;
      out[0] = ox + k * u;
      out[1] = oy - k * v;
      out[2] = cp * w - sp * dz;
    },
  };
}
