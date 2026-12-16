# Lesson figures: audit and plan (phase 3)

Date: 2026-12-15 · Decision: ADR-033 · Status: pendulum and Lorenz done; Taylor in progress

Every lesson was read looking for what a reader has to picture without help: a motion, a geometry, a quantity
that changes with another, a step of a derivation. Each row names that difficulty and the figure that answers
it. A figure is added only when it shows something the text alone cannot; nothing is decorative.

**Types.** *Data*: a plot computed with the unit's own model (the simulation, or its energy, period or
series functions), checked against the lesson's equations by `apps/web/test/figures.test.ts`. *Diagram*: a
geometric drawing whose angles and lengths follow the equations. *Sequence*: numbered panels of one process.
*Comparison*: side by side, right against wrong or model against model. *Step*: a figure beside one step of
a derivation, with the term that changes highlighted in the equation (`\hl{…}`). *Cover*: the picture a unit
builds up to, on its front page.

**Colour key, kept within each unit.**

| Unit | Blue | Orange | Magenta | Ink |
|---|---|---|---|---|
| Simple pendulum | the motion and the exact model: θ, velocity, kinetic energy | the small-angle model: θ for sin θ, T₀, the twin | gravity: the weight, its components, potential energy | geometry, the string and its tension |
| Lorenz attractor | start A | start B | heat and temperature | equilibria, measurements and fits |
| Taylor polynomials | the polynomials Tₙ and the interval of convergence | Lagrange's bound | — | the function f |

Question figures use ink and grey only, so that colour never gives the answer away. The simulations keep
their own colours, chosen per trajectory; they are a known exception, because changing them would change
their stored fingerprints (ADR-033).

## Simple pendulum (done)

| Lesson | Section | Hard to picture | Figure | Type | Status |
|---|---|---|---|---|---|
| 1 Oscillatory motion | Restoring force and inertia | Why the bob overshoots the bottom instead of stopping there | `restoring-cycle`: the swing at 0, ¼, ½, ¾ of a period, with the pull and the velocity | Sequence (data) | done |
| 1 | Describing an oscillation | What amplitude, period and phase mean on a graph, and that each point of the curve is a position | `oscillation-anatomy`: θ(t) with the pendulum drawn above it at five instants, numbered notes | Diagram (data) | done |
| 1 | Describing an oscillation | The two usual misreadings: half a period read as T, peak to trough read as A | `reading-mistakes` | Comparison | done |
| 1 | Isochronism | That a small swing and a smaller one keep time | `isochronism`: 20° and 8° crossing zero together | Data | done |
| 2 Forces | The model | What a radian has to do with the arc s = Lθ | `arc-length` (θ = 1 rad) | Diagram | done |
| 2 | Two forces | The two components of the weight and why both angles are θ | `pendulum-forces` (rebuilt with the colour key) | Diagram | done |
| 2 | Along the string | That the tension changes along the swing | `tension-swing`: T at seven angles, against mg | Diagram (data) | done |
| 2 | Energy | K and U trading places while E stays put | `energy-exchange` over one period, from the simulation | Data | done |
| 3 Equation | Equation of motion | The torque route: where L sin θ comes from | `lever-arm` | Diagram | done |
| 3 | Equation of motion | Which terms the mass cancels, which terms the small angle drops | `\hl` on m, and on the dropped series terms | Step (highlight) | done |
| 3 | Solution and period | Why a full turn of ω₀t is one period | Steps 1–2 with `phasor` | Step | done |
| 4 How it behaves | Exact period | Each step of T = 4√(L/g)K(m): the speed at each angle, the quarter-period integral, the change of variable, the comparison with T₀ | Steps 1–4 with `speed-angle`, `quarter-integrand`, `elliptic-integrand` | Step (data) | done |
| 4 | How much the period grows | Why the real pendulum is slower: sin θ < θ | `restoring-force`: sin θ against θ, 0–180°, with notes | Data | done |
| 4 | Swing or spin | The whole set of motions, and what the twin lacks | `phase-portrait`: real against twin, the separatrix annotated | Comparison (data) | done |
| 5 Laboratory | What you are looking at | That one instant of the swing is one point of the phase plane | `phase-point` | Diagram (data) | done |
| 6 Synthesis | — | Nothing new: the summary and the key equations are reference | — | — | not needed |
| Unit page | — | What the unit leads to | Cover: the phase portrait | Cover (data) | done |
| 2 or 4 | History | A real pendulum clock | Photo of a Huygens pendulum clock | Photo | **not done**: its licence cannot be checked from this environment (Wikimedia Commons is not reachable). It needs a file with a verified free licence, its author and its source |

## Lorenz attractor (done)

| Lesson | Section | Hard to picture | Figure | Type | Status |
|---|---|---|---|---|---|
| 1 The model | A layer of fluid heated from below | What changes when the heating passes the critical value | `convection`: the layer conducting, and turning in rolls | Comparison | done |
| 1 | Three variables | What x, y and z each measure in the fluid | `lorenz-xyz`: the rolls and the bent temperature profile, numbered notes | Diagram | done |
| 1 | Two properties | The mirror symmetry (x, y, z) → (−x, −y, z) | `mirror-symmetry`: one visit to a wing and its mirror image, on the attractor, computed | Data | done |
| 1 | Two properties | Volumes shrink while nearby states separate: stretching and folding | `stretch-fold`: a ball of 240 starts at 0, 0.5, 2 and 3 s, computed | Sequence (data) | done |
| 1 | What chaos needs | Why a trajectory needs three dimensions: a side view crosses itself, the trajectory does not | `projection-crossing`: the two passes and their values of y, computed | Diagram (data) | done |
| 2 Equilibria | Where the system could rest | What O, C₊ and C₋ are in the fluid | `equilibria-rolls` | Comparison | done |
| 2 | Stability | What real and complex eigenvalues do near an equilibrium | `eigen-behaviors`: four linear systems in the plane | Sequence (data) | done |
| 2 | The origin | Which eigenvalue changes sign at ρ = 1 | `origin-eigenvalues`, from the Jacobian | Data | done |
| 2 | Wing centres and Hopf value | Each step of ρ_H: the roots moving, the crossing at iω, the condition a₁a₂ = a₀ | Steps 1–3 with `hopf-crossing` and `routh-hurwitz`; the `hopf` graph recoloured to ink | Step (data) | done |
| 2 | After the derivation | All of it at once: where the equilibria are and whether they attract | `equilibria-branches`, stability from the eigenvalues | Data | done |
| 2 | What stability promises | A far start wandering before a stable centre catches it | `transient` at ρ = 20, the preset's own run | Data | done |
| 3 The butterfly | From a growth rate to a horizon | The slope of ln|δ|, its ceiling, and the horizon as rise over slope | Steps 1–3 with `log-separation` (the laboratory's fit) and `log-horizon` | Step (data) | done |
| 3 | Twelve starts | The horizon against the digits | `prediction-horizon` | Data | done (existed) |
| 4 Laboratory | What you are looking at | Which start is which, where the equilibria sit | The simulation labels both starts and the three equilibria itself, and lesson 1 explains them | — | not needed |
| 5 Synthesis | — | Reference only; its long equations are now stacked so they fit a phone | — | — | not needed |
| Unit page | — | What the unit leads to | Cover: one trajectory from the side, with O, C₊ and C₋ | Cover (data) | done |

## Taylor polynomials (planned)

| Lesson | Section | Hard to picture | Figure | Type |
|---|---|---|---|---|
| 1 The idea | The tangent line | That zooming in makes a smooth curve look straight | `tangent-zoom` | Sequence (data) |
| 1 | Matching more derivatives | What matching one more derivative adds | `derivative-matching`; steps | Step (data) |
| 1 | Watching them grow | T₁, T₃, T₅… hugging sin x over wider ranges | `successive-polynomials` | Data |
| 2 The formula | Lagrange's remainder | A band that is guaranteed to hold the error | `lagrange-band` | Data |
| 2 | How good is x − x³/6? | The real error against its bound | `bound-vs-error` | Data |
| 2 | ln 1.5 to six decimals | How the bound shrinks with n until it passes 10⁻⁶ | `ln-bound-steps` | Data |
| 3 Convergence | From polynomials to a series | Inside the interval the error shrinks, outside it grows | `convergence-interval` | Data |
| 3 | The radius in the complex plane | Why arctan stops at x = ±1: the poles at ±i | `complex-disk` | Diagram (data) |
| 3 | When the bound is pessimistic | Bound against true error for ln(1 + x) near x = 1 | `pessimistic-bound` | Data |
| 3 | Smooth is not enough | e^(−1/x²) and its Taylor polynomial, zero everywhere | `flat-function` | Data |
| Unit page | — | — | Cover: sin x and its polynomials | Cover (data) |

## Rhythm

No more than three paragraphs in a row without a figure, a graph, a question, an example, a simulation or an
illustrated derivation step. A test enforces it (`learn-content.test.ts`, `proseRuns`), unit by unit as each
unit is redrawn. Display equations neither count nor break a run, and neither does the one-sentence line that
leads into one. Reference blocks (summary, key equations, common mistakes, assumptions, how we tested) and the
inside of worked examples and experiments are not counted.
