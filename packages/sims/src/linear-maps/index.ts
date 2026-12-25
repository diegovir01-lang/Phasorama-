import { formatFixed, type Run, type RunConfig, type SimModule } from "@phasorama/sim-core";
import { clock, draw } from "./draw";
import { apply, between, measureVector, morphAt, schema, sceneFor, type MapParams, type MapScene } from "./model";

export type { EigenDirection, EigenKind, MapParams, MapScene, Matrix } from "./model";
export { apply, areaAt, ARRIVE, between, CIRCLE_POINTS, determinant, eigenOf, ellipseArea, HOLD, measureVector, morphAt, stretches, windowFor } from "./model";
export { eigenLabel, layout as mapsLayout } from "./draw";

/** 50 frames a second for 6 s: held at I for 0.6 s, the morph, then held at A from 3.9 s. */
const RUN = { dt: 0.02, substeps: 1, frames: 300 } as const;

function simulate(config: RunConfig<MapParams>): Run<MapParams, MapScene> {
  const frames = config.frames;
  const timeline = config.initial.map(([x = 0, y = 0]) => {
    const tl = new Float64Array(2 * (frames + 1));
    for (let k = 0; k <= frames; k++) {
      const [px, py] = apply(between(config.params, morphAt(k, frames)), x, y);
      tl[2 * k] = px;
      tl[2 * k + 1] = py;
    }
    return tl;
  });
  return { config, frameCount: frames + 1, dim: 2, timeline, scene: sceneFor(config) };
}

/**
 * Matrices as transformations (roadmap sim 7). Not an ODE: the run morphs the plane from the identity to A along
 * M(s) = (1 − s)I + sA, and each start v rides along, so trajectory i holds M(s)v at every frame and ends exactly
 * at Av. The scene holds what the theory says of A: determinant, trace, eigenvalues and eigen-directions, and
 * the stretches σ₁ ≥ σ₂. Reference: science/fixtures/linear-maps.json (NumPy).
 */
export const linearMaps: SimModule<MapParams, MapScene> = {
  id: "linear-maps",
  version: "1.0.0",
  meta: {
    subject: "math",
    level: "university",
    plan: "pro",
    slug: { en: "matrices-as-transformations", es: "matrices-como-transformaciones" },
    title: { en: "Matrices as transformations", es: "Matrices como transformaciones" },
    equations: ["A\\mathbf v = x\\,A\\mathbf e_1 + y\\,A\\mathbf e_2"],
  },
  schema,
  limits: { dim: 2, dt: { min: 0.005, max: 0.1 }, maxSubsteps: 10, maxFrames: 3000, maxTrajectories: 4, maxSteps: 30000 },
  defaults: { a: 2, b: -1, c: 1, d: 1 },
  layers: ["circle", "eigenvectors"],
  initialControls: [
    { key: "x0", traj: 0, index: 0, min: -2, max: 2, step: 0.1 },
    { key: "y0", traj: 0, index: 1, min: -2, max: 2, step: 0.1 },
  ],
  presets: {
    // The columns (2, 1) and (−1, 1) are where e₁ and e₂ land, so v = (2, 1) = 2e₁ + e₂ lands on 2(2, 1) + (−1, 1).
    columns: { params: { a: 2, b: -1, c: 1, d: 1 }, initial: [[2, 1]], ...RUN },
    // A shear: e₁ stays, e₂ leans over to (1, 1). Areas are kept, det = 1.
    shear: { params: { a: 1, b: 1, c: 0, d: 1 }, initial: [[1, 1]], ...RUN },
    // Twice as wide and half as tall: the circle becomes an ellipse of the same area, det = 1.
    stretch: { params: { a: 2, b: 0, c: 0, d: 0.5 }, initial: [[1, 1]], ...RUN },
    // The mirror in the line y = x swaps e₁ and e₂: det = −1. Halfway, the plane is flat for an instant.
    reflection: { params: { a: 0, b: 1, c: 1, d: 0 }, initial: [[1, 0.5]], ...RUN },
    // Parallel columns, det = 0: the plane falls onto the line through (2, 1), and (2, −1) onto the origin.
    singular: {
      params: { a: 1, b: 2, c: 0.5, d: 1 },
      initial: [
        [1, 1],
        [2, -1],
      ],
      ...RUN,
    },
    // λ = 3 along (1, 1) and λ = 1 along (1, −1); (1, 0) is on neither line, so it turns.
    eigen: {
      params: { a: 2, b: 1, c: 1, d: 2 },
      initial: [
        [1, 1],
        [1, -1],
        [1, 0],
      ],
      ...RUN,
    },
    // A turn of 45° and a stretch by √2: λ = 1 ± i, no direction is kept.
    rotation: { params: { a: 1, b: -1, c: 1, d: 1 }, initial: [[1, 0.5]], ...RUN },
    // First the shear S = [[1, 1], [0, 1]], then the quarter turn R = [[0, −1], [1, 0]]: RS.
    shearturn: { params: { a: 0, b: -1, c: 1, d: 1 }, initial: [[1, 1]], ...RUN },
    // The same two maps the other way round: SR, a different matrix.
    turnshear: { params: { a: 1, b: -1, c: 1, d: 0 }, initial: [[1, 1]], ...RUN },
  },
  simulate,
  draw,
  clock,
  /**
   * `kind`: the eigen-structure (distinct, repeated, scalar, complex); `l1`, `l2` the real eigenvalues, or `re`,
   * `im` for re ± im·i; `ax`, `ay` the image of the first start; `orientation`: kept, reversed or flat.
   */
  describe: (run, number) => {
    const { a, b, c, d } = run.config.params;
    const s = run.scene;
    const f = (v: number, digits = 2) => formatFixed(v, digits, number.decimal);
    const tl = run.timeline[0]!;
    const v = measureVector(tl, run.config.frames);
    const [l1, l2] = s.eigenvalues;
    return {
      a: f(a, 1),
      b: f(b, 1),
      c: f(c, 1),
      d: f(d, 1),
      det: f(s.det),
      x0: f(v.start[0], 1),
      y0: f(v.start[1], 1),
      ax: f(v.end[0]),
      ay: f(v.end[1]),
      kind: s.eigenKind,
      l1: f(l1.re),
      l2: f(l2.re),
      re: f(l1.re),
      im: f(Math.abs(l1.im)),
      orientation: Math.abs(s.det) < 1e-12 ? "flat" : s.det > 0 ? "kept" : "reversed",
    };
  },
};
