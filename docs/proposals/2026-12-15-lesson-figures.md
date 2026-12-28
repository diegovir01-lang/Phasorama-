# Lesson figures: audit and plan (phase 3)

Date: 2026-12-15 · Decision: ADR-033 · Status: all three units done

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
| Taylor polynomials | the polynomials Tₙ, their error, and where the series converges (interval and disc) | Lagrange's bound | a series that diverges | the function f and its derivatives |
| Linear systems in the plane | solutions: the followed trajectory and the others | eigen-directions, the straight-line solutions (dashed: a line of equilibria) | the borders of the trace–determinant map | the equilibrium, the field, vectors and measured quantities |
| Van der Pol oscillator | other solutions, from inside and outside the cycle (in `period-growth`: the small-μ estimate) | the limit cycle (in `period-growth`: the large-μ estimate) | the cubic w = x³/3 − x and the borders of the trace–determinant map | the equilibrium, the limit μ → ∞, measurements; a grey band where the friction feeds energy in |
| Predator and prey | the prey x(t), solid, and the orbits of the phase plane (dashed: with fishing) | the predators y(t), dashed | the nullclines, dashed, and the borders of the trace–determinant map | the equilibria, the averages, the theory's lines and measured periods |
| The logistic map | start A: its cobweb and its values | start B, 10^k above A | the map applied twice, f(f(x)) | the parabola, the fixed points (filled when they attract, hollow when they repel), the bifurcation diagram and the Lyapunov exponent; the diagonal y = x dashed |
| Equilibria and linearization | trajectories: the followed ball and the others | the saddle's separatrices: stable solid, unstable dashed | the nullclines, dashed | the landscape V(x), the equilibria (filled when they attract, half filled at a saddle, hollow at a fold), the linearization (dashed), the trace–determinant plane, the branches of equilibria against F, the energy, the shaded basin |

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

## Taylor polynomials (done)

| Lesson | Section | Hard to picture | Figure | Type | Status |
|---|---|---|---|---|---|
| 1 The idea | Why polynomials | Horner's nested form | Its equation, stacked so it fits a phone | — | not needed |
| 1 | The first step: the tangent line | That zooming in makes a smooth curve look straight | `tangent-zoom`: sin x and its tangent in three windows, each four times narrower, with the gap at the edge as a share of the window (27 %, 2.1 %, 0.13 %) | Sequence (data) | done |
| 1 | Matching more derivatives | What each matched derivative adds: the value, the slope, the bending | Step 1 with `derivative-matching` (T₀, T₁, T₂ of eˣ about 0) | Step (data) | done |
| 1 | Matching more derivatives | Why k! appears: differentiating (x − a)ʲ k times and setting x = a leaves only the diagonal | Step 2 with `factorial-diagonal`; step 3 highlights f⁽ᵏ⁾(a)/k! | Step (diagram) | done |
| 1 | sin x, one term at a time | That each new term adds more digits than the one before | `digits-per-term`: correct digits of Tₙ(0.5) for n = 1 to 9, with the gain of each term | Data | done |
| 1 | Watching the polynomials grow | T₁, T₃, T₅… hugging sin x over wider ranges | The simulation in that section already shows it; the planned `successive-polynomials` would repeat it | — | not needed |
| 2 The formula | The error: Lagrange's remainder | Where ξ comes from: the weight (x − t)ⁿ/n! keeps one sign, so the integral is f⁽ⁿ⁺¹⁾(ξ) times the weight's area | Step 1 highlights the term integration by parts brings out; step 2 with `remainder-xi` (eᵗ, n = 2, x = 1) | Step (data) | done |
| 2 | The error: Lagrange's remainder | A band guaranteed to hold the error | Step 3 with `lagrange-band`: the error of eˣ's T₂ inside ±M\|x\|³/3! | Step (data) | done |
| 2 | How good is x − x³/6? | The true error against its bound, read as T₃ and as T₄ | `bound-vs-error` | Data | done |
| 2 | ln 1.5 to six decimals | How the bound and the error fall with n until the bound passes the target | `ln-bound-steps`, with the first order that is enough (16) marked | Data | done |
| 3 Convergence | From polynomials to a series | The ratio test: terms that shrink inside the interval and grow outside it | `term-ratio`, \|x\| = 0.7, 0.95 and 1.1 | Data | done |
| 3 | From polynomials to a series | The two ends of the interval of ln(1 + x): one converges to ln 2, the other falls without end | `interval-ends` | Comparison (data) | done |
| 3 | The radius is a distance in the complex plane | Why arctan stops at \|x\| = 1: the poles at ±i | Step 2 with `complex-disk`, highlighting −x² in the geometric series | Step (diagram) | done |
| 3 | The radius is a distance in the complex plane | The radius as the distance to the nearest singularity, about a centre other than 0 | Step 3 with `nearest-singularity` (a = 0.5) | Step (diagram) | done |
| 3 | When the bound is too pessimistic | The bound against the true error for ln(1 + x) at x = −0.6: the series converges there, but the bound grows | `pessimistic-bound` | Data | done |
| 3 | Smooth is not enough | e^(−1/x²) and its Taylor polynomials, all the zero line, and why: near 0 it is flatter than any power | `flat-function`: two panels, the function and, on a logarithmic scale near 0, against x², x⁶ and x¹⁰ | Data | done |
| 4 Laboratory | What you are looking at | Which panel is which | The simulation labels its panels itself, and lessons 1–3 explain them | — | not needed |
| 5 Synthesis | — | Reference only; its long equations are now stacked so they fit a phone, and the rule for the radius is stated in one sentence | — | — | not needed |
| Unit page | — | What the unit leads to | Cover: sin x and its Taylor polynomials of orders 1 to 15 | Cover (data) | done |

## Linear systems in the plane (done)

Every curve is the exact solution e^(At)u₀ that the simulation is checked against (`linear-data.ts`), and a test
checks that each matrix and start a lesson prints next to a simulation is the one it loads
(`linear-lessons.test.ts`).

| Lesson | Section | Hard to picture | Figure | Type | Status |
|---|---|---|---|---|---|
| 1 The phase plane | One moving point instead of two curves | That x(t), y(t) and the point (x, y) are the same motion | `time-to-plane`: the damped spring against time and in the plane, with four numbered instants in both | Comparison (data) | done |
| 1 | The arrows that move the point | Au as an arrow at every point, and a trajectory tangent to them | `direction-field`, with Au = (2, −6) at (1, 2) | Data | done |
| 2 Eigenvectors | Looking for straight-line solutions | Motion along v at a rate set by λ: equal times, growing or shrinking steps | `straight-line`, λ > 0 and λ < 0 | Comparison (diagram) | done |
| 2 | A saddle, solved | Hyperbolas that come in along v₂ and leave along v₁ | Step 3 with `saddle-portrait` | Step (data) | done |
| 2 | A node, term by term | Why trajectories enter along the slow direction | `fast-slow`: x(t) as its slow and fast terms, and the trajectory bending onto v₁ | Comparison (data) | done |
| 3 Complex eigenvalues | The solution, without leaving the real numbers | The rotation part as an ellipse, scaled by e^(αt) | Step 3 with `rotation-envelope` | Step (data) | done |
| 3 | Spirals and centers | The sign of α | `spiral-center`: α < 0, = 0, > 0 with the same β | Comparison (data) | done |
| 3 | How much friction stops the swinging | How the motion changes with friction | The `damping` graph: x(t), its envelope and the critical case, with a slider for p | Graph | done |
| 4 The map | Two numbers decide the picture | All the kinds in one plane, and where the presets sit | `trace-det-map` | Diagram (data) | done |
| 4 | A drug in two compartments | Two eigenvalues as two phases of a decay | `two-phase`: B(t) on a log scale with both asymptotes | Data | done |
| 4 | The borders | The cases on the borders | `borders`: a line of equilibria, a degenerate node, a star | Comparison (data) | done |
| 5 Laboratory | What you are looking at | Which panel is which | The simulation labels its panels itself, and lessons 1–4 explain them | — | not needed |
| 6 Synthesis | Final assessment | A portrait to match to its matrix | `quiz-saddle`, in ink and grey | Question (data) | done |
| Unit page | — | What the unit leads to | Cover: the trace–determinant map with a small portrait in each region | Cover (data) | done |

## Predator and prey: the Lotka–Volterra model (done)

Every curve is a run of the simulation's own equations and integrator (`lv-data.ts`). Tests check the drawn
periods against the SciPy fixture to 10⁻⁶, that each drawn loop is closed and lies on one level of V, that the
drawn predators average α/β = 2 over their period, and that the trace–determinant map places the equilibrium
from the model's own Jacobian; `lv-lessons.test.ts` checks each start, fishing rate and capacity a lesson prints
next to a simulation is the one it loads.

| Lesson | Section | Hard to picture | Figure | Type | Status |
|---|---|---|---|---|---|
| 1 The model | The nullclines | Which way both populations move in each part of the plane | `four-regions`: both nullclines, an arrow per region and one orbit | Diagram (data) | done |
| 1 | Prey first, predators after | The predators' lag | `time-lag`: x(t) and y(t) from (10, 2), with the lag marked | Data | done |
| 2 Closed orbits | Derivation, step 3 | That the orbits are the level curves of V | Step 3 with `v-levels`: four orbits, each with its V | Step (data) | done |
| 2 | The period | How the period depends on the size of the orbit | `period-size`: measured periods against the largest number of prey, with 2π | Data | done |
| 3 Averages | Derivation, step 3 | An average that is not the middle of the swing | Step 3 with `mean-orbit`: y(t) over a period, its average and its midpoint | Step (data) | done |
| 3 | Fishing | Where the cycle moves with fishing | `fishing-shift`: the orbit through (10, 2) with and without fishing, and both equilibria | Comparison (data) | done |
| 4 Prey with limits | Derivation, step 2 | How the equilibrium changes kind as K grows | Step 2 with `limited-map`: the equilibrium moving along Δ = 1 + τ | Diagram (data) | done |
| 4 | Spiraling in | The cycles dying out | `limited-spiral`: K = 10 from (10, 2), with the new nullclines | Data | done |
| 5 Laboratory | What you are looking at | Which panel is which | The simulation labels its panels itself, and lessons 1–4 explain them | — | not needed |
| 6 Synthesis | Final assessment | Which portrait is which model | `quiz-portraits`, in ink and grey | Question (data) | done |
| Unit page | — | What the unit is about | Cover: the example's closed orbits around the equilibrium, with the nullclines | Cover (data) | done |

## Driven oscillator and resonance (done)

Every curve comes from the simulation's own model (`resonance-data.ts`): its exact solution, the steady swing
plus the transient, and the steady response A(ω), φ(ω) the lessons derive. Colors: blue, the spring's motion and
how far it swings; grey, the drive; ink (dashed), the theory; orange (dotted), the transient; magenta, power and
envelopes; ω₀ dotted. Tests check that the drawn motion is the steady swing plus the transient, that each relative
curve reaches Q at ω₀, that the beats' envelope gives the lesson's numbers and that the undamped maxima touch
t/4; `resonance-lessons.test.ts` checks each ω₀, γ, F, ω and start a lesson prints next to a simulation.

| Lesson | Section | Hard to picture | Figure | Type | Status |
|---|---|---|---|---|---|
| 1 A spring pushed in rhythm | A transient and a steady swing | That the motion is a sum of two parts, one of which dies | `drive-sum`: x(t) from rest, its steady swing and its transient | Data | done |
| 2 How far and how late | Derivation, step 2 | Amplitude and lag as the size and angle of one complex number | Step 2 with `complex-amplitude`: D in the complex plane, with ω above ω₀ in grey | Step (diagram) | done |
| 2 | Three regimes | Which force wins below, at and above ω₀ | `three-regimes`: A(ω) above, φ(ω) below, with the three regimes named | Data | done |
| 3 The resonance peak | The quality factor | How damping sets the height and width of the peak | `q-family`: relative amplitude for Q = 1, 2, 5 and 10, each with its own dash | Data | done |
| 3 | Power and width | That the half-power width is γ | `half-power`: the average power, half its peak and the band between | Data | done |
| 4 Beats and growth | Derivation "Beats", step 2 | The envelope and the beat period | Step 2 with `beats-envelope`: the beats preset with its envelope and steady swing | Step (data) | done |
| 4 | Derivation "No damping", step 2 | Growth in a straight line, and how damping caps it | Step 2 with `linear-growth`: x(t) without damping between ±t/4, and the swing's size with γ = 0.2 | Step (data) | done |
| 5 Laboratory | What you are looking at | Which panel is which | The simulation labels its panels itself, and lessons 1–4 explain them | — | not needed |
| 6 Synthesis | Final assessment | Which swing is driven above ω₀ | `quiz-lags`: one spring below, at and above ω₀, with the force | Question (data) | done |
| Unit page | — | What the unit is about | Cover: one spring's resonance curves for five dampings, with the lag | Cover (data) | done |

## Matrices as transformations (done)

Every figure is drawn from the matrices of its lesson (`maps-data.ts`), worked from their entries. Colors, as in the
simulation: blue, the image of e₁; orange, the image of e₂; magenta, the image of the unit circle; ink, the followed
vector and the image of the unit square; grey, the moving grid and, dashed, the eigen-directions. Every arrow is also
named at its tip. Tests check each figure's numbers against the lesson; `maps-lessons.test.ts` checks each matrix
and vector a lesson prints next to a simulation is the one it loads.

| Lesson | Section | Hard to picture | Figure | Type | Status |
|---|---|---|---|---|---|
| 1 Where the basis vectors go | Two vectors decide everything | That Av is built from the columns, with v's own recipe | `maps-columns`: the moving grid, the columns, and Av = 2Ae₁ + Ae₂ | Diagram (data) | done |
| 2 The determinant measures area | The unit square becomes a parallelogram | Where ad − bc comes from | `maps-area`: the parallelogram inside its rectangle, and the six pieces around it | Diagram (data) | done |
| 2 | A negative determinant is a mirror | What reversing the orientation looks like | `maps-orientation`: a flag under a turn and under the mirror in y = x | Comparison | done |
| 2 | Circles become ellipses | The semi-axes, and the area π\|det A\| | `maps-ellipse`: the circle and its image under (2, 1; 1, 2), semi-axes 3 and 1 | Diagram (data) | done |
| 3 Directions that stay on their line | Most vectors turn, some do not | Which vectors keep their line | `maps-eigen`: four vectors and their images, two on the eigen-directions | Diagram (data) | done |
| 4 Composing maps and undoing them | One map after another | That the order changes the map | `maps-composition`: the unit square under RS and under SR | Comparison | done |
| 5 Laboratory | What you are looking at | Which mark is which | The simulation labels its arrows itself, and lessons 1–4 explain them | — | not needed |
| 6 Synthesis | Final assessment | Reading a matrix off a picture | `quiz-maps`: the unit square's image on a grid, the arrows unlabeled by coordinates | Question (data) | done |
| Unit page | — | What the unit is about | Cover: one matrix moving the grid, the circle and the square, with its eigen-directions | Cover (data) | done |

## Riemann sums and numerical integration (done)

Every figure is drawn from the unit's own functions and rules (`riemann-data.ts`, which calls the simulation's
`ruleSum`). Colors, as in the simulation: blue, strips and areas that add; orange, what lies below the axis and
subtracts; magenta, the chord, the trapezoid rule's top; ink, curves, the points where a rule reads f and the
tangent. The log-log figure draws its three rules in ink, told apart by dash and marker and named at their ends.
Tests check each figure's numbers against the lesson; `riemann-lessons.test.ts` checks that each simulation's
description names the function, rule and n it loads.

| Lesson | Section | Hard to picture | Figure | Type | Status |
|---|---|---|---|---|---|
| 1 The area as a limit of sums | Strips under a curve | Why the left sum falls short and the right one overshoots | `riemann-leftright`: the left and right sums of x² with four strips, side by side | Comparison (data) | done |
| 1 | Area below the axis | That the integral counts it as negative | `riemann-signed`: x³ − 3x on [0, 2], −9/4 in orange and +1/4 in blue | Diagram (data) | done |
| 2 Midpoints and trapezoids | The error on one strip | Why the midpoint rectangle beats the chord | `riemann-midpoint`: one strip with its rectangle, the tangent at the middle and the chord | Diagram (data) | done |
| 3 How fast the error falls | Straight lines on log-log scales | That the order is a slope | `riemann-loglog`: the errors of the left sum, the midpoint rule and Simpson's rule for the force, slopes −1, −2, −4 | Data | done |
| 4 Simpson's rule | — | The parabola on each strip | The simulation draws them (`simpson` and `cubic` presets) | — | not needed |
| 5 Laboratory | What you are looking at | Which plot is which | The simulation labels its plots itself, and lessons 1–4 explain them | — | not needed |
| Unit page | — | What the unit is about | Cover: x³ − 3x with sixteen midpoint strips, blue above the axis and orange below | Cover (data) | done |

## The SIR model of an epidemic (done)

Every curve is a run of the simulation's own equations and integrator (`sir-data.ts`), measured the way the
laboratory measures it. Colors: blue, the infectious share and the paths in the (s, i) plane; orange, what is
computed from the susceptible share alone; magenta, the threshold s = 1/R₀; ink, peaks, end points, the theory's
lines and the triangle's edge; grey, the field. Tests check the field's signs on both sides of the threshold, that
H is constant along every drawn run, that the final-size crossing is the measured end, and that each figure's text
matches its numbers; `sir-lessons.test.ts` checks each β, γ, s₀, i₀ and start a lesson prints next to a
simulation is the one it loads.

| Lesson | Section | Hard to picture | Figure | Type | Status |
|---|---|---|---|---|---|
| 1 Three compartments | Four assumptions | Who moves where, and what drives each flow | `sir-compartments`: S, I and R with the flows βsi and γi | Diagram | done |
| 1 | The triangle of possible states | Which way an epidemic moves on each side of s = γ/β | `sir-plane`: the field in the triangle, the threshold and the outbreak's path | Data | done |
| 2 R₀ and the threshold | The start of an outbreak | That the start is exponential, and when it stops being so | `early-growth`: i(t) on a log scale beside i₀ exp(λt) | Data | done |
| 3 The peak and the final size | Derivation, step 3 | That the paths are the level curves of H, all peaking on one line | Step 3 with `h-levels`: six paths, their peaks and ends | Step (data) | done |
| 3 | The final size | Where the final-size equation has its root | `final-size-root`: both sides against s∞, crossing below 1/R₀ | Data | done |
| 4 Vaccination and fewer contacts | Below the threshold | What vaccinating 40 % and 65 % does to the curve | `vaccination-curves`: i(t) with 0 %, 40 % and 65 % vaccinated | Comparison (data) | done |
| 4 | Fewer contacts | Flattening the curve | `fewer-contacts`: i(t) with β = 0.5 and 0.3, peaks marked | Comparison (data) | done |
| 5 Laboratory | What you are looking at | Which panel is which | The simulation labels its panels itself, and lessons 1–4 explain them | — | not needed |
| 6 Synthesis | Final assessment | Which outbreak has the largest R₀ | `quiz-epidemics`: three outbreaks in ink and grey | Question (data) | done |
| Unit page | — | What the unit is about | Cover: outbreaks from six starts, each peaking on the line s = 1/R₀ | Cover (data) | done |

## Van der Pol oscillator (done)

Every curve is a run of the simulation's own equations and integrator (`vdp-data.ts`), measured the way the
laboratory measures it; a test checks the drawn cycles and the period curve against the SciPy fixture to 10⁻⁶,
and another that each μ and start a lesson prints next to a simulation is the one it loads (`vdp-lessons.test.ts`).

| Lesson | Section | Hard to picture | Figure | Type | Status |
|---|---|---|---|---|---|
| 1 A self-sustained oscillation | Where the energy comes in and goes out | That the sign of the friction depends on where the oscillator is | `energy-bands`: the band \|x\| < 1 and the μ = 0.25 cycle crossing it | Diagram (data) | done |
| 1 | The swing that neither gains nor loses | One orbit attracting from both sides | `cycle-attracts`: μ = 1, one start inside and one outside | Data | done |
| 2 The limit cycle | The origin pushes out | How the origin changes kind as μ grows | `origin-path`: the origin moving along Δ = 1 on the trace–determinant map | Diagram (data) | done |
| 2 | Averaging: why the amplitude is 2 | Gains and losses per turn, and where they balance | Step 3 with `energy-per-turn` | Step (data) | done |
| 3 Relaxation oscillations | Strong friction | How the shape changes between small and large μ | `two-shapes`: x(t) at μ = 0.25 and μ = 5 | Comparison (data) | done |
| 3 | A better plane | Slow branches and fast jumps | `lienard-plane`: the μ = 5 cycle, the cubic, its knees and landings, and the limit μ → ∞ | Diagram (data) | done |
| 3 | How good is the estimate? | Two estimates of the period and where each holds | `period-growth`: measured periods for μ from 0 to 5 with both estimates | Data | done |
| 4 Laboratory | What you are looking at | Which panel is which | The simulation labels its panels itself, and lessons 1–3 explain them | — | not needed |
| 5 Synthesis | Final assessment | A family of closed orbits against an isolated one | `quiz-cycle`, in ink and grey | Question (data) | done |
| Unit page | — | What the unit is about | Cover: the μ = 1.5 portrait, starts inside and outside ending on the cycle | Cover (data) | done |

## Rhythm

## The logistic map (done)

Every figure is drawn from the unit's own map (`logistic-data.ts`, which calls the simulation's `step`, `orbit`,
`settle` and `twinStart`). Colors, as in the simulation: blue, start A, its cobweb and its values; orange, start
B; magenta, f(f(x)); ink, the parabola, the fixed points, the diagram and the exponent; the diagonal dashed. The
bifurcation diagram is drawn as merged vertical runs, one per column of r, so it stays a few kilobytes. Tests check
each figure's numbers against the lesson; `logistic-lessons.test.ts` checks that each simulation's description
names the r, x₀ and separation it loads, and the behaviour it describes in words.

| Lesson | Section | Hard to picture | Figure | Type | Status |
|---|---|---|---|---|---|
| 1 One generation at a time | The cobweb | How a curve and a diagonal iterate a map | `logistic-cobweb`: the cobweb of r = 2.8 from x₀ = 0.2 winding in to 1 − 1/r | Diagram (data) | done |
| 2 Fixed points and their stability | The sign of the multiplier | One side against alternate sides | `logistic-sides`: a staircase at r = 1.8 beside a spiral at r = 2.8 | Comparison (data) | done |
| 3 Period doubling | The cycle as a fixed point of f(f(x)) | Why the cycle attracts while the fixed point repels | `logistic-second`: f and f(f(x)) at r = 3.2, the cycle filled, 0 and x* hollow | Diagram (data) | done |
| 3 | The bifurcation diagram | The whole cascade and the chaos past it | `logistic-bifurcation`: r from 2.5 to 4 with r₁, r₂, r∞ and 1 + √8 marked | Data | done |
| 4 Chaos and the Lyapunov exponent | Past the cascade | Two starts that agree and then do not | `logistic-twins`: two orbits of r = 3.7 10⁻⁹ apart, 80 generations | Data | done |
| 4 | Windows of order | Where the exponent is negative | `logistic-lyapunov`: λ against r, with the period-3 window marked | Data | done |
| 5 Laboratory | What you are looking at | Which mark is which | The lesson describes the three panels and the readout; lessons 1–4 explain them | — | not needed |
| Unit page | — | What the unit is about | Cover: the bifurcation diagram from 2.8 to 4 in blue | Cover (data) | done |

## Equilibria and linearization (done)

Every figure is drawn from the unit's own model (`well-data.ts`, which calls the simulation's `vectorField`,
`equilibria`, `energy` and `potential`, and takes the separatrices from its scene). Colors, as in the simulation:
blue, trajectories; orange, the saddle's separatrices, stable solid and unstable dashed; magenta, the nullclines;
ink, the landscape, the equilibria, the linearization (dashed) and everything read off a plane of parameters. The
basins are drawn as merged horizontal runs, one per row of starts, with each border bisected. Tests check each
figure's numbers against the lesson; `equilibria-lessons.test.ts` checks that each simulation's description names
the γ, F and starts it loads, and where its balls end.

| Lesson | Section | Hard to picture | Figure | Type | Status |
|---|---|---|---|---|---|
| 1 Where motion stops | Equilibria | Why the equilibria are the flat points, and how a push moves them | `well-landscape`: V(x) with F = 0 and F = 0.3, the flat points marked | Comparison (data) | done |
| 1 | Nullclines | Where the arrows turn vertical or horizontal | `well-nullclines`: both nullclines, the three crossings and the trajectory from (−1.7, 1) | Diagram (data) | done |
| 2 The Jacobian | Zooming in on an equilibrium | That close to an equilibrium the system is its linearization | `well-zoom`: three starts nearer and nearer the right valley, the double well against its linearization | Sequence (data) | done |
| 2 | What the trace and the determinant say | Where the hump and the valleys sit, and how friction moves the valleys | `well-trace-det`: the plane with the hump at Δ = −1 and the valleys at Δ = 2 for γ = 0.3, 2√2 and 3 | Diagram (data) | done |
| 3 When linearization tells the truth | A center decides nothing | Two systems with one linearization and opposite fates | `well-borderline`: ṙ = −r³ spiralling in and ṙ = r³ spiralling out, with the linear circle | Comparison (exact) | done |
| 3 | A zero eigenvalue: the saddle-node | How two equilibria meet and vanish | `well-fold`: x* against F, valleys solid, hump dashed, the folds at ±2/(3√3) | Diagram (data) | done |
| 4 Separatrices and basins | Trapped by energy | When the ball can no longer change valleys | `well-energy`: E(t) of the followed ball against the hump's level | Data | done |
| 4 | Winding basins | Where every start ends | `well-basins`: the basins for γ = 0.3 and 0.15, with the stable separatrices | Comparison (data) | done |
| 5 Laboratory | What you are looking at | Which mark is which | The lesson describes the plane, the landscape and the readout; lessons 1–4 explain them | — | not needed |
| Unit page | — | What the unit is about | Cover: the separatrices with trajectories settling in both valleys | Cover (data) | done |

## Orbits and Kepler's laws (done)

Every figure is drawn from the unit's own model (`orbit-data.ts`, which calls the simulation's `orbitOf`, `conic`,
`kepler`, `circularSpeed` and `effectivePotential`; Newton's cannon is integrated there with RK4 on the same law).
Colors, as in the simulation: blue, the paths of planets and the areas they sweep; orange, the star; magenta, the
star's pull; ink, velocities, the geometry of the ellipse and the effective potential; dashed, open orbits and
energies. Tests check each figure's numbers against the lesson; `orbits-lessons.test.ts` checks that each
simulation's description names the star's mass, the start and its velocity, and the orbits its lessons describe.

| Lesson | Section | Hard to picture | Figure | Type | Status |
|---|---|---|---|---|---|
| 1 Falling around the Sun | Falling around the star | That an orbit is a fall that keeps missing | `orbit-cannon`: Newton's cannon, three balls landing, the circle and a wider ellipse | Diagram (data) | done |
| 1 | Astronomical units and years | How speed and path length change with distance | `orbit-planets`: Venus, the Earth and Mars to scale with their speeds | Diagram (data) | done |
| 2 The first law | Faster or slower than a circle | Where the start sits on the orbit | `orbit-family`: one start at 0.7 to 1.2 times circular, and the parabola at √2 | Diagram (data) | done |
| 2 | The ellipse | What a, b, c, p, q and Q measure | `orbit-ellipse`: the preset's ellipse with both foci and every length | Annotated (data) | done |
| 3 The second law | Why the areas are equal | The thin triangle swept in dt | `orbit-sweep`: r, v dt and dA (a derivation step) | Diagram | done |
| 4 Energy, the third law and escape | The third law | That real planets obey it | `orbit-third-law`: the six planets Kepler knew on log–log axes with T = a^(3/2) | Data (measured) | done |
| 4 | The effective potential | Turning points and the four kinds of orbit | `orbit-potential`: U(r) for the preset's L with four energies | Diagram (data) | done |
| 5 Laboratory | What you are looking at | Which mark is which | The lesson describes the plane, the potential and the readout; lessons 1–4 explain them | — | not needed |
| Unit page | — | What the unit is about | Cover: a comet's ellipse through the inner planets, twelve wedges of equal time | Cover (data) | done |

## Coupled oscillators and normal modes (done)

Every figure is drawn from the unit's own model (`coupled-data.ts`, which calls the simulation's `exact`, `steady`,
`modes`, `envelopeOf` and `envelopeAt`). Colors, as in the simulation: blue, mass 1; orange, mass 2; magenta, the
coupling spring and its pull; ink, the theory (envelopes, the modes and their energies); gray, the drive and guides;
dotted lines at the modes' frequencies. Tests check each figure's numbers against the lesson;
`coupled-lessons.test.ts` checks that each simulation's description names its springs, its damping and drive and
where each mass starts, and the motions its lessons describe.

| Lesson | Section | Hard to picture | Figure | Type | Status |
|---|---|---|---|---|---|
| 1 Two masses, three springs | One spring, then three | What x₁, x₂, k and k_c are | `coupled-setup`: the walls, three springs and two blocks, with x₁ and x₂ from rest | Diagram | done |
| 1 | What you are looking at | The whole exchange at once | `coupled-exchange`: x₁ and x₂ for 32 s inside their envelopes | Data (exact) | done |
| 2 Normal modes | Looking for motions with one frequency | What the two shapes look like | `coupled-mode-shapes`: in step and in opposition, with the still midpoint (a derivation step) | Diagram | done |
| 2 | The modes in the plane (x₁, x₂) | Modes as straight-line motions | `coupled-mode-plane`: the two diagonals with the path of each mode | Diagram (data) | done |
| 3 Every motion is a sum of modes | The exchange is a beat | How two parts make the exchange | `coupled-beats`: q₁ and q₂, and their sum inside ±cos(Δω t/2) | Data (exact) | done |
| 3 | Each mode keeps its energy | That the masses trade while the modes do not | `coupled-mode-energy`: E₁, E₂ and the two flat mode energies | Data (exact) | done |
| 4 Two resonances and a still mass | Damping and a push on mass 1 | Two peaks and a dip | `coupled-response`: A₁(ω) and A₂(ω) with ω₁, ω₂ and √(ω₀² + κ) | Data (exact) | done |
| 4 | The frequency at which mass 1 stands still | Why mass 1 does not move | `coupled-absorber`: the drive and the coupling pull cancelling, and the two swings | Comparison (data) | done |
| 5 Laboratory | What you are looking at | Which mark is which | The lesson describes the masses, the time plot, the plane and the readout; lessons 1–4 explain them | — | not needed |
| Unit page | — | What the unit is about | Cover: the two masses above the exchange of their swings | Cover (data) | done |

## Waves on a string (done)

Every figure is drawn from the unit's own model (`string-data.ts`, which calls the simulation's `exact`, `halves`,
`coefficient`, `sceneFor` and the laboratory's own stepper). Colors, as in the simulation: blue, the string and its
harmonics' bars; orange dashed, the half moving right; magenta dotted, the half moving left; ink, forces and the theory
(sums of harmonics, the exponential); gray, the start and guides. Tests check each figure's numbers against the lesson;
`string-lessons.test.ts` checks that each simulation's description names its tension, mass, damping, start shape and
height, and the bars and points its lessons say stay still.

| Lesson | Section | Hard to picture | Figure | Type | Status |
|---|---|---|---|---|---|
| 1 A shape that travels | What you are looking at | How one bump becomes two and comes back inverted | `string-pulse`: the bump at t = 0, 0.25, 0.45, 0.75 and 1 s | Sequence (exact) | done |
| 2 The wave equation | Newton's law for a piece of string | Why curvature makes a force | `string-element`: a piece from x to x + Δx with the two pulls T and their sum | Diagram | done |
| 2 | The two halves on the string | What the two halves of d'Alembert's solution look like | `string-halves`: the off-center bump's halves at 0.05 s and their sum | Data (exact) | done |
| 2 | Fixed ends and mirror images | Why a reflection is inverted | `string-images`: the start continued beyond both ends, the copies cancelling at the ends | Diagram (exact) | done |
| 3 Standing waves and harmonics | Nodes and antinodes | What the harmonics look like | `string-modes`: harmonics 1 to 4 at both extremes, with their nodes | Diagram | done |
| 4 Every shape is a sum of harmonics | A plucked string | How harmonics add up to a triangle | `string-pluck-sum`: the pluck at 0.2 m against 1, 3 and 10 harmonics | Comparison (exact) | done |
| 4 | What you are looking at | Which harmonics a pluck holds | `string-spectrum`: the energy shares of the middle pluck and of the pluck at 0.2 m | Data (exact) | done |
| 4 | Damping | That the energy falls as one exponential | `string-fade`: the damped run's energy every 0.5 s against e^(−γt) | Data (run) | done |
| 5 Laboratory | What you are looking at | Which mark is which | The lesson describes the string, the halves, the bars and the readout; lessons 1–4 explain them | — | not needed |
| Unit page | — | What the unit is about | Cover: a plucked string's two halves running apart, above its harmonics | Cover (data) | done |

## Projectile motion with air resistance (done)

Every figure is drawn from the unit's own model (`projectile-data.ts`, which calls the simulation's `fly`, `exact`,
`rangeAt` and `bestAngle`, the laboratory's own RK4 flight). Colors, as in the simulation: blue, the ball and its path
with the air of the moment; orange, the velocity's part across; magenta, its part up and down; ink, the velocity and the
theory's guides (the top, the asymptote, the best angles); gray dashed, the flight without air. Flights are drawn at the
same scale across and up, so angles look as they are. Tests check each figure's numbers against the lesson;
`projectile-lessons.test.ts` checks that each simulation's description names its launch, gravity and air, and the
landings, tops and best angles its lessons state.

| Lesson | Section | Hard to picture | Figure | Type | Status |
|---|---|---|---|---|---|
| 1 Two motions at once | What you are looking at | That a thrown ball falls as a dropped one | `projectile-strobe`: a dropped and a thrown ball every 0.2 s, level at every moment, the thrown one's ticks 2 m apart | Sequence (exact) | done |
| 1 | One part constant, one part changing | How the velocity's parts change along the path | `projectile-velocity`: the kick at nine moments with the velocity, its part across and its part up | Data (exact) | done |
| 2 The parabola, range and angle | The parabola | Where the top, H, R and T are | `projectile-parabola`: the path with its top halfway, H, T and R | Diagram (exact) | done |
| 2 | Which angle throws farthest | Complementary angles | `projectile-angles`: five angles at 20 m/s, 30° and 60° (and 15° and 75°) landing together | Comparison (exact) | done |
| 3 Drag proportional to speed | The exact path | How linear drag bends the path | `projectile-linear`: the parabola and the drag path with its top past the middle and its asymptote x∞ | Comparison (exact) | done |
| 4 Drag that grows as v² | No formula, so steps | What a coarse step does | `projectile-steps`: the light ball with steps of 0.5 s, 0.25 s and 0.001 s | Comparison (run) | done |
| 4 | The best angle moves down | How drag lowers the best angle | `projectile-ranges`: the range against the angle without air and for vₜ = 30, 20 and 10 m/s, with the best angles | Data (run) | done |
| 5 Laboratory | What you are looking at | Which mark is which | The lesson describes the flight, the dots, the arrows, the range panel and the readout; lessons 1–4 explain them | — | not needed |
| Unit page | — | What the unit is about | Cover: the fast ball's flight beside its parabola without air, with its velocity, above its range for every angle | Cover (data) | done |

## Uniformly accelerated motion (done)

Every figure is drawn from the unit's own model (`motion-data.ts`, which calls the simulation's `pieces`, `exact` and
`sceneFor`, the formulas the laboratory evaluates at every frame). Colors, as in the simulation: blue, mover A, the body
each figure follows; orange, mover B, a second body on the same road; ink, the tangents and the theory's guides (the
top of a throw, the widest gap, the meeting); gray, the rectangle v₀t and the part of a stop before the brakes act.
Tests check each figure's numbers against the lesson; `uniform-acceleration-lessons.test.ts` checks that each
simulation's description names A's start, velocity and acceleration, its reaction time and rule at rest, B and the
duration, and the gaps, stops, turns, meetings and falls its lessons state.

| Lesson | Section | Hard to picture | Figure | Type | Status |
|---|---|---|---|---|---|
| 1 A velocity that changes steadily | What you are looking at | Why the steps grow | `accel-strobe`: the car from rest every second on the road, the gaps 1, 3, 5, 7, 9 m | Sequence (exact) | done |
| 1 | Slowing down, stopping and turning back | Turning back against staying at rest | `accel-velocity`: four velocities against time, each labelled with its formula, the ramp's turn and the car's stop marked | Comparison (exact) | done |
| 2 The position, the area under v | The distance is the area under v(t) | The two pieces of the area | `accel-area`: the rectangle v₀t and the triangle ½at² under the velocity | Diagram (exact) | done |
| 2 | The slope of x(t) is the velocity | The tangent's slope | `accel-tangent`: x = t² with its tangents at 2, 5 and 8 s and their slopes | Data (exact) | done |
| 3 Braking, turning back and catching up | Reaction time | Which part of a stop grows faster | `accel-stopping`: stopping distances from 10 to 30 m/s split into reaction and braking | Data (exact) | done |
| 3 | Catching up | The widest gap and the meeting | `accel-chase`: car and truck against time, the gap at equal speeds with a parallel tangent, the meeting | Comparison (exact) | done |
| 4 Free fall | The way down mirrors the way up | The symmetry, and a ≠ 0 at the top | `accel-throw`: the height with mirrored pairs and the top, and the velocity crossing zero with the same slope | Data (exact) | done |
| 5 Laboratory | What you are looking at | Which mark is which | The lesson describes the panels, the road, the dots, the tangent, the area and the readout; lessons 1–4 explain them | — | not needed |
| Unit page | — | What the unit is about | Cover: the chase, positions above with the dots and the parallel tangent, velocities below with the area | Cover (data) | done |

No more than three paragraphs in a row without a figure, a graph, a question, an example, a simulation or an
illustrated derivation step. A test enforces it in every unit (`learn-content.test.ts`, `proseRuns`). Display equations neither count nor break a run, and neither does the one-sentence line that
leads into one. Reference blocks (summary, key equations, common mistakes, assumptions, how we tested) and the
inside of worked examples and experiments are not counted.

## Newton's laws (done)

Every figure is drawn from the unit's own model (`newton-data.ts`, which calls the simulation's `pieces`, `exact`,
`forces` and `stretch`, the formulas the laboratory evaluates at every frame). Colors, as in the simulation: blue, the
net force and what it does (the acceleration, the velocity); orange, the push; magenta, the friction; ink, the weight,
the normal force and the run with no force along the floor; gray, the parts of the weight and the guides. Tests check
each figure's numbers against the lesson; `newtons-laws-lessons.test.ts` checks that each simulation's description
names the block's mass, start velocity, floor or slope, friction, push and duration, and the velocities, stops and
turns its lessons state.

| Lesson | Section | Hard to picture | Figure | Type | Status |
|---|---|---|---|---|---|
| 1 The first law | What you are looking at | That no force keeps a velocity | `newton-inertia`: the 2 kg block's velocity with no force, pushed for 1 s, and with friction | Comparison (exact) | done |
| 2 The second law | Pushing on ice | One force, three masses | `newton-mass`: a = ΣF/m for 1, 2 and 4 kg, the dots at 10 N | Graph (exact) | done |
| 3 The third law | The weight and the normal force | Which forces pair up | `newton-pairs`: the two pairs of a block on a floor, exploded, solid on the block and dashed on their partners | Diagram (exact) | done |
| 3 | On a slope | How the weight splits | `newton-slope`: a block at rest on a 20° slope, mg split into mg sin θ and mg cos θ, balanced by N and f | Diagram (exact) | done |
| 4 Friction | Kinetic friction: sliding | Static against kinetic | `newton-friction`: the friction against the push, up to μₛN, then μₖN | Graph (exact) | done |
| 5 Laboratory | What you are looking at | Which mark is which | The lesson describes the arrows, the bars, the velocity panel and the readout; lessons 1–4 explain them | — | not needed |
| Unit page | — | What the unit is about | Cover: a pushed block with its forces beside the velocity of a block pushed for 2 s and left to friction | Cover (data) | done |

## Mechanical work (done)

Every figure is drawn from the unit's own model (`work-data.ts`, which calls the simulation's `pieces`, `exact`,
`works`, `forces` and `springForce`, the formulas the laboratory evaluates at every frame). Colors, as in the
simulation: blue, the net work and the kinetic energy; orange, the rope's pull and its work; magenta, the friction and
its work; ink, the weight, the normal force and the spring, and their works; gray, the guides. Tests check each
figure's numbers against the lesson; `work-lessons.test.ts` checks that each simulation's description names the block's
mass, start, start velocity, floor or slope, friction, rope, spring and duration, and the works, stops and returns its
lessons state.

| Lesson | Section | Hard to picture | Figure | Type | Status |
|---|---|---|---|---|---|
| 1 The work of a constant force | A rope at an angle | How the angle sets the sign | `work-angle`: the work of 10 N over 5 m against the angle, from 50 J through zero at 90° to −50 J | Graph (exact) | done |
| 2 The work of several forces | The work of gravity | Gravity's work comes back, friction's does not | `work-round-trip`: the works of gravity and friction over the round trip up the 30° slope | Graph (exact) | done |
| 3 The work–energy theorem | Braking distance | Twice the speed, four times the distance | `work-braking`: the braking distance against the speed for μₖ = 0.4 and 0.8, the dots at 4 and 8 m/s | Graph (exact) | done |
| 4 Variable forces and power | Work as an area | The area under a force that varies | `work-area`: the spring's force against position, the triangle under it and five midpoint strips | Graph (exact) | done |
| 5 Laboratory | What you are looking at | Which mark is which | The lesson describes the arrows, the F(x) panel, the bars and the readout; lessons 1–4 explain them | — | not needed |
| Unit page | — | What the unit is about | Cover: a block dragged by a rope at 30° with its forces, beside the bars of the rope's and the friction's works, their sum and ΔK | Cover (data) | done |

## Kinetic and potential energy (done)

Every figure is drawn from the unit's own model (`energy-data.ts`, which calls the simulation's `profile`, `heightAt`,
`potential`, `energies`, `region` and `equilibria`, the functions the laboratory evaluates at every frame). Colors, as in
the simulation: blue, the car and its kinetic energy; orange, gravity and its potential energy U_g; magenta, the spring
and its U_e; ink, the mechanical energy E; gray, the track and the guides. Tests check each figure's numbers against the
lesson; `energy-lessons.test.ts` checks that each simulation's description names the car's mass, start, start velocity,
track and height, spring, zero of U_g and duration, and the speeds, turns and rests its lessons state.

| Lesson | Section | Hard to picture | Figure | Type | Status |
|---|---|---|---|---|---|
| 1 Kinetic energy | Twice the speed | Why the speed counts twice | `energy-square`: K against v for the 2 kg car, 16 J at 4 m/s and 64 J at 8 m/s | Graph (exact) | done |
| 2 Gravitational potential energy | The work of gravity | Why the path does not matter | `energy-steps`: the slide from 5 m cut into five straight pieces, their drops adding up to 5 m | Diagram (exact) | done |
| 2 | Where U_g is zero | Moving the zero moves E, not the motion | `energy-zero`: U_g along the valley for h_ref = 0 and 5 m, 49.05 J apart, with the same turning points | Graph (exact) | done |
| 3 Elastic potential energy | The launch | How U_e turns into K | `energy-spring`: ½kx² for 1000 N/m from 0.2 m, the line E = 20 J and K = E − U_e | Graph (exact) | done |
| 4 Energy diagrams | Turning points | Where a car can go | `energy-diagram`: the coaster's U(x) with E = 50 J below the 58.86 J hilltop and E = 72 J above it, the turning points and the stable and unstable rests | Graph (exact) | done |
| 5 Laboratory | What you are looking at | Which mark is which | The lesson describes the track, the energy diagram, the bars and the readout; lessons 1–4 explain them | — | not needed |
| Unit page | — | What the unit is about | Cover: the car on the coaster above its energy diagram, the gap from U up to E its kinetic energy | Cover (data) | done |

## Conservation of energy (done)

Every figure is drawn from the unit's own model (`conservation-data.ts`, which calls the simulation's `follow`,
`profile` and `heightAt`, the functions the laboratory evaluates at every frame). Colors, as in the simulation: blue,
the car and its kinetic energy K; orange, gravity, U_g and the height; magenta, friction and the thermal energy Q; ink,
the track's forces and the total energy; gray, the track and the guides. Tests check each figure's numbers against the
lesson; `conservation-lessons.test.ts` checks that each simulation's description names the car's mass, start, start
velocity, track and height, friction and its stretch, spring and duration, and the heat, stops, turns and crossings its
lessons state.

| Lesson | Section | Hard to picture | Figure | Type | Status |
|---|---|---|---|---|---|
| 1 Where the energy goes | Energy is not lost | K becomes Q, the total stays | `conservation-ledger`: K and Q before, halfway along and after the patch, always 18 J | Graph (exact) | done |
| 2 The work of friction | The stopping distance | μmg per meter, whatever the speed | `conservation-stopping`: K against the distance slid, a straight line from 18 J to zero at 6.12 m | Graph (exact) | done |
| 3 Friction on slopes and curves | The normal force on a slope | Why N is less than mg, and what friction can hold | `conservation-slope`: the forces on a car at rest on a slope, N = mg cos α and f ≤ μN | Diagram | done |
| 4 Dissipation and power | Swings that climb less | Each swing a smaller share | `conservation-swings`: the turning heights in the rough valley, 5 m down to 0.12 m, then rest | Graph (exact) | done |
| 4 | The power of friction | A rate that falls with the speed | `conservation-power`: K and Q against time for the stopped car, with the tangent 17.66 W | Graph (exact) | done |
| 5 Laboratory | What you are looking at | Which mark is which | The lesson describes the track, the energy diagram, the stacked bands and the readout; lessons 1–4 explain them | — | not needed |
| Unit page | — | What the unit is about | Cover: the car in the rough valley above U_g, K and Q stacked against time | Cover (data) | done |

