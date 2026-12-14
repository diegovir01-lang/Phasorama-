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

`pnpm test` runs 84 tests:

- PCG32 against the reference library's published output.
- `dmath` within 2 ulp of V8's `Math`, plus pinned bits.
- RK4: exactness on polynomials, the closed form, order-4 convergence (measured ratios 16.45, 16.23 and 16.11), and SciPy DOP853 references within 1e-9 (measured 2.2e-12 and 6.0e-12).
- Determinism and streaming equality, and draw-call digests.
- Config rejection cases.
- Proof that the purity rules fire.
