# Decisions

One entry per decision: what, why, consequences. Newest last. Status is **accepted** (you decided or approved),
**proposed** (waiting for you) or **pending** (needs information or a choice from you).

---

## ADR-000 · Brand: Phasorama with the slope-field mark · accepted · 2026-12-14
- **Decision:** the name is **Phasorama** (Spanish spelling *fasorama* can redirect). The mark is the one first drawn for the Isoclina option: three parallel slope segments under an arc. Palette and type stay Phasorama's: Unbounded 600 (display), Atkinson Hyperlegible (body), DM Mono (numbers), and KaTeX for math.
- **Domains:** phasorama.com, phasorama.app, fasorama.com and fasorama.app had no registration record on 2026-12-14 (Verisign and Google Registry RDAP). Not registered yet; that's an action for you.
- **To do before public launch:** a formal trademark search at SIC (Colombia), USPTO and WIPO, classes 9, 41 and 42.
- **Tokens:** `docs/brand/BRAND.md`. Board: `docs/brand/brand-options.html`.

## ADR-001 · Deterministic simulation contract · accepted (your rule) · 2026-12-14
- **Decision:** each simulation is precomputed with a fixed time step by a pure `simulate(config)`, and drawn by a pure `draw(ctx, run, k, view, theme)` with no dependency on the page, sliders or Web Workers. Same script + same sim version → same frames.
- **Interpretation:** `draw` receives the precomputed run (read-only) plus frame index `k`, so trails and history can be drawn without breaking purity.
- **Guarantee levels:** bit-identical states everywhere; identical draw-call streams; identical pixels for a given renderer (browsers anti-alias differently).
- **Consequences:** `dmath` (pure-JS transcendental functions), seeded PRNG, no clock or DOM in sim packages, enforced by tsconfig (no DOM lib) and ESLint; golden hashes in CI; a version bump for any numeric or visual change; saved experiments, share links and video scripts are all the same JSON.

## ADR-002 · Fixed-step integrators; adaptive Dormand–Prince deferred · accepted · 2026-12-14
- **Why:** ADR-001 requires fixed steps in timelines. SciPy already supplies adaptive reference solutions for tests. Less code to maintain.
- **Consequence:** RK4 (default) and velocity Verlet. Parameter ranges in each zod schema keep the step accurate and exclude stiff regimes. Revisit if the custom-system explorer needs step-size control.

## ADR-003 · Canvas 2D for all simulations, including 3D curves; no Plotly · accepted · 2026-12-14
- **Why:** Plotly is several MB, not deterministic frame by frame, and can't be called from a pure `draw(ctx…)`.
- **Consequence:** a small projection helper in sim-core. Revisit for surface plots (multivariable calculus, Phase 4).

## ADR-004 · Web Workers belong to the app layer · accepted · 2026-12-14
- **Why:** typical runs take about a millisecond, and sim-core must not depend on workers (ADR-001).
- **Consequence:** the app sends heavy jobs (sweeps, bifurcation diagrams, long chaotic runs) to a worker. Results are identical because the same pure function runs.

## ADR-005 · Monorepo with pnpm workspaces, no Turborepo · accepted · 2026-12-14
- `apps/web`, `packages/{sim-core, sims, brand, render-node}`, `content/`, `science/`, `supabase/`. Turborepo only if build times hurt.

## ADR-006 · Privacy notice and consent from Phase 1 · accepted · 2026-12-14
- **Why:** the waitlist collects personal data; Law 1581 requires prior, express and informed authorization.
- **Consequence:** a short data-treatment notice and unticked consent checkbox in week 3. Full Terms and Privacy Policy in Phase 3.

## ADR-007 · Entitlements in SQL, plans as configuration · accepted · 2026-12-14
- `plans` / `plan_entitlements` / `plan_prices` tables, and `current_plan()`, `has_feature()` and `feature_quota()` used inside RLS policies and server actions. Verified with 21 PGlite checks (`docs/database/`).

## ADR-008 · Frame-exact offline video export · accepted · 2026-12-14
- Phase 1: a Node CLI (`@napi-rs/canvas` + ffmpeg) renders `k = 0…N` from a script. Phase 2: in-browser export with WebCodecs + Mediabunny. No real-time screen capture.

## ADR-009 · Phases 2 and 3 start without a gate review · accepted (your instruction) · 2026-12-14
- **Decision:** once Phase 1 is built, work continues into Phase 2 and then Phase 3 without waiting for approval at each gate ("Puedes iniciar la fase 2 y 3 cuando acabes la fase 1, no necesitas mi autorización").
- **Still needs your explicit approval:** any production deploy, destructive migration, spending or plan upgrade, and payment-provider configuration. The provider (P-2) and prices (P-3) were your decisions, made on 2026-12-15 (ADR-027): Paddle, sandbox only. Legal texts are drafted for review by a lawyer before publication.
- **Risk and mitigation:** skipping the validation window means building Phases 2–3 before knowing whether students want the product. Recommendation: publish the landing page and waitlist as soon as they exist (week 3, needs your deploy approval) so validation data accumulates while the MVP is built, and review the numbers before Phase 3 work on pricing.

## ADR-010 · Toolchain for the deterministic core · accepted · 2026-12-14
- **TypeScript 6.0.3**, pinned: typescript-eslint 8.75 supports TypeScript below 6.1, and TypeScript 7 (the native port) does not yet expose the stable compiler API it needs. Revisit when typescript-eslint supports 7.x.
- **ESLint 10** (flat config with the purity rules), **Vitest 5**, **zod 4.6**, pnpm 10.28, Node 22.
- **dmath = stdlib-js** (Apache-2.0) special functions. Checked: their code calls only exactly-rounded engine functions (`sqrt`, `abs`, `floor`, `ceil`, `round`, `fround`). A third-party notices file ships with the web app's bundle (Apache-2.0 requires it).
- **PRNG = PCG32** (XSH-RR 64/32), bit-compatible with the reference C library, checked against its published test vectors (values, bounded integers and a shuffle).
- **SHA-256 = @noble/hashes** for golden digests.
- Workspace packages export TypeScript source directly (no build step); Next.js transpiles them.
- **Python 3.13** with numpy 2.5.5, SciPy 1.18.1 and pytest 9.2.0, pinned in `science/requirements.txt`.

## ADR-011 · Repository, branches and cloud environment · accepted · 2026-12-14
- **Repository:** GitHub `diegovir01-lang/Phasorama-`. One branch per feature, pushed when its checks pass. Pull requests only if you ask for them.
- **Amended the same day (ADR-012):** Vercel deploys `main` to production, so merging into `main` is a production deploy and needs your explicit approval. Feature branches get preview deployments only. *Superseded by ADR-013: Claude now publishes on its own, with listed exceptions.*
- **Cloud environment "phasorama"** (personal): allows `vercel.com`; its setup script installs the pnpm workspace and the Python venv. Credentials live only as network secrets on that environment (currently a Vercel access token for `api.vercel.com`), never in the repository or in `.env` files.

## ADR-012 · Placeholder home page and Vercel configuration · accepted · 2026-12-14
- **Context:** you connected the repository to Vercel, which deploys `main` to production, and bought `phasorama.site`. `main` had no web app yet, so Vercel published the repository files as a static site, and internal documents were reachable at `phasorama.vercel.app/docs/…`. The repository is also public on GitHub.
- **Decision:** `apps/web` (Next.js 16, next-intl, Tailwind CSS 4) with a bilingual placeholder home page. It has the brand, the value proposition, an "in development" note, and the Van der Pol portrait computed with sim-core at build time (no client JavaScript for it). The page is `noindex` until the real landing page (week 3). There is no waitlist until Supabase and the consent notice exist (ADR-006).
- **Vercel state (checked through the API on 2026-12-14):**
  - Team `phasorama`, Hobby plan; project `phasorama`, production branch `main`.
  - Root Directory set to `apps/web` and framework to Next.js (done by Claude with your token). A preview of `feat/web-scaffold` built on Vercel in 32 s with `/en` and `/es`.
  - Previews need a Vercel login (Standard Protection); production domains are public.
  - `phasorama.site` was bought through Vercel and uses Vercel DNS. It redirects to `www.phasorama.site`, the primary domain, and Vercel reports no misconfiguration. Auto-renew is **off**, and the domain expires 2027-12-14.
- **Notes:** Next.js 16 renamed `middleware.ts` to `proxy.ts`. shadcn/ui is deferred until the first interactive components: its registry host is not reachable from these cloud sessions, and components can be added as source files. The web typecheck runs `next typegen` first, so it works on a clean checkout.

## ADR-013 · Claude publishes to production on its own · accepted (your instruction) · 2026-12-14
- **Context:** you asked whether the site updates by itself, and then answered the proposed policy with "Puedes publicar autónomamente".
- **Decision:** Claude merges finished work into `main`, which deploys to `www.phasorama.site`, without asking, when all of these hold:
  1. GitHub CI passes on the branch (lint, typecheck, tests, Next.js build, Python reference checks).
  2. The Vercel preview of the branch builds and is READY.
  3. After the deploy, Claude checks the production pages and reports what changed and how to try it.

  If production breaks, Claude reverts the merge commit, which redeploys the previous version.
- **Still needs your explicit approval:** spending money or changing a plan; payment-provider settings; destructive database migrations (the hard rules of the brief); putting live any feature that collects personal data (waitlist, accounts); and the legal texts (privacy notice, terms). For the last two you are the data controller under Law 1581 and the GDPR, so the text and the consent flow must be yours. Claude prepares them on a branch with a preview for you to review.
- **Supersedes** the amendment in ADR-011 that every merge into `main` needs approval.

## ADR-014 · Drawing helpers and two contract adjustments · accepted · 2026-12-14
- **Decision:** sim-core ships the drawing helpers every simulation shares (see `packages/sim-core/README.md`). They use only IEEE arithmetic, dmath and `toFixed`/`toExponential` (exactly specified by ECMAScript), so draw-call digests are identical across engines.
- **`Ctx2D` gains `strokeText`**, for label halos that keep text legible over trajectories. `measureText` stays out: no layout may depend on text width, which differs between renderers.
- **The `field` color token is darker** (`#9C9287` light, `#6F6659` dark; 3:1 against the surface). The first values were about 1.5:1, and direction fields were nearly invisible when rendered. The home-page portrait's decorative axes now use `border`, so the page looks the same.
- **Equilibria:** filled = stable, hollow = unstable, half-filled = saddle (`markerFor`), so stability never depends on color.

## ADR-015 · The simulation catalogue package and its first module · accepted · 2026-12-14
- **Decision:** `packages/sims` holds one folder per simulation and a registry. The first module is the Van der Pol oscillator: the roadmap's "toy simulation" for reviewing the contract, and the live hero planned for the landing page. It is not one of the three Phase 1 catalogue simulations (Taylor, pendulum, Lorenz) and adds no catalogue page.
- **Golden harness:** every preset of every registered simulation has pinned timeline and draw digests in `src/<id>/__golden__.json`. Any change to a simulation's numbers or drawing must come with a version bump and regenerated goldens, so a silent change cannot reach published share links or videos.
- **Contract additions in sim-core:** `simulateOde` / `createOdeRunner` (shared ODE boilerplate; streaming and one-shot runs give identical bytes) and `AnySimModule`, the one sanctioned `any`, for code that handles the whole catalogue.
- **Lessons from rendering it:** axes skip tick labels within 12 units of the plot edge, and simulations whose two axes share units use equal scales so circles stay round.

## ADR-016 · The web Player and the live hero · accepted · 2026-12-14
- **Decision:** `apps/web/src/components/sim/` holds `Player` (clock → frame, play/pause, scrub, keyboard), `CanvasHost` (sizes the canvas to its box at the device-pixel ratio, so `draw` works in CSS pixels) and `ParamPanel` (controls generated from the module's zod schema through JSON Schema, with `.meta({ step })`). The pure logic is in `src/lib/player.ts` and is unit-tested.
- **Behaviour:** the run is computed once per parameter change. Playback speed is in simulated seconds per second, and one tick never advances more than 0.1 s of wall clock, so a backgrounded tab does not jump. The clock stops while the player is off screen. With `prefers-reduced-motion` the player never autoplays and opens on the last frame, the complete picture. Changing a parameter shows the complete new portrait at once.
- **Accessibility:** the canvas has `role="img"` with a translated description that follows the parameters and the equilibrium type (center, unstable focus, unstable node). Keyboard: Space/K, ← → (Shift ×10), Home/End. The keyboard hint only shows on devices with a fine pointer. Colors come from the CSS tokens, so the canvas follows light and dark mode.
- **Home page:** the hero is the live Van der Pol player (preset `portrait`, 2× speed). The build-time SVG portrait is its server-rendered stand-in, shown until the first frame is painted and to readers without JavaScript.
- **Cost:** the simulation chunk (sim-core, the module and zod) is 55 KiB gzipped; the home page loads 239 KiB of JavaScript in total. The SHA-256 and recording code is tree-shaken. Candidate optimization when the landing is measured: generate the controls on the server so the client does not ship zod's JSON Schema converter.

## ADR-017 · The pendulum lab, and three contract additions · accepted · 2026-12-14
- **Order:** week 3 (landing page with waitlist) needs your Supabase project and decisions P-1 and P-4, so week 4 (the pendulum) went first. Week 3 starts as soon as those arrive.
- **Model:** θ'' = −(g/L) sin θ − γθ' with g ∈ [1, 25] m/s², L ∈ [0.1, 5] m, γ ∈ [0, 8] s⁻¹; RK4 with dt ≤ 0.005 s (presets: 1 ms, frames every 20 ms). Its small-angle twin θ'' = −(g/L)θ − γθ' is integrated in the same run from the same start, so the two can be compared on screen. Exact periods come from the complete elliptic integral K, computed by the arithmetic-geometric mean (bit-identical on every engine) and checked against SciPy.
- **One canvas, four panels:** pendulum (twin dashed), energy bars (K, U, E as fractions of the starting energy), θ(t), and the phase plane with undamped energy contours and the dashed separatrix. Portrait and landscape layouts, so the same draw serves the page player and 9:16 or 16:9 videos. Angles are wrapped into [−π, π] and lines continue through the edges when the pendulum goes over the top.
- **Contract additions:**
  1. `lift` in `simulateOde` / `createOdeRunner`: the config's initial state ([θ₀, ω₀], what a user or share link sets) maps to the integrated state ([θ, ω, θ_lin, ω_lin]). `limits.dim` validates the former, `run.dim` describes the latter; the twin can never be set out of step.
  2. `SimModule.initialControls`: parts of the initial state a host may offer as controls (the pendulum's θ₀ in degrees and ω₀), with bounds, step, unit and the display-to-state scale.
  3. `SimModule.describe(run, number)`: the values of the canvas's translated text alternative, formatted for the locale. The Player no longer guesses them from Van der Pol's shape; the web tests require a description for every preset of every simulation in both languages.
- **Also:** `catalogue`, the registry as an `AnySimModule[]`, because a union of two modules no longer fits the generic helpers; translated in-canvas labels come from `messages.sims.<id>.canvas` through `view.text`.
- **Known cost:** the Player imports the whole registry, so the home page now also ships the pendulum module. It is small, but it grows with the catalogue: before the third simulation goes live, the Player loads modules by id with a dynamic import. (Resolved in ADR-020.)
- **Numbers that came out of it:** at 170° the true period is 2.44 times 2π√(L/g) (4.89 s against 2.01 s for a 1 m pendulum on Earth), the hook of the planned video. These are computed, never typed into copy.

## ADR-018 · Analytics: Umami Cloud · accepted (your decision, P-4) · 2026-12-14
- **Decision:** Umami Cloud for page views and a few custom events (simulation played, preset chosen, waitlist joined). It works without cookies, so analytics needs no cookie banner; the privacy notice of week 3 still names it.
- **How it goes in (week 3, with the landing page):** the script loads only in production and only when `NEXT_PUBLIC_ANALYTICS_WEBSITE_ID` is set, so previews and local runs send nothing. No personal data goes into event properties.
- **What you do (Claude cannot create accounts):** create the Umami Cloud account, add `www.phasorama.site` as a website, and put its website ID in Vercel as `NEXT_PUBLIC_ANALYTICS_WEBSITE_ID` (Production). Check the free plan's current monthly limit when you sign up; sources disagreed on it during the research.
- **Done 2026-12-14, ahead of week 3:** you created the site; its website ID (public by design, it is in every page's source) is set in Vercel for Production only. `apps/web/src/lib/analytics.ts` loads the script from the locale layout only when `VERCEL_ENV` is `production` and the ID is a well-formed UUID, with `data-domains` set to `www.phasorama.site`, so previews never report. Two events so far: `play` and `preset`, carrying only the simulation's id and the preset's name. The privacy notice of week 3 will name Umami.

## ADR-019 · Simulation pages · accepted · 2026-12-14
> **Superseded in part by ADR-030 (2026-12-15):** the simulation pages, their addresses and the article files below were replaced by units and lessons; the old addresses redirect to each unit's laboratory. The rules on KaTeX, hand-typed numbers and the Player still apply.

- **URLs:** `/en/simulations/<slug>` and `/es/simulaciones/<slug>`, through next-intl's localized pathnames; the slug is the module's `meta.slug`. Pages are generated at build time for the simulations in `apps/web/src/content/sim-pages.ts`, and any other slug is a 404 (`dynamicParams = false`). `/es/simulations/pendulo` redirects to the Spanish path. The language switch goes to the other language's slug. Canonical and `hreflang` links are set per page; the pages stay `noindex` until the landing page launches (week 3), like the home page.
- **Content:** each page's article is MDX in `content/sims/<id>/<locale>.mdx` at the repository root, compiled by `@next/mdx`. TeX is rendered at build time by `remark-math` and `rehype-katex` (strict, failing the build on invalid TeX), as HTML for the eye and MathML for screen readers. KaTeX's CSS loads on simulation pages only. Long equations scroll sideways instead of widening the page.
- **No hand-typed numbers:** an article writes `<Value of="T170" />` and `sim-pages.ts` computes and formats each value for the locale (decimal comma and a space before % in Spanish). `<Preset name="large" />` prints the preset button's own label. Tests require every named value and preset to exist, no value to be NaN, both languages to have the same sections, equations, list items, values and presets, and the pendulum's worked example to equal the SciPy period fixture.
- **The page Player** (`full`): preset buttons (`aria-pressed`), starting-state sliders from `initialControls`, parameter sliders and layer switches, in three labelled groups. Units now come from the model (`.meta({ unit })` in the schema, `unit` in `InitialControl`) and are shown next to each value, so labels no longer repeat them. The canvas's text description is also rendered on the server, as the stand-in shown before the first frame and without JavaScript.
- **Contract addition:** `SimModule.layers`, the optional layers `draw` honours through `view.layers` (pendulum: small-angle twin, energy curves; Van der Pol: vector field), each with a translated label that a test requires.
- **Fix found by the new tests:** the starting-state slider values were not rounded to their step's decimals (61 × 0.1 gave 6.1000000000000005).
- **Cost:** the pendulum page loads the same 244 KiB of gzipped JavaScript as the home page, plus 4 KiB of KaTeX CSS; KaTeX's fonts download only for the glyphs the page uses.

## ADR-020 · The Lorenz lab, per-simulation loading, and axes for time plots · accepted · 2026-12-14
- **Model:** ẋ = σ(y − x), ẏ = x(ρ − z) − y, ż = xy − βz with σ ∈ [1, 20], ρ ∈ [0, 100], β ∈ [0.5, 5]; RK4 with dt ≤ 2 ms (presets: 1 ms, frames every 10 ms, 40 s). A second start B = A + 10ⁿ along x (n ∈ [−12, −1], an integer) is integrated in the same run through `lift`, so the 6-dimensional state can never be set out of step; 10ⁿ is computed exactly (a product of tens, one division). Equilibria, Jacobian eigenvalues (`eigen3`) and the Hopf value ρ_H = σ(σ+β+3)/(σ−β−1) are part of the run's scene.
- **Presets:** "Butterfly effect" (ρ = 28), "Settles down" (ρ = 10, both starts are drawn into C+), "Rest" (ρ = 0.5, decay to the origin), all from (1, 1, 20). From (1, 1, 1) the two starts took 33.5 s to separate by 1; from (1, 1, 20) they take 20.8 s, which fits a 40 s run.
- **One canvas, three panels:** the 3D view (orthographic projection; the camera swings ±0.9 rad about z once over the run, as a function of the frame index, so the first and last frames match), x(t) for both starts, and log₁₀|δ|. The view is fitted over the whole swing and includes the equilibria, so toggling a layer never rezooms. Layers: start B, equilibria, rotation. Portrait and landscape layouts, like the pendulum.
- **References and tests:** SciPy DOP853 fixtures (a 5 s trajectory; 66 equilibria with eigenvalues for three (σ, β) pairs and eight values of ρ; the butterfly divergence, whose growth rate 0.806 s⁻¹ is fitted on SciPy's own solution, never taken from the literature), cross-checked with Radau. The TypeScript tests measure: the trajectory within 10⁻⁸ of SciPy over 5 s; eigenvalues within 10⁻¹² of NumPy; the sign change of Re λ between ρ_H(1 ± 10⁻⁶); RK4 order 4 (error ratios 16.06 and 16.02); the growth rate within 1.6 × 10⁻⁹ of SciPy's (tolerance 5%); the first time |δ| ≥ 1 equal to SciPy's (20.82 s); the separation curve within 1.9 × 10⁻⁴ while below 10⁻³ (tolerance 1%). Only short horizons are compared, because in a chaotic system both solutions' errors grow like δ.
- **The article** computes every number, including an honest finite-time estimate: the average rate predicts 25.7 s from 10⁻⁹ to 1, the simulation takes 20.8 s because the separation grows faster in its first seconds, and starting 1000 times closer (10⁻¹²) buys 4.9 s instead of the predicted 8.6 s. A test pins the defaults that the TeX writes by hand (σ = 10, ρ = 28, β = 8/3) and compares the rate and the 20.8 s with the SciPy fixture.
- **Per-simulation loading:** the Player now receives a module instead of an id, and `SimPlayer` loads one module per simulation with a dynamic import (`components/sim/players/<id>.tsx`, `@phasorama/sims/<id>`). Measured by gzipping each script: before, the home page and the pendulum page both loaded 207 KiB, the home page including the pendulum module; now the home page loads 206 KiB with no simulation module but its own, and the pendulum and Lorenz pages 208 KiB each, each with only its own. Adding a simulation now touches the registry, the package's `exports` and the web's `PLAYERS` map.
- **sim-core addition:** `drawAxes({ edges: true })` keeps the axes on the left and bottom edges even when the origin is inside the window, and puts the x-axis name under the axis. Time plots use it, so curves no longer run through the time labels. The default is unchanged, so the pendulum and Van der Pol fingerprints did not move.
- **Fix found by the browser checks:** the Spanish description wrote the starting point as "(1,0, 1,0, 20,0)". Spanish lists of numbers now use semicolons, "(1,0; 1,0; 20,0)", and a test rejects a comma between two values in any Spanish message.
- **Fix found on the live site:** on a phone the log₁₀|δ| panel is about 60 units tall and labeled a single value. Tick spacing in the time plots is now at most a third of the panel's height, and a test requires at least two labeled values on each time plot's vertical axis at 360 × 480.

## ADR-021 · Supabase's publishable and secret keys · accepted · 2026-12-14
- **Decision:** the app uses Supabase's new API keys, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_…`) and `SUPABASE_SECRET_KEY` (`sb_secret_…`), instead of the legacy `anon` and `service_role` JWT keys, which Supabase is retiring (its documentation gives end of 2026 or early 2027). They map to the same Postgres roles, so `DATABASE.md` and its RLS policies do not change: the secret key still acts as `service_role`.
- **Where they live:** Vercel's environment variables (Production and Preview; the secret key marked Sensitive) and, for local work, an untracked `.env.local`. They never go into the repository or the chat.
- **As connected (2026-12-14):** you linked Supabase through Vercel's Supabase integration, which set the three variables the app uses, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` (Sensitive), for **Production only**. It also set legacy keys (`SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`) and direct Postgres URLs (`POSTGRES_*`), which the app does not read; they stay because the integration manages them. Previews have no database on purpose: a preview must never write to the production waitlist, so the waitlist form shows itself as unavailable there and is tested against a local or mocked client.

## ADR-022 · The Taylor lab: a timeline of orders, exact references, and option labels · accepted · 2026-12-14
- **Model:** seven functions (sin x, cos x, eˣ, ln(1 + x), 1/(1 − x), arctan x, √(1 + x)), a center a ∈ [−0.9, 0.9] in steps of 0.1, where every one of them is analytic, and an order n ≤ 20. The coefficients come from closed forms written with arithmetic and `dmath` only (arctan's through powers of 1/(a + i)), so they are the same bits in every engine. Each function has a fixed plotting window wide enough to show where its series stops converging.
- **Timeline without an ODE:** the run's timeline holds the order shown at each frame. Each of the orders 0 … n gets an equal share of the run; it is held for the first half, then the next term grows in (smoothstep). The scene precomputes f, every partial sum and the Lagrange bound on 481 points, so `draw` only reads. One second per order at 50 frames a second. **Deferred:** the center sweep proposed in SIMULATIONS.md. It would need a set of curves per frame instead of per order, and the order sweep already carries the lesson; reconsider with video mode.
- **One canvas, four panels:** f and Tₙ; log₁₀|f − Tₙ| on the same x scale, with the Lagrange bound drawn only while a whole order is held (between orders the curve is not a Taylor polynomial); the complex plane with the disc of convergence, the singularities and the radius to the nearest one; and a note naming that singularity. An error below 10⁻¹⁵·max(1, |f|) is rounding, so it is drawn on the plot's floor instead of as noise. The note wraps by character count (the contract has no `measureText`), and in landscape it keeps at least 120 px.
- **The reported error is a tail sum:** the description gives |f − Tₙ| halfway to the edge of convergence (or 1 from the center), summed from the omitted terms. Computed as f − Tₙ it would be rounding at the size that matters: sin x at x = 1, order 15, is 2.8 × 10⁻¹⁵ off, about 25 times sin 1's own rounding.
- **References:** SymPy 1.14 and mpmath 1.3 (pinned in `science/requirements.txt`). Coefficients come from exact derivatives at the exact double value of each center: −0.9 as a double is not −9/10, and at order 20 the difference reaches 4 × 10⁻¹⁴ relative. The fixture holds 735 coefficients, T₁, T₅ and T₂₀ at 21 points for 21 cases, and |f − Tₙ| at the described point, all at 50 digits. The Python tests also check the radius against the root test (orders 300 to 400, within 4%) and the Lagrange bound in 50-digit arithmetic. The TypeScript tests measure the coefficients within 10⁻¹⁴ (of |cₖ|, or of the natural scale 1/k! or 1/(kRᵏ) where cancellation makes cₖ small), the partial sums within 10⁻¹⁴ of the size of their terms, the reported error within 10⁻¹⁴ of itself down to 9 × 10⁻²², f within 2 ulps, and the bound at more than 10⁴ points and every order.
- **Menu options get their own messages:** a select's options were labeled `sims.<id>.params.<param>.<option>`, which next-intl cannot hold next to the menu's own label `sims.<id>.params.<param>`. They now live at `sims.<id>.options.<param>.<option>`, and a test requires a label for every option in both languages.
- **The article** computes its numbers too: order 16 is the first whose bound for ln 1.5 is below 5 × 10⁻⁷ (a test finds it with plain arithmetic and sums the alternating tail by hand), arctan's interval about a = 1/2 is (−0.618, 1.618), and at x = −0.6 Lagrange's bound for ln(1 + x) at order 20 allows 238 against a true error of 2.5 × 10⁻⁶. The article says so: left of −1/2 this form of the remainder cannot prove a convergence that is there.
- **Cost:** the Taylor page loads 209 KiB of gzipped JavaScript, like the pendulum and Lorenz pages, with only its own module.

## ADR-023 · The waitlist: one table, consent first, and a gate until the notice is approved · accepted · 2026-12-14
- **Data:** one table, `public.waitlist` ([migration](../supabase/migrations/20261214120000_waitlist.sql)), matching the draft schema: email (citext, unique, so `Ana@x.co` and `ana@x.co` are one person), the page's language, an optional role and campaign source, and the version and time of the consent. No name, no IP address, nothing sensitive. `country` stays in the table but the form does not ask for it yet: one field fewer.
- **Who can touch it:** RLS on with no policies, and `revoke all` from `anon` and `authenticated` as a second lock. Only the server action writes, with `SUPABASE_SECRET_KEY` in `src/lib/supabase-server.ts`, which imports `server-only` so a client bundle that reaches it fails to build. Nothing reads the list from the app; you read it in the Supabase dashboard.
- **Consent (Law 1581, GDPR art. 6.1.a):** an unticked checkbox that names the purposes and links to the notice; the server refuses a sign-up without it. The row stores `CONSENT_VERSION` (`src/lib/legal.ts`, the notice's date), so changing the notice means a new version and every row says which text its owner accepted. Single opt-in for now: confirming by email needs the email provider (P-5); add double opt-in with it.
- **Spam without Redis:** a hidden `company` field people do not see, a minimum of 2 s between the page loading and the form being sent (skipped when JavaScript is off, so the form still works), zod validation, and the unique constraint. Spam and an email already on the list get the same "you're on the list" answer as a new sign-up, so the form never reveals who is on it. The server logs only Postgres error codes, never an email.
- **The privacy notice** is `content/legal/privacy/{es,en}.mdx`, at `/es/privacidad` and `/en/privacy` (noindex). The controller's details come from `CONTROLLER` in `legal.ts`: the name, domicile, address, email and phone that Decree 1377 (art. 13) asks for, and not the cédula, which it does not ask for and which is risky to publish; and a test requires both languages to have the same sections, items and fields. Processors named: Supabase Inc. and Vercel Inc., both United States companies; the notice says the database is outside Colombia without naming the region, which was not confirmed. Retention: until revoked, at most 24 months, and deleted if Phasorama never opens. Adults, or minors with their guardian's authorization.
- **Gate:** `legalLive()` hides the form, the footer link and the notice in production until `LEGAL_APPROVED` is `true` **and** every field of `CONTROLLER` is filled in; previews and local builds show them, marked as a draft. Previews have no database (ADR-021), so there the form answers "not open yet". Opening it is a one-line change that needs your approval of the texts.
- **Opened and closed again (2026-12-14):** you approved the texts and gave the controller's details, and the form went live; the first test sign-up in production was not stored (the form gave its generic error), so `LEGAL_APPROVED` went back to `false` within minutes. The likely causes are the table not existing yet in Supabase, or the project not giving new tables to the API's roles; the migration now grants `insert` to `service_role` itself and can be run again safely. You ran that version in the Supabase SQL editor the same day, and the waitlist reopened.
- **Not legal advice:** the texts follow the law's requirements as I read them; a lawyer's review before opening is cheap insurance.

## ADR-024 · Open to search engines · accepted · 2026-12-14
- **Decision:** with the landing page, the three simulation pages and the waitlist live, the site is indexable. You approved it on 2026-12-14.
- **Canonical host:** `https://www.phasorama.site` (`SITE_URL` in `src/lib/site.ts`). The apex `phasorama.site` redirects to it, and canonical links used to point at the apex, that is at a redirect; they now point at the page that answers. The unused `NEXT_PUBLIC_SITE_URL` variable is gone.
- **Only production is indexable:** `robotsFor(VERCEL_ENV)` gives `index, follow` in production and `noindex, nofollow` elsewhere, and `/robots.txt` disallows everything outside production, so a preview never competes with the real page.
- **Sitemap:** `/sitemap.xml` lists each public page in both languages (home, every simulation page, and the privacy notice while it is published), each with its translations and the English page as `x-default`. It has no `lastModified`: there is no honest per-page date to give. Paths come from the router's own localized-pathname table.
- **Search Console:** a domain property for `phasorama.site`, verified by a `google-site-verification` TXT record at the apex, added through Vercel's DNS on 2026-12-14. Keep the record: removing it un-verifies the property. You submit `sitemap.xml` there; it shows which searches find the site.

## ADR-025 · The cross-engine determinism check · accepted · 2026-12-14
- **What it proves:** the golden digests (ADR-001) are taken in Node, which is V8. A CI job, `cross-engine`, bundles the same harness (`goldenOf` in `packages/sims/test/harness.ts`) for the browser with Vite and runs it in Chromium (V8), Firefox (SpiderMonkey) and WebKit (JavaScriptCore) through Playwright. It fails unless every engine reproduces every golden file bit for bit: the timeline numbers and the draw commands of the first, middle and last frames of every preset. So a share link or a video script gives the same frames on any reader's browser, not only on ours.
- **Why it can pass:** simulations use `dmath` for everything IEEE 754 does not pin down (trigonometry, exponentials, logarithms), text layout is estimated by character count instead of `measureText`, and numbers are formatted by our own code instead of `Intl`. This job is what catches a slip.
- **Run it locally:** `pnpm --filter @phasorama/sims exec playwright install chromium firefox webkit`, then `pnpm --filter @phasorama/sims cross-engine` (or name one engine). Changing a digest by hand makes it fail, so it is not vacuous.
- **Not in `pnpm check`:** it needs the three browsers (about 400 MB), so it runs as its own CI job in parallel with the others.

## ADR-026 · The owner's panel at /admin · accepted · 2026-12-14
- **What it shows:** the waitlist (totals, sign-ups per day in Bogotá time, by language, profile and `utm_source`, the 50 latest, and a CSV of all of it), Umami's numbers for 7, 30 or 90 days (visitors, visits, page views, bounce rate, time per visit, each against the previous period; visits per day; top pages, referrers, countries, and the `play`/`preset` events; people on the site now), the deployed commit, and links to Umami, Supabase, Search Console, Vercel and GitHub. Spanish only, outside the localized routes.
- **Login:** one password in `ADMIN_PASSWORD` (Vercel, Production, Sensitive), at least 16 characters or the panel stays off. A correct password sets an HttpOnly, Secure, SameSite=Strict cookie scoped to `/admin`, valid 12 hours, signed with HMAC-SHA-256 under a key derived from the password, so a new password ends every session. Comparisons are constant-time; a wrong guess waits 0.8 s and is logged without the guess. There is no rate limiter (no Redis, ADR-007): the password's length is the defense, so a password manager's random one is the advice. Chosen over a Supabase magic link because that needs Auth's redirect URLs and email sending set up, and over Vercel's deployment protection because on Hobby it guards whole deployments, not one path. When accounts arrive (Phase 2), the panel can move to an `is_admin` profile flag.
- **Data access:** server only. The waitlist is read with the secret key; that needs `select`, which the first migration did not grant, so `20261215120000_waitlist_read.sql` grants it to `service_role` only (tested: browsers still get nothing). Umami is read from `https://api.umami.is/v1` with `UMAMI_API_KEY`; its answers are parsed defensively because the API's shape changed between Umami 2 and 3 (`{value, prev}` totals then, plain numbers and `comparison` now; checked against Umami 3.5's source, since its documentation site is not reachable from the build session). Without a key the panel links to Umami instead. Umami Cloud did not show an API-keys page on your plan (2026-12-14), so for now the visits live in Umami's own dashboard; self-hosted Umami disables its own key system in cloud mode, so Cloud's keys are a separate, plan-dependent feature. Vercel Web Analytics was considered as a replacement and kept out: it has no read API to show its numbers here either, custom events (`play`, `preset`) need Pro, and the privacy notice names Umami.
- **Never cached, never indexed:** `Cache-Control: private, no-store` and `X-Robots-Tag: noindex` on `/admin/*`, `noindex` metadata, and the route is left out of the sitemap. The CSV defuses cells a spreadsheet would run as formulas.
- **Your own visits:** the first time the panel opens in a browser it sets Umami's `umami.disabled` key in that browser's localStorage, which makes Umami's tracker send nothing from it, on the whole site; a switch in the panel turns counting back on. Do it once on each phone or computer you use.
- **Not yet:** deleting a person from the panel (done in Supabase for now), Search Console numbers (would need Google sign-in), and alerts.

## ADR-027 · Subscriptions with Paddle Billing, sandbox only · accepted (your instruction) · 2026-12-15
- **Your decision:** "Monta la estructura de suscripciones de Phasorama con Paddle Billing, en modo sandbox y sin activar cobros reales". Paddle is the merchant of record (P-2), and Pro costs US$6 a month or US$48 a year (P-3). Both prices are configurable.
- **Plans** (`apps/web/src/lib/billing/plans.ts`, the one place to change them):
  - **Free:** the pendulum and the Lorenz attractor with their articles.
  - **Pro:** every simulation (today, that adds Taylor), plus the quizzes and course paths once they exist.
  - The pricing page marks the quizzes and course paths "coming soon", so no plan advertises something that is not built.
  - Prices are in US cents, and a yearly plan is 33% cheaper than twelve months (rounded down, never overstated).
  - The Latin-American regional price in the old P-3 proposal is not built; `plan_prices.region` keeps room for it.
- **Database** (`supabase/migrations/20261215130000_accounts_billing.sql`; it adds tables, functions and one trigger, changes nothing that exists, and is safe to run again):
  - `profiles`, created on sign-up by a trigger, with existing accounts back-filled.
  - `plans`: `free` and `pro`.
  - `subscriptions`, written only by the webhook.
  - `plan_prices`, mirrored from Paddle.
  - `billing_events`: the idempotency key plus the audit log.
  - `current_plan()`, the single answer to "is this person paying?". It returns Pro while a subscription is active or trialing (with 2 days of tolerance for a late renewal webhook), or `past_due` within a 7-day grace period.
  - `apply_subscription_event()`, which runs in one transaction. A repeated event is a no-op, and an older event never rolls state back. An event with no matching account is logged with an error, not retried.
  - Privileges are stated outright. Browsers read only the plans, the active prices, and their own profile and subscription.
  - Covered by 8 PGlite tests (`apps/web/test/billing-db.test.ts`).
  - The draft's `plan_entitlements` is not built yet. Today the only thing Pro opens is simulations, which `plans.ts` decides. Quotas arrive with saved experiments (Phase 2).
- **Who sees it** (variable `BILLING`):
  - **`off`** (the default): the site as it was. No prices, no accounts, every simulation open.
  - **`owner`**: everything works, but only in a browser signed in to the owner's panel.
    - The panel login now also sets a second cookie, `phasorama_owner`, on the whole site.
    - That cookie is signed with its own key, HttpOnly, Secure and SameSite=Lax, so it survives arriving from the sign-in email or from Paddle.
    - It cannot open the panel. The panel's own cookie keeps `/admin` and SameSite=Strict.
  - **`public`**: everyone. This needs `BILLING_LEGAL_APPROVED` in `src/lib/legal.ts`; until then `public` acts as `owner`.
  - Billing is also off whenever the database variables are missing, as in previews (ADR-021).
- **Never live by accident:**
  - `PADDLE_ENVIRONMENT` is the constant `"sandbox"`; Paddle.js is set to the sandbox before it initializes.
  - Keys Paddle marks as live (client tokens `live_…`, API keys `…_live_…`) are refused before any call.
  - The panel says so if one is pasted.
  - Going live is a separate code change that needs your approval.
- **Accounts:**
  - Sign-in is an emailed one-time link from Supabase Auth, using `@supabase/ssr` and the PKCE flow. There is no password to store.
  - The link opens `/auth/callback`, which only redirects to a page of this site.
  - The form has an unticked box accepting the terms and the privacy notice. The versions accepted (`terms_version`, `privacy_version`) are kept in the account's metadata.
  - The link must be opened in the browser that asked for it.
- **The Pro gate:**
  - `proxy.ts` checks every page request before any cache.
  - When billing is visible and the address is a Pro simulation (both languages' paths and slugs, in any combination), it asks `current_plan()` with the visitor's session.
  - Without Pro, it serves `/[locale]/locked/[simId]` in place of the simulation, with `Cache-Control: private, no-store`. The browser keeps the simulation's address, and Next's prefetches go through the same check.
  - For signed-in visitors the proxy also refreshes the Supabase session cookies.
- **Checkout and portal:**
  - Paddle.js loads from Paddle's CDN only when "Go Pro" is clicked.
  - The overlay checkout carries the account's id as custom data, which Paddle copies onto the subscription; the email is fixed to the account's.
  - "Manage subscription" opens a one-time session in Paddle's customer portal, where the subscriber cancels, switches between monthly and yearly, or changes card.
- **Webhook** (`/api/paddle/webhook`):
  - Only deliveries signed with `PADDLE_WEBHOOK_SECRET` are read. The signature is HMAC-SHA-256 over `ts:body`, with 5 minutes of tolerance, and both signatures are accepted while a secret rotates.
  - Subscription events go to `apply_subscription_event`: `created`, `activated`, `updated`, `trialing`, `past_due`, `paused`, `resumed` and `canceled`.
  - `transaction.completed` and `transaction.payment_failed` are logged for the panel; access follows the subscription events alone.
  - The plan comes from the price's `custom_data`, set by the sync, or else from `plan_prices`. A price linked to no plan is logged with an error rather than guessed.
  - Only ids and states are stored, never names, emails or addresses.
  - A database error answers 500, so Paddle retries.
- **The owner's panel** gains a subscriptions section:
  - The billing state, whether each Paddle variable is set (never its value), and whether the legal texts are approved.
  - A **"Sincronizar precios con Paddle"** button. It creates the Pro product and the two prices in the sandbox, archives a price whose amount changed (only after its replacement exists), and mirrors the active prices into `plan_prices`. Running it again changes nothing.
  - Accounts, Pro accounts, conversion to Pro, monthly recurring revenue (yearly plans counted as a twelfth), monthly against yearly subscriptions, new and canceled subscriptions in the period, and failed payments.
  - The 20 latest Paddle events.
  - Pro is counted by the same rule as `current_plan()`.
- **Legal texts** (drafts, yours to approve; a lawyer's review is advised before real charges):
  - Terms of service, at `/en/terms` and `/es/terminos`.
  - A refund policy, at `/en/refunds` and `/es/reembolsos`: a full refund within 14 days of any charge, no questions asked.
  - A section of the privacy notice on accounts and payments.
  - Paddle needs public terms, refund and privacy pages before it approves the domain for live payments.
  - Until `BILLING_LEGAL_APPROVED` is true, all three show only in previews and local runs. Production answers 404 for the first two and leaves the new section out of the privacy notice.
- **Checked:**
  - 31 browser checks against the production build with a local stand-in for Supabase:
    - nothing changes without the owner's cookie;
    - the owner's cookie, the lock and the URL kept;
    - pricing in both languages, the sign-in request and its metadata;
    - Paddle.js set to the sandbox, and the checkout's arguments;
    - Pro opening the simulation, the account page, the legal pages, and logout.
  - The webhook over HTTP: a valid signature applies the event; a wrong secret or an old timestamp gets 401; unknown events are ignored; a payment is logged.
  - Unit tests with a stand-in for Paddle's API cover the sync and the portal.
  - The browser checks caught one bug, now fixed: React clears a form after its server action returns, so a sign-up with an error lost the email typed. Both the sign-in form and the waitlist form now give back what was typed.
  - Paddle and Supabase themselves are not reachable from the build session, so the real sandbox run is yours (README, "Testing subscriptions").
- **Known limits:**
  - Supabase's built-in email sender only delivers to members of your Supabase organization, so other people cannot sign in until a custom SMTP is set up (P-5). That is fine for the owner test, and needed before `public`.
  - `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN` is read when the site is built, so set it before a redeploy.
  - Static pages show the pricing and account links only when billing is public.
- **Lighter pages:** the browser used to receive every translated text. It now gets only those its interactive parts use: the player, the simulations and the waitlist from the layout, plus pricing and sign-in from their own pages. A test keeps that list in step with the components. As a result the home page fell from 18.7 to 16.5 KB and the pendulum page from 29.8 to 25.8 KB (gzip), less than before this change.
- **Sandbox run-through, 2026-12-15:** with `BILLING=owner` in production you signed in by email link, paid with Paddle's test card, saw the account turn to Pro (monthly, active) through the signed webhook, and canceled in Paddle's portal. The price sync created the product and both prices in the sandbox. No real money moved. The thank-you notice now says Pro is ready when it already is.
- **Account icon (your request, 2026-12-15):** every page header has an icon at the top right. Signed out, it is a blue button that reads "Iniciar sesión" ("Entrar" on phones, where the language switch shrinks to "EN"/"ES" so everything fits from 320 px); signed in, it shows the email's initial and opens a menu with the email, the plan, "your account and subscription", pricing and sign-out. The pages stay static: the icon asks `/api/me` from the browser, and only when a Supabase session cookie is there, so ordinary visitors make no extra request. While `BILLING=owner` it shows only in the owner's browser, found by a readable hint cookie set at panel login (it grants nothing; the server still checks the signed owner cookie). **No profile photo for now:** it would need file storage, size and type checks, moderation of what people upload and a new paragraph in the privacy policy, for little use in a learning site. The initial does the job; a photo can come later if users ask.
- **Commercial note:** charging before validating that students want the product is early. While billing stays in the sandbox and off for the public, it costs nothing. The data to watch first is still the waitlist and the beta.

---

## ADR-028 · Sign-in emails through Resend, from phasorama.site · accepted (your instruction) · 2026-12-15

**Context.** Supabase's built-in sender only delivers to members of the project's team, a few emails an hour. With it, a visitor who asks for a sign-in link never gets it, so accounts cannot open to the public on it (P-5).

**Decision.** Supabase sends its auth emails through Resend's SMTP server, from `no-reply@phasorama.site`, under the name Phasorama.
- **Why Resend:** a free tier that covers the beta (about 3,000 emails a month and 100 a day, per third-party listings; check resend.com/pricing), a ready guide for Supabase, and DNS records that Vercel's DNS, where the domain lives, accepts as they are.
- **Domain records** (SPF and bounce MX on `send.phasorama.site`, DKIM on `resend._domainkey`, and Resend's `rsend` CNAME) prove to inboxes that the mail is ours, so it lands outside spam. A DMARC record (`_dmarc`, `p=none`) adds the policy Gmail and Yahoo expect, reporting only, rejecting nothing. These values are public by nature. Done on 2026-12-15: Claude created the domain in Resend (region us-east-1, open and click tracking off, since click tracking would rewrite the sign-in link), added the five records through Vercel's API, and Resend verified the domain within minutes.
- **Credentials:** the Resend API key is Supabase's SMTP password. It is pasted by the owner into Supabase (or filled in by Resend's Supabase integration) and never enters the repository, Vercel or the chat.
- **One template in both languages:** `supabase/templates/sign-in-link.html`, pasted as both "Magic link" (returning accounts) and "Confirm signup" (new ones). It reads the `locale` the site stores in the account's metadata and writes Spanish for `es`, English otherwise. Tested by rendering it with Go's `html/template` and `text/template`, the engine Supabase uses, for `es`, `en`, a missing locale and empty metadata. The subject is bilingual and fixed, since the language is only known inside the body.
- **Privacy:** the privacy notice names Resend (Plus Five Five, Inc., United States) as the sender of the sign-in emails, from version `2026-12-15.2` (the same day's earlier version named Supabase, which was true until the switch).

**Status, 2026-12-15.** Connected through Resend's Supabase integration, which created its own API key and filled in Supabase's SMTP settings; the sender is `"Phasorama" <team@phasorama.site>`. You kept Supabase's default wording (English only); the bilingual template in `supabase/templates/` stays ready if you want it. The first two emails (a sign-in link and a sign-up confirmation) were delivered. Receiving is off, so a reply to that address goes nowhere. **Consequences.** The owner's sign-in keeps working the same, now from Phasorama's own address, and anyone can receive a link. If Resend's limits are ever reached, Supabase's rate limit (Authentication, Rate Limits) caps the emails an hour so the account is not blocked.

## ADR-029 · Sandbox and live Paddle kept apart, and a preview mode for Paddle's review · accepted (your instruction) · 2026-12-15

**Context.** You asked to leave real billing working before the content work. Paddle's live account is a separate sign-up with its own keys, prices and customer ids. Before it charges anything it reviews the business and the website, which must show its prices to anyone. Until now the code refused live keys outright and stored every row as provider `paddle`.

**Decision.**
- **One variable picks the Paddle environment:** `PADDLE_ENVIRONMENT=live` sends API calls to `api.paddle.com` and loads Paddle.js in production mode. Anything else, or nothing, means the sandbox, as today. A key or token from the other environment is refused, never used: live keys contain `_live_` and live client tokens start with `live_`; sandbox ones contain `_sdbx_` or start with `test_`. The panel names the environment in use, and while it is live it says "EN VIVO: cobros reales a tarjetas reales".
- **Sandbox and live data never mix:** rows carry the provider `paddle_sandbox` or `paddle`. The webhook, the price sync, the pricing and account pages, the Pro gate and the panel read only the rows of the environment in use. A test subscription can never open Pro once the site is live, and sandbox prices are never shown as real ones.
- **Migration** `supabase/migrations/20261216120000_paddle_environments.sql` (adds, deletes nothing):
  - relabels the existing rows, all from the sandbox, from `paddle` to `paddle_sandbox`, once; a mark in a new private table, `schema_marks`, makes a second run change nothing;
  - adds `current_plan_in(provider)`: the rules of `current_plan()`, limited to one environment;
  - until it runs, the code falls back to `current_plan()`, so the sandbox keeps working as now;
  - covered by 4 more PGlite tests.
- **`BILLING=preview` ("vitrina"):** everyone sees the pricing page and the pricing link, with "Subscriptions open very soon" in place of the buy button. Since 2026-12-15 (your request: "el plan es cuanto antes ponerlo a la venta") everyone can also create an account and sign in, with the "Iniciar sesión" button in every header; nothing is locked, and only the owner can pay. This is what Paddle's domain review needs, without opening sales. Like `public`, it needs the approved legal texts.
- A change to `BILLING` or to the Paddle variables takes effect at the next deploy, because the home and simulation pages are built once.

**Go-live checklist.** Steps marked ✋ spend money, change payment settings or start real charges, so they wait for your explicit approval.
1. Run the migration above in the Supabase SQL editor.
2. Sign up at vendors.paddle.com (live), complete the business and identity checks, add payout details.
3. ✋ Set `BILLING=preview` and redeploy, so the reviewers see the prices; ask Paddle to approve phasorama.site.
4. Once approved, in live Paddle: create the Pro product at US$6/month and US$48/year; set the default payment link to `https://www.phasorama.site/en/pricing`; create an API key (write on products, prices and customer portal sessions), a client-side token (`live_…`) and a notification destination for `https://www.phasorama.site/api/paddle/webhook` with the sandbox one's events.
5. ✋ Upgrade Vercel to Pro (P-1: Hobby does not allow commercial use).
6. ✋ In Vercel: replace `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET` and `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN` with the live ones, add `PADDLE_ENVIRONMENT=live`, redeploy, and sync prices from the panel.
7. ✋ Set `BILLING=public` and redeploy. Buy Pro once with a real card, check the account page and the panel, then refund it from Paddle.
8. Delete the sandbox notification destination.

**The waitlist is closed (2026-12-15, your request).** The home page invites people to create a free account instead; accounts are the list now. The form, its server action and its code are gone; the `waitlist` table and its rows stay, still shown and exportable in the panel, and the privacy notice says the list is closed (version `2026-12-15.3`).

**Consequences.** This deploy changes nothing for visitors (`BILLING=owner`, sandbox). Going back to the sandbox means putting back the sandbox keys and removing `PADDLE_ENVIRONMENT`; live rows stay stored and unused. **Commercial note:** today Pro opens one simulation (Taylor) plus features marked "coming soon". Paddle's reviewers and buyers may find that thin; more Pro content before `BILLING=public` would make the offer easier to approve and to sell.

## ADR-030 · Learning paths: disciplines, courses, units and lessons · accepted (your instruction) · 2026-12-15

**Context.** You asked (2026-12-15) to restructure Phasorama as Discipline → Course → Module → Unit → Lessons. Every unit has six parts: introduction and objectives, foundations, mathematical development, verification, laboratory and synthesis. You also asked for reusable data-driven components, all existing simulations migrated with nothing valuable lost, progress tracking and a complete validation, with the pendulum as the reference unit. Until now each simulation had one page with one article (ADR-019).

**Decision.**
- **The map** (`apps/web/src/content/learn/catalog.ts`):
  - 4 disciplines (Physics, Mathematics, Complex systems, Biophysics and mathematical biology), 34 courses, their modules and their units.
  - A unit with pages is written `{ unit: id }` and defined in `units.ts`. Every other unit stays on the map with a status: "soon" (2 units, shown as "Próximamente") or "planned" (31, "Planificado").
  - A course or discipline counts as available only as far as its best unit, so nothing can pass for finished before it is.
  - Pages exist for the 4 disciplines, and for the courses and units that have something available: 3 courses, 3 units and 16 lessons per language. With `/learn` and `/progress`, that is 56 pages. Planned courses have no pages.
- **Addresses:**
  - `/en/learn/<discipline>/<course>/<unit>/<lesson>` and `/es/aprender/<disciplina>/<curso>/<unidad>/<lección>`, with slugs translated per language.
  - Modules group units on the course page but are not part of the address.
  - Progress lives at `/en/progress` and `/es/progreso`. Every header now has a "Courses" link.
- **The three units today:**
  - Simple pendulum (Physics › Classical mechanics): 6 lessons, free. It is the reference unit.
  - Lorenz attractor (Complex systems › Chaos theory): 5 lessons, free.
  - Taylor polynomials (Mathematics › Differential calculus): 5 lessons, Pro, with its first lesson as a free preview.
- **The six parts:**
  - The unit page is part A: introduction, applications, objectives, prerequisites and the list of lessons.
  - Each lesson has a kind: concepts (B), derivation (C), analysis (D: interpretation and prediction), lab (E), and assessment (F: summary, key equations, common mistakes, final assessment and next units).
  - Verification is not left for the end: every lesson asks its own questions at the point where each idea appears.
- **Content kept apart from presentation:**
  - Prose: `content/learn/<unit>/<nn>-<lesson>.<locale>.mdx`.
  - Questions: `content/learn/<unit>/questions.yaml`, with both languages side by side.
  - Numbers: `values.ts`, computed from the same models the simulations run, so lessons never contain hand-typed numbers.
  - Structure: `units.ts`.
  - Lesson blocks (`components/learn/mdx.tsx`): concept sections, derivations, worked examples, definitions, assumptions, key ideas, summaries, key equations, common mistakes, checks, figures, interactive graphs, knowledge checks, the final assessment, compact simulations, the laboratory and its experiments.
  - Pages are built from catalog data and shared components: breadcrumbs, introduction, objectives, prerequisites, module list, status badges, table of contents, lesson navigation and progress meters.
  - The authoring guide is `docs/LEARNING.md`.
- **Questions:**
  - Three types: choice, true/false and numeric. Five kinds: concept, interpretation, prediction, problem and graph analysis.
  - Every answer, right or wrong, has its own feedback. A wrong one says what it confuses and how to reason instead.
  - A numeric question names a computed number as its answer and is never typed by hand. The tolerance is relative, 1% by default. Both decimal marks and a trailing unit are accepted.
  - Wrong results that come from a known mistake (for example, a forgotten factorial) get their own explanation. Any other wrong result gets a hint and, on request, the worked solution.
  - 70 questions in all: pendulum 27, Lorenz 23 and Taylor 20. Of these, 9, 8 and 7 form the final assessments.
  - Question text and TeX are rendered to HTML on the server, with KaTeX in strict mode.
- **Laboratories:**
  - The lab lesson runs the full player with a readout of the numbers that matter:
    - Pendulum: the period against the small-angle period.
    - Lorenz: the equilibria and their stability.
    - Taylor: f(x), Tₙ(x), the true error, Lagrange's bound and the radius.
  - Numbered experiments each have a "Load it in the laboratory" button. Their parameters are checked against the simulation's schema at build time.
- **Progress:**
  - Kept in the browser (localStorage): lessons visited and completed, answers with attempts and first-try results, and each final assessment's score.
  - `/progress` shows every unit's progress and can reset one unit.
  - The model is a pure list of events (`lib/learn/progress.ts`). Syncing it to the account later means storing the same events, which needs a new table and a migration. That waits for your approval (P-10).
- **Access:**
  - Pendulum and Lorenz are free. Taylor is Pro, except its first lesson.
  - The proxy shows the locked page at the lesson's own address to anyone without Pro. It follows ADR-029's rules: with `BILLING=public` it applies to everyone; until then, only to the owner.
  - **No lesson is locked by order.** "Locked" means Pro-only. The suggested order is shown and completed lessons are marked, but anyone can jump ahead or go back, which is what university students do.
  - Pro marks ("needs Pro", "· Pro") appear only once billing is public, because these pages are built once. In preview mode no one sees them, not even the owner, although the owner does meet the gate itself.
- **Old addresses:** `/en/simulations/<slug>` and `/es/simulaciones/<slug>` answer 308, a permanent redirect, to the same unit's laboratory in the same language. The sitemap lists the learning pages anyone can read; the locked page is `noindex`.
- **Migration:**
  - The three simulation articles were moved into the lessons and expanded. Nothing was deleted without first being moved.
  - Removed: `content/sims/`, `sim-pages.ts`, `articles.ts` and the old simulation page.
  - ADR-019's addresses and its article files are superseded. Its rules still apply: strict KaTeX, no hand-typed numbers, and its Player.
- **Tests:**
  - For every unit and both languages, content tests check that:
    - every inline question is asked exactly once, in the same lesson in both languages;
    - both languages have the same blocks, equations and values, in the same order;
    - each final assessment has at least 5 questions of at least 2 types;
    - the known wrong answers of each numeric question can be told apart within its tolerance;
    - every experiment's parameters are valid;
    - values differ between the languages only in the decimal mark;
    - the worked examples and answers agree with the SciPy references or are recomputed by hand.
  - Logic tests cover grading, progress and rendering.
  - A local browser check:
    - crawled all 56 pages and 62 internal links;
    - answered questions in both languages, and loaded an experiment in each laboratory to check its readout;
    - checked the gate as the owner, the redirects, a phone screen and the console.

**Fixes found on the way.**
- **Taylor's true error, far from the center:** the readout added up the omitted terms even past half the radius, where that sum is no longer exact. There it now uses |f − Tₙ| directly, with a test.
- **A KaTeX mismatch that was live in production:**
  - rehype-katex brought its own KaTeX 0.16 while the pages loaded 0.19's stylesheet, which does not style the older markup.
  - The result: subscripts sat on the baseline, and inline math broke at odd places on phones.
  - The fix: a pnpm override pins a single KaTeX (0.19.1), and a test checks it. The KaTeX version is now part of the MDX loader's options, so Vercel's build cache compiles the lessons again whenever it changes.
- English spelling is American throughout.

**Consequences.**
- A new unit is now mostly content: its entry in `units.ts` and `catalog.ts`, its values, its MDX files and its questions. The tests catch most mismatches between the languages.
- Progress does not follow a student across devices until P-10.
- **Commercial note:** Pro now opens one unit of 5 lessons (Taylor). That is thin for US$6 a month. More Pro units before `BILLING=public` would make the offer easier to approve and to sell.

## ADR-031 · Phase 1 corrections: an honest stopwatch, predictions before results, free without an account · accepted (your instruction) · 2026-12-15

**Context.** Your review (2026-12-15) found two problems. "How we tested this" promised the pendulum's measured period to one part in 10^8, while the laboratory showed 4.9×10⁻⁷ at 170°. And the experiments printed the result next to the prediction, so a student could read it instead of predicting it.

**Decision.**
- **The stopwatch** (`measuredPeriod`, `packages/sims/src/pendulum/model.ts`):
  - The cause: the 10^8 figure came from a test with frames every 4 ms and cubic interpolation, averaged over several periods. The laboratory draws a frame every 20 ms and placed each crossing of θ = 0 on a straight line between two frames: 4.9×10⁻⁷ at 170°, and up to 1.2×10⁻⁴ for the shortest pendulums under the strongest gravity.
  - The fix: the frame interval that holds a crossing is integrated again with the same RK4 steps, which reproduces the stored frames bit for bit (a test checks it), and the crossing is placed inside its 1 ms step with the cubic Hermite interpolant of the angle and its velocity. At 170° the error is now 1.3×10⁻¹⁰.
  - New tests build runs exactly as the web Player does (a preset, then the sliders) over the corners of every control: g from 1 to 25, L from 0.1 to 5, amplitudes from 1° to 179° and pushes of ±30 rad/s.
  - The claims now say what they cover. The period: within 10⁻⁹ for L ≥ 1 m, and within 10⁻⁶ for any setting. The twin's period: within 10⁻⁸. The energy: within 10⁻¹⁰ at L = 1 m on Earth, and 10⁻⁷ for any setting. The twin against the exact linear solution: within 10⁻⁹ at L = 1 m on Earth, and 10⁻⁶ for any setting.
  - Lorenz and Taylor were checked the same way. Their claims already used the laboratory's own settings, so nothing changed there.
- **Predictions before results** (`<Reveal>`, `components/learn/Reveal.tsx`):
  - Every experiment of the three laboratories, 18 in all, now asks a prediction before its setup button. "Observe", "Explain" and anything else that gives the result away sit in a block that stays closed until that prediction is answered.
  - A "See the explanation" button opens it sooner, and closes it again, for anyone who would rather not predict.
  - Accessibility: it follows the WAI-ARIA disclosure pattern. The button has `aria-expanded` and controls the block right after it, so focus stays where it was and the revealed text is the next thing to read. An answer given on this visit is announced through a polite live region. An answer restored from an earlier visit opens the block silently.
  - Ten "Predict" bullets that printed the result became questions, each with feedback for every answer in both languages: pendulum 3, Lorenz 3 and Taylor 4. In Taylor's "When the bound gives up", the existing question gives the numbers away, so it moved inside the block, after the new prediction. Two existing questions that already came before an experiment changed kind to "prediction". That makes 80 questions: pendulum 30, Lorenz 26 and Taylor 24.
  - A content test checks every experiment in both languages: one `<Reveal>`, opened by a prediction asked just before it, and nothing before it but the setup and that question.

- **Free without an account** (home, pricing):
  - The code already let anyone use the free units without an account, with progress kept in the browser. The home page said otherwise: "Create your account" came first.
  - Home: "Start for free, no account needed". The main button explores the free units; creating an account is secondary, and optional.
  - Pricing: the Free plan lists "No account needed: your progress is saved in this browser", and its tagline says "Complete units, at no cost".
  - Legal texts: the terms described Free as "some simulations with their articles" and put quizzes under Pro, and the privacy notice did not mention the progress kept in the browser. The new wording, in both languages, is in `docs/proposals/2026-12-15-legal-free-without-account.md`; you approved it on 2026-12-15. The terms are now version `2026-12-15.2` and the privacy notice `2026-12-15.4`. Both changes give the reader more, so no 30-day notice applies.
- **Found on the way:**
  - A numeric question's unit of measurement ("s", "m/s") replaced the learning unit its answers are recorded under. Those answers, 13 questions in all, never counted in the progress or the final assessment, and a numeric question without a unit printed the unit's id after its input. The field is now `measure`, with a test. Answers already saved under the wrong key stay unread; those questions are simply asked again.
  - In English, the header was 9 px wider than a 390 px phone and cut the "Sign in" button. Below 400 px the button drops its icon and the header's gaps tighten; it fits from 360 px.

**Consequences.**
- The block starts closed on the server and opens after hydration for a learner who already answered: below the fold, a returning learner may see it open a moment after the page loads.
- Questions are asked in the experiment, before its button, so the button sits between the question and the answer.

## ADR-032 · Phase 2: a home page that says who it is for and proves its claim, and a catalog that starts with what exists · accepted (your instruction) · 2026-12-15

**Context.** Your phase 2 brief (2026-12-15): say who Phasorama is for, put the proof of verification on the home page with a real example computed by the code, lead with a free unit rather than an account, mark every unit Free or Pro, and show the catalog's available and upcoming units before the planned ones. No invented testimonials, user counts or credentials.

**Decision.**
- **Who it is for.** The hero opens with one line: "For university students of dynamical systems and mathematical biology." Nothing else about the audience is claimed: no numbers of students, no institutions.
- **The way in.** The main button, "Start a free unit", opens the first lesson of the first free unit (the simple pendulum), with no account. "Create an account" is a second, outlined button, shown only while accounts are open (ADR-029). A short line under them says that progress stays in the browser, with the link to the plans. The old "join" section is gone.
- **The proof** ("Checked, not assumed", `components/home/Proof.tsx`, `content/home-proof.ts`). **Removed on 2026-12-16 at your request: it got in the way on the home page.** Its code and its test are gone; the same comparison remains in the pendulum's laboratory and its "How we tested this" section. As built:
  - When the site is built, the home page runs the laboratory's own 170° pendulum (the `large` preset: 1 m, Earth) through the same model the laboratory uses, and prints what it gets: the small-angle period 2π√(L/g), the exact period 4√(L/g)K(m), the period the simulation measures, and their relative difference (today 3.7×10⁻¹³, 12 significant figures). No number on that section is typed by hand.
  - Beside them, an SVG of θ(t) drawn from the run's own frames, with the exact period as a solid line, the small-angle period as a dashed orange line and a circle where the swing returns to its start. It is static SVG drawn on the server: no script, nothing that moves, and a fixed aspect ratio, so it cannot shift the page. It carries a title and a description with the same numbers, for screen readers.
  - A test (`test/home-proof.test.ts`) checks that the proof agrees with the values the lessons use, that the simulation and the theory agree to better than 10⁻⁹ while the small-angle formula is off by more than 30 %, and that the plotted curve peaks again at the exact period.
  - A link leads to the pendulum's laboratory, where the same comparison can be run with any setting.
- **Free or Pro on every unit** (`AccessTag`, `components/learn/course.tsx`): on the home page's unit cards, the catalog, the course pages and each unit page. "Free" is outlined; "Pro" is filled and followed by "First lesson free". Both are written out, so the difference never rests on color. The tag describes the plan, as the pricing page does, so it shows in every billing mode; the lesson-level "needs Pro" marks still wait for `BILLING=public` (ADR-029). The `ProTag`, which only showed with public billing, is removed.
- **The catalog** (`/en/learn`, `/es/aprender`), in this order:
  1. "Available now": a card for each complete unit, with its discipline and course, its Free or Pro tag, its lessons and minutes, and the learner's progress.
  2. "Coming soon": the units being built (today: linear systems in the plane, and the Van der Pol oscillator).
  3. "Full map of courses": the four disciplines and their 34 courses, with everything planned, folded inside a disclosure (`<details>`) that starts closed and opens with the keyboard.

**Consequences.**
- The proof is computed again on every build: a change to the pendulum's model or its stopwatch shows up on the home page, and the test above fails if it stops agreeing with the theory.
- The home page's proof uses only the pendulum. Lorenz and Taylor keep their checks in their own laboratories.

## ADR-033 · Phase 3: figures that explain, derivations step by step, and a rhythm the tests keep · accepted (your instruction) · 2026-12-15

**Context.** Your phase 3 brief (2026-12-15): audit every lesson, add a figure wherever the text asks the reader to picture something, and only there; draw scientific figures with code, from the unit's own model when they show data, never with generated images; photographs only with a verified licence, credit and source; keep the cream ground, the blue, orange and magenta and the typefaces, with each colour meaning one thing within a unit; set each key step of a derivation beside its diagram, with the term that changes highlighted; no more than about three paragraphs without a figure, a question or an example; alt text, AA contrast, reduced motion, nothing overflowing at 390 px and no layout shift. One unit per commit.

**Decision.**
- **The audit** is `docs/proposals/2026-12-15-lesson-figures.md`: lesson, section, what is hard to picture, the figure, its type and its status, with the colour key of each unit. The photograph of a Huygens clock stays a proposal: its licence cannot be verified from this environment.
- **Figures are SVG drawn on the server** (`components/learn/figures/`): `kit.tsx` holds the pieces (axes, arrows, text with a halo, numbered callouts, and the layouts `Annotated`, `Sequence`, `Comparison`, `Legend`, `DataTable`); one file per unit holds its figures and their text in both languages; `<Figure id caption>` frames one with its caption. Figures that show data compute it with the unit's model: the pendulum's come from its simulation, `energy`, `contour` (now exported as `pendulumContour`) and `swingPeriod`, through `figures/pendulum-data.ts`. No script runs in the browser, nothing moves, so reduced motion has nothing to stop, and every SVG keeps its aspect ratio, so it cannot shift the page.
- **Accessibility.** Each figure has a text alternative: an `aria-label` on a single drawing, or a screen-reader sentence beside a group of panels whose notes and titles stay readable text. Colours come from the theme's variables, so dark mode follows. Identity never rests on colour alone: lines also differ by dash, and labels are written out.
- **Colour within a unit** follows the key in the audit. Question figures use ink and grey only. The interactive graphs follow it too (`Plot` takes `"ink"` and `"muted"`, and dotted lines). The simulations keep their colours, assigned per trajectory, because changing them would change their stored fingerprints: a known exception.
- **Derivations step by step.** `<Steps>` and `<Step n title figure? wide?>` set a numbered step with its figure beside it (below it on a phone). `\hl{…}` highlights the term that changes in a display equation: a KaTeX macro over `\colorbox`, which works without KaTeX's `trust` option, restyled to the theme's `--highlight` with an accent underline. Long equations are split over lines (`gathered`) and display math is set a little smaller on phones, so no equation needs scrolling at 390 px.
- **Unit covers** (`figures/covers.tsx`): the picture a unit builds up to, computed, beside the introduction on the unit's page, with a caption that says what the reader will be able to read in it. The pendulum's is its phase portrait; the Lorenz unit's, one trajectory from the side with its three equilibria.
- **Tests.** `test/figures.test.ts` draws every figure and cover in both languages (a text alternative, no `NaN`, no decimal point in Spanish) and checks each pendulum figure's numbers against the lesson's equations: T/mg = 3 cos θ − 2 cos θ₀ against Newton along the string over a simulated swing, K + U = E, dθ/dt from the energy against the simulation, the areas of both integrands against the exact period and K(m), and the energy along every phase-portrait orbit. `learn-content.test.ts` checks step figures and highlights match between languages, and the rhythm: no run of more than three paragraphs (display equations and the one sentence leading into one do not count; reference blocks and the inside of examples and experiments are not runs). It now applies to every unit.
- **The Lorenz unit** (second commit of the phase) draws from `figures/lorenz-data.ts`, which integrates the unit's own derivative (now exported as `lorenzDerivative`, with `lorenzJacobian`) with the laboratory's RK4 and time step, and reruns its presets. Its checks: the mirrored velocity at (−x, −y, z) and a mirrored stretch retraced by the model; the divergence −(σ + 1 + β) at any point; a projected crossing whose two passes share x and z but not y; the origin's eigenvalues against the closed form, zero at ρ = 1; the pair at C± on the imaginary axis at ρ_H with ω² = a₁ and a₁a₂ = a₀; the stability of each branch switching at ρ = 1 and ρ_H; the four linear systems' eigenvalues; the transient at ρ = 20 settling on a wing centre; the drawn line of `log-separation` being the laboratory's own fit. The rhythm test now covers this unit too. Its long systems of equations are stacked (`aligned`) so they fit a phone.
- **The Taylor unit** (third commit of the phase) draws from `figures/taylor-data.ts`, which uses the laboratory's own series coefficients, Lagrange bound and singularities (`taylorSingularities`, now exported from `packages/sims`). Its colours: ink for f and its derivatives, blue for Tₙ, its error and where the series converges, orange for Lagrange's bound, magenta for a series that diverges. The derivations of lessons 1 to 3 are now three steps each, beside the figure of that step. Its checks: each fourfold zoom of `tangent-zoom` shrinks the gap at the edge, measured against the window, between 10 and 16 times; T₀, T₁, T₂ of eˣ match its value and first n derivatives (by finite differences) and not the next; at x = a only the diagonal k! survives; each term of sin's series at 0.5 gains more digits than the last; the ξ of `remainder-xi` gives back R₂(1) = e − 5/2 through the integral (Simpson) and lies between 0 and 0.5; the error of eˣ's T₂ never leaves its band; read as T₄, the bound of x − x³/6 sits less than 8 % above its true error, ten times lower than read as T₃; the order the ln 1.5 figure marks, and the error there, are the lesson's numbers; the terms of ln(1 + x) keep a ratio that tends to \|x\|; at x = 1 the partial sums close in on ln 2 and at x = −1 they are minus the harmonic sums; every radius equals the distance to the nearest singularity and agrees within 3 % with the one the coefficients give (Cauchy–Hadamard); at x = −0.6 the bound grows while the error shrinks at every order; e^(−1/x²) is flatter at 0 than any power; the cover's coefficients are sin's. Its long equations are stacked so none scrolls at 390 px.
- **No layout shift from the body font.** One case the fallback faces could not cover: a paragraph whose last line sat at the edge of the column rewrapped when Atkinson Hyperlegible arrived (0.107 on the Spanish Taylor laboratory at 1280 px, 0.05 on two other pages). The site no longer imports Fontsource's stylesheets: `app/site-fonts.css` declares the eight faces it uses (Atkinson 400 and 700, Unbounded 600, DM Mono 400, each in its Latin and Latin Extended subsets) with Fontsource's own descriptors, `next.config.ts` copies those files on each build to `/fonts/site/`, and the layout preloads the four Latin ones (`lib/site-fonts.ts`). With Fontsource's stylesheets the browser fetched duplicate copies, because the simulation asks for its fonts by family and that loads every matching face; with one declaration per face it downloads each file once. Measured locally, where the fonts arrive before the page is first drawn, every lesson of the three units measures 0.002 or less. A test checks each file exists in its package and each rule matches Fontsource's family, weight, style, display and unicode range.
- **Fallbacks for KaTeX's fonts** (2026-12-16, after publishing phases 2 and 3). Checked on the live site, where the fonts took 0.3 to 0.5 s through this environment's network, 13 of 76 page views still shifted by more than 0.01, up to 0.18. Delaying one font family at a time showed the cause: KaTeX's fonts arriving after the page is drawn. Until then the inline math is laid out in Times, 15 to 18 % narrower, and a line near the edge of the column rewraps when they arrive. `katex-fonts.css` now declares two local fallbacks, a Times New Roman or Liberation Serif scaled to KaTeX_Main's and KaTeX_Math's average width over the characters the lessons' inline math actually uses (117.95 % and 114.69 %), with KaTeX's own line metrics, and lists each right after its KaTeX family. Every character the lessons' math uses is in KaTeX's fonts, so once they arrive the math is drawn exactly as before. With KaTeX's fonts held back 1.5 s on every page of the three units, at 390 and 1280 px: mean shift 0.019 → 0.007, worst 0.183 → 0.098, pages above 0.01 from 18 to 7 of 76. The rest are single lines that still gain or lose a word, because individual letters differ even when the average matches. Removing them entirely would mean inlining the two fonts in the stylesheet (about 56 kB that would delay the first paint of every lesson); not done unless real visitors' measurements ask for it. On Android, which has no Times, the math keeps its old fallback. A test checks each fallback is local only, scaled and listed right after its family, in the rules that set those families in KaTeX's stylesheet.
- **No layout shift from the fonts.** The headings used to rewrap when Unbounded arrived (it is 30 % wider than the fallback), shifting the lesson by up to a quarter of the screen. `globals.css` now declares fallback faces on a local Arial, Helvetica or Liberation Sans, scaled to each web font's average letter width and line metrics (measured from the Fontsource files). Measured on the pendulum's pages, the cumulative layout shift falls from 0.1–0.25 to under 0.01 on almost every page; a line that happens to sit right at the edge of the column can still rewrap. KaTeX's fonts did the same to the math: its stylesheet asks for them only once it meets an equation, so equations were first set in a fallback and moved (0.19 on the Lorenz unit's lesson 2). The lesson page now preloads the three it nearly always needs (upright, italic variables, the first size of delimiters), which `next.config.ts` copies on each build from the repository's one KaTeX to `/fonts/katex/` and `katex-fonts.css` points KaTeX's families at; that page measures 0.001 since. A test checks the copies match KaTeX's own declarations.

**Consequences.**
- Adding a figure means a component in the unit's file, its id in `figure-ids.ts` and, when it shows data, a check in `figures.test.ts`.
- On Android, which has none of those local fonts, the fallback is unscaled and a heading can still rewrap once.

## ADR-034 · Two units that were "coming soon": linear systems in the plane (free) and Van der Pol (Pro, first lesson free) · accepted (your instruction) · 2026-12-16

**Context.** Your instruction (2026-12-16): build the units the catalog listed as coming soon, following the
guidelines and style of the existing ones. Two were listed: *Linear systems in the plane* (Mathematics → ordinary
differential equations) and *Van der Pol oscillator* (Complex systems → nonlinear dynamics).

**Decision.**
- **Access.** *Linear systems in the plane* is **free**: it is the prerequisite the Lorenz unit (free) already
  names, and a paid unit in the middle of a free path would stop readers halfway. *Van der Pol* is **Pro with its
  first lesson free** (`preview: true`), as Taylor polynomials: it builds on the free units and is the first unit
  about limit cycles, the kind of content Pro is for. Both are as `BILLING` sets them: nothing is locked while it
  is `preview`, except for the owner.
- **The linear unit** has six lessons, like the pendulum's: the phase plane, straight-line solutions
  (eigenvectors), complex eigenvalues, the trace–determinant map, the laboratory and the synthesis. Its examples
  are physical where they can be: a damped spring throughout, a drug in two compartments for the two phases of a
  decay, and the critical damping of an oscillator.
- **Its simulation** (`packages/sims/src/linear-plane`) integrates ẋ = Ax with RK4 like the others, and also
  computes the exact solution e^(At)u₀ in closed form for every kind of matrix. Tests check the closed form against
  SciPy (`solve_ivp`, DOP853) to 10⁻¹⁰ on a spiral and a saddle, the presets' RK4 runs against it to 10⁻⁹, the
  measured period against 2π/β to three decimals and the measured rates against the eigenvalues. Presets: saddle,
  node, spiral (the spring) and center.
- **Its figures** (`figures/linear.tsx`) draw the exact solution through `figures/linear-data.ts`, so a figure
  and the lesson's formulas cannot disagree; colours: blue for solutions, orange for eigen-directions, magenta for
  the map's borders, ink for the equilibrium, the field and vectors. The question figure is in ink and grey. The
  cover is the trace–determinant map with a small portrait in each region. The `damping` graph moves the friction
  of ẍ + pẋ + 4x = 0 and shows the eigenvalues, the period and the long-run rate.
- **What a lesson prints, its simulation loads.** `linear-lessons.test.ts` reads every matrix and start a lesson
  prints (as a matrix or as the spring ẍ + pẋ + qx = 0) and checks the lesson that first shows a preset prints its
  matrix, and that every matrix and start an experiment's setup prints is the one its button loads. The trace–
  determinant map places the presets from their own matrices.
- **One claim corrected while writing.** Critical damping is where the oscillation stops and where the slowest
  part of the motion dies fastest (the largest Re λ is most negative at p = 2√q); it is not where the mass settles
  within a tolerance soonest, which happens slightly below it. The lessons, the common mistakes and the graph's
  readout say the first.
- **The Van der Pol unit** has five lessons, like Lorenz's and Taylor's: a self-sustained oscillation (the
  energy balance Ė = μ(1 − x²)y² and what a limit cycle is), the limit cycle (the origin's linearization,
  Liénard's theorem, averaging to the amplitude 2 and the Poincaré–Lindstedt period 2π(1 + μ²/16)), relaxation
  oscillations (the Liénard plane, the jump that lands at x = −2 and the period (3 − 2 ln 2)μ), the laboratory
  and the synthesis. It closes with the Poincaré–Bendixson theorem (no chaos in the plane) and the Hopf
  bifurcation, and points to the Lorenz unit.
- **Its simulation** goes from 1.0.0 to 1.1.0. `measureCycle` measures the period and the amplitude from the
  maxima of x(t), interpolated between frames with Hermite cubics (error of order h⁴ in the frame spacing); a
  `series` layer draws x(t) beside the plane; a `weak` preset (μ = 0.25, one start inside the cycle and one
  outside) joins the other three; the window covers each start's first turn. With the series layer off it draws
  exactly what 1.0.0 drew (digests pinned in a test), and the home page's hero turns it off through the Player's
  new `initialLayers`. The laboratory's readout (`VdpReadout`) gives the eigenvalues and the kind of the origin,
  the measured period and amplitude, the change of amplitude over the last turn, and both period estimates with
  their difference from the measurement, |estimate − T| / T.
- **Its reference.** A new SciPy fixture, `science/fixtures/van-der-pol-cycle.json`, holds the period and the
  amplitude of the cycle for ten values of μ from 0.1 to 10, found by event detection at a tolerance of 10⁻¹²,
  confirmed with Radau to 10⁻⁹, and checked against the theory: the averaging for small μ, the amplitude between
  2 and 2.03, and T/μ falling toward 3 − 2 ln 2 from above. The simulation's measurements match it to 10⁻⁶ for
  every μ the slider reaches (up to 5).
- **Its figures** (`figures/vdp.tsx`, numbers from `figures/vdp-data.ts`, runs of the simulation's own
  integrator): orange for the limit cycle, blue for the other solutions, magenta for the cubic and the map's
  borders, ink for theory and measurements, and a grey band where the friction feeds energy in. The question
  figure is in ink and grey; the cover is the μ = 1.5 portrait. Tests check the drawn cycles and the period
  curve against the fixture to 10⁻⁶, the averaged integral πr²(1 − r²/4), the knees and landings, and the
  branch time μ(3/2 − ln 2).
- **What a lesson prints, its simulation loads.** `vdp-lessons.test.ts` checks that the μ each experiment's
  setup opens with is the one its button loads, and that every start a lesson names beside a preset is that
  preset's.

**Consequences.**
- The Lorenz unit's first prerequisite (`linear-systems-plane`) is now a unit that exists, and its page links to it.
- Pro gains a unit; the free path (pendulum, linear systems, Lorenz) stays whole.
- No unit is "coming soon" any more. The catalog's "Coming soon" section only renders when it has something
  to show, so it is hidden; the Lorenz synthesis now names Van der Pol as a unit of its own.

## ADR-035 · A new unit: predator and prey, the Lotka–Volterra model (Pro, first lesson free) · accepted (your instruction) · 2026-12-22

**Context.** Your instruction (2026-12-22): "build another module". No unit was listed as coming soon any more
(ADR-034), so the choice was mine. I chose predator and prey (Lotka–Volterra): it is the next simulation in the
roadmap (Sim 5) and in `SIMULATIONS.md`; it opens *Biophysics and mathematical biology*, the only discipline
without a unit; and it builds on the two newest units, linear systems (the linearization and the trace–determinant
map) and Van der Pol (a closed orbit that is not a limit cycle).

**Decision.**
- **Access.** **Pro with its first lesson free** (`preview: true`), as Taylor polynomials and Van der Pol: it
  builds on the free path and is the kind of content Pro is for. It is as `BILLING` sets it: nothing is locked
  while it is `preview`, except for the owner.
- **The unit** has six lessons: the model (three assumptions, rates per animal, the nullclines, and why the
  predators peak after the prey); closed orbits (the linearization gives a center, which it cannot decide, shown
  with ẋ = −y + εx(x² + y²), ẏ = x + εy(x² + y²); the conserved quantity V; the period, 2π/√(αγ) for small
  orbits and longer for large ones); averages (the average of each population over any cycle is the equilibrium;
  fishing, Volterra's principle and D'Ancona's question; pesticides, told qualitatively); prey with limits
  (logistic prey, three equilibria, V̇ = −(αδ/K)(x − x*)², a stable spiral or node, and why the closed orbits are
  fragile); the laboratory (six experiments, each with a prediction before the explanation); and the synthesis.
  The history (Lotka 1925, Volterra 1926, D'Ancona's Adriatic catches, the cottony cushion scale in California)
  is told without invented figures.
- **Its simulation** (`packages/sims/src/lotka-volterra`, version 1.0.0) integrates the model with RK4 like the
  others, with an optional harvest f of both species and optional logistic prey of capacity K. Its scene lists
  every equilibrium with its eigenvalues and kind; layers draw the direction field, both nullclines and x(t),
  y(t) of the first start. `measureCycle` reads the period, the predators' lag and the averages over the last
  period from the frames, with Hermite interpolation. Presets: `cycles`, `small`, `fishing`, `limited`. The
  first start can be moved (`initialControls` x₀, y₀). The laboratory's readout (`LvReadout`) gives the
  equilibrium, its kind and eigenvalues, the small-oscillation period 2π/|Im λ|, the measured period and lag,
  the averages beside the equilibrium, and how much V changed over the run.
- **Its references.** `lotka-volterra.json` and `lotka-volterra-logistic.json` are the `cycles` and `limited`
  presets solved by SciPy (DOP853, 10⁻¹²); the simulation matches them within 10⁻⁹. `lotka-volterra-cycle.json`
  holds thirteen orbits (nine of the example, four with fishing) with their period, lag, averages, extent and V,
  from event detection, confirmed with Radau; the simulation's measurements match it within 10⁻⁶. The Python
  tests check the theory itself: the averages equal the equilibrium, V is constant, the period tends to
  2π/√((α − f)(γ + f)) and grows with the orbit, and with logistic prey V falls by (αδ/K)∫(x − x*)² dt.
- **Its figures** (`figures/lv.tsx`, numbers from `figures/lv-data.ts`, runs of the simulation's own
  integrator): blue for the prey and the orbits of the plane, orange (dashed) for the predators over time,
  magenta (dashed) for the nullclines and the borders of the trace–determinant map, ink for the equilibria,
  averages, theory and measurements. The question figure is in ink and grey; the cover is the example's
  closed orbits around its equilibrium. Tests check the drawn periods against the fixture to 10⁻⁶, that every
  drawn loop lies on one level of V, that the drawn predators average α/β, and that the map places the
  equilibrium from the model's own Jacobian.
- **What a lesson prints, its simulation loads.** `lv-lessons.test.ts` checks that every start, fishing rate and
  capacity a lesson prints beside a simulation, or an experiment's setup prints, is the one its button loads.
  `learn-content.test.ts` recomputes the unit's typed numbers and answers by hand: the equilibria (4, 2),
  (5.2, 1.4) and (4, 1.2), the pairs of points on one orbit, the node at K = 4.5 and the spiral at K = 10, and
  the final assessment.
- **Claims corrected while writing.** A first draft compared the center to Van der Pol's origin; that origin is
  never a center, so the lesson uses the εr³ example instead. A sentence that the K = 40 cycles "look closed"
  for a while was cut, as was a link to a logistic-map unit that does not exist yet.

**Consequences.**
- *Biophysics and mathematical biology* has its first unit, and its course *Species interactions* has a page of
  its own (in the sitemap).
- Pro gains a unit; the free path is unchanged.
- The unit points ahead to SIR epidemics, Van der Pol and the logistic map; the planned ones show as planned.

## ADR-036 · A new unit: the driven oscillator and resonance (Pro, first lesson free) · accepted (your instruction) · 2026-12-23

**Context.** Your instruction (2026-12-23): "Otro", another module. The choice was mine again. I chose the driven
oscillator and resonance: it is the next simulation in the roadmap (Sim 6, week 18) and in `SIMULATIONS.md`; it
opens *Oscillations and waves*, a physics course that had no unit; and it builds directly on two free units, the
pendulum (small oscillations, ω₀) and linear systems in the plane (the damped spring as a stable spiral).

**Decision.**
- **Access.** **Pro with its first lesson free** (`preview: true`), as Taylor polynomials, Van der Pol and
  predator and prey. As `BILLING` sets it: nothing is locked while it is `preview`, except for the owner.
- **The unit** has six lessons: a spring pushed in rhythm (the equation term by term, two frequencies, the motion
  as a transient plus a steady swing, and how fast the start is forgotten, 2/γ); how far and how late (the complex
  amplitude, A = F/|D| and the lag φ = arg D with D = ω₀² − ω² + iγω, and the three regimes: spring, damping,
  inertia); the resonance peak (where it is, √(ω₀² − γ²/2), and when there is none, γ ≥ √2 ω₀; the quality factor
  Q = ω₀/γ; the average power, which peaks exactly at ω₀, and its half-power width, exactly γ); beats and growth
  without limit (the beat period 2π/|ω₀ − ω|, beats that fade with the transient, (F/2ω₀) t sin ω₀t with no
  damping, and how any damping caps it); the laboratory (six experiments, each with a prediction before the
  explanation); and the synthesis. The bridges are told without invented figures: the Millennium Bridge (2000),
  where footsteps fell into step with the bridge's sway, and the Tacoma Narrows bridge (1940), which is flutter, a
  self-excited oscillation, and not textbook resonance; a question asks exactly that.
- **Its simulation** (`packages/sims/src/driven-oscillator`, version 1.0.0) integrates x'' + γx' + ω₀²x = F cos ωt
  with RK4 like the others. The time panel draws each start's x(t), the drive (scaled to the steady swing) and the
  steady swing dashed; the response panel draws A(ω) and φ(ω) with ω₀ dotted, the drive's ω dashed, the theory's
  values as hollow circles and the swing measured over the last drive period as a filled dot. It sits beside the
  time panel on a wide canvas and under it on a tall one. `measureSwing` reads the period, the amplitude and the lag
  from the last maxima and minima of a run, with Hermite interpolation. Presets: `transient`, `resonance`, `beats`,
  `fast`; the first start can be moved (`initialControls` x₀, v₀). The laboratory's readout (`DrivenReadout`)
  gives the free motion, its decay time, Q, the theory's amplitude and lag beside the measured ones, the measured
  period beside 2π/ω, the peak and the average power.
- **Its references.** `driven-oscillator.json` and `driven-oscillator-beats.json` are the `resonance` and `beats`
  presets solved by SciPy (DOP853, 10⁻¹²); the simulation matches its own exact solution (steady swing plus
  transient, and (F/2ω₀) t sin ω₀t with no damping) within 10⁻⁹. `driven-oscillator-response.json` holds fifteen
  drives (the four presets, eight drives of the example including both half-power points, and three near the
  peak at Q = 10), each measured twice by event location: over the preset's own run, as the laboratory measures
  it, and after 60/γ, with the power in and out over one period; confirmed with Radau. The simulation's
  measurements match the first within 10⁻⁶, and its theory the second within 10⁻⁷. The Python tests check the theory itself:
  the amplitude and lag formulas, power in equals power out, the half-power points exactly γ apart, and the peak.
- **Its figures** (`figures/resonance.tsx`, numbers from `figures/resonance-data.ts`, which uses the simulation's
  own exact solution and response): blue for the spring's motion and how far it swings, grey for the drive, ink
  (dashed) for the theory, orange (dotted) for the transient, magenta for power and the envelopes that contain a
  swing; ω₀ is a dotted line. Curves of one figure are told apart by their dash as well as by color. The question
  figure shows the same spring below, at and above ω₀; the cover is one spring's resonance curves for five
  dampings. Tests check that the drawn motion is the steady swing plus the transient, that each relative curve
  reaches Q at ω₀, that the beats' envelope is the lesson's numbers, and that the undamped maxima touch t/4.
- **What a lesson prints, its simulation loads.** `resonance-lessons.test.ts` checks that every ω₀, γ, F, ω and
  start a lesson prints beside a simulation, or an experiment's setup prints, is the one its button loads.
  `learn-content.test.ts` recomputes the unit's typed numbers and answers by hand.
- **Claims corrected while writing.** A draft of the final assessment had two tuning forks at 6 rad/s, a
  frequency no tuning fork has; it became a lightly damped oscillator pushed from rest.

**Consequences.**
- *Oscillations and waves* has its first unit, and its page lists it; coupled oscillators and waves on a string
  stay planned.
- Pro gains a unit; the free path is unchanged.
- The unit points ahead to coupled oscillators, Van der Pol and waves on a string; the planned ones show as
  planned.

## ADR-037 · Lessons wait for their fonts instead of moving when they arrive · accepted (your instruction) · 2026-12-24

**Context.** Checked on the live site after publishing the resonance unit: on a first visit some lessons still
moved once while loading, by up to 0.12 on a phone ("El pico de resonancia"), around Google's 0.1 limit for a good
page. Holding back one font at a time, and emulating a slow mobile connection (1.6 Mbit/s, 150 ms), showed the
cause: a font that arrives after the page is first drawn. Until then the text is laid out in the metric-matched
fallbacks (ADR-033), and a paragraph whose lines break differently rewraps when the font comes, moving everything
under it. It is not only KaTeX's fonts: the body text's Atkinson Hyperlegible, arriving late, moved the same page
by 0.25. Fallbacks match the average width, not each letter, so they cannot remove this.

**Decision.** The lesson's body waits for its fonts. A small inline script, run where the body starts
(`src/lib/learn/font-hold.ts`), hides the body while KaTeX_Main, KaTeX_Math or Atkinson Hyperlegible (regular and
bold) is still loading, and shows it as soon as they all are, or 2 s after the page was requested, whichever comes
first. The breadcrumbs, title and summary are drawn as before. Hidden content is not counted as moving, and content
that appears is not a shift. The script hides by adding a style element to the head, not by touching an element
React renders, so hydration is unaffected. It only waits for fonts the page already preloads, so it adds no
download. Without JavaScript, or without the browser's font-loading API, nothing is hidden. A lesson reached by a
link inside the site does not run it (by then the fonts are loaded).

**Measured** (seven lessons, 390 px, the same build with and without the script):

| Condition | Before | After |
|---|---|---|
| Slow mobile connection, worst page | 0.099 | 0.006 |
| KaTeX's italic font held back 1.5 s, "El pico de resonancia" | 0.114 | 0.001 |
| Atkinson held back 1.5 s, same page | 0.248 | 0.006 |
| Fast connection | ≤ 0.002 | ≤ 0.002 |

The cost: on the slow connection the body appears 0.6 to 0.7 s after the title (at 1.4 to 1.9 s), when before it
appeared with the title but with its equations blank, and then moved. On a fast connection the fonts are there
before the first paint and nothing waits.

**Rejected after measuring.**
- *Carrying KaTeX's fonts inside the stylesheet* (data URLs, about 65 kB): the browser decodes them a frame after
  the first paint, so every load, even a fast one, moved by 0.07.
- *`font-display: optional`*: the math kept its fonts on the slow connection but the page moved more (0.28).

**Consequences.**
- `test/font-hold.test.ts` runs the script against a stand-in browser: it hides only while a font is missing,
  shows the body when they load, when one fails and at the limit, and waits only for faces the pages preload.
- If a font takes longer than 2 s, the body is shown in the fallback and can still move once, as before.

## ADR-038 · A new unit: the SIR model of an epidemic (Pro, first lesson free) · accepted (your instruction) · 2026-12-24

**Context.** Your instruction (2026-12-24): "cuando lo hagas también inicia a trabajar en otro módulo", together
with publishing ADR-037. The choice was mine. I chose the SIR model: it is the stretch simulation of
`SIMULATIONS.md`; *Epidemiological models* had only a planned unit; and it follows directly from predator and prey
(a nonlinear system in the plane with a conserved quantity), which already pointed to it.

**Decision.**
- **Access.** **Pro with its first lesson free** (`preview: true`), as the other Pro units. As `BILLING` sets it:
  nothing is locked while it is `preview`, except for the owner.
- **The unit** has six lessons: an epidemic in three compartments (four assumptions, the equations term by term,
  rates per day, the triangle of possible states and where an outbreak peaks); R₀ and the threshold (the early
  growth rate βs₀ − γ and the doubling time, R₀ = β/γ as the cases one case causes, the threshold R₀s₀ > 1, and the
  reproduction number as the epidemic goes on); the peak and the final size (the conserved H = s + i − ln(s)/R₀,
  the peak s₀ + i₀ − (1 + ln(R₀s₀))/R₀, the final-size equation solved by iteration, and the overshoot past the
  herd threshold); vaccination and fewer contacts (the threshold 1 − 1/R₀, vaccinating below it, a lower β, and the
  same R₀ run twice as slowly); the laboratory (six experiments, each with a prediction before the explanation);
  and the synthesis. No real disease's R₀ is quoted: the example, β = 0.5 and γ = 0.2 per day, is chosen for clear
  arithmetic, and lesson 1 says it is not fitted to any real disease.
- **Its simulation** (`packages/sims/src/sir`, version 1.0.0) integrates s' = −βsi, i' = βsi − γi with RK4, as
  shares of the population and in days. The phase plane (s, i) draws the field only inside the triangle of
  possible states, the threshold s = 1/R₀ dashed and, for each start, a marker where it will end (from the
  final-size equation); s(t), i(t) and r(t) of the first start sit beside it on a wide canvas and under it on a
  tall one. `measureOutbreak` reads the peak (Hermite interpolation inside a frame) and the end of a run. Presets:
  `outbreak`, `peaks`, `vaccination`, `distancing`, `slow`; the first start can be moved (s₀ from 5 to 99.9 %, i₀
  from 0.1 to 1 %). The readout (`SirReadout`) gives R₀, the days infectious, R₀s₀, the doubling time, the peak and
  the final size from the formulas beside those measured on the run, and the herd threshold beside the share immune
  at the start (and says so when the controls set s₀ + i₀ above the whole population).
- **Its references.** `sir.json` is the outbreak preset solved by SciPy (DOP853, 10⁻¹²), matched within 10⁻⁹.
  `sir-outbreak.json` holds eleven outbreaks (the presets and others with R₀ from 1.2 to 8, two of them below the
  threshold), each solved until the infections are gone, with the peak located by event detection and confirmed
  with Radau. The simulation's formulas match their peaks within 10⁻¹⁰ and final sizes within 10⁻⁸, and its
  measured peaks match within 10⁻⁷. The Python tests check the theory itself: the peak height, the final-size
  equation solved by Brent's method, H conserved and the peak time scaling as 1/γ when R₀ is held fixed.
- **Its figures** (`figures/sir.tsx`, numbers from `figures/sir-data.ts`, which runs the simulation's own
  equations and integrator): blue for the infectious share and the paths in the (s, i) plane, orange for what is
  computed from the susceptible share alone, magenta for the threshold s = 1/R₀; ink for peaks, end points, the
  theory's lines and the triangle's edge; grey for the field. Curves of one figure are told apart by their dash as
  well. The question figure, three outbreaks, is drawn in ink and grey; the cover is outbreaks from six starts,
  each peaking on the same line. Tests check the field's signs on both sides of the threshold, that H is constant
  along every drawn run, that the final-size figure's crossing is the measured end, and that each figure's text
  matches its numbers.
- **What a lesson prints, its simulation loads.** `sir-lessons.test.ts` checks that every β, γ, s₀, i₀ and start
  a lesson prints beside a simulation, or an experiment's setup prints, is the one its button loads.
  `learn-content.test.ts` recomputes the unit's numbers and answers by hand.
- **Corrected while checking.** The laboratory's phase plane cut off its tick labels (0.25 read as 25): it now
  leaves room for them. The s₀ control showed the presets' 0.999 as 100 %; it now moves in steps of 0.1 %. Three
  figure descriptions were measured and corrected: the early growth follows the exponential for about ten days,
  not two weeks; with β = 0.3 the curve is above 1 % until day 90, not 100; and the steepest outbreak of the
  question figure peaks near day 14, not 12.

**Consequences.**
- *Epidemiological models* has its first unit, and *Biophysics and mathematical biology* has two.
- Pro gains a unit; the free path is unchanged.
- The unit points ahead to the logistic map and to equilibria and linearization, both still planned.

## ADR-039 · Every laboratory shows the equation it integrates · accepted (your instruction) · 2026-12-24

**Context.** Your instruction (2026-12-24): "En los laboratorios siempre pon la ecuación para que se sepa
exactamente qué parámetros se están variando." Until now a laboratory named its controls (β, γ, s₀…) but the
equation they enter lived only in the lessons.

**Decision.**
- **Above every laboratory's player**, a block "The equation" / "La ecuación" sets, on the server with strict
  KaTeX, the equation the simulation integrates and the start it uses. What the controls change (each schema
  parameter and each value of the first start) is marked in the theme's primary color and underlined, so the mark
  follows dark mode and does not rest on color alone; under it, a legend repeats the controls' own labels, grouped
  as in the panel (Parameters, Starting state). A note covers what TeX cannot show: in predator and prey, the factor
  1 − x/K exists only with logistic growth.
- **One source.** `src/content/learn/lab-equations.ts` holds the TeX of the eight simulations, written from each
  model's code (for example the pendulum's θ̈ = −(g/L) sin θ − γθ̇, Lorenz's start B = A + (10ⁿ, 0, 0)).
  `lab-equations.test.ts` checks that each simulation has one, that its marked symbols are exactly the schema's
  parameters and the start controls, nothing more or less, and that it sets without errors. A new simulation
  cannot reach a laboratory without its equation.
- **Long equations are split into lines** so that none scrolls sideways at 390 px.
- **The results table** keeps two fifths of each row for its label, and never breaks a line next to =, −, +, × or
  ·, so formulas such as "R₀ = β/γ" or "1 − s₀ − i₀" stay whole. Lorenz's start controls now say which start they
  move ("x₀ del inicio A").

**Consequences.** The laboratory is readable on its own: the reader sees which equation runs and which of its
symbols each control moves. Adding a simulation now also means writing its equation, which the tests require.

## ADR-040 · A new unit: matrices as transformations (Pro, first lesson free) · accepted (your instruction) · 2026-12-24

**Context.** Your instruction (2026-12-24): "Después de eso continúa con el siguiente módulo. No tienes que pedirme
autorización." The choice was mine. I chose matrices as transformations: it is simulation 7 of `SIMULATIONS.md`;
*Linear algebra* had no unit at all; and the linear-systems unit already lists it as a prerequisite, so it fills
the gap before the unit that uses eigenvalues most.

**Decision.**
- **Access.** **Pro with its first lesson free** (`preview: true`), as the other Pro units. As `BILLING` sets it:
  nothing is locked while it is `preview`, except for the owner.
- **The unit** has six lessons: where the basis vectors go (linearity, and the columns of a matrix as the images of
  e₁ and e₂); the determinant measures area (the parallelogram on the columns, ad − bc derived from a rectangle,
  orientation and the sign, det = 0 flattening the plane, circles becoming ellipses of area π|det A|); directions
  that stay on their line (Av = λv, the characteristic equation from det(A − λI) = 0, two directions, one, every
  one or none); composing maps and undoing them (AB as "first B, then A", AB ≠ BA, det(AB) = det A det B, and the
  inverse exactly when det A ≠ 0); the laboratory (six experiments, each with a prediction before the explanation);
  and the synthesis. It points ahead to linear systems in the plane, already published, and to coupled
  oscillators.
- **Its simulation** (`packages/sims/src/linear-maps`, version 1.0.0) has no differential equation: it moves the
  plane from the identity to A through M(s) = (1 − s)I + sA, so every point travels in a straight line from v to Av.
  s holds at 0 for the first 10 % of the run, eases to 1 by 65 % (smoothstep, exactly 0 and 1 at its ends) and holds
  there, so the reader sees the start, the motion and the result. The canvas draws the moving grid, the image of
  the unit square and of the unit circle, the images of e₁ (blue) and e₂ (orange), up to four vectors with their
  paths, and the eigen-directions of A dashed; the strip gives s, the signed area of the moving square
  (det M(s)), det A and the eigenvalues. The window fits A's columns and the vectors' images. Because M(s) is
  linear in s, every eigenvector of A stays on its line at every stage, which lesson 3 proves and the laboratory
  shows. Presets: `columns`, `shear`, `stretch`, `reflection`, `singular`, `eigen`, `rotation`, `shearturn`,
  `turnshear`. The readout (`LinearMapsReadout`) gives the columns, Av from them beside where v ended on the run,
  the angle and the stretch, the determinant with what its sign means, the trace, the eigenvalues and directions,
  and the ellipse's area from π|det A| beside the area measured on the drawn curve.
- **Its references.** `linear-maps.json` holds 215 matrices (the presets, six special cases and 200 random ones)
  with NumPy's determinant, trace, eigenvalues, eigenvectors and singular values, the images of seven vectors and
  the morph's frames. The simulation's closed forms match within 10⁻¹² (10⁻⁷ for a repeated eigenvalue). The
  Python tests check the theory: λ₁ + λ₂ = τ, λ₁λ₂ = Δ, σ₁σ₂ = |Δ|, the unit square's image of area det A, and the
  morph keeping each eigenvector on its line.
- **Its figures** (`figures/maps.tsx`, numbers from `figures/maps-data.ts`): blue, the image of e₁; orange, the
  image of e₂; magenta, the image of the unit circle, as in the simulation; ink for the followed vector and the
  image of the unit square; grey for the moving grid and, dashed, the eigen-directions. Every arrow is also named at
  its tip. Seven figures: the columns rule, the area derivation, orientation with a flag, the ellipse's semi-axes,
  the eigen-directions, the two orders of a shear and a quarter turn, and the final assessment's matrix to read off
  a picture (which names no coordinates). Tests check each figure's numbers against the lessons: the pieces of the
  area figure add up to the rectangle, the ellipse's semi-axes are 3 and 1, the two products, and so on.
- **What a lesson prints, its simulation loads.** `maps-lessons.test.ts` checks that every matrix and vector a
  lesson prints beside a simulation, or an experiment's setup prints, is the one its button loads, and that the
  presets are the products the lessons build. `learn-content.test.ts` recomputes the unit's numbers and answers.
- **Its laboratory equation** is A, v, Av = x₀(a, c) + y₀(b, d) and M(s), with a, b, c, d, x₀ and y₀ marked
  (ADR-039).

**Consequences.**
- *Linear algebra* has its first unit, and mathematics has two units.
- Pro gains a unit; the free path is unchanged.
- ~~The player's clock still reads t, as in every laboratory; the strip's s is the morph's own parameter.~~
  Superseded by ADR-042: the clock reads s.

## ADR-041 · A new unit: Riemann sums and numerical integration (Pro, first lesson free) · accepted (your instruction) · 2026-12-24

**Context.** After ADR-040 you answered "Si" to continuing with the next module, under your earlier instruction
"No tienes que pedirme autorización". I chose Riemann sums and numerical integration: it is simulation 8 of
`SIMULATIONS.md`, the last one of Phase 2's list; *Integral calculus* had no unit; and it gives the integral a
physical meaning (the work of a variable force) that the mechanics units can use.

**Decision.**
- **Access.** **Pro with its first lesson free** (`preview: true`), as the other Pro units. As `BILLING` sets it:
  nothing is locked while it is `preview`, except for the owner.
- **The unit** has six lessons: the area as a limit of sums (left and right sums of x², h = (b − a)/n, the signed
  area below the axis, the Riemann sum as the definition of the integral); midpoints and trapezoids (the midpoint
  rule, T = (L + R)/2, the error of one strip from Taylor's theorem, why the trapezoid errs by about −2 times the
  midpoint rule and which side each falls on for a curve that bends upward); how fast the error falls (the leading
  terms (h/2)[f], (h²/24)[f′] and −(h²/12)[f′], orders 1, 2 and 2, the measured order p = log₂(Eₙ/E₂ₙ), and the
  work of the force 4/x² from 1 to 4 as the running example); Simpson's rule ((2M + T)/3, a parabola on each strip,
  exact for cubics, order 4, the S₂ₙ convention of some books); the laboratory (six experiments, each with a
  prediction before the explanation); and the synthesis. It points ahead to work, the simple pendulum (whose period
  is an integral) and Taylor polynomials, and closes with RK4, which becomes Simpson's rule when the rate depends on
  time alone.
- **Its simulation** (`packages/sims/src/riemann`, version 1.0.0) has no differential equation: it computes the
  sums of six functions (x² on [0, 2], sin x on [0, π], x³ − 3x on [0, 2], e^(−x²) on [0, 2], 4/x² on [1, 4] and
  √x on [0, 1]) with five rules (left, right, midpoint, trapezoid, Simpson), n doubling from 1 to the largest n the
  slider sets (up to 64). The upper plot shows the curve with the chosen rule's strips (blue where they add, orange
  where they subtract; level tops, chords or parabolas) and dots where f is read; the lower plot the error |I − Sₙ|
  against n = 1 … 256 on log-log scales for every rule, the chosen one in blue with its measured slope, the others
  in grey. Presets: `left`, `signed`, `midpoint`, `trapezoid`, `work`, `simpson`, `cubic`, `sine`, `sqrt`. The
  readout (`RiemannReadout`) gives the exact integral, the sum with h and the number of evaluations of f, the error
  and its side, the leading term from lesson 3, the error with 2n strips and the ratio, the measured order beside
  the rule's own, and every rule's error for the same n.
- **Its references.** `riemann.json` holds the exact integrals from SymPy (the Gaussian's as √π/2 erf 2), 510 sums
  (six functions, five rules, 17 values of n from 1 to 256) in 40-digit mpmath arithmetic, so the TypeScript tests
  measure only the rounding of the shipped code, and the jumps [f], [f′] and [f‴] the leading terms need. The
  Python tests check what the lessons derive: the closed forms of the sums of x², T = (L + R)/2, S = (2M + T)/3,
  Simpson exact on cubics, the leading terms, and the orders 1, 2, 2, 4 (2 for the left sum of sin x on [0, π],
  whose ends are equal, and 1.5 for the last three rules on √x, whose derivative is infinite at 0).
- **Its figures** (`figures/riemann.tsx`, numbers from `figures/riemann-data.ts`): blue, strips and areas that add;
  orange, what lies below the axis and subtracts; magenta, the chord, the trapezoid rule's top; ink for curves, the
  points where a rule reads f and the tangent. The log-log figure draws its three rules in ink, told apart by dash
  and marker and named at their ends. Four figures: the left and right sums of x² side by side, the signed area of
  x³ − 3x, one strip with its midpoint rectangle, the tangent and the chord, and the errors of three rules for the
  force on log-log scales. Tests check each figure's numbers against the lessons: the rectangles add up to L₄ and
  R₄, the areas −9/4 and +1/4, the two triangles by the tangent are equal, the slopes are −1, −2 and −4.
- **What a lesson describes, its simulation loads.** `riemann-lessons.test.ts` checks that every simulation and
  experiment names the function, the rule and the n its button loads, and that the comparisons in words hold
  ("more than forty times smaller", "about the same size the other way"). `learn-content.test.ts` recomputes the
  unit's numbers and answers.
- **Its laboratory equation** is ∫f dx ≈ Sₙ = h Σ Hᵢ with h, mᵢ and the five heights Hᵢ, with f, n and Hᵢ marked
  (ADR-039).

**Consequences.**
- *Integral calculus* has its first unit, and mathematics has three units. Phase 2's list of simulations is done.
- Pro gains a unit; the free path is unchanged.
- ~~The player's clock still reads t, as in every laboratory, while what advances is n.~~ Superseded by ADR-042:
  the clock reads n.

## ADR-042 · Each laboratory's clock speaks its lessons' notation · accepted (your instruction) · 2026-12-25

**Context.** Your instruction (2026-12-25): "Que muestre n. Cada laboratorio debe tener notación acorde a lo que se
enseña." The counter beside every player's timeline read t = k·Δt with one decimal and no unit, in every
laboratory. Three simulations do not step through time at all: the Riemann sums double n, Taylor's polynomial
gains one order at a time, and the matrix morph moves s from 0 to 1. And where time is physical, the lessons give
it a unit (seconds for the pendulum, the Lorenz system and the driven oscillator, days for SIR, years for
Lotka–Volterra) that the counter left out, while most canvases already printed it.

**Decision.**
- **The contract** (`SimModule.clock(run, k, view)`, optional) returns what advances at frame k as the lessons
  write it: a symbol, the value formatted with the reader's decimal mark, and a unit already translated. sim-core
  adds `formatClock` ("t = 2.40 s"), `clockAxisLabel` ("t (s)") and `timeClock(digits, unit)` for simulations whose
  frames step through time.
- **One source for every place that shows it.** The player's counter, its slider's spoken value, the canvas's own
  readout and the name of the canvas's time axis are all built from the clock, so they cannot disagree. A test
  draws every preset at three frames and checks the canvas prints exactly the player's reading.
- **What each laboratory shows**: the simple pendulum, t in s; the Lorenz attractor, t in s, as its lessons counted
  it then (t with no unit since ADR-043); Taylor polynomials, the order n of Tₙ on show; linear systems, t with no unit (its laboratory says the unit is
  whatever the entries of A use); Van der Pol, t with no unit (scaled time); Lotka–Volterra, t in years; the driven
  oscillator, t in s; SIR, t in d; matrices as transformations, s; Riemann sums, n. Decimals follow each canvas.
- **The slider's accessible name** follows the clock: "Time" for t, and for the others the quantity itself
  ("n, the number of strips on show", "n, the order of the polynomial on show", "s, how far the plane has moved from
  I to A"), from `sims.<id>.clock`.
- **The counter keeps its width.** It reserves the width of the last frame's reading, so the slider no longer
  shifts as the digits grow.
- The canvases of the driven oscillator, SIR and Lotka–Volterra now name their time axis with its unit, as the
  pendulum's and Lorenz's already did; their golden digests were regenerated (the other seven are unchanged, bit
  for bit). The Riemann laboratory now says "the largest n" for the control, so it cannot be confused with the
  counter, and the matrix, Taylor and Riemann laboratories say what the counter reads.

**Consequences.**
- A new simulation must give its clock (the test fails on a module without one) and, if the clock is not time, a
  label for its slider.
- ~~The Lorenz equations are dimensionless; the unit calls their time seconds, and the clock follows the unit.~~
  Superseded by ADR-043: the unit counts time in the model's time units.

## ADR-043 · The Lorenz unit counts time in the model's time units, not seconds · accepted (your instruction) · 2026-12-25

**Context.** ADR-042 noted that the Lorenz equations are dimensionless while the unit called their time seconds;
you chose "unidades de tiempo" (2026-12-25). In Lorenz's scaling, time is measured against how long heat takes to
spread across the layer, so one time unit lasts a different number of seconds for every fluid and depth. Calling
it seconds taught a unit the model does not have, and rates in s⁻¹ and the step in milliseconds with it.

**Decision.**
- Lesson 1 says it where the parameters are introduced: the equations are written without units, time is counted
  in time units of the model, and how many seconds one lasts depends on the fluid and on the depth of the layer.
- **Lessons and questions**: an instant reads "t = 20.8" and a duration "0.86 time units" (in Spanish
  "unidades de tiempo", with the articles agreeing); "radians per time unit", "in one time unit"; the three numeric
  questions about times no longer print "s" beside the answer box.
- **Values** (`values.ts`): times, rates (λ, the contraction rate σ + 1 + β) and the step Δt = 0.001 carry no
  unit; `volumeSecond` is now `volumePerTime`. The content test pins λ and the first time |δ| reaches 1 as bare
  numbers against the SciPy reference.
- **Laboratory**: the clock reads "t = 40.00" with the axes "t", the results table gives λ without s⁻¹, "|δ|
  reaches 1 at t = 20.8" and "doubles every 0.86 time units", and the canvas's text alternative says "At t = 40".
  The canvas digest was regenerated; the other nine are unchanged.
- **Figures**: titles "t = 2", axes "t", "time until |δ| = 1" and the Hopf plot's "largest Re λ", and their text
  alternatives, all without seconds.

**Consequences.**
- The numbers themselves did not change, only their unit: every answer graded before is graded the same way.
- The pendulum, the driven oscillator, SIR and Lotka–Volterra keep their physical units, because their models
  are written in them.

## ADR-044 · A new unit: the logistic map, from one value to chaos (Pro, first lesson free) · accepted (your instruction) · 2026-12-25

**Context.** After ADR-043 you asked which module came next, and answered "Si, lo primero" to my first proposal:
the logistic map, the first unit of *Maps and routes to chaos* in *Chaos theory*, which had none. It is the
simplest system with the whole route from a stable value through period doubling to chaos, it needs only the
derivative, and it gives the Lorenz unit a discrete counterpart, from which Lorenz himself took his map of
successive maxima.

**Decision.**
- **Access.** **Pro with its first lesson free** (`preview: true`), as the other Pro units. As `BILLING` sets it:
  nothing is locked while it is `preview`, except for the owner.
- **The unit** has six lessons: one generation at a time (the model xₙ₊₁ = r xₙ (1 − xₙ), why 0 ≤ r ≤ 4, iterating
  by hand, the cobweb, extinction for r < 1); fixed points and their stability (0 and 1 − 1/r, the multiplier
  f′(x*), the tangent-line rule δₙ₊₁ ≈ f′(x*) δₙ, one side or alternate sides, the multipliers r and 2 − r, how many
  generations a deviation takes to shrink); period doubling (f(f(x)), the period-2 cycle and its multiplier
  4 + 2r − r², stable up to 1 + √6, the cascade r₁ … r₇, Feigenbaum's δ = 4.6692… and r∞, the bifurcation
  diagram); chaos and the Lyapunov exponent (two starts 10⁻⁹ apart, λ as the average of ln |f′|, λ on a cycle,
  exactly ln 2 at r = 4, the horizon ln(0.1/δ₀)/λ, the windows of order and the period-3 window at 1 + √8, Li and
  Yorke); the laboratory (six experiments, each with a prediction before the explanation); and the synthesis. It
  points ahead to the Lorenz attractor, equilibria and linearization, and Lotka–Volterra, and closes with the Hénon
  map, Lorenz's map of maxima and Newton's method as a map.
- **Its simulation** (`packages/sims/src/logistic-map`, version 1.0.0) is a map, not an ODE: one frame is one
  generation, and the player's clock reads n (ADR-042). It iterates start A from x₀ and start B from x₀ + 10^k
  (k from −12 to −1) and draws the cobweb on the parabola and the diagonal, the two orbits against n, and the
  bifurcation diagram with a line at the current r; the fixed points are filled when they attract and hollow when
  they repel. Presets: `growth`, `settle`, `two`, `four`, `chaos`, `three`, `full`, `extinction`. The readout
  (`LogisticReadout`) gives both fixed points with their multipliers and verdicts, the period-2 cycle's multiplier,
  where r lies in the cascade (r_k ≤ r < r_{k+1}, past r∞, or inside the period-3 window), the period the orbit
  settles on, the Lyapunov exponent over 24 000 generations with e^λ, and when B first differs from A by 0.1 beside
  the prediction ln(0.1/|δ₀|)/λ. A superstable cycle, whose orbit passes through x = 1/2, has λ = −∞.
- **Its references.** `logistic-map.json` holds, from SymPy and 50-digit mpmath: the fixed points and the period-2
  cycle with their multipliers, the doublings r₁ … r₈ (Newton's method on f^p(x) = x and (f^p)′(x) = −1), their
  ratios and r∞ by Aitken's extrapolation, the onset 1 + √8, exact exponents on cycles and ln 2 at r = 4, and the
  first iterates of three orbits. The chaotic exponents at r = 3.7 and 3.9 have no closed form: their reference is
  a 2-million-step average in Python floats, an implementation independent of the shipped one. The TypeScript
  tests check the iterates, the doublings to 1e-9, the periods, the exponents and the separation times against it.
- **Its figures** (`figures/logistic.tsx`, numbers from `figures/logistic-data.ts`): blue, start A, its cobweb and
  its values; orange, start B; magenta, the map applied twice, f(f(x)); ink for the parabola, the fixed points, the
  diagram and the exponent; the diagonal dashed. Six figures: the cobweb of r = 2.8, one side against alternate
  sides (r = 1.8 and 2.8), f(f(x)) at r = 3.2 with the cycle, the bifurcation diagram from 2.5 to 4 with r₁, r₂,
  r∞ and 1 + √8 marked (drawn as merged vertical runs, a few kilobytes), the twin orbits at r = 3.7, and λ against
  r. Tests check each against the lessons: the cobweb's corners and its limit, the cycle fixed by f(f(x)) with
  multiplier 0.16 while the fixed point's is 1.44, one, two, four and three branches where they should be, the
  twins within 0.01 for forty generations, λ negative on the cascade and in the window and near ln 2 at r = 4.
- **What a lesson describes, its simulation loads.** `logistic-lessons.test.ts` checks that every simulation and
  experiment names the r, the x₀ and B's distance its button loads, and that the descriptions in words hold: the
  staircase and the alternating spiral, the order in which r = 3.5 visits its four values, the twins unrelated ten
  generations after they first part, the two orbits at r = 3.835 ending on the same 3-cycle one generation out of
  step, and r = 3.828, just below the window, repeating three values for dozens of generations before breaking
  away. (r = 3.82, first drafted, barely lingers; the experiment uses 3.828.)
- **Its laboratory equation** is xₙ₊₁ = r xₙ (1 − xₙ), with A: x₀ and B: x₀ + 10^k, and r, x₀ and k marked
  (ADR-039).

**Consequences.**
- *Chaos theory* has two units, and *Maps and routes to chaos* its first. Mathematics and physics are unchanged.
- Pro gains a unit; the free path is unchanged.

## ADR-045 · A new unit: equilibria and linearization, a ball in a double well (Pro, first lesson free) · accepted (your instruction) · 2026-12-25

**Context.** With the logistic map published (ADR-044), you answered "Hazlo" to building *Equilibria and
linearization*, the first unit of *Equilibria and stability* in *Dynamical systems*, which had none. Every
nonlinear unit so far (pendulum, Lorenz, Van der Pol, Lotka–Volterra, SIR) finds equilibria and reads them from a
Jacobian; this unit teaches that method on its own, after the linear-systems unit, on one system rich enough to
show all of it: a ball in a double well with friction and a sideways push, ẍ = x − x³ − γẋ + F.

**Decision.**
- **Access.** **Pro with its first lesson free** (`preview: true`), as the other Pro units. As `BILLING` sets it:
  nothing is locked while it is `preview`, except for the owner.
- **The unit** has six lessons: where motion stops (the landscape V(x) = x⁴/4 − x²/2 − Fx, the system ẋ = y,
  ẏ = x − x³ − γy + F, equilibria as the flat points, the barrier, nullclines); the Jacobian (the derivation from
  Taylor's theorem, J = [[0, 1], [1 − 3x*², −γ]], τ = −γ and Δ = 3x*² − 1, the trace–determinant plane, spiral or
  node at γ = 2√2, the saddle's directions); when linearization tells the truth (hyperbolic equilibria and
  Hartman–Grobman, the center as a counterexample with ṙ = ∓r³, dE/dt = −γy², the period of large swings, the
  saddle-node at F_c = 2/(3√3), negative friction); separatrices and basins (trapped by energy, the stable and
  unstable manifolds, basins that wind more tightly as friction falls); the laboratory (six experiments, each with a
  prediction before the explanation); and the synthesis. It points ahead to the Lorenz attractor, Van der Pol and
  Lotka–Volterra.
- **Its simulation** (`packages/sims/src/double-well`, version 1.0.0) integrates the system by RK4 with dt = 0.005
  and ten substeps a frame, and draws the plane (x from −2 to 2, y from −1.6 to 1.6) with five layers: the
  direction field, the nullclines, the saddle's separatrices (stable solid, unstable dashed), the eigen-directions
  of the linearization at every equilibrium, and the landscape V(x) beside the plane with the followed ball's
  energy. Presets: `wells`, `spiral`, `node`, `saddle`, `center`, `basins`, `tilt`, `snap`, `pumped`. The scene
  carries the theory: each equilibrium with its Jacobian, eigenvalues, kind and directions, and the separatrices
  integrated from 10⁻⁶ along the saddle's eigenvectors. The readout (`WellReadout`) gives how many equilibria there
  are against 2/(3√3), each with its eigenvalues, trace and determinant, whether the followed ball's valley is a
  spiral or a node (γ against 2√Δ), its energy from start to end against the hump's, where it ends and when that
  was decided (the moment its energy fell below the hump's), and its last turn beside the linearization's 2π/ω.
- **Its references.** `double-well-structure.json`, from SymPy, NumPy and SciPy's DOP853 at rtol = atol = 1e-12:
  the equilibria, Jacobians and eigenvalues for a grid of (γ, F), the saddle-node and the spiral–node threshold
  exactly, every branch of the saddle's manifolds, where a grid of starts ends (judged when its energy first falls
  below the hump's, confirmed to t = 200) and the energy balance E(T) − E(0) = −γ∫y² dt. `double-well.json` and
  `double-well-snap.json` are two runs for the integrator's cross-check. The TypeScript tests check the module
  against all of them. A rebuild must match the stored fixture to 1e-10, except the separatrices, held to 1e-6:
  the stable branches are followed backward in time, where friction pumps energy in, and a change in the last bit
  of a step size (another machine's BLAS summation order) moves their far ends by about 1e-7. CI caught it.
- **Its figures** (`figures/well.tsx`, numbers from `figures/well-data.ts`): blue, trajectories; orange, the
  saddle's separatrices; magenta, the nullclines; ink for the landscape, the equilibria, the linearization (dashed)
  and every plane of parameters. Eight figures: the landscape with and without the push, the nullclines with a
  trajectory, three zooms on a valley where the double well and its linearization part, then match, the
  trace–determinant plane with the hump and the valleys placed, ṙ = −r³ against ṙ = r³, the fold of equilibria
  against F, the energy of the followed ball falling below the hump's, and the basins for γ = 0.3 and 0.15 (merged
  horizontal runs, borders bisected). Tests check each against the lessons: the flat points, the gap between the
  curves in the widest and narrowest zoom, the radii growing or shrinking, the branches solving x − x³ + F = 0 and
  meeting at ±F_c, the energy never rising and trapped when the lesson says, and the basins agreeing with the
  module's runs.
- **What a lesson describes, its simulation loads.** `equilibria-lessons.test.ts` checks that every simulation and
  experiment names the γ, the F and the start its button loads, that every other start it names is one of the
  preset's, and that the descriptions in words hold: the followed ball of *Two valleys* crossing the hump once, the
  spiral overshooting and the node not, the energy level without friction, the separatrix passing between the two
  starts of *Past the saddle*, the basins ending right, left, right, and just below and above the critical push.
- **Its laboratory equation** is ẋ = y, ẏ = x − x³ − γy + F with (x(0), y(0)) = (x₀, y₀), and γ, F, x₀ and y₀
  marked (ADR-039).

**Consequences.**
- *Dynamical systems* gains its first unit in *Equilibria and stability*; twelve units in all.
- Pro gains a unit; the free path is unchanged.

## ADR-046 · A new unit: orbits and Kepler's laws, a planet around a star (Pro, first lesson free) · accepted (your instruction) · 2026-12-25

**Context.** After the double well (ADR-045) the standing instruction is to keep building the modules marked
"coming soon", in the style of the others. *Classical mechanics* listed *Gravitation* with no unit, and every unit
so far in physics is an oscillator. Orbits are the classic first use of Newton's laws beyond the pendulum and the
spring, and they reuse what earlier units teach: conserved quantities, an energy landscape and the phase of a
periodic motion.

**Decision.**
- **Access.** **Pro with its first lesson free** (`preview: true`), as the other Pro units. As `BILLING` sets it:
  nothing is locked while it is `preview`, except for the owner.
- **The unit** has six lessons: falling around the Sun (the law of gravitation, the planet's mass cancelling,
  Newton's cannon, the circular speed and period, the Earth's year measuring GM, astronomical units and years with
  GM = 4π²M); the first law (faster or slower than circular, the ellipse, its foci, q and Q, the polar equation,
  turned ellipses, real eccentricities); the second law (the swept triangle, L constant for any central force,
  q v_q = Q v_Q, T = 2πab/|L|); energy, the third law and escape (E = −GM/2a and vis-viva by the roots of a
  quadratic, the rule e = |f² − 1|, T² = a³/M with the six planets Kepler knew, a heavier star, the escape speed, the
  parabola and the hyperbola, the effective potential); the laboratory (six experiments, each with a prediction
  before the explanation); and the synthesis. It points ahead to the pendulum, the double well and Lotka–Volterra.
- **Units.** Astronomical units and years throughout, so the Earth has r = 1, T = 1 and v = 2π, and a star of M
  Suns has GM = 4π²M. The lessons convert once to SI (29.8 km/s, GM = 1.327 × 10²⁰ m³/s²) from the AU and the Julian
  year, both exact by definition.
- **Its simulation** (`packages/sims/src/orbits`, version 1.0.0) integrates r̈ = −GM r/r³ by RK4 with dt = 0.0005
  and twenty substeps a frame (0.01 years), half that step for the heavy star, from up to four starts (x₀, 0) with
  velocity (u₀, v₀); a start that falls within 0.05 AU of the star stops there. It draws the plane, scaled to the
  orbits, and beside it the effective potential U(r) = −GM/r + L²/2r² of the followed planet with its energy, and
  has four layers: the predicted conic, the sectors swept in equal times (as many as fit in one turn), the velocity
  and the star's pull, and the potential panel. Presets: `planets`, `ellipse`, `areas`, `comet`, `oblique`, `heavy`,
  `escape`. The scene carries each start's conic (kind, energy, angular momentum, eccentricity, perihelion
  direction, p, a, q, Q, period, speeds at both ends). Between frames the module interpolates with a quintic
  Hermite curve that uses the accelerations, so the areas, the nearest and farthest points and the period it
  measures on the run agree with the theory to 1e-7 or better. The readout (`OrbitReadout`) gives the starting speed
  against the circular and escape speeds, the kind of orbit, E and L at the start and the end, q and Q and the speeds
  there against the run, every sector's area against |L|Δt/2, the period against the time of one turn on the run,
  and T²/a³ = 1/M.
- **Its references** (`science/phasorama_science/orbits.py`). `orbits-structure.json`: SymPy derives the conserved
  quantities and checks that they are conserved; mpmath at 40 digits gives the conic elements of every preset and of
  a grid of 45 starts, and Kepler's solution at fixed times; SciPy's DOP853 at rtol = atol = 1e-12 times the period
  by its crossing events. `orbits.json` and `orbits-oblique.json` are two runs for the integrator's cross-check. The
  TypeScript tests check the module against all of them and test each law on the runs: the first to 1e-7, the
  areas to 1e-7, the periods to 1e-7, the nearest and farthest points to 1e-7 (1e-6 for the comet).
- **Its figures** (`figures/orbit.tsx`, numbers from `figures/orbit-data.ts`): blue, the paths of planets and the
  areas they sweep; orange, the star; magenta, the pull; ink for velocities, the geometry of the ellipse and the
  potential; dashed for open orbits and energies. Seven figures: Newton's cannon (integrated, three balls landing,
  the circle and a wider ellipse), Venus, the Earth and Mars to scale with their speeds, one start at five speeds
  with the parabola at √2, the preset's ellipse with F, F′, a, b, c, p, q and Q, the swept triangle (a derivation
  step), the six planets Kepler knew on log–log axes with T = a^(3/2) (measured periods; a hidden table for screen
  readers), and the effective potential with the energies of the four kinds of orbit. The cover is the comet's
  ellipse through the inner planets' orbits, cut into twelve wedges of equal time. Tests check each against the
  lessons: the balls that land and the one that returns, the eccentricities e = |f² − 1|, the distances the ellipse
  names, every planet within 1 % of the line, the bottom of the well and the turning points, and equal wedges.
- **What a lesson describes, its simulation loads.** `orbits-lessons.test.ts` checks that every simulation and
  experiment names the star's mass (when it is not the Sun's), the followed start and its speed or velocity, that
  every other point it names is one of the preset's, and that the descriptions in words hold: four, six and a half
  and two turns in the four-year run, the start as perihelion or aphelion, the comet beyond Jupiter, equal sectors to
  the digits shown, the parabola and the hyperbola, and what each experiment's changes do.
- **Its laboratory equation** is r̈ = −4π²M r/r³ with r(0) = (x₀, 0) and ṙ(0) = (u₀, v₀), and M, x₀, u₀ and v₀
  marked (ADR-039). The clock reads t in years ("años").

**Consequences.**
- *Classical mechanics* gains its second open module, *Gravitation*; thirteen units in all.
- Pro gains a unit; the free path is unchanged.

## ADR-047 · A new unit: coupled oscillators and normal modes, two masses and three springs (Pro, first lesson free) · accepted (your instruction) · 2026-12-25

**Context.** After orbits (ADR-046) the standing instruction is to keep building the modules marked "coming soon",
in the style of the others. *Oscillations and waves* listed *Mechanical waves* with no unit. Two coupled oscillators
are the step between one oscillator (the pendulum, resonance) and a wave on a string: the first system whose motion
is a sum of modes. They reuse what earlier units teach: eigenvectors (linear systems, matrices), energy and
resonance.

**Decision.**
- **Access.** **Pro with its first lesson free** (`preview: true`), as the other Pro units. As `BILLING` sets it:
  nothing is locked while it is `preview`, except for the owner.
- **The unit** has six lessons: two masses and three springs (the equations, the coupling term, the energy of each
  mass and of the coupling spring, the exchange of lesson 1's preset); normal modes (the trial solution, the
  eigenvalue problem, ω₁ = ω₀ with shape (1, 1) and ω₂ = √(ω₀² + 2κ) with shape (1, −1), weak coupling, the modes
  as lines in the plane (x₁, x₂)); every motion is a sum of modes (the normal coordinates q₁ = (x₁ + x₂)/2 and
  q₂ = (x₁ − x₂)/2, the exchange as a beat with transfer time π/(ω₂ − ω₁), each mode keeping its energy); two
  resonances and a still mass (damping and a drive on mass 1, the response with two peaks, the antiresonance
  ω_a = √(ω₀² + κ) where X₂ = −F/κ, vibration absorbers); the laboratory (six experiments, each with a prediction
  before the explanation); and the synthesis. It points ahead to waves on a string, matrices and Van der Pol.
- **Its simulation** (`packages/sims/src/coupled-oscillators`, version 1.0.0) integrates
  ẍ₁ = −ω₀²x₁ − κ(x₁ − x₂) − γẋ₁ + F cos ωt, ẍ₂ = −ω₀²x₂ − κ(x₂ − x₁) − γẋ₂ by RK4 with dt = 0.001 and twenty
  substeps a frame (0.02 s), from one start (x₁(0), x₂(0)) at rest. It draws the two masses and three springs with
  the energy bars E₁, E₂ and U, both displacements against time with the free motion's envelopes, and the plane
  (x₁, x₂) with the mode lines or, with a drive, the response curves with the swings measured so far; three layers
  (modes, energy, panel). Presets: `exchange`, `together`, `opposite`, `mixed`, `first`, `second`, `absorber`. The
  scene carries both modes, the exchange, the antiresonance, the steady swings and the envelope; `exact` solves each
  normal coordinate as a driven oscillator. The readout (`CoupledReadout`) gives the modes' frequencies, the start in
  normal coordinates, each mode's energy at the start and the end, the energies of the masses and the coupling
  spring, the transfer time beside the moment the run found mass 1 stillest, mass 1's last swing, and with a drive
  the steady swings against the ones measured, the resonances and ω_a.
- **Its references** (`science/phasorama_science/coupled.py`). `coupled-oscillators-structure.json`: SymPy derives the
  eigenvalues and eigenvectors, the normal coordinates with half the push each, the energy as the sum of the modes',
  the beat and the antiresonance; NumPy, independently, gives the modes from `eigh` on a grid and the steady swings
  from the complex 2 × 2 system. `coupled-oscillators.json` and `coupled-oscillators-driven.json`: SciPy's DOP853 at
  rtol = atol = 1e-12 measures each preset as the laboratory does (event location of maxima), the driven ones again
  after 60/γ and with Radau. The TypeScript tests check the modes to 1e-13, the exact solution against the runs to
  1e-9, each mode's energy to 1e-9 over the free runs, the transfer time and the steady swings to 1e-12.
- **Its figures** (`figures/coupled.tsx`, numbers from `figures/coupled-data.ts`, the module's exact solution): blue,
  mass 1; orange, mass 2; magenta, the coupling spring and its pull; ink, the theory (envelopes, the modes and their
  energies); gray, the drive and guides; dotted lines at the modes' frequencies. Eight figures: the two masses and
  three springs with x₁ and x₂, the exchange with its envelopes, the two mode shapes (a derivation step), the modes
  in the plane, the beat as the sum of two parts, the energies of the masses and of the modes, the response with two
  peaks and the dip at ω_a, and the absorber's forces and swings. The cover is the two masses above the exchange.
  Tests check each against the lessons: the empty and full envelopes at the transfer time and one beat later, the
  starts staying on their diagonals, the parts at ω₁ and ω₂, the flat mode energies and their sum, the peaks and the
  dip where the caption puts them, and the drive and the pull cancelling on mass 1.
- **What a lesson describes, its simulation loads.** `coupled-lessons.test.ts` checks that every simulation and
  experiment names ω₀ and κ (or says "the same springs" after one with the same), γ, F and ω when there is a drive
  (the antiresonance by name and value), and where each mass starts, and that the descriptions in words hold: the
  coupling spring empty in mode 1, mirror images in mode 2, equal parts and a transfer of π s in `mixed`, nearly in
  step and nearly opposite at the two resonances, mass 2 close to F/κ at the absorber.
- **Its laboratory equation** is the pair of equations of motion with ẋ₁(0) = ẋ₂(0) = 0, and ω₀, κ, γ, F, ω, x₁(0)
  and x₂(0) marked (ADR-039); the first equation breaks before the drive so that it fits a phone. The clock reads t
  in seconds.

**Consequences.**
- *Oscillations and waves* gains its first open module under *Mechanical waves*; fourteen units in all.
- Pro gains a unit; the free path is unchanged.

## ADR-048 · A new unit: waves on a string, a string held at both ends (Pro, first lesson free) · accepted (your instruction) · 2026-12-25

**Context.** After coupled oscillators (ADR-047) the standing instruction is to keep building the modules marked
"coming soon", in the style of the others. *Mechanical waves* listed *Waves on a string* as planned. A string is the
limit of many coupled oscillators: the first unit with a partial differential equation, and the place where normal
modes, Fourier series and traveling waves meet. It reuses what the pendulum, resonance and coupled oscillators teach.

**Decision.**
- **Access.** **Pro with its first lesson free** (`preview: true`), as the other Pro units. As `BILLING` sets it:
  nothing is locked while it is `preview`, except for the owner.
- **The unit** has six lessons: a shape that travels (a wave as f(x − ct), the speed c = √(T/μ), a bump that splits
  in two and comes back inverted from a fixed end); the wave equation (Newton's law for a piece of string, d'Alembert's
  solution, the two halves of a start released from rest, fixed ends as mirrors, the start mirrored and inverted at L/c
  and back at 2L/c); standing waves and harmonics (separation of variables, fₙ = nc/2L, nodes and antinodes, a standing
  wave as two traveling ones, tuning); every shape is a sum of harmonics (the Fourier sine series, the pluck's
  coefficients and the harmonics it lacks, the energy of each harmonic, damping); the laboratory (six experiments, each
  with a prediction before the explanation); and the synthesis. It points back to coupled oscillators and resonance.
- **Its simulation** (`packages/sims/src/vibrating-string`, version 1.0.0) follows a string of L = 1 m on 199 points
  5 mm apart with the Störmer–Verlet method (kick, drift, kick) and the damping applied exactly as e^(−γdt/2) on the
  velocities before and after each step. Each frame (0.02 s) takes as many equal steps as keep the Courant number
  σ = c·dt/h at most 1; at σ = 1 and without damping the points are d'Alembert's exact solution at every step (the
  "magic time step"), which the presets use. Controls: T, μ, γ, the start y₀ (a raised-cosine bump, a pluck or a
  harmonic), x₀, n and A; the string always starts at rest. It draws the string with its start dashed and, without
  damping, the two traveling halves (orange dashed to the right, magenta dotted to the left), and below it the
  harmonics 1 to 10 as bars that swing at their own frequencies inside the most they can reach. Presets: `bump`,
  `offcenter`, `fundamental`, `third`, `pluck`, `guitar`, `damped`. `exact` is d'Alembert's sum, plus the damped
  harmonics' corrections when γ > 0. The readout (`StringReadout`) gives c, the harmonics' frequencies, 2L/c beside the
  moment the run was closest to its start, L/c beside the moment it was closest to the start mirrored and inverted, the
  start's energy by harmonic with the harmonics it lacks, and the energy on the points at the start and the end.
- **Its references** (`science/phasorama_science/string.py`, `vibrating-string-structure.json`). SymPy proves
  d'Alembert's solution and its halves from rest, the modes and their frequencies, the damped harmonic, the pluck's and
  the bump's closed-form coefficients (and the bump's singular one), the energies of a pluck, a bump and a harmonic,
  that one step at σ = 1 is exact, and the first step. NumPy and SciPy, independently: the coefficients by quadrature
  against the closed forms, the 4000-term series against d'Alembert, and the 199-point chain integrated by DOP853 at
  rtol = atol = 1e-12 at three times for two starts. The TypeScript tests check the runs against d'Alembert to 1e-12
  (also at T = 4 and T = 0.25), the NumPy fixture to 1e-12 undamped and 3e-4 damped, order-2 convergence to DOP853, the
  energy within 1e-2 without damping and falling as e^(−γt) with it, the coefficients, the shares and the timings.
- **Its figures** (`figures/string.tsx`, numbers from `figures/string-data.ts`, the module's own exact solution, Fourier
  coefficients and stepper): blue, the string and its harmonics' bars; orange dashed, the half moving right; magenta
  dotted, the half moving left; ink, forces and the theory; gray, the start and guides. Eight figures: the bump at five
  moments, the forces on a piece of string, the two halves at 0.05 s, the start continued beyond both ends as mirror
  images, the first four harmonics with their nodes, the pluck as a sum of 1, 3 and 10 harmonics, the energy spectra of
  two plucks, and the damped run's energy against e^(−γt). The cover is a plucked string a moment after release, its
  two halves running apart, above its harmonics. Tests check each against the lessons: the half-height bumps and the
  inverted bump at 1 s, the net force pointing up, the plateau where the halves overlap, the copies cancelling at both
  ends, n − 1 nodes, B₁ and the rounded corner, 8/π² in the first harmonic and the missing ones, and the run following
  e^(−γt) to 1%.
- **What a lesson describes, its simulation loads.** `string-lessons.test.ts` checks that every simulation and
  experiment names T, μ and c, γ (or "without damping"), that the string is released from rest, its height A and its
  start (the bump or the pluck with x₀, the harmonic with n), and that the descriptions in words hold: only one bar
  moving for a harmonic, the fifth and tenth bars still for the pluck at 0.2 m, the damped pluck keeping its
  proportions, the middle still in harmonic 2, the fourth and eighth bars empty for a pluck at a quarter.
- **Its laboratory equation** is the damped wave equation with T, μ and γ marked, the fixed ends, the start at rest with
  y₀ marked, and the three starts with A, x₀ and n marked (ADR-039); the bump is written with s = x − x₀ on its own row
  so that every row fits a phone. The clock reads t in seconds.

**Consequences.**
- *Mechanical waves* gains its second module; fifteen units in all.
- Pro gains a unit; the free path is unchanged.

## ADR-049 · A new unit: projectile motion with air resistance, a ball thrown through the air (Pro, first lesson free) · accepted (your instruction) · 2026-12-26

**Context.** After waves on a string (ADR-048) the standing instruction is to keep building the modules marked "coming
soon", in the style of the others. *Kinematics* listed *Projectile motion* as planned. A thrown ball is the first
motion in two dimensions most students meet; with air it is also the plainest place to see an equation with no
formula for its solution, and why a laboratory computes in small steps. It prepares orbits and Newton's laws.

**Decision.**
- **Access.** **Pro with its first lesson free** (`preview: true`), as the other Pro units. As `BILLING` sets it:
  nothing is locked while it is `preview`, except for the owner.
- **The unit** has six lessons: two motions at once (a dropped and a thrown ball land together, the velocity's parts
  across and up, only the part up changes); the parabola, the range and the angle (the time of flight, the height and
  R = v₀² sin 2θ/g, complementary angles, 45°, a launch from a height, the Moon and Mars); drag proportional to the
  speed (the terminal speed, D = g/vₜ, the exact solution, the landing by Lambert's W, the asymmetric path and its
  vertical asymptote); drag that grows as v² (the braking rate D = gv/vₜ² that couples the two motions, no formula so
  steps, straight up and back down in closed form, the best angle below 45°, where the energy goes); the laboratory
  (six experiments, each with a prediction before the explanation); and the synthesis. It points back to uniform
  acceleration and on to orbits, Newton's laws and the pendulum.
- **Its simulation** (`packages/sims/src/projectile`, version 1.0.0) integrates ẍ = −D ẋ, ÿ = −g − D ẏ with D = 0,
  g/vₜ or g v/vₜ² by RK4 at dt = 0.001 s (20 steps a frame of 0.02 s), finds the top and the landing inside their step
  by Newton's method, and ends the run one frame after the landing, with the ball on the ground there. Controls: v₀, θ,
  h₀, g, the law D and vₜ. It draws the flight at the same scale across and up, with the flight without air dashed,
  the ball every 0.2 s with a tick on the ground under each, and the velocity with its two parts (the window leaves
  room right of and below the landing for those arrows, scaled to the run's top speed); below it, the range against
  the angle every 2° with and without air, the run's angle on each and the best angle (golden-section search) dotted.
  Presets: `basic`, `cliff`, `moon`, `linear`, `fast`, `light`, `vertical`. `exact` is the parabola, the linear drag's
  closed form, or the vertical quadratic drag's tan/tanh solution. The readout (`ProjectileReadout`) gives the time of
  flight, the range, the top and when, the times up and down, the landing speed and angle, the best angle, the braking
  rate and the energy per kilogram at the launch and the landing, each beside the formula, Lambert's W or the flight
  without air.
- **A run may end by itself.** The contract now allows `frameCount` below `frames + 1` for a run that ends before its
  last frame (sim-core's `contract.ts`, the web Player and the golden harness); the Player plays frames
  0 … frameCount − 1 and every other simulation is unchanged.
- **Its references** (`science/phasorama_science/projectile.py`, `projectile-structure.json`). SymPy derives the
  parabola, its time, height and range, the complementary angles, the best angle from a height, the linear drag's
  solution with its asymptote and its landing by Lambert's W, and the vertical quadratic drag's tan/tanh solution and
  height. mpmath gives W and the vertical closed form at 40 digits; SciPy's DOP853 (rtol = atol = 1e-13), with events
  for the top and the landing, measures every preset, the range curves and best angles of the quadratic presets, and a
  grid of launches with linear drag. The TypeScript tests check the runs against DOP853 to 1e-9, the closed forms and
  their grids, the exact states at every frame without air and with linear drag, order-4 convergence with quadratic
  drag, the energy kept without air and lost at every frame with it, and what the lessons state.
- **Its figures** (`figures/projectile.tsx`, numbers from `figures/projectile-data.ts`, the module's own RK4 flight,
  exact solutions and range curve): blue, the ball and its path with the air of the moment; orange, the velocity's part
  across; magenta, its part up and down; ink, the velocity and the theory's guides; gray dashed, the flight without air.
  Seven figures: a dropped and a thrown ball every 0.2 s, the velocity and its parts at nine moments, the parabola with
  its top and range, five angles at the same speed, linear drag beside the parabola with its asymptote, the light ball
  computed with steps of 0.5 s, 0.25 s and the laboratory's, and the range against the angle for three terminal speeds.
  The cover is the fast ball's flight beside its parabola without air, with its velocity, above its range for every
  angle. Tests check each against the lessons: the balls level at every moment, the constant part across, the top
  halfway, complementary angles, the asymptote never passed, coarse steps landing short, and the best angle falling
  with more drag.
- **What a lesson describes, its simulation loads.** `projectile-lessons.test.ts` checks that every simulation and
  experiment names v₀, θ, h₀, g and the air (with vₜ when there is any), and that the descriptions in words hold: ticks
  2 m apart from the cliff, complementary angles, the Moon's factor six, Lambert's landing, the top past the middle,
  the asymptote, a level throw landing after a dropped ball only with quadratic drag, the vertical landing speed
  v₀vₜ/√(v₀² + vₜ²), the light ball's best angle and its energy.
- **Its laboratory equation** shows both laws of the air with D, g, vₜ, h₀, v₀ and θ marked (ADR-039). The clock reads
  t in seconds and stops at the landing.
- **The parameter panel** lets a select drop below its label and shrink to its column, so a long option (here the
  laws of the air) no longer widens the column under the next one.

**Consequences.**
- *Kinematics* gains its first module; sixteen units in all.
- Pro gains a unit; the free path is unchanged.

## ADR-050 · A new unit: uniformly accelerated motion, along a straight line (Pro, first lesson free) · accepted (your instruction) · 2026-12-26

**Context.** After projectile motion (ADR-049) the standing instruction is to keep building the modules marked "coming
soon", in the style of the others. *Kinematics* listed *Uniformly accelerated motion* as planned, and the projectile
unit already pointed back to it. It is where kinematics starts: velocity that changes, the distance as the area under
v(t), braking, catching up and free fall, the ideas every later unit of mechanics takes for granted.

**Decision.**
- **Access.** **Pro with its first lesson free** (`preview: true`), as the other Pro units. As `BILLING` sets it:
  nothing is locked while it is `preview`, except for the owner.
- **The unit** has six lessons: a velocity that changes steadily (a = Δv/Δt, the sign of a against the sign of v,
  v = v₀ + at as a line, the odd numbers 1, 3, 5, 7 from rest, turning back against staying at rest); the position as
  the area under v (the trapezoid, x = x₀ + v₀t + ½at², the slope of x(t), v² = v₀² + 2a(x − x₀)); braking, turning
  back and catching up (v₀²/2|a|, the reaction time, the ramp's way down replaying its way up, the meeting and the
  widest gap at equal speeds); free fall (a = −g with x measured up, a drop from a height, a throw up, the way down
  mirroring the way up); the laboratory (six experiments, each with a prediction before the explanation); and the
  synthesis. It points back to uniform motion and on to projectile motion, Newton's laws and Riemann sums.
- **Its simulation** (`packages/sims/src/accelerated-motion`, version 1.0.0) integrates nothing: each mover's motion is
  a few stretches of constant acceleration (`pieces`: before the reaction time t_r, accelerating, and at rest once a
  mover that stops comes to rest), evaluated exactly every 0.02 s (`exact`). Mover A has x₀, v₀, a and t_r; an
  optional mover B has its own x_B(0), v_B(0) and a_B; a switch sets whether a mover that comes to rest stays there
  (v = 0 ⇒ a = 0) or turns back; t_max bounds the run, which also ends when a mover comes back to x = 0, with its last
  frame there exactly. The scene gives the stops, the turns, the meetings and the moments of equal speed, each from the
  formulas. It draws three panels against time: x(t) with an upright strip at its right for the road, hollow dots every
  1, 0.5 or 0.25 s by the run's length, and the tangent at the present moment labelled with v (on the first spot around
  the point that no curve crosses, else the one that covers fewest points); v(t) with the area under A's shaded and read
  as x − x₀; and a(t). Presets: `start`, `moving`, `brake`, `reaction`, `ramp`, `drop`, `throw`, `chase`. The readout
  (`AcceleratedMotionReadout`) gives the time, A's position and velocity beside v₀ + at and x₀ + v₀t + ½at², the
  average velocity and v² beside (v₀ + v)/2 and v₀² + 2a(x − x₀) while the acceleration has held, the stop or the turn
  beside v₀²/2|a| (with v₀t_r when there is a reaction time), and with B the meeting and the moment of equal speeds.
- **Its references** (`science/phasorama_science/accelerated_motion.py`, `accelerated-motion-structure.json`). SciPy's
  DOP853 integrates every preset and 60 random runs stretch by stretch, with events for the stops, the meetings and the
  ground; SymPy derives the position, the formula without the time, the average velocity, the odd numbers, braking,
  the reaction distance, four times the distance at twice the speed, the turn and the way back, the fall and the
  chase. The TypeScript tests check the runs against DOP853 to 1e-9 (1e-8 over the grid), the formulas at every frame,
  the ground and frame limits, and what the lessons state.
- **Its figures** (`figures/motion.tsx`, numbers from `figures/motion-data.ts`, the module's own `pieces`, `exact` and
  scene): blue, mover A, the body each figure follows; orange, mover B; ink, the tangents and the guides of the theory;
  gray, the rectangle v₀t and the part of a stop before the brakes act. Seven figures: the car from rest every second
  on the road with the gaps 1, 3, 5, 7, 9 m; four velocities against time, each labelled with its formula; the area
  under v(t) as a rectangle and a triangle; x = t² with its tangents at 2, 5 and 8 s; stopping distances from 10 to
  30 m/s split into reaction and braking; the chase with its widest gap and its meeting; and the throw up, its height
  with mirrored pairs and its velocity. The cover is the chase, positions above and velocities below. Tests check each
  against the lessons and the formulas.
- **What a lesson describes, its simulation loads.** `uniform-acceleration-lessons.test.ts` checks that every
  simulation and experiment names A's x₀, v₀ and a, the reaction time when there is one, the rule at rest when the
  acceleration works against the velocity, B when it is on and t_max, and that the descriptions in words hold: the
  odd numbers, the car staying at rest with a = 0, the trapezoid, the braking distance and the reaction's share, the
  ramp's way back, the widest gap at equal speeds, the fall's 1, 3, 5, the throw's symmetry with a = −g at every
  frame, and every experiment's comparison.
- **Its laboratory equation** shows x and v with τ = max(0, t − t_r), B's line, the rule v = 0 ⇒ a = 0 and
  0 ≤ t ≤ t_max with x ≥ 0, every control marked (ADR-039). The clock reads t in seconds.

**Consequences.**
- *Kinematics* gains its second module; seventeen units in all.
- Pro gains a unit; the free path is unchanged.

## ADR-051 · A new unit: Newton's laws, with a block, a floor, a slope and friction (Pro, first lesson free) · accepted (your instruction) · 2026-12-27

**Context.** After uniformly accelerated motion (ADR-050) the standing instruction is to keep building the modules marked
"coming soon", in the style of the others. *Dynamics* listed *Newton's laws* as planned, and the kinematics units
already pointed on to it. It is where dynamics starts: what a force is, why a body keeps moving, F = ma, forces in
pairs, the normal force and friction, the ideas every later unit of mechanics takes for granted.

**Decision.**
- **Access.** **Pro with its first lesson free** (`preview: true`), as the other Pro units. As `BILLING` sets it:
  nothing is locked while it is `preview`, except for the owner.
- **The unit** has six lessons: the first law (force and net force, a body that keeps its velocity, a push that changes
  it only while it acts, friction as the force that stops things); the second law (ΣF = ma, twice the mass and half the
  acceleration, several forces at once with their signs, the velocity FT/m a push leaves); the third law and the normal
  force (pairs on different bodies, the weight mg and the normal force N, why N = mg on a level floor is the first law
  and not the third, the weight split into mg sin θ and mg cos θ on a slope); friction (static friction up to μₛN,
  kinetic friction μₖN, sliding to a stop at μₖg whatever the mass, a block that holds on a slope while tan θ ≤ μₛ,
  slides down at g(sin θ − μₖ cos θ) and is slowed going up at g(sin θ + μₖ cos θ)); the laboratory (six experiments,
  each with a prediction before the explanation); and the synthesis. It points back to uniformly accelerated motion
  and on to projectile motion, orbits and coupled oscillators.
- **Its simulation** (`packages/sims/src/newton-block`, version 1.0.0) integrates nothing: the block's motion is a few
  stretches of constant forces (`pieces`: a new one where the push stops and where the block comes to rest), each
  evaluated exactly every 0.02 s (`exact`). The parameters are the mass m, the push F along the surface and how long it
  lasts, T, the slope θ, μₛ, μₖ, the start velocity v₀ and t_max. At rest the block stays put while the push and the
  weight's part along the slope, D = F − mg sin θ, are no more than μₛN (static friction is then −D); otherwise it
  slides with kinetic friction against its velocity. Friction is written `0 - x` so that it is never −0. It draws three
  panels: the block on its floor or slope, the view following it, with every force as an arrow to one scale (mg and N in
  ink, F in orange, f in magenta, ΣF above the block in blue, and, on a slope, mg sin θ and mg cos θ dashed); the forces
  along the surface as bars, with the friction marked static or kinetic; and v(t) with a = ΣF/m. Presets: `push`,
  `coast`, `nudge`, `rough`, `hold`, `slide`, `release`, `perch`, `slope`, `upslope`. The readout (`NewtonBlockReadout`)
  gives the time, the weight beside m × 9.81, N beside mg cos θ, the most static friction can hold beside |F − mg sin θ|,
  whether the block starts, the net force as F − mg sin θ + f, the acceleration beside ΣF/m, the velocity and position
  beside v₀ + at and v₀t + ½at² while the forces have held, and the stop or the turn beside v₀/(μₖg) and v₀²/(2μₖg).
- **Its references** (`science/phasorama_science/newton_block.py`, `newton-block-structure.json`). SciPy's DOP853
  integrates every preset and 60 random runs with an event where the velocity reaches zero and a boundary where the push
  stops; SymPy derives inertia, the second law, the impulse, the mass cancelling, stopping and starting, the parts of
  the weight, the angle of repose and the slides down and up. The TypeScript tests check the runs against DOP853 to
  1e-9 (1e-8 over the grid), m·a = F − mg sin θ + f at every frame, the 19.6 N that holds and the 19.7 N that slides,
  the 26° slope that holds and the 27° one that slides, and what the lessons state.
- **Its figures** (`figures/newton.tsx`, numbers from `figures/newton-data.ts`, the module's own `pieces`, `exact`,
  `forces` and `stretch`): blue, the net force and what it does; orange, the push; magenta, the friction; ink, the weight
  and the normal force; gray, the parts of the weight and the guides. Five figures: three velocities against time (no
  force, a push for 1 s, friction); a = ΣF/m for 1, 2 and 4 kg; the two third-law pairs of a block on a floor, exploded,
  solid on the block and dashed on the floor and the Earth; a block at rest on a 20° slope with its weight split and the
  forces that balance it; and the friction against the push, rising with it up to μₛN and dropping to μₖN. The cover is
  a pushed block with its forces beside the velocity of a block pushed for 2 s and left to friction. Tests check each
  against the lessons and the formulas.
- **What a lesson describes, its simulation loads.** `newtons-laws-lessons.test.ts` checks that every simulation and
  experiment names m, v₀, the floor or the slope, the friction, the push (none, throughout, or for the first T seconds)
  and t_max, and that the descriptions in words hold: the velocity kept with no force, the friction that vanishes once
  the block stops, N = mg on a level floor, static friction matching the push, the stop that does not move with the
  mass, the block that turns back on the slope, and every experiment's comparison.
- **Its laboratory equation** shows m a = F − m g sin θ + f, the push on for t < T, N = m g cos θ, kinetic friction
  while sliding and |f| ≤ μₛN at rest, v(0) = v₀ and 0 ≤ t ≤ t_max, every control marked (ADR-039). The push time is
  written T, the letter of the impulse FT/m. The clock reads t in seconds.

**Consequences.**
- *Dynamics* gains its first module; eighteen units in all.
- Pro gains a unit; the free path is unchanged.

## ADR-052 · A new unit: mechanical work, with a block pulled by a rope over a floor, a slope or a spring (Pro, first lesson free) · accepted (your instruction) · 2026-12-27

**Context.** After Newton's laws (ADR-051) the standing instruction is to keep building the modules marked "coming
soon", in the style of the others. *Work and energy* listed *Mechanical work* as planned, and Newton's laws and Riemann
sums already pointed on to it. It is where energy starts: the work of a force, its sign, the works of friction, gravity
and a spring, the work–energy theorem and power, the ideas the energy units after it take for granted.

**Decision.**
- **Access.** **Pro with its first lesson free** (`preview: true`), as the other Pro units. As `BILLING` sets it:
  nothing is locked while it is `preview`, except for the owner.
- **The unit** has six lessons: the work of a constant force (W = F d cos φ, the joule, a rope that works only over its
  stretch, a rope at 60° that does half, positive, negative and zero work, a pull that moves nothing); the work of several
  forces (friction's −μₖN s, a rope tilted up that lowers N and with it the friction, gravity's −mgΔh that returns to
  zero over a round trip, the net work); the work–energy theorem (kinetic energy ½mv², ΣW = ΔK derived from
  v² = v₀² + 2ad, the braking distance v₀²/(2μₖg) whatever the mass, a pull that friction takes back entirely); variable
  forces and power (work as the area under F(x) and its Riemann sum, Hooke's law and the spring's ½kx₁² − ½kx₂², a
  launch, a catch and a ramp onto a spring, P = W/Δt = F v cos φ); the laboratory (six experiments, each with a prediction
  before the explanation); and the synthesis. It points back to Newton's laws and on to kinetic and potential energy,
  conservation of energy and Riemann sums.
- **Its simulation** (`packages/sims/src/work-block`, version 1.0.0) integrates nothing: the block's motion is a few
  stretches (`pieces`), each with constant forces or a spring's harmonic push, evaluated exactly every 0.02 s (`exact`,
  closed-form times where the block reaches an edge or comes to rest). x runs along the surface, up the slope. The
  parameters are the mass m, the rope's pull F, its angle φ above the surface, the length L of the stretch it pulls over
  (from x₀ to x₀ + L, by position, so a block that slides back into the stretch is pulled again), the tilt θ, μₛ, μₖ, a
  spring's stiffness k (its free end at x = 0, pushing −kx while x < 0), the start x₀, the start velocity v₀ and t_max.
  N = max(0, mg cos θ − F sin φ). Each frame carries the works of the rope, gravity, friction and the spring and the
  kinetic energy, from the closed forms F cos φ (clamp(x) − x₀), −mg sin θ (x − x₀), the friction accumulated stretch by
  stretch, and ½k (min(x₀, 0)² − min(x, 0)²). It draws three panels: the block and its forces as arrows (mg, N and the
  spring's Fₑ in ink, the rope's F in orange with F cos φ and F sin φ dashed, f in magenta), the rope's stretch as an
  orange band and the displacement d under the block; the forces along the surface against x, with the areas under the
  rope's and the spring's lines shaded as their works; and the works as bars, W_F, W_N, W_g, W_f, W_e, ΣW and ΔK, with
  K = ½mv². Presets: `pull`, `angle`, `hold`, `drag`, `tilt`, `letgo`, `brake`, `updown`, `launch`, `catch`, `bounce`. The
  readout (`WorkBlockReadout`) gives the time, the displacement, K beside ½mv₀², each force's work beside its formula,
  the net work beside K − K₀, the rope's power F v cos φ, and where the block leaves the stretch, stops, turns back,
  passes its start again, compresses the spring most or leaves it.
- **Its references** (`science/phasorama_science/work_block.py`, `work-block-structure.json`). SciPy's DOP853
  integrates the motion and the four works together for every preset and 60 random runs, stretch by stretch, with
  events where the velocity reaches zero and at each edge ahead; SymPy derives that only F cos φ works, the theorem, the
  braking distance, gravity's −mgΔh, the spring's triangle, the launch speed, the compression v₀√(m/k), the pull friction
  takes back, P = F v and the rope angle atan μ that pulls with the least force. The TypeScript tests check the runs
  against DOP853 to 1e-9 (1e-8 over the grid), ΣW = ΔK and m·a at every frame, and what the lessons state.
- **Its figures** (`figures/work.tsx`, numbers from `figures/work-data.ts`, the module's own `pieces`, `exact`, `works`,
  `forces` and `springForce`): blue, the net work and the kinetic energy; orange, the rope and its work; magenta, the
  friction and its work; ink, the weight, the normal force and the spring; gray, the guides. Four figures: the work of
  10 N over 5 m against the angle, a cosine from 50 J to −50 J; the works of gravity and friction over the round trip up
  the 30° slope, gravity's back to zero and friction's only falling; the braking distance against the speed for
  μₖ = 0.4 and 0.8, two parabolas; and the spring's force against position, the triangle under it with five midpoint
  strips. The cover is a block dragged by a rope at 30° beside the bars of the rope's and the friction's works, their sum
  and ΔK. Tests check each against the lessons and the formulas.
- **What a lesson describes, its simulation loads.** `work-lessons.test.ts` checks that every simulation and experiment
  names m, x₀, v₀, the floor or the slope, the friction, the rope (none, or F at φ over the first L meters), the spring
  and t_max, and that the descriptions in words hold: ΣW = ΔK in every run, the rope's bar that stays after its stretch,
  the bars that stay at zero for the block that does not move, gravity's work back at zero at the start, the stop that
  does not move with the mass, the friction that takes back all the rope gave, the spring's zero work over the catch, and
  every experiment's comparison.
- **Its laboratory equation** shows m a = F cos φ − m g sin θ + Fₑ + f, the rope on for x₀ ≤ x < x₀ + L, Fₑ = −kx while
  x < 0, N = m g cos θ − F sin φ, kinetic friction while sliding and |f| ≤ μₛN at rest, ΣW = ½mv² − ½mv₀², x(0) = x₀,
  v(0) = v₀ and 0 ≤ t ≤ t_max, every control marked (ADR-039). The spring's force and work are written Fₑ and W_e
  (elastic), so that no subscript s stands for both the spring and static friction. The clock reads t in seconds.

**Consequences.**
- *Work and energy* gains its first module; nineteen units in all.
- Pro gains a unit; the free path is unchanged.

## ADR-053 · A new unit: kinetic and potential energy, with a car on a frictionless track and a spring at its start (Pro, first lesson free) · accepted (your instruction) · 2026-12-27

**Context.** After mechanical work (ADR-052) the standing instruction is to keep building the modules marked "coming
soon", in the style of the others. *Work and energy* listed *Kinetic and potential energy* as planned, and the work unit
already pointed on to it. It turns the work–energy theorem into energies a body stores: ½mv², m g h and ½kx², the
mechanical energy that a frictionless motion keeps, and the energy diagram that tells where a body can go before it
is solved.

**Decision.**
- **Access.** **Pro with its first lesson free** (`preview: true`), as the other Pro units. As `BILLING` sets it:
  nothing is locked while it is `preview`, except for the owner.
- **The unit** has six lessons: kinetic energy (½mv² from the work–energy theorem, twice the speed four times the
  energy, a car that climbs v₀²/(2g) and comes back at its start speed); gravitational potential energy (gravity's work
  −m g Δh whatever the path, U_g = m g (h − h_ref), every slide giving √(2gh) at the bottom, a valley the car leaves and
  climbs back to the same height, and a moved zero that shifts U_g and E but not the motion); elastic potential energy
  (Hooke's law, ½kx² as the triangle under kx, the same stretched or compressed, a launch at |x₀|√(k/m), a launch onto a
  rise, a car caught by a spring at the foot of a hill); energy diagrams (K = E − U, turning points where U = E, a car
  trapped in a valley or over the hill, F = −dU/dx, stable valleys and an unstable hilltop, a car that rests on the top
  until it is nudged); the laboratory (six experiments, each with a prediction before the explanation); and the
  synthesis. It points back to mechanical work and on to conservation of energy, simple harmonic motion and equilibria
  and linearization.
- **Its simulation** (`packages/sims/src/energy-track`, version 1.0.0) follows a car of mass m on a track h(x), held on
  its rails, with no friction: m v̇ = −m g sin α + Fₑ and ẋ = v cos α along the track, tan α = h′(x), and Fₑ = −kx for
  x < 0, where a spring's free end sits at x = 0 in front of a wall at x = −2 m. Seven tracks (`level`, `slide`, `drop`,
  `valley`, `hill`, `step`, `coaster`) are nodes joined by smooth steps of degree seven, level at every node, scaled by
  the height H, so that fixed-step RK4 (0.5 ms) keeps its fourth order through the nodes; on the level start with or
  without the spring the motion is exact. The run finds the turns, the nodes passed, where the car touches and leaves
  the spring and where it reaches an end of the track, which ends the run. The parameters are the track, H, m, k, x₀,
  v₀, h_ref (where U_g = 0) and t_max. Every frame carries h, K, U_g, U_e and their sum E. It draws three panels: the car
  on its track with its velocity, the wall and the spring, and h_ref dashed; the energy diagram on the same x axis, U(x)
  with the level line E, the car as a dot on U and the gap up to E as its K; and the energies as bars, K, U_g, U_e and E.
  Layers: `height` (the car's height above h_ref) and `turning` (the band where U ≤ E and its ends). Presets: `valley`,
  `cruise`, `climb`, `slide`, `drop`, `zero`, `launch`, `launchup`, `bounce`, `trapped`, `over`, `perch`, `nudge`. The
  readout (`EnergyTrackReadout`) gives the time, the position and height, K beside ½mv₀², U_g with m, h and h_ref, U_e
  while the spring is pressed, E beside its start value, the interval the energy allows, the first turn, the first node
  passed, the greatest compression and where the car leaves the spring.
- **Its references** (`science/phasorama_science/energy_track.py`, `energy-track-structure.json`). SciPy's DOP853
  (rtol = atol = 1e-13) integrates the same law for every preset and 60 random runs, segment by segment, with terminal
  events at the segment edges and events where the velocity reaches zero; SymPy derives the kinetic energy from the
  theorem, gravity's work along any path, the zero work of the normal force, that E is kept, the speed at the bottom,
  the height of a climb, the spring's area, the launch speed and the smooth step's flatness at the nodes. The TypeScript
  tests check the runs against DOP853 to 1e-8, E at every frame, and what the lessons state.
- **Its figures** (`figures/energy.tsx`, numbers from `figures/energy-data.ts`, the module's own `profile`, `heightAt`,
  `potential`, `energies`, `region` and `equilibria`): blue, the car and its kinetic energy; orange, gravity and U_g;
  magenta, the spring and U_e; ink, the mechanical energy E; gray, the track and the guides. Five figures: K against v
  for the 2 kg car, 16 J at 4 m/s and 64 J at 8 m/s; the slide cut into five straight pieces whose drops add up to 5 m;
  U_g along the valley for h_ref = 0 and 5 m, 49.05 J apart, with the same turning points; the spring's ½kx² for
  1000 N/m with E = 20 J and K = E − U_e; and the coaster's energy diagram with E = 50 J trapped below the 58.86 J
  hilltop, E = 72 J over it, and the stable and unstable rests. The cover is the car on the coaster above its energy
  diagram. Tests check each against the lessons and the formulas.
- **What a lesson describes, its simulation loads.** `energy-lessons.test.ts` checks that every simulation and experiment
  names m, x₀, v₀, the track and its height, the spring, h_ref and t_max, and that the descriptions in words hold: E
  kept in every run, the cruise's constant speed, the climb that comes back at 6 m/s, the same speed from every slide,
  the moved zero that leaves the motion unchanged, the launch speed and the compression, the turning points, the car
  that stays on the hilltop, and every experiment's comparison.
- **Its laboratory equation** shows m v̇ = −m g sin α + Fₑ, ẋ = v cos α, h(x) = H ĥ(x) with tan α = h′(x), g, the spring's
  Fₑ and U_e for x < 0 and zero beyond, E = ½mv² + m g (h − h_ref) + U_e, x(0) = x₀, v(0) = v₀ and 0 ≤ t ≤ t_max, every
  control marked (ADR-039); the track's shape is ĥ. The spring's force and energy are written Fₑ and U_e (elastic), as
  in the work unit. The clock reads t in seconds.

**Consequences.**
- *Work and energy* gains its second module; twenty units in all.
- Pro gains a unit; the free path is unchanged.

## ADR-054 · A new unit: conservation of energy, with a car on a track with a rough stretch (Pro, first lesson free) · accepted (your instruction) · 2026-12-27

**Context.** After kinetic and potential energy (ADR-053) the standing instruction is to keep building the modules marked
"coming soon", in the style of the others. *Work and energy* listed *Conservation of energy* as planned, and the energy
unit already pointed on to it. It adds what the frictionless track left out: friction takes mechanical energy, which
becomes thermal energy, so that E + Q stays E₀; the work of the non-conservative forces is ΔE; and stopping distances,
slopes, curves and the power of friction follow from it.

**Decision.**
- **Access.** **Pro with its first lesson free** (`preview: true`), as the other Pro units. As `BILLING` sets it:
  nothing is locked while it is `preview`, except for the owner.
- **The unit** has six lessons: where the energy goes (a valley with and without friction, f = μN, the work −μ m g d of
  friction on a rough patch, and E + Q = E₀); the work of friction (W_nc = ΔE, the stopping distance v₀²/(2μg) whatever
  the mass, d = h/μ after a smooth drop, and a spring's ½kx² taken by a rough floor); friction on slopes and curves
  (N = m g cos α, friction's work −μ m g Δx on a straight slope, a car held where tan α ≤ μ, and N = m(g cos α + κv²) on
  a curve, so that a valley's bottom takes more and a hill can become too high); dissipation over time and power
  (swings that climb less until friction holds the car, U_g, U_e, K and Q stacked to E₀, P = dQ/dt = μN|v|, K linear in
  distance but parabolic in time, a rough coaster); the laboratory (six experiments, each with a prediction before the
  explanation); and the synthesis. It points back to kinetic and potential energy and on to simple harmonic motion,
  damped oscillations and orbits.
- **Its simulation** (`packages/sims/src/friction-track`, version 1.0.0) keeps the energy track's tracks, spring and wall
  (it imports their shapes) and adds kinetic friction μ on a stretch from x_a to x_b: m v̇ = −m g sin α − f + Fₑ,
  ẋ = v cos α, f = μ|N| sgn v on the stretch and 0 off it, N = m(g cos α + κv²) with κ = h″cos³α, and Q̇ = f v. At a
  turn the car stays where the track is level or, on the rough stretch, where |h′| ≤ μ. RK4 at 0.5 ms with the step cut
  at the nodes, the stretch's ends, the turns, the track's ends and, on the stretch, where N changes sign and |N| has a
  kink (found by Illinois false position), so that the runs agree with DOP853 to 5e-9. The parameters are the track, H,
  m, k, μ, x_a, x_b, x₀, v₀ and t_max. Every frame carries h, K, U_g, U_e, Q and E. It draws three panels: the car on its
  track with the rough stretch in magenta and its μ, the wall and the spring; the energy diagram with E₀ dashed, E now,
  K up to E and Q from E up to E₀; and U_g, U_e, K and Q stacked against time under E₀. Layers: `height` and `turning`.
  Presets: `valley`, `smooth`, `patch`, `stop`, `slide`, `launch`, `rough`, `stick`, `slip`, `hill`, `coaster`. The
  readout (`FrictionTrackReadout`) gives the time, the position, each energy beside its formula, E beside E₀, Q with
  E + Q, whether the car is on the rough stretch, and the first turn, the stop and the exit.
- **Its references** (`science/phasorama_science/friction_track.py`, `friction-track-structure.json`). SciPy's DOP853
  (rtol = atol = 1e-13) integrates the same law for every preset and 60 random runs, piece by piece, with terminal
  events at the nodes, the stretch's ends, the turns and the sign changes of N; SymPy derives friction's work, the
  stopping distance, d = h/μ, the spring's launch distance, the balance E + Q = E₀, the normal force on a curve, the
  holding rule tan α ≤ μ and the smooth step's bend. The TypeScript tests check the runs against DOP853 to 1e-8,
  E + Q = E₀ at every frame, and what the lessons state.
- **Its figures** (`figures/conservation.tsx`, numbers from `figures/conservation-data.ts`, the module's own `follow`,
  `profile` and `heightAt`): blue, the car and K; orange, gravity, U_g and the height; magenta, friction and Q; ink, the
  track's forces and the total; gray, the track and the guides. Five figures: the patch's ledger, K and Q before, on and
  after the patch, always 18 J; K against the distance slid, a straight line to zero at 6.12 m; the forces on a car at
  rest on a slope, N = mg cos α and f ≤ μN; the heights the car turns back at in the rough valley, 5 m, 2.78 m, 1.52 m,
  0.80 m, 0.37 m, 0.12 m and rest; and K and Q against time for the stopped car with the tangent 17.66 W. The cover is
  the car in the rough valley above U_g, K and Q stacked against time. Tests check each against the lessons.
- **What a lesson describes, its simulation loads.** `conservation-lessons.test.ts` checks that every simulation and
  experiment names m, x₀, v₀, the track and its height, μ with x_a and x_b (or "without friction"), the spring and t_max,
  and that the descriptions in words hold: E + Q = E₀ and Q never falling in every run, the patch's μmg·4 m, the stop
  that stays, d = v₀²/(2μg) and h/μ, the car held where the slope is under μ, curves that cost more than μmgΔx, lower
  swings, the coaster that crosses the hill twice, and every experiment's comparison.
- **Its laboratory equation** shows m v̇ = −m g sin α − f + Fₑ, ẋ = v cos α, h(x) = H ĥ(x), g, f = μ|N| sgn v on
  [x_a, x_b] with N = m(g cos α + κv²) and κ = h″cos³α, f = 0 off it, the spring's Fₑ and U_e, E and Q̇ = f v, x(0) = x₀,
  v(0) = v₀ and 0 ≤ t ≤ t_max, every control marked (ADR-039). The clock reads t in seconds.

**Consequences.**
- *Work and energy* gains its third module; twenty-one units in all.
- Pro gains a unit; the free path is unchanged.

## Pending decisions (yours)

| Id | Decision | Needed by | My recommendation |
|---|---|---|---|
| P-1 | ~~Vercel plan~~ | — | **Resolved 2026-12-14**: stay on Hobby until it causes a problem (a usage pause or a notice from Vercel) or the first payment comes in; then Pro (US$20/month for one developer seat, with US$20 of usage included). Hobby's terms allow only personal or non-commercial use, so switching before payments go live is not optional |
| P-2 | ~~Payment provider~~ | — | **Resolved 2026-12-15**: Paddle Billing, sandbox only for now (ADR-027). Wompi later for local COP methods if the data asks for it |
| P-3 | ~~Prices~~ | — | **Resolved 2026-12-15**: Pro at US$6/month or US$48/year, configurable in `plans.ts` (ADR-027). A Latin-American price is not built |
| P-8 | ~~Approve the legal texts~~ | — | **Resolved 2026-12-15**: you approved the terms, the refund policy (14 days) and the privacy notice's accounts section. `BILLING_LEGAL_APPROVED` is true and the privacy version is `2026-12-15`. A lawyer's review is still recommended before real charges (P-9) |
| P-9 | Go live with Paddle (real charges) | When you choose | Code ready (ADR-029). You: the live Paddle sign-up, its checks and the domain review. Needs your approval for `BILLING=preview` during the review, Vercel Pro (P-1), the live keys and `BILLING=public`. A review by a lawyer and an accountant is still recommended before the first real charge |
| P-10 | Save learning progress to the account | When students ask for it, or before Pro sells | Today progress stays in the browser (ADR-030): it is lost on another device or after clearing the browser. Syncing it needs a new table with RLS and a migration, which waits for your approval. My recommendation: build it once there are real students, storing the same events the browser already records |
| P-4 | ~~Analytics provider~~ | — | **Resolved 2026-12-14**: Umami Cloud (ADR-018). You create the account and set `NEXT_PUBLIC_ANALYTICS_WEBSITE_ID` in Vercel |
| P-5 | ~~Email provider~~ | — | **Resolved 2026-12-15**: Supabase sends its auth emails through Resend (ADR-028), from `team@phasorama.site`, with Supabase's own wording. Anyone can now receive a sign-in link |
| P-6 | Free plan sharing | Phase 2 | Free sharing of unlisted links (growth loop), public gallery for Pro |
| P-7 | ~~Approve the architecture to start Phase 1~~ | — | **Resolved 2026-12-14**: architecture approved (ADR-002 to ADR-008 accepted). The database schema stays a draft until the `waitlist` migration in week 3; the simulation list and roadmap can be adjusted at any phase gate |
