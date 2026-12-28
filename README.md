# Phasorama

A bilingual (English / Spanish) web platform where university and advanced high-school students learn
mathematics and physics by experimenting with interactive, scientifically verified simulations, with short
explanations, worked examples and quizzes that explain every wrong answer. The flagship is a dynamical-systems lab.

## Status

**Phase 1: weeks 2, 4, 5 and 6 done; week 3's waitlist ran until 2026-12-15, when free accounts replaced it (ADR-029). On 2026-12-15 the simulation pages became a learning area of disciplines, courses, units and lessons (ADR-030).** The architecture was approved on 2026-12-14 (ADR-002 to ADR-008), and Phases 2 and 3
follow Phase 1 without a gate review (ADR-009).

| Done | Next |
|---|---|
| `packages/sim-core`: the deterministic contract, `dmath`, PCG32, RK4, trajectory integrator, config validation, golden digests, recording canvas, purity rules; Jacobians, Newton, equilibria, eigenvalues, classification; drawing helpers (axes, ticks, number format, vector fields, trails, markers, 3D projection); `ellipticK`; 131 tests | Week 3 done: waitlist open (ADR-023), Umami reporting (ADR-018), Supabase connected (ADR-021), Vercel on Hobby until the first payment (P-1) |
| `packages/sims`: registry, Van der Pol (the contract's toy simulation), **pendulum lab** (week 4: model, references, four-panel drawing, presets, layers), **Lorenz lab** (week 5: two starts 10ⁿ apart, equilibria and the Hopf value, 3D view, x(t) and log₁₀\|δ\|), **Taylor lab** (week 6: seven functions, error on a log scale, Lagrange bound, complex singularities), **linear-plane lab** (ẋ = Ax in the plane: exact solution e^(At)u₀ beside RK4, eigen-directions, the trace–determinant map; ADR-034), Van der Pol with x(t) beside the plane and the limit cycle measured on the run (period and amplitude from Hermite-interpolated maxima, checked against SciPy event detection), **Lotka–Volterra lab** (predator and prey, with an optional harvest and logistic prey: every equilibrium with its eigenvalues, both nullclines, x(t) and y(t), and the cycle measured on the run: period, the predators' lag, the averages; ADR-035), **driven-oscillator lab** (a damped spring under a periodic force: x(t) of each start beside the resonance curve and the lag, the steady swing and the transient, and the amplitude, lag and period measured on the run; ADR-036), **SIR lab** (an epidemic in the triangle of possible states: the threshold s = 1/R₀, where each start will end, s, i and r against time, and the peak and the end measured on the run; ADR-038), **linear-maps lab** (the plane moving from I to a matrix A: the grid, the unit square and the unit circle, the eigen-directions, and where a vector lands, how far it turned and the ellipse's area measured on the run; ADR-040), **Riemann-sums lab** (six functions under five rules, the strips on the curve and every rule's error against n on log-log scales, with the measured order; ADR-041), **logistic-map lab** (a map, one generation a frame: the cobweb, two starts 10^k apart against n and the bifurcation diagram, with the fixed points, the period-2 cycle, where r lies in the cascade, the period, the Lyapunov exponent and when the starts part; ADR-044), **double-well lab** (a ball in a tilted double well with friction: the plane with its direction field, nullclines, the saddle's separatrices and eigen-directions, and the landscape V(x) beside it, with every equilibrium's Jacobian, eigenvalues and kind, where the followed ball ends and its last swing against the linearization's period; ADR-045), **orbits lab** (a planet around a star of M Suns in astronomical units and years: the plane with the predicted conic, the sectors swept in equal times, the velocity and the star's pull, and the effective potential beside it, with Kepler's three laws measured on the run; ADR-046), **coupled-oscillators lab** (ADR-047), **vibrating-string lab** (ADR-048), **projectile lab** (a ball thrown with no air, drag ∝ v or drag ∝ v²: the flight at true scale beside the parabola without air, the ball every 0.2 s, the velocity and its parts, and the range against the angle with the best angle, the run ending at the landing; ADR-049), **accelerated-motion lab** (one or two movers along a line in stretches of constant acceleration, evaluated exactly: a reaction time, at rest once stopped or turning back, x(t) with the road beside it, the movers at equal time steps and the tangent, v(t) with the area under it, and a(t), with the stops, turns, meetings and equal speeds from the formulas; ADR-050), **newton-block lab** (a block on a floor or a slope, pushed for its first T seconds, with static and kinetic friction, in stretches of constant forces evaluated exactly: every force as an arrow to one scale, the forces along the surface as bars, and v(t) with a = ΣF/m; ADR-051), **work-block lab** (a block pulled by a rope at an angle over a stretch of a floor or a slope, with friction and a spring, evaluated exactly: its forces and displacement, the forces against x with the works shaded as areas, and the works as bars beside ΣW and ΔK; ADR-052), **energy-track lab** (a car on a frictionless track of hills and valleys with a spring at its start, followed by RK4 along the track: the car on its track, the energy diagram U(x) with the line E and the gap K, and K, U_g, U_e and E as bars, with the turns, passes and the spring's compression found within the step; ADR-053), **friction-track lab** (the same car with kinetic friction μ on a stretch of the track: the rough stretch in magenta, the energy diagram with E₀, E, K and the thermal energy Q, and U_g, U_e, K and Q stacked against time, with the turns, stops and the kinks of \|N\| found within the step; ADR-054), a clock for each simulation in its lessons' notation (t with its unit, or n, or s; ADR-042; Lorenz time in the model's time units, ADR-043), golden-hash harness, checked bit for bit in Chromium, Firefox and WebKit by a CI job (ADR-025); 510 tests | Week 7: video mode, render CLI, accessibility pass |
| `science/`: SciPy reference fixtures (damped oscillator, Van der Pol, two pendulum runs, Lorenz), exact pendulum periods (`ellipk`, checked by quadrature), NumPy eigenvalue fixtures, Lorenz equilibria and divergence, exact Taylor coefficients and values (SymPy, mpmath), linear systems in the plane (`solve_ivp` against `expm`), the Van der Pol limit cycle for ten values of μ (period and amplitude by event detection, checked with Radau and against the small- and large-μ theory), predator and prey (thirteen orbits by event detection, checked with Radau: period, lag, averages, extent and the conserved V; logistic prey), the driven oscillator (fifteen drives by event detection, checked with Radau: amplitude, lag, period, and power in against power out; the resonance and beats presets), the SIR model (eleven outbreaks run until the infections are gone, peaks by event detection, checked with Radau and against the peak and final-size formulas), matrices as transformations (215 matrices with their NumPy determinants, traces, eigenvalues, eigenvectors and singular values, and the morph's frames), Riemann sums (exact integrals from SymPy and 510 sums in 40-digit mpmath), the logistic map (fixed points, cycle and multipliers from SymPy, the period doublings and the period-3 window by Newton's method in 50-digit mpmath, and the Lyapunov exponents), the double well (the equilibria, the Jacobian and the saddle-node exactly from SymPy, the saddle's separatrices and where a grid of starts ends from SciPy's DOP853, and the energy lost to friction), orbits (the conic elements of the presets and a grid of starts in 40-digit mpmath, Kepler's equation, periods timed by SciPy's DOP853 events, and the three laws), coupled oscillators (the modes, the normal coordinates and the antiresonance from SymPy, the modes and the steady swings again from NumPy, and each preset measured by SciPy's DOP853 events, checked with Radau), waves on a string (d'Alembert's solution, the modes, the damped harmonics, the closed-form Fourier coefficients and energies, and the exact step at σ = 1 from SymPy; the coefficients by quadrature, the series against d'Alembert, and the 199-point chain by SciPy's DOP853), projectile motion (the parabola, the linear drag's solution with its landing by Lambert's W and the vertical quadratic drag from SymPy, W at 40 digits in mpmath, and every preset, range curve and best angle by SciPy's DOP853 events), uniformly accelerated motion (the formulas, braking and reaction distances, the turn, the fall and the chase from SymPy, and every preset and 60 random runs by SciPy's DOP853 with events, stretch by stretch), with 256 checks | |
| `apps/web`: Next.js 16 app, `/en` and `/es`, brand tokens and fonts, home page with the live Van der Pol hero (Player, μ slider, keyboard, reduced motion), who it is for and a button straight into a free lesson (ADR-032); **learning area** `/en/learn`, `/es/aprender` (ADR-030): the available units first, and the map of 4 disciplines and 34 courses folded below them (ADR-032), and twenty-one units in lessons with explanations, derivations, worked examples, questions that explain every answer, a laboratory with experiments and a final assessment, and figures drawn from each unit's own model, with derivations set step by step beside them (ADR-033): the **simple pendulum** (6 lessons, free), **linear systems in the plane** (6, free; ADR-034), the **Lorenz attractor** (5, free), **Taylor polynomials** (5, Pro, first lesson free), **limit cycles: the Van der Pol oscillator** (5, Pro, first lesson free; ADR-034), **predator and prey: the Lotka–Volterra model** (6, Pro, first lesson free; ADR-035) the **driven oscillator and resonance** (6, Pro, first lesson free; ADR-036), the **SIR model of an epidemic** (6, Pro, first lesson free; ADR-038) **matrices as transformations** (6, Pro, first lesson free; ADR-040) **Riemann sums and numerical integration** (6, Pro, first lesson free; ADR-041), **the logistic map, from one value to chaos** (6, Pro, first lesson free; ADR-044), **equilibria and linearization** (6, Pro, first lesson free; ADR-045), **orbits and Kepler's laws** (6, Pro, first lesson free; ADR-046), **coupled oscillators and normal modes** (6, Pro, first lesson free; ADR-047), **waves on a string** (6, Pro, first lesson free; ADR-048) **projectile motion with air resistance** (6, Pro, first lesson free; ADR-049), **uniformly accelerated motion** (6, Pro, first lesson free; ADR-050), **Newton's laws** (6, Pro, first lesson free; ADR-051), **mechanical work** (6, Pro, first lesson free; ADR-052), **kinetic and potential energy** (6, Pro, first lesson free; ADR-053) and **conservation of energy** (6, Pro, first lesson free; ADR-054); progress kept in the browser, `/en/progress`, `/es/progreso`; a lesson's body waits for its fonts so it never moves while loading (ADR-037); each laboratory shows the equation it integrates, with what its controls change marked (ADR-039); the simulation pages of ADR-019 now redirect to each unit's laboratory; each simulation's code loads only where it is used (ADR-020); privacy notice `/en/privacy`, `/es/privacidad` (ADR-023; the waitlist it served closed on 2026-12-15, replaced by free accounts, ADR-029); indexable, with `robots.txt` and `sitemap.xml` (ADR-024); **owner's panel** at `/admin` with the waitlist and Umami's numbers (ADR-026); **subscriptions** with Paddle Billing in its sandbox, off for the public until you approve the legal texts: accounts by emailed link, pricing `/en/pricing` `/es/precios`, account `/en/account` `/es/cuenta`, the Pro gate, webhook, customer portal, terms and refund policy drafts, and the panel's subscription numbers, and an account icon in every header (ADR-027); sandbox and live Paddle kept apart, a preview mode for Paddle's review and the go-live checklist (ADR-029); sign-in emails in both languages from phasorama.site through Resend, template in `supabase/templates/` (ADR-028); live at www.phasorama.site; 1357 tests (131 sim-core, 510 sims, 716 web) | Weeks 8–11: validation window (interviews, metrics, landing iterations) |

**Deploys:** Vercel builds `main` for production. Claude merges into `main` on its own once CI and the Vercel preview pass, except for the cases in ADR-013 that still need the founder's approval.

## Read this first (resuming work)

| Document | What it holds |
|---|---|
| [docs/DECISIONS.md](docs/DECISIONS.md) | Every decision so far and the **pending decisions** list |
| [docs/research/step0-market-research.md](docs/research/step0-market-research.md) | Competitors, prices, complaints, gaps, payment options, sources |
| [docs/brand/BRAND.md](docs/brand/BRAND.md) | Name, mark, fonts, color tokens (validated) |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Stack, the **deterministic simulation contract**, folder structure, security model |
| [docs/DATABASE.md](docs/DATABASE.md) | Tables, RLS, entitlements, webhook flow; SQL draft + passing test harness in `docs/database/` |
| [docs/SIMULATIONS.md](docs/SIMULATIONS.md) | The 3 Phase 1 and 8 Phase 2 simulations, with their verification plans |
| [docs/LEARNING.md](docs/LEARNING.md) | How units and lessons are built, and how to write a new one: files, blocks, questions, values, both languages |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Week-by-week plan for Phases 1–3, costs, pricing proposal |

## Working rules (from the founder's brief)

- Small increments: one feature per branch, with tests and a "what changed / how to try it" note.
- No secrets in code or chat; environment variables and `.env.example` only.
- Claude publishes to production on its own once CI and the Vercel preview pass (ADR-013). Spending, payment settings, destructive migrations, features that collect personal data and legal texts still need explicit approval.
- No fake testimonials, user counts, reviews or statistics.
- Every simulation is tested against analytic solutions, SciPy references and invariants, and is deterministic (ADR-001).

## Repository layout

```
apps/web/            Next.js app (next-intl /en /es, Tailwind CSS 4); deployed by Vercel from main
packages/sim-core/   pure TypeScript simulation core (no DOM, no clock, no engine math)
packages/sims/       the simulation catalogue, one folder per simulation, with golden digests
content/learn/       each unit's lessons (MDX, one file per lesson and language) and questions (YAML)
content/legal/       the terms, refund policy and privacy notice
science/             the only Python: SciPy reference solutions and their checks
docs/                decisions, architecture, schema draft, simulations, roadmap, research, brand
.github/workflows/   CI: lint, typecheck, Vitest, web build, pytest
```

## Running the checks

Requirements: Node 22.12 or later, pnpm 10, Python 3.11 or later.

```bash
pnpm install
pnpm check                      # lint + typecheck + tests (sim-core 131, sims 510, web 716)
pnpm --filter @phasorama/web dev    # http://localhost:3000 → /en or /es
pnpm --filter @phasorama/web build

cd science
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python -m pytest -q   # 216 checks of the reference fixtures
.venv/bin/python -m phasorama_science.references          # regenerate fixtures
.venv/bin/python -m phasorama_science.references --check  # compare with the committed ones
```

## Testing subscriptions (Paddle sandbox, ADR-027)

Nothing here charges a real card. The steps that need your accounts:

1. **Supabase:** run `supabase/migrations/20261215130000_accounts_billing.sql` in the SQL editor. In Authentication → URL Configuration, set the Site URL to `https://www.phasorama.site` and add `https://www.phasorama.site/auth/callback` to the Redirect URLs.
2. **Paddle sandbox** (sandbox-vendors.paddle.com, a separate sign-up from a live account):
   - Developer tools → Authentication: create an API key with write access to products and prices, and read and write access to customers and customer portal sessions. Save it in Vercel as `PADDLE_API_KEY` (Production, Sensitive).
   - Create a client-side token. Save it as `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN` (Production; it is public by design).
   - Developer tools → Notifications: add a destination at `https://www.phasorama.site/api/paddle/webhook` with the `subscription.*` events plus `transaction.completed` and `transaction.payment_failed`. Save its secret key as `PADDLE_WEBHOOK_SECRET` (Production, Sensitive).
   - Checkout → Checkout settings: set the default payment link to `https://www.phasorama.site/en/pricing`.
3. **Vercel:** set `BILLING=owner` (Production) and redeploy.
4. **Try it:**
   - Sign in to `/admin` and press "Sincronizar precios con Paddle".
   - In the same browser, open `/es/precios`, then go to "Inicia sesión" and use the emailed link.
   - Pay with Paddle's test card: 4242 4242 4242 4242, any future expiry date, CVC 100.
   - The account page then says Pro, every Taylor lesson opens, and the panel shows the subscription.
   - Cancel from "Gestionar suscripción".

## Going live (real charges, ADR-029)

The code is ready: `PADDLE_ENVIRONMENT=live` switches to Paddle's live API and Paddle.js, sandbox and live rows are stored apart, and `BILLING=preview` shows the prices to everyone without selling, for Paddle's domain review. Run `supabase/migrations/20261216120000_paddle_environments.sql` first. The steps, and which of them wait for your approval, are in ADR-029's checklist.

## Re-running the schema tests

```bash
cd docs/database
npm init -y && npm install @electric-sql/pglite@0.2.17
node rls.test.mjs schema-draft.sql      # expect: 21 passed, 0 failed
```
