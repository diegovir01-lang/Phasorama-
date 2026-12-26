# Architecture

Status: **proposed, waiting for approval** (Phase 0). No application code exists yet.
Last updated: 2026-12-14.

## 1. Summary

A lean, single-repo web app. Every simulation is a pure, deterministic TypeScript module.
The same module runs in the browser, in tests and in a future video tool.

| Layer | Choice | Why |
|---|---|---|
| Web app | Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui | As requested. Server components for SEO pages, server actions for writes. |
| Hosting | Vercel | As requested. **Hobby is non-commercial only** (see §8). |
| Auth, DB | Supabase: Auth (email + Google), Postgres, Row Level Security | As requested. Entitlements are enforced in SQL (RLS + functions). |
| i18n | next-intl, `/en` and `/es`, **localized pathnames** | `/en/simulations/lorenz-attractor` and `/es/simulaciones/atractor-de-lorenz`, with hreflang alternates. |
| Content | MDX per language, quizzes in YAML (zod-validated at build), KaTeX on the server | Math is rendered at build/request time and never blocks interaction. |
| Simulations | `packages/sim-core` (contract, numerics, drawing primitives) + `packages/sims` (one folder per simulation) | Pure TS, **no DOM**, deterministic. See §3. |
| Rendering | Canvas 2D for everything, including 3D curves (own projection) | One renderer that the draw contract can target anywhere. Plotly dropped (§2). |
| Science | `/science` (Python): pytest, NumPy, SciPy, SymPy, mpmath | Generates reference JSON fixtures that the TS tests compare against, and verifies quiz answers. |
| Analytics | Umami Cloud, cookieless, + custom events (ADR-018) | No cookie banner needed. Loads only in production when `NEXT_PUBLIC_ANALYTICS_WEBSITE_ID` is set. |
| Payments | Provider-agnostic `BillingProvider` interface, webhook-driven `subscriptions` table | Provider undecided (pending decision P-2, Phase 3). |

Not used until real usage demands it: Redis, Docker in production, microservices, FastAPI.
CI may use Docker inside GitHub Actions to run the Supabase CLI for RLS tests.

## 2. Changes I recommend to the original brief

1. **Deterministic simulation contract (your rule, ADR-001).** Every simulation is precomputed ahead of time with a fixed time step and exposes a pure `draw()` with no dependency on the page, sliders or Web Workers. Same script plus same sim version gives the same frames. Details in §3.
2. **Fixed-step integrators only in the frame pipeline (ADR-002).** RK4 by default, plus velocity Verlet for long energy-conserving mechanics runs. The adaptive Dormand–Prince solver is **deferred**. The rule forbids it in timelines, SciPy already provides adaptive reference solutions for tests, and fewer solvers means less code to maintain. Add it later only if an analysis feature needs it, such as the "write your own system" explorer.
3. **No Plotly (ADR-003).** Plotly is several MB, its frames are not deterministic and it cannot run inside a pure `draw(ctx, …)`. 3D trajectories such as the Lorenz attractor are drawn with a small projection helper in Canvas 2D, which is consistent in look and exportable to video. If surfaces are needed later (multivariable calculus), revisit then; WebGL output varies by GPU, so it would need its own determinism rules.
4. **Web Workers are an app-layer option, not a dependency (ADR-004).** A typical run (a few thousand RK4 steps) takes about a millisecond, so it runs on the main thread. Heavy jobs, such as bifurcation diagrams, parameter sweeps or long chaotic runs, are dispatched to a worker by the app. sim-core does not know workers exist.
5. **Deterministic math (ADR-005).** In JavaScript, `+ − × ÷` and `Math.sqrt` are exact IEEE-754 operations, but `Math.sin`, `Math.exp`, `Math.pow` and similar are "implementation-approximated": they can differ by one ulp between Chrome, Safari and Firefox. Chaotic systems amplify that into visibly different frames. sim-core therefore uses pure-JS math functions (stdlib-js, Apache-2.0) behind a `dmath` module, a seeded PRNG, and lint rules that ban `Math.sin`, `Math.random`, `Date` and `performance` inside sim packages.
6. **Privacy notice and consent in Phase 1, not Phase 3.** The waitlist collects emails, and Colombian Law 1581 requires prior, express and informed authorization. Phase 1 ships a short data-treatment notice and an unticked consent checkbox. The full Terms and Privacy Policy still come in Phase 3.
7. **Timeline is honest about effort.** Phase 1 as specified is about 7 weeks of building at 7 h/week, not 4. I restructured it so the landing page and waitlist go live at the end of week 3, which starts the validation clock early. See `ROADMAP.md`.
8. **Video export is offline and frame-exact.** Real-time screen capture (MediaRecorder) drops frames and depends on the device. Because of the contract, export renders frame `k = 0…N` offline: in Phase 1 with a small Node CLI for your own videos, in Phase 2 in the browser with WebCodecs and Mediabunny.

## 3. Simulation contract (ADR-001)

### 3.1 Rules

1. A simulation is **computed ahead of time** by `simulate(config)`. It uses a fixed internal step `dt`, `substeps` internal steps per frame, and `frames` frames. Time at frame `k` is `t_k = t0 + k · substeps · dt`, computed by multiplication, never by accumulation.
2. `simulate` is a **pure function of its config**: no clock, no DOM, no globals, no `Math.random` (it uses a seeded PRNG from `config.seed`), and no engine-dependent math (it uses `dmath`). Output arrays are `Float64Array`.
3. `draw(ctx, run, k, view, theme)` is **pure**. It draws frame `k` onto any object that implements the `Ctx2D` subset of the Canvas 2D API. It may read the precomputed `run` (including history, for trails) but nothing else: no DOM, no `getComputedStyle`, no `devicePixelRatio`, no clock, no font loading. Colors, fonts, locale, number format and label strings all arrive in `view` and `theme`.
4. **Streaming is allowed, but the results must be identical.** `createRunner(config)` may produce frames progressively (for long runs), and it must produce exactly the same numbers as `simulate`.
5. **Only the host touches the clock.** The web player maps wall-clock time to a frame index. The video tool iterates `k = 0…N`. Neither changes the frames.
6. **Version pinning.** Each sim has a `version`. Any change that alters numbers or pixels requires a version bump and regenerated goldens; CI fails otherwise.

### 3.2 What "same frames" guarantees

| Level | Guarantee | How it is enforced |
|---|---|---|
| States | Bit-identical on every engine and machine | Golden SHA-256 of the timeline bytes per preset; CI runs the same test in Node (V8) and in Playwright Chromium, Firefox and WebKit |
| Draw commands | Identical sequence of canvas calls | A recording `Ctx2D` in tests hashes the call stream |
| Pixels | Identical **for a given renderer** (same browser build, or the same `@napi-rs/canvas` version, same bundled font files) | Golden PNG hashes rendered in CI by the Node renderer. Different browsers anti-alias differently, so pixel identity across browsers is not promised |

### 3.3 Types

The source of truth is [`packages/sim-core/src/contract.ts`](../packages/sim-core/src/contract.ts). In short:

```ts
interface RunConfig<P> { simId; simVersion; params: P; initial: number[][]; seed /* uint32 */; dt; substeps; frames; t0? }
interface Run<P, S>    { config; frameCount /* frames + 1, or fewer for a run that ends by itself */; dim; timeline: Float64Array[] /* per trajectory, frame-major */; scene: S }
interface View         { width; height; window?; camera?; layers?; text: Record<string, string>; number: { decimal: "." | ","; digits }; aspect? }
interface Theme        { surface; ink; muted; grid; field; series: [string, string, string]; fontSans; fontMono }
interface RunLimits    { dim; dt: { min; max }; maxSubsteps; maxFrames; maxTrajectories; maxSteps }
interface Runner<P, S> { readonly run: Run<P, S>; readonly ready: number; advance(maxFrames): number }

interface SimModule<P, S> {
  id; version; meta: SimMeta; schema: ZodType<P>; limits: RunLimits; defaults: P; presets;
  simulate(config): Run<P, S>;
  createRunner?(config): Runner<P, S>;        // fills run.timeline in place; must end with the same bytes as simulate
  draw(ctx: Ctx2D, run, k, view, theme): void;
}
```

Changes from the approved sketch, made while implementing it:
- **`limits`** joined the module. `parseRunConfig(module, json)` rejects unknown keys, another sim's id or version, non-finite numbers, and runs beyond the limits. Share links and video scripts are untrusted input, and an unbounded `frames` would be an easy way to freeze a visitor's tab.
- **`createRunner`** returns a `Runner` that fills the run in place, instead of an iterator of frame indices. The host can then draw frames that are already final while the rest compute. Both `simulate` and the runner use the same `TrajectoryIntegrator`, so equality holds by construction and is tested.
- **`Ctx2D`** leaves out `rotate`, which would use the engine's own trigonometry; draw code builds the matrix with `dmath` and `setTransform`. `fillStyle`/`strokeStyle` are typed `string | object` so real canvas contexts type-check as `Ctx2D` (checked against `CanvasRenderingContext2D` and `OffscreenCanvasRenderingContext2D`), but the recording context throws on anything other than a color string.

Building blocks in sim-core today: `dmath` (deterministic transcendental functions), `createRng` (PCG32), `createRk4`, `createTrajectoryIntegrator` / `integrateTrajectory`, `frameTime`, `stateAt`, `parseRunConfig`, `timelineDigest` and `RecordingCtx` (draw-call digests), plus the analysis tools `numericJacobian`, `newton`, `findEquilibria`, `eigen2`, `eigen3`, `eigenvector2` and `classifyEquilibrium`, and the drawing helpers (`createViewport`, `niceTicks`, `formatNumber`, `drawAxes`, `sampleField`/`drawField`, `drawTrail`, `drawMarker`, `drawLabel`, `drawArrow`, `createProjection`). In the app, `Player`, `CanvasHost` and `ParamPanel` (ADR-016) play any registered simulation.

### 3.4 Video script

A video, a saved experiment and a share link are the same thing: a JSON script.

```json
{
  "run": { "simId": "lorenz", "simVersion": "1.0.0", "params": { "sigma": 10, "rho": 28, "beta": 2.6666666666666665 },
           "initial": [[1, 1, 1], [1, 1, 1.000000001]], "seed": 1, "dt": 0.001, "substeps": 5, "frames": 3600 },
  "view": { "aspect": "9:16", "camera": { "keyframes": [[0, { "yaw": 0 }], [3600, { "yaw": 6.283185307179586 }]] } },
  "theme": "phasorama-dark",
  "locale": "es",
  "captions": [[0, 600, "Dos mariposas separadas por 10⁻⁹"]],
  "output": { "width": 1080, "height": 1920, "fps": 60 }
}
```

### 3.5 Testing pyramid for each simulation

1. **Analytic**: closed forms where they exist (linear oscillator, small-angle limit, matrix exponential, Riemann-sum error orders).
2. **Reference**: `/science` generates SciPy `solve_ivp` (DOP853, `rtol=atol=1e-12`) solutions at the frame times. The TS fixed-step result must match within **1e-9 relative** over each sim's documented horizon. Chaotic systems use short horizons only. The reference is computed 1000× tighter than the test tolerance, so the test measures our error, not SciPy's.
3. **Convergence order**: halving `dt` divides RK4 error by about 16 (accepted range 14–18).
4. **Invariants**: energy for undamped mechanics, the Lotka–Volterra conserved quantity, total population for SIR.
5. **Determinism**: golden timeline hashes across engines, a recorded draw-call hash, and golden PNGs in CI.

## 4. Data flow

```
slider / click ─▶ zod validate ─▶ simulate(config) ─(main thread, or worker if heavy)─▶ Run (immutable)
                                                                                       │
wall clock ─▶ Player maps time → k ───────────────────────────────────────────────────▶ draw(ctx, run, k, view, theme)
"Save" ─▶ server action ─▶ experiments.script (JSON)            "Share" ─▶ /e/<slug> replays the same script
"Video mode" ─▶ 9:16 view + preset script ─▶ offline export k = 0…N (Node CLI in Phase 1, WebCodecs in Phase 2)
```

## 5. Folder structure

```
phasorama/
├─ apps/
│  └─ web/                         Next.js app
│     ├─ app/[locale]/
│     │  ├─ page.tsx               landing (live hero simulation)
│     │  ├─ simulations/[slug]/    public SEO page + free demo (localized slugs)
│     │  │  └─ video/              9:16 video mode
│     │  ├─ e/[slug]/              shared experiment (replays a script)
│     │  ├─ (app)/                 Phase 2, signed-in: dashboard, experiments, quizzes, profile
│     │  ├─ pricing/  legal/       Phase 3
│     ├─ app/api/webhooks/billing/ Phase 3, verified idempotent webhooks
│     ├─ components/ ui/ sim/ (Player, ParamPanel generated from zod, CanvasHost) math/
│     ├─ i18n/ (routing with pathnames, request config)   messages/en.json, es.json
│     ├─ lib/ supabase/ entitlements.ts analytics.ts billing/ (provider interface + adapter)
│     └─ proxy.ts                 (Next.js 16 name for middleware: locale detection)
├─ packages/
│  ├─ sim-core/                    pure TS, no DOM
│  │  └─ src/ contract.ts  numerics/ (rk4, verlet, newton, jacobian, eigen2, eigen3, dmath, prng)
│  │          render/ (axes, ticks, arrows, field, trails, markers, labels, project3d, format)
│  ├─ sims/                        one self-contained folder per simulation
│  │  ├─ src/ registry.ts  (with the package's exports and the web's PLAYERS map, what a new sim touches)
│  │  │       lorenz/ { model.ts draw.ts index.ts __golden__.json }   pendulum/ …   taylor/ …   van-der-pol/ …
│  │  └─ test/ <id>.test.ts  golden.test.ts
│  ├─ brand/                       tokens (light/dark, data trios), mark SVG, OFL font files
│  └─ render-node/                 CLI: script.json → PNG frames → MP4; also OG images and golden frames
├─ content/                        shared by the app and /science
│  ├─ sims/<id>/en.mdx, es.mdx     explanation, assumptions, limits
│  └─ quizzes/<id>.yaml            questions in both languages, answers, why-wrong explanations
├─ science/                        the only Python in the repo
│  ├─ references/ gen_*.py  fixtures/*.json  tests/ (analytic checks, quiz verification with SymPy)
├─ supabase/ migrations/ seed.sql config.toml
├─ docs/ DECISIONS.md ARCHITECTURE.md DATABASE.md SIMULATIONS.md ROADMAP.md research/ brand/
├─ .github/workflows/ci.yml        lint · typecheck · vitest · pytest · cross-engine determinism · build
├─ .env.example                    variable names only, never values
└─ package.json  pnpm-workspace.yaml  tsconfig.base.json  eslint.config.js  README.md
```

Purity is enforced by tooling, not by discipline:
- `packages/sim-core` and `packages/sims` compile with `"lib": ["ES2022"]` and `"types": []`, so any use of `window`, `document` or `HTMLCanvasElement` fails to compile.
- ESLint `no-restricted-globals` and `no-restricted-properties` ban `Date`, `performance`, `Math.random`, `Math.sin`, `Math.cos`, `Math.exp`, `Math.log`, `Math.pow`, `Math.atan2` and `Math.hypot` in those packages.

## 6. Security model

- All writes go through RLS-protected tables or service-role server code. The service-role key exists only in server environment variables.
- Paid value is server-side: quotas and features are checked in SQL (`has_feature`, `feature_quota`) inside RLS policies, and again in server actions.
- Honest limit: simulation code runs in the browser, so an "advanced mode" can be hidden but not made uncopyable. Paid value therefore centers on server features (saving, sharing, history, analytics, custom explorer, tutor), as the brief says.
- Webhooks: signature verified on the raw body, event stored with a unique `(provider, event_id)` key, applied by one SQL function in a transaction, and older events never overwrite newer state.
- Secrets live in Vercel and Supabase environment settings. `.env.example` lists names only.

## 7. Accessibility and i18n

- Sliders and buttons work from the keyboard (arrow keys, Page Up/Down for coarse steps). Canvases have text alternatives and a "data table" view.
- Every plot uses at most three colored series from a validated colorblind-safe trio. Further distinctions use dash patterns and direct labels. Stability is shown by filled or hollow markers.
- Under `prefers-reduced-motion`, players open paused on a representative frame.
- Number formatting is part of `view.number`: Colombia and Spain use a decimal comma, Mexico a decimal point. The default comes from locale, and the user can override it in the profile.

## 8. Running costs (public list prices as found on 2026-12-14; verify before paying)

| Phase | Item | Cost |
|---|---|---|
| 1 | Domains (phasorama.com, .app; fasorama.* optional) | Registrar price, roughly tens of USD per year each |
| 1 | Vercel | Hobby $0, but Vercel's docs restrict Hobby to non-commercial personal use. A public waitlist for a paid product is likely commercial: plan on **Pro** (includes $20/month usage credit; check the base price) from public launch. **Needs your decision (P-1).** |
| 1–2 | Supabase Free | $0. Pauses after 1 week of inactivity, 0.5 GB DB, 50k MAU |
| 1–2 | Analytics (Umami Cloud hobby) | $0 (limit reported differently by sources; verify) |
| 3 | Supabase Pro | from $25/month (no pausing; compute and egress can add) |
| 3 | Payment provider | per-transaction fees, e.g. Paddle 5% + $0.50 |
