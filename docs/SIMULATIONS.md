# Simulations

Status: **proposal for approval.** Every simulation follows the deterministic contract in
`ARCHITECTURE.md` §3: `simulate(config)` with a fixed step, ahead of time, plus a pure `draw(ctx, run, k, view, theme)`.
Non-ODE simulations, such as Taylor polynomials, also have a timeline: the animated parameter (order, center,
matrix interpolation) is a deterministic function of the frame index.

Tolerances below are targets. The final value per test is fixed once measured, and never loosened to make a test pass.

## Phase 1: three public simulations (one per lab)

They are chosen to share one story. The pendulum's small-angle approximation is the first Taylor polynomial of
sin θ, and the pendulum's phase plane leads into chaos and the Lorenz attractor. Their pages link to each other.

### 1. Taylor polynomials (Mathematics), `taylor`

| | |
|---|---|
| Model | f ∈ {sin x, cos x, eˣ, ln(1+x), 1/(1−x), arctan x, √(1+x)}; center a; order n ≤ 20; Tₙ(x) = Σ f⁽ᵏ⁾(a)(x−a)ᵏ/k! |
| Views | f and Tₙ together; error \|f − Tₙ\| on a log scale; radius of convergence shaded; Lagrange bound where available |
| Teaching point | Why ln(1+x) and arctan x fail past a distance from the center: R is the distance to the nearest complex singularity (arctan at center a has R = √(1+a²)) |
| Timeline | order grows 0 → N, each order held, then the next term grows in. The center sweep is deferred (ADR-022) |
| Physics link | sin θ ≈ θ, the pendulum's small-angle approximation |
| Tests | Coefficients within 1e-14 of exact SymPy derivatives (50 digits; rationals at a = 0). Partial sums within 1e-14 of mpmath, relative to the size of their terms. Radii analytic, and checked by the root test. Remainder bound holds at more than 10⁴ points and every order. Golden hashes. |
| Status | Done (week 6): module, references and tests, public page `/en/simulations/taylor-polynomials`, `/es/simulaciones/polinomios-de-taylor` (ADR-022) |
| Video presets | "Building sin x term by term" / "Construyendo sen x término a término"; "Why ln(1+x) breaks at x = 1" |

### 2. Pendulum lab (Physics), `pendulum`

| | |
|---|---|
| Model | θ'' = −(g/L) sin θ − γ θ', next to the linearized θ'' = −(g/L) θ − γ θ' |
| Views | Swinging pendulum, θ(t) for both models, phase plane (θ, ω) with energy contours and the separatrix, energy bars (kinetic, potential, total) |
| Integrator | RK4, dt = 1e-3 s internal, frames every 20 ms in the presets (dt ≤ 5 ms allowed; time scale adjustable in the script). The small-angle twin is integrated in the same run |
| Assumptions stated on the page | point mass, rigid massless rod, no air drag except the linear γ term, uniform g |
| Tests | (1) Linear case against the closed-form solution (underdamped, critical, overdamped). (2) Undamped nonlinear period against T = 4√(L/g)·K(m = sin²(θ₀/2)) (SciPy `ellipk`), measured from interpolated zero crossings, within 1e-8 relative. (3) Energy drift \|ΔE/E₀\| ≤ 1e-9 over 100 s when γ = 0. (4) SciPy DOP853 reference, 1e-9 relative over 20 s. (5) RK4 convergence order 4. (6) Golden hashes. Uses `dmath.sin`. |
| Video presets | "At 170° the small-angle formula is wrong by a factor of 2.44" (computed from K and checked against SciPy, not typed in); "Swing or spin: the separatrix" |
| Status | Done (week 4): module, references and tests (ADR-017); public page `/en/simulations/pendulum`, `/es/simulaciones/pendulo` with the worked example and the checks listed (ADR-019) |
| Advanced mode (paid, Phase 3) | driven pendulum (chaotic) with a Poincaré section |

### 3. Lorenz attractor (Dynamical systems), `lorenz`

| | |
|---|---|
| Model | ẋ = σ(y − x), ẏ = x(ρ − z) − y, ż = xy − βz; defaults σ = 10, ρ = 28, β = 8/3 |
| Views | 3D trajectory (Canvas 2D projection, orbiting camera keyed to frame index), x(t), and "butterfly mode": two trajectories 10⁻⁹ apart with log₁₀\|δ(t)\| |
| Analysis shown | Equilibria: the origin and C± = (±√(β(ρ−1)), ±√(β(ρ−1)), ρ−1). Jacobian eigenvalues at each, with stability. ρ slider showing the pitchfork at ρ = 1 and the Hopf value ρ_H = σ(σ+β+3)/(σ−β−1) ≈ 24.74 |
| Integrator | RK4, dt = 1e-3 internal. The right-hand side is only + − ×, so it is bit-identical on every engine even without `dmath` |
| Tests | (1) Equilibria analytic. (2) Eigenvalues within 1e-12 of `numpy.linalg.eigvals`. (3) The computed real part of the C± eigenvalue pair crosses zero at ρ_H. (4) Short horizon only (t ≤ 5) against SciPy DOP853, 1e-8 relative. (5) The divergence slope in butterfly mode is compared with our own SciPy estimate (±5%), never a literature constant. (6) Golden hashes and cross-engine hashes. |
| Video presets | "Two butterflies 10⁻⁹ apart" / "Dos mariposas separadas por 10⁻⁹"; "ρ from 10 to 28: from rest to chaos" (ρ animated by the script) |
| Status | Done (week 5): module, references, tests 1–5 and golden hashes, public page `/en/simulations/lorenz-attractor`, `/es/simulaciones/atractor-de-lorenz` (ADR-020). Cross-engine hashes come with week 6 |
| Advanced mode (paid) | Lorenz map (successive z maxima), Lyapunov estimate, ρ sweep |

## Phase 2: five more, for eight in total

| # | Simulation | Lab | Why it's here | Verification |
|---|---|---|---|---|
| 4 | **Linear systems and the trace–determinant plane** (`linear-2d`) | Dynamical systems | Core of every ODE course: drag a point in the (τ, Δ) plane and watch the phase portrait become a saddle, node, spiral or center. Eigenvectors drawn. | Matrix exponential vs SciPy `expm`; classification boundaries τ² = 4Δ, Δ = 0, τ = 0; eigenpairs vs NumPy |
| 5 | **Predator–prey (Lotka–Volterra)** with optional logistic prey (`lotka-volterra`) | Dynamical systems / biology | Ecology interpretation (your biomedical background). Closed orbits become a stable spiral when prey are self-limiting. | Conserved V = δx − γ ln x + βy − α ln y drift ≤ 1e-9 (classic); small-oscillation period 2π/√(αγ); SciPy reference |
| 6 | **Driven damped oscillator and resonance** (`driven-oscillator`) | Physics | Resonance curve, phase lag, Q factor, transients vs steady state | Steady-state amplitude F₀/m / √((ω₀² − ω²)² + (γω)²) and phase analytic; transient closed form; energy balance |
| 7 | **Matrices as transformations** (`linear-maps`), done (ADR-040) | Mathematics (linear algebra) | The grid and unit circle morph from I to A; the determinant is the area; eigenvectors stay on their own line. Prepares #4. | Eigenpairs and determinant vs NumPy; exact endpoints of the morph |
| 8 | **Riemann sums and numerical integration** (`riemann`), done (ADR-041) | Mathematics (integrals) | Left, right, midpoint, trapezoid and Simpson rules, with an error-vs-n log-log plot; physics link: work from a variable force | Exact integrals from SymPy; measured convergence slopes 1, 2, 2, 4 |
| stretch | **SIR epidemic model** (`sir`), done (ADR-038) | Dynamical systems / biology | R₀, herd-immunity threshold, final size | Final-size relation ln s∞ = R₀(s∞ − 1) (for s₀ ≈ 1); conservation S + I + R = 1; H = s + i − ln(s)/R₀ conserved; peaks by SciPy event detection, confirmed with Radau |

| next | **The logistic map** (`logistic-map`), done (ADR-044) | Dynamical systems (maps and chaos) | Cobweb, the orbit against n and the bifurcation diagram; two starts 10^k apart; fixed points, the period-2 cycle, the cascade, the Lyapunov exponent and the period-3 window | Fixed points, cycle and multipliers from SymPy; doublings r₁ … r₈ and 1 + √8 by Newton in 50-digit mpmath; exact λ on cycles and ln 2 at r = 4; chaotic λ from a 2-million-step independent average |
| next | **Equilibria and linearization: the double well** (`double-well`), done (ADR-045) | Dynamical systems (equilibria and stability) | A ball in a tilted double well with friction: the plane with its nullclines, separatrices and eigen-directions beside the landscape V(x); every equilibrium's Jacobian and kind, spiral or node, the saddle-node, the basins | Equilibria, Jacobian, saddle-node and spiral–node threshold exactly from SymPy; separatrices, fates of a grid of starts and the energy balance from SciPy DOP853 at 1e-12 |
| next | **Orbits and Kepler's laws** (`orbits`), done (ADR-046) | Physics (gravitation) | A planet around a star of M Suns in AU and years: the plane with the predicted conic, sectors of equal time, velocity and pull, and the effective potential beside it; circles, ellipses, the parabola and the hyperbola; the three laws measured on the run | Conic elements of the presets and a grid of starts in 40-digit mpmath; Kepler's equation; periods timed by DOP853 events; E and L conserved (SymPy); areas, apsides and periods on the run to 1e-7 |
| next | **Coupled oscillators and normal modes** (`coupled-oscillators`), done (ADR-047) | Physics (oscillations and waves) | Two equal masses between walls joined by three springs, mass 1 optionally driven: the masses with their energy bars, both displacements with the free motion's envelopes, and the plane (x₁, x₂) with the mode lines or the response with two peaks; modes, the exchange as a beat, the antiresonance of a vibration absorber | Modes, normal coordinates, energy split and antiresonance from SymPy; modes and steady swings from NumPy independently; every preset measured by DOP853 events and checked with Radau; exact solution against the runs to 1e-9, mode energies to 1e-9 |
| next | **Waves on a string** (`vibrating-string`), done (ADR-048) | Physics (oscillations and waves) | A string of 1 m held at both ends on 199 points (Störmer–Verlet at the Courant limit, exact damping): the string with its start and, without damping, its two traveling halves, and the harmonics 1 to 10 as swinging bars; the wave speed √(T/μ), d'Alembert's halves, inverted reflections, harmonics nc/2L, Fourier coefficients and damping | d'Alembert, the modes, the coefficients and energies from SymPy; the coefficients by quadrature and the 199-point chain by DOP853 independently; runs against d'Alembert to 1e-12, order-2 convergence, energy kept to 1e-2 and falling as e^(−γt) with damping |
| next | **Projectile motion with air resistance** (`projectile`), done (ADR-049) | Physics (kinematics) | A ball thrown from a height with no air, drag ∝ v or drag ∝ v² (RK4, the top and the landing by Newton within the step, the run ending at the landing): the flight at true scale beside the parabola without air, the ball every 0.2 s, the velocity and its parts, and the range against the angle with the best angle; complementary angles, the Moon, the terminal speed, the asymmetric path, the best angle below 45° | The parabola, the linear drag's solution and its landing by Lambert's W, and the vertical quadratic drag's tan/tanh solution from SymPy; W at 40 digits; every preset, range curve and best angle by SciPy's DOP853 events at 1e-13 |
| next | **Uniformly accelerated motion** (`accelerated-motion`), done (ADR-050) | Physics (kinematics) | One or two movers along a line, each in stretches of constant acceleration evaluated exactly (a reaction time, then a; at rest once stopped, or turning back): x(t) with the road beside it, the movers at equal time steps and the tangent, v(t) with the area under it, and a(t); the odd numbers, braking distance, reaction time, the meeting and the widest gap, free fall | Every preset and 60 random runs by SciPy's DOP853 with events, stretch by stretch, at 1e-13; the formulas, the braking and reaction distances, the turn, the fall and the chase from SymPy |
| next | **Newton's laws** (`newton-block`), done (ADR-051) | Physics (dynamics) | A block on a level floor or a slope, pushed with F for its first T seconds, with static and kinetic friction, in stretches of constant forces evaluated exactly: the block with every force as an arrow to one scale (mg, N, F, f, ΣF and the weight's parts on a slope), the forces along the surface as bars with the friction marked static or kinetic, and v(t) with a = ΣF/m; inertia, F = ma, the impulse, the normal force, holding and sliding, the stop whatever the mass, the angle of repose | Every preset and 60 random runs by SciPy's DOP853 with an event at v = 0 and the push's end, at 1e-13; inertia, the second law, the impulse, the mass cancelling, stopping, starting, the weight's parts, the angle of repose and the slides down and up from SymPy |
| next | **Mechanical work** (`work-block`), done (ADR-052) | Physics (work and energy) | A block pulled by a rope at an angle over the first L meters of a floor or a slope, with static and kinetic friction and an optional spring, in stretches of constant forces or harmonic pushes evaluated exactly: the block with every force as an arrow and its displacement, the forces along the surface against x with the rope's and the spring's works shaded as areas, and the works as bars beside ΣW and ΔK; W = F d cos φ, the works of friction, gravity and a spring, the work–energy theorem, braking distances, power | Every preset and 60 random runs by SciPy's DOP853 on the motion and the four works together, with events at v = 0 and at each edge ahead, at 1e-13; the work of F cos φ, the theorem, the braking distance, −mgΔh, ½kx², the launch speed, the compression, the pull friction takes back, P = F v and the least-force angle from SymPy |
| next | **Kinetic and potential energy** (`energy-track`), done (ADR-053) | Physics (work and energy) | A car on a frictionless track of hills and valleys, held on its rails, with a spring at its start, followed by RK4 along the track (smooth steps of degree seven between the nodes keep its fourth order), with its turns, passes and exits found within the step: the car on its track, the energy diagram U(x) with the line E and the gap K, and the energies as bars; ½mv², m g (h − h_ref), ½kx², E kept, turning points, stable and unstable rests | Every preset and 60 random runs by SciPy's DOP853 on the same law, segment by segment, with events at v = 0 and at the segment edges, at 1e-13; the kinetic energy from the theorem, gravity's work along any path, the normal force's zero work, E kept, √(2gh), v₀²/(2g), ½kx², the launch speed and the smooth step's flatness from SymPy |
| next | **Conservation of energy** (`friction-track`), done (ADR-054) | Physics (work and energy) | The energy track with kinetic friction μ on a stretch from x_a to x_b, f = μ|N| with N = m(g cos α + κv²), followed by RK4 along the track with the step cut at the nodes, the stretch's ends, the turns and the kinks of |N|; the car held at a turn where |h′| ≤ μ: the car on its track with the rough stretch, the energy diagram with E₀, E, K and Q, and U_g, U_e, K and Q stacked against time; W_nc = ΔE, E + Q = E₀, v₀²/(2μg), h/μ, tan α ≤ μ, P = μN\|v\| | Every preset and 60 random runs by SciPy's DOP853 on the same law, piece by piece, with events at the nodes, the stretch's ends, the turns and the sign changes of N, at 1e-13; friction's work, the stopping and slide distances, the spring's launch distance, E + Q = E₀, the normal force on a curve, the holding rule and the smooth step's bend from SymPy |
Balance after Phase 2: 3 mathematics (Taylor, linear maps, Riemann), 2 physics (pendulum, driven oscillator),
3 dynamical systems (Lorenz, linear 2D, Lotka–Volterra), plus SIR if time allows.

## Rules every simulation follows

- **Parameters** have a zod schema with physical ranges that keep the fixed step accurate. Out-of-range values cannot be entered. RK4 is explicit, so stiff regimes are excluded by range, not hidden.
- **Colors**: at most three colored series per plot. The vector field is neutral gray. Stable equilibria are filled markers and unstable ones hollow.
- **Explanation page** (MDX, en + es): what you see, the equations (KaTeX), assumptions and limits, a worked example, the link to the other labs, and a "How we tested this" box listing the checks above.
- **Quiz** (YAML, en + es): 4–6 questions. Every answer is verified by `/science` (SymPy or a numerical check), and every wrong option carries its own explanation.
- **Public SEO page** per language with a free demo, a short explanation and a sign-up call to action.
- **Video presets**: 2–3 scripts per simulation, with captions in both languages.

### Quiz format (sketch)

```yaml
id: pendulum-1
version: 1
sim: pendulum
questions:
  - id: q1
    type: numeric
    prompt:
      en: "A 1.00 m pendulum swings with small amplitude on Earth (g = 9.81 m/s²). What is its period, in seconds?"
      es: "Un péndulo de 1,00 m oscila con amplitud pequeña en la Tierra (g = 9,81 m/s²). ¿Cuál es su período, en segundos?"
    answer: { value: 2.006, rel_tol: 0.005 }
    verify: { sympy: "2*pi*sqrt(L/g)", subs: { L: 1.0, g: 9.81 } }   # checked by science/tests/test_quizzes.py
    feedback:
      - match: { value: 0.319, rel_tol: 0.01 }     # forgot the 2π
        en: "That is √(L/g) alone. The period of one full swing is 2π√(L/g)."
        es: "Eso es solo √(L/g). El período de una oscilación completa es 2π√(L/g)."
      - match: { value: 19.68, rel_tol: 0.01 }     # used g/L instead of L/g: 2π·√9.81
        en: "Check the ratio: the period grows with length, so L goes on top: 2π√(L/g)."
        es: "Revisa la razón: el período crece con la longitud, así que L va arriba: 2π√(L/g)."
```
