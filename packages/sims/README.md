# @phasorama/sims

The simulation catalogue. Each simulation is one folder with a `SimModule` (see `@phasorama/sim-core`), and
`src/registry.ts` is the only shared file that changes when one is added. Like sim-core, this package has no DOM
and no clock, and the same purity lint rules apply.

| Simulation | Folder | Status |
|---|---|---|
| Van der Pol oscillator | `src/van-der-pol/` | The contract's toy simulation and the home page's live hero. Presets: `portrait`, `relaxation`, `harmonic` |

## Anatomy of a simulation

```
src/<id>/
  model.ts        params schema (zod, with slider metadata via .meta({ step })), equations, scene
  draw.ts         draw(ctx, run, k, view, theme): one frame, built from the sim-core helpers
  index.ts        the SimModule: meta, limits, defaults, presets, simulate, createRunner, draw
  __golden__.json pinned digests (generated, see below)
```

ODE simulations use `simulateOde` and `createOdeRunner` from sim-core, so streaming and one-shot runs share their
integrators and produce identical bytes. The scene (window, equilibria) depends only on the config, never on the
timeline, so a streaming runner has it from the first frame.

## Tests

`pnpm test` runs 12 tests:

- Van der Pol against the SciPy DOP853 fixture (within 1e-9), the limit-cycle amplitude ≈ 2 for μ = 0.5, 1.5 and 3,
  the origin's classification across μ (center, unstable focus, unstable node from μ = 2), conservation of
  x² + y² at μ = 0, streaming = simulate, draw purity, and rejection of out-of-range share links.
- **Golden harness** (`test/golden.test.ts`): for every preset of every registered simulation, the timeline digest
  and the draw digests of the first, middle and last frames must match `__golden__.json` bit for bit. If a change
  is intended, bump the module's `version` and run `UPDATE_GOLDEN=1 pnpm test`.
- The registry: ids match keys, versions are semver, slugs are unique, presets are valid configs.
