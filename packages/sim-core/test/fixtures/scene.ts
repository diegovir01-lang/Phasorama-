// A complete phase-plane frame built only from the drawing helpers, used for the golden draw digest.
import {
  classifyEquilibrium,
  createViewport,
  drawAxes,
  drawField,
  drawLabel,
  drawMarker,
  drawTrail,
  eigen2,
  findEquilibria,
  formatNumber,
  headOf,
  insetRect,
  integrateTrajectory,
  markerFor,
  numericJacobian,
  planar,
  sampleField,
  type Ctx2D,
  type Theme,
  type VectorField,
} from "../../src/index";

export const THEME: Theme = {
  surface: "#ffffff",
  ink: "#211b15",
  muted: "#6b6157",
  grid: "#eae2d6",
  field: "#9c9287",
  series: ["#2457c9", "#e0730e", "#be3d8c"],
  fontSans: '"Atkinson Hyperlegible", sans-serif',
  fontMono: '"DM Mono", monospace',
};

const MU = 1.5;
const vdp: VectorField = (y, o) => {
  o[0] = y[1]!;
  o[1] = MU * (1 - y[0]! * y[0]!) * y[1]! - y[0]!;
};

const STARTS = [
  [0.1, 0],
  [-3.2, 4.2],
  [3.2, -4.2],
];
const FRAMES = 200;
export const sceneRun = {
  dim: 2,
  frameCount: FRAMES + 1,
  timeline: STARTS.map((y0) =>
    integrateTrajectory({ f: (_t, y, o) => vdp(y, o), dim: 2, y0, t0: 0, dt: 0.004, substeps: 25, frames: FRAMES }),
  ),
};

export function drawScene(ctx: Ctx2D, k: number, decimal: "." | ",", width = 360, height = 480): void {
  ctx.fillStyle = THEME.surface;
  ctx.fillRect(0, 0, width, height);
  const vp = createViewport(
    { x0: -3.6, x1: 3.6, y0: -4.8, y1: 4.8 },
    insetRect({ x: 0, y: 0, width, height }, { top: 16, right: 16, bottom: 16, left: 16 }),
    "equal",
  );
  drawField(ctx, vp, sampleField(vdp, vp.window, 18, 22), { color: THEME.field });
  drawAxes(ctx, vp, THEME, { number: { decimal, digits: 2 }, xLabel: "x", yLabel: "y" });
  const map = planar(vp);
  sceneRun.timeline.forEach((_, i) => drawTrail(ctx, sceneRun, i, k, map, { color: THEME.series[i]!, fade: 4, length: 120 }));
  const eq = findEquilibria(vdp, [[0.2, 0.1]], 2)[0]!;
  const J = numericJacobian(vdp, eq, 2);
  const eig = eigen2(J[0]!, J[1]!, J[2]!, J[3]!);
  drawMarker(ctx, vp.x(eq[0]!), vp.y(eq[1]!), markerFor(classifyEquilibrium(eig)), { color: THEME.ink, surface: THEME.surface });
  sceneRun.timeline.forEach((_, i) => {
    const h = headOf(sceneRun, i, k, map);
    if (h) drawMarker(ctx, h[0], h[1], "filled", { color: THEME.series[i]!, surface: THEME.surface, r: 4.5 });
  });
  drawLabel(ctx, `Re λ = ${formatNumber(eig[0]!.re, { decimal, digits: 2 })}`, vp.x(eq[0]!) + 12, vp.y(eq[1]!) - 12, {
    color: THEME.ink,
    font: `13px ${THEME.fontMono}`,
    halo: THEME.surface,
  });
}
