# @phasorama/sim-core

The deterministic simulation core (ADR-001). Everything here is a pure function of its inputs: no DOM, no clock,
no `Math.random`, and no engine-dependent math. `tsconfig.json` has no DOM or Node types, and ESLint bans the
impure globals and the `Math` functions whose last bits differ between browsers.

| Module | What it gives a simulation |
|---|---|
| `contract.ts` | `RunConfig`, `Run`, `View`, `Theme`, `RunLimits`, `Runner`, `SimModule`, `Ctx2D` |
| `numerics/dmath.ts` | `dmath.sin`, `exp`, `pow`, `atan2`, … (stdlib-js ports of fdlibm/msun) |
| `numerics/prng.ts` | `createRng(seed, stream)`: PCG32, bit-compatible with the reference C library |
| `numerics/rk4.ts`, `numerics/trajectory.ts` | fixed-step RK4 and a frame-by-frame integrator shared by `simulate` and streaming runners |
| `numerics/jacobian.ts` | `numericJacobian` (central differences, error ~1e-10 relative) and `evalJacobian` for closed-form Jacobians |
| `numerics/newton.ts`, `numerics/linalg.ts` | `newton` (damped, reports non-convergence), `findEquilibria` (deduplicated, sorted, seed-order independent), `solve` |
| `numerics/eigen.ts` | `eigen2`, `eigen3` (closed form, no cancellation, polished), `eigenvector2`, `compareEigen` |
| `numerics/classify.ts` | `classifyEquilibrium`: node, focus, saddle, saddle-focus, center or non-hyperbolic, with the number of unstable directions |
| `config.ts` | `parseRunConfig` (validates share links and scripts), `frameTime`, `stateAt` |
| `digest.ts`, `render/recording-ctx.ts` | SHA-256 timeline digests and draw-call digests for golden tests |

## Writing a simulation

```ts
const run = mod.simulate(parseRunConfig(mod, json)); // all frames, computed once
mod.draw(ctx, run, k, view, theme);                    // frame k, on any Ctx2D (browser, OffscreenCanvas, Node)
```

`draw` may read the whole run (for trails) but nothing else; text, number format, colors and fonts arrive in
`view` and `theme`. See `test/fixtures/oscillator.ts` for a complete toy module.

## Tests

`pnpm test` runs 98 tests:

- PCG32 against the reference library's published output.
- `dmath` within 2 ulp of V8's `Math`, plus pinned bits.
- RK4: exactness on polynomials, the closed form, order-4 convergence (measured ratios 16.45, 16.23 and 16.11), and SciPy DOP853 references within 1e-9 (measured 2.2e-12 and 6.0e-12).
- Eigenvalues against `numpy.linalg.eigvals` on 403 matrices (random 2×2 and 3×3 plus the Lorenz Jacobians) within 1e-9; small eigenvalues next to large ones exact to 1e-12 of themselves; eigenvectors satisfy A v = λ v.
- Jacobians against closed forms (Lorenz, and a transcendental field that exposes a badly chosen step); Newton finds the Lorenz equilibria to 1e-12 and the pendulum's kπ, whatever the seed order; equilibria of Van der Pol, Lorenz and the pendulum classified correctly.
- Determinism and streaming equality, and draw-call digests.
- Config rejection cases.
- Proof that the purity rules fire.

Mutation checks: a wrong difference step, the naive quadratic formula, skipping the Newton polish, swapped
node/focus labels, an off-by-one unstable count, unsorted roots and an uncleaned −0 each make a test fail.

**Known limit:** nearly repeated eigenvalues lose precision, as with any characteristic-polynomial method
(about sqrt(eps) for a double root, eps^(1/3) for a triple one). The catalogue's equilibria are well separated;
a bifurcation explorer that sits exactly on a degenerate point would need a QR iteration.
