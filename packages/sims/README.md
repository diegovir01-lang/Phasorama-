# @phasorama/sims

The simulation catalogue. Each simulation is one folder with a `SimModule` (see `@phasorama/sim-core`), and
`src/registry.ts` is the only shared file that changes when one is added. Like sim-core, this package has no DOM
and no clock, and the same purity lint rules apply.

| Simulation | Folder | Status |
|---|---|---|
| Pendulum lab | `src/pendulum/` | Phase 1 catalogue simulation (week 4). The pendulum and its small-angle twin, energy bars, θ(t), and the phase plane with energy contours and the separatrix. Presets: `small`, `large`, `damped`, `swing-or-spin` |
| Van der Pol oscillator | `src/van-der-pol/` | The contract's toy simulation and the home page's live hero. Presets: `portrait`, `relaxation`, `harmonic` |

## Anatomy of a simulation

```
src/<id>/
  model.ts        params schema (zod, with slider metadata via .meta({ step })), equations, scene
  draw.ts         draw(ctx, run, k, view, theme): one frame, built from the sim-core helpers
  index.ts        the SimModule: meta, limits, defaults, presets, simulate, createRunner, draw, describe
                  (and initialControls when the host should offer parts of the initial state)
  __golden__.json pinned digests (generated, see below)
```

ODE simulations use `simulateOde` and `createOdeRunner` from sim-core, so streaming and one-shot runs share their
integrators and produce identical bytes. The scene (window, equilibria) depends only on the config, never on the
timeline, so a streaming runner has it from the first frame. A simulation that integrates more than the user
sets passes a `lift`: the pendulum's config holds [θ₀, ω₀] and its run holds [θ, ω, θ_lin, ω_lin].

`describe(run, number)` returns the values of the canvas's translated text alternative (numbers formatted for the
locale, ICU select keys); the web app keeps the sentences in `apps/web/messages`. Text drawn inside the canvas
(legends) arrives in `view.text`, with English defaults.

### The pendulum's drawing

One canvas, four panels, laid out by `pendulumLayout(width, height)`: portrait (page player, 9:16 video) stacks the
pendulum with its energy bars, a legend row, θ(t) and the phase plane; landscape (16:9) puts the pendulum on the
left. Angles are wrapped into [−π, π]; where the pendulum goes over the top, its line leaves through one edge and
comes back through the other instead of jumping across the plot. Layers: `smallAngle`, `contours`.

## Tests

`pnpm test` runs 89 tests:

- Pendulum (`test/pendulum.test.ts`, 26 tests), the plan in `docs/SIMULATIONS.md`:
  - the small-angle twin against the closed form, underdamped, critically damped and overdamped (1e-9), with a
    finite-difference check of the closed form itself;
  - SciPy DOP853 within 1e-9 for a damped swing from 2.8 rad and a spin over the top (measured 5.9e-12, 1.7e-11);
  - the undamped period from interpolated zero crossings against 4√(L/g)·K(sin²(θ₀/2)) within 1e-8, for 15
    amplitudes from 1° to 179.9°; a spin's revolution time against 2√(L/g)·K(1/m)/√m within 1e-8;
  - energy drift over 100 s with γ = 0 below 1e-9 (measured 9.5e-13 swinging at 170°, 3.2e-12 spinning);
  - the laboratory as the reader sets it up (a preset, then the sliders, built as the web Player builds it), over
    the corners of every control: the stopwatch (`measuredPeriod`, which finds each crossing on the
    integrator's own steps) against 4√(L/g)·K(m) within 1e-9 for L ≥ 1 m and 1e-6 for any setting, from 1° to
    179°; the twin's period within 1e-8; energy within 1e-10 per run at L = 1 m on Earth and 1e-7 for any
    setting; the twin against the closed form within 1e-9 at L = 1 m on Earth and 1e-6 for any setting;
  - RK4 order 4 against the SciPy reference (error ratios 15.9 and 16.3 when dt halves);
  - motion kinds, equilibrium classes (center, focus or node at the bottom; always a saddle at the top),
    windows that hold every state (presets plus a fast spin, a wide twin and a short rod), contours that lie on
    their energy level without jumps, streaming = simulate, draw purity, layers, readout text, layout without
    overlaps in five sizes, initial controls and rejected configs.
- Van der Pol against the SciPy DOP853 fixture (within 1e-9), the limit-cycle amplitude ≈ 2 for μ = 0.5, 1.5 and 3,
  the origin's classification across μ (center, unstable focus, unstable node from μ = 2), conservation of
  x² + y² at μ = 0, streaming = simulate, draw purity, and rejection of out-of-range share links.
- **Golden harness** (`test/golden.test.ts`): for every preset of every registered simulation, the timeline digest
  and the draw digests of the first, middle and last frames must match `__golden__.json` bit for bit. If a change
  is intended, bump the module's `version` and run `UPDATE_GOLDEN=1 pnpm test`.
- The registry: ids match keys, versions are semver, slugs are unique, presets are valid configs.

Mutation checks on the pendulum: a sin in the twin, a flipped damping sign, a twin started at rest, a spin period
without its 1/√m, a period of K(m²), wrapping with `floor`, a window that ignores energy, the twin or the rod
length, a lost separatrix, the top classified as anything but a saddle, a cosine contour parametrization,
contour speeds divided by L², the exact period shown while damped and an ignored layer each make a test fail.
