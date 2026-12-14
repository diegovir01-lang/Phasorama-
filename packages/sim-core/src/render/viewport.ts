export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A region of the plane in world units, as in `View.window`. */
export interface Window2D {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** Maps world coordinates (y up) to drawing units (y down) inside `rect`. */
export interface Viewport {
  readonly rect: Rect;
  /** The window actually shown (wider than requested on one axis when fit is "equal"). */
  readonly window: Window2D;
  /** Drawing units per world unit. */
  readonly sx: number;
  readonly sy: number;
  x(wx: number): number;
  y(wy: number): number;
  worldX(px: number): number;
  worldY(py: number): number;
  contains(wx: number, wy: number): boolean;
}

export function insetRect(r: Rect, inset: { top?: number; right?: number; bottom?: number; left?: number }): Rect {
  const top = inset.top ?? 0;
  const right = inset.right ?? 0;
  const bottom = inset.bottom ?? 0;
  const left = inset.left ?? 0;
  return { x: r.x + left, y: r.y + top, width: r.width - left - right, height: r.height - top - bottom };
}

/**
 * `fit: "equal"` gives both axes the same scale (circles stay round, angles are true), widening the window on
 * one axis around its center; use it whenever x and y share units. `"stretch"` fills the rectangle.
 */
export function createViewport(window: Window2D, rect: Rect, fit: "stretch" | "equal" = "stretch"): Viewport {
  const { x0, x1, y0, y1 } = window;
  if (![x0, x1, y0, y1].every(Number.isFinite) || !(x1 > x0) || !(y1 > y0)) throw new RangeError("invalid window");
  if (!(rect.width > 0) || !(rect.height > 0)) throw new RangeError("rect must have a positive size");
  let w: Window2D = { x0, x1, y0, y1 };
  if (fit === "equal") {
    const unit = Math.max((x1 - x0) / rect.width, (y1 - y0) / rect.height);
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const hw = (unit * rect.width) / 2;
    const hh = (unit * rect.height) / 2;
    w = { x0: cx - hw, x1: cx + hw, y0: cy - hh, y1: cy + hh };
  }
  const sx = rect.width / (w.x1 - w.x0);
  const sy = rect.height / (w.y1 - w.y0);
  const bottom = rect.y + rect.height;
  return {
    rect: { ...rect },
    window: w,
    sx,
    sy,
    x: (wx) => rect.x + (wx - w.x0) * sx,
    y: (wy) => bottom - (wy - w.y0) * sy,
    worldX: (px) => w.x0 + (px - rect.x) / sx,
    worldY: (py) => w.y0 + (bottom - py) / sy,
    contains: (wx, wy) => wx >= w.x0 && wx <= w.x1 && wy >= w.y0 && wy <= w.y1,
  };
}
