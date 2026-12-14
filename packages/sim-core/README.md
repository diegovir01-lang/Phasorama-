# @phasorama/sim-core

The deterministic simulation core (ADR-001). Everything here is a pure function of its inputs: no DOM, no clock,
no `Math.random`, and no engine-dependent math. `tsconfig.json` has no DOM or Node types, and ESLint bans the
impure globals and the `Math` functions whose last bits differ between browsers.

| Module | What it gives a simulation |
|---|---|
| `contract.ts` | `RunConfig`, `Run`, `View`, `Theme`, `RunLimits`, `Runner`, `SimModule` (with optional `initialControls` and `describe`), `InitialControl`, `Ctx2D` |
| `numerics/dmath.ts` | `dmath.sin`, `exp`, `pow`, `atan2`, … (stdlib-js ports of fdlibm/msun) |
| `numerics/prng.ts` | `createRng(seed, stream)`: PCG32, bit-compatible with the reference C library |
| `numerics/rk4.ts`, `numerics/trajectory.ts` | fixed-step RK4 and a frame-by-frame integrator shared by `simulate` and streaming runners |
| `ode.ts` | `simulateOde`, `createOdeRunner` (identical bytes), with an optional `lift` from the config's initial state to the integrated state |
| `numerics/special.ts` | `ellipticK(m)`, the complete elliptic integral of the first kind by the arithmetic-geometric mean (only +, ×, ÷, √) |
| `numerics/jacobian.ts` | `numericJacobian` (central differences, error ~1e-10 relative) and `evalJacobian` for closed-form Jacobians |
| `numerics/newton.ts`, `numerics/linalg.ts` | `newton` (damped, reports non-convergence), `findEquilibria` (deduplicated, sorted, seed-order independent), `solve` |
| `numerics/eigen.ts` | `eigen2`, `eigen3` (closed form, no cancellation, polished), `eigenvector2`, `compareEigen` |
| `numerics/classify.ts` | `classifyEquilibrium`: node, focus, saddle, saddle-focus, center or non-hyperbolic, with the number of unstable directions |
| `config.ts` | `parseRunConfig` (validates share links and scripts), `frameTime`, `stateAt` |
| `digest.ts`, `render/recording-ctx.ts` | SHA-256 timeline digests and draw-call digests for golden tests |
| `render/viewport.ts` | `createViewport` (world ↔ drawing units, y up, optional equal scale), `insetRect` |
| `render/ticks.ts`, `render/format.ts` | `niceTicks` (exact decimals), `formatTick`, `formatFixed`, `formatScientific`, `formatNumber` (no Intl; true minus sign; never shows a nonzero value as 0) |
| `render/axes.ts` | `drawAxes`: grid, axes through the origin or along the edges, haloed tick labels, axis names |
| `render/field.ts` | `sampleField` (precompute into `run.scene`) and `drawField` (direction or scaled arrows, batched) |
| `render/trail.ts` | `drawTrail` (history window, fading, breaks at blow-ups), `headOf`, and the maps `planar` and `projected` |
| `render/shapes.ts` | `drawArrow`, `drawMarker` + `markerFor` (filled = stable, hollow = unstable, half = saddle), `drawLabel` with halo |
| `render/project3d.ts` | `createProjection`: orthographic yaw/pitch/zoom camera, z up, right-handed, trigonometry via dmath |

## Writing a simulation

```ts
const run = mod.simulate(parseRunConfig(mod, json)); // all frames, computed once
mod.draw(ctx, run, k, view, theme);                    // frame k, on any Ctx2D (browser, OffscreenCanvas, Node)
```

`draw` may read the whole run (for trails) but nothing else; text, number format, colors and fonts arrive in
`view` and `theme`. See `test/fixtures/oscillator.ts` for a complete toy module.

## Drawing conventions

- Helpers draw in CSS units; the host applies the device-pixel scale before calling `draw`.
- No layout may depend on text width (`measureText` is not in `Ctx2D`), so labels are anchored with
  `textAlign`/`textBaseline` and the author picks the side. Labels over data get a halo in the surface color.
- Stability is never color alone: marker shape follows `markerFor`.
- Vector fields use the `field` color at full opacity (3:1 against the surface); fading by speed is an opt-in cue.

## Tests

`pnpm test` runs 129 tests:

- PCG32 against the reference library's published output.
- `dmath` within 2 ulp of V8's `Math`, plus pinned bits.
- RK4: exactness on polynomials, the closed form, order-4 convergence (measured ratios 16.45, 16.23 and 16.11), and SciPy DOP853 references within 1e-9 (measured 2.2e-12 and 6.0e-12).
- Eigenvalues against `numpy.linalg.eigvals` on 403 matrices (random 2×2 and 3×3 plus the Lorenz Jacobians) within 1e-9; small eigenvalues next to large ones exact to 1e-12 of themselves; eigenvectors satisfy A v = λ v.
- Jacobians against closed forms (Lorenz, and a transcendental field that exposes a badly chosen step); Newton finds the Lorenz equilibria to 1e-12 and the pendulum's kπ, whatever the seed order; equilibria of Van der Pol, Lorenz and the pendulum classified correctly.
- Drawing helpers: ticks are exact decimals on 2000 random ranges; ECMAScript-exact rounding; viewport corners and equal scale; the projection is a right-handed rotation; arrows are equal length on stretched axes; trails cover exactly the requested frames and break at NaN; a full phase-plane frame has a pinned draw digest.
- `ellipticK` against SciPy's `ellipk` from m = 7.6e-5 to 1 − 7.6e-7 within 1e-15 (measured 2.1e-16), K(1/2), K(−1), the poles and the logarithmic limit; ODE helpers with a lift.
- Determinism and streaming equality, and draw-call digests.
- Config rejection cases.
- Proof that the purity rules fire.

Mutation checks: a wrong difference step, the naive quadratic formula, skipping the Newton polish, swapped
node/focus labels, an off-by-one unstable count, unsorted roots and an uncleaned −0 each make a test fail. So do
ticks summed as k·step, a −0 tick, a printed "−0.00", an unflipped y axis, a left-handed projection, field arrows
measured in world units, disjoint trail chunks, a saddle-focus drawn as hollow and duplicated zero labels.

**Known limit:** nearly repeated eigenvalues lose precision, as with any characteristic-polynomial method
(about sqrt(eps) for a double root, eps^(1/3) for a triple one). The catalogue's equilibria are well separated;
a bifurcation explorer that sits exactly on a degenerate point would need a QR iteration.
