# Roadmap: Phases 1 to 3

Assumes **about 7 hours a week** of your time, with Claude Code writing most of the code and you reviewing,
testing and deciding. Each week ends with something working, on its own branch, with tests and a short
"what changed / how to try it" note. Weeks are numbered from the day you approve Phase 1.

Honest estimate: about **29 weeks (≈ 7 months)** to paid launch, including a 4-week validation window.
Master's deadlines will push weeks. The plan has no fixed dates on purpose.

Legend: 🔒 = needs your explicit approval (deploy to production, spending money, payment settings, migrations on production).

## Phase 1: validation (build 7 weeks, then measure 4)

| Week | Build | You |
|---|---|---|
| 1 | Monorepo (pnpm), Next.js + TS + Tailwind + shadcn/ui, next-intl with `/en` `/es` and localized slugs, light/dark brand tokens, bundled fonts. CI: lint, typecheck, Vitest, pytest. **sim-core skeleton**: contract types, `Ctx2D`, purity lint rules, `dmath`, seeded PRNG, RK4. | Create a private GitHub repo; register phasorama.com (+ .app; fasorama.* optional) 🔒; create Vercel and Supabase accounts (free) |
| 2 | sim-core numerics and drawing: Newton, Jacobian, 2×2 and 3×3 eigenvalues, axes and ticks, arrows and vector fields, trails, markers, labels, 3D projection. `/science` reference pipeline + first fixtures. Golden-hash harness. Web `Player` (clock → frame) and a parameter panel generated from zod. | Review the contract on a toy simulation |
| 3 | ✅ Waitlist open (ADR-023). **Landing page** en/es (live hero simulation, value proposition, waitlist with consent checkbox), data-treatment notice (Law 1581), `waitlist` migration + server action, cookieless analytics + events, SEO basics (metadata, hreflang, sitemap). | 🔒 First production deploy, Vercel plan decision (P-1), analytics account. **Validation clock starts.** |
| 4 | ✅ **Pendulum** complete: model, analytic + SciPy + energy tests, draw, presets, public page en/es with assumptions and limits | Post the first videos (screen-recorded from the 9:16 view if the CLI isn't ready) |
| 5 | ✅ **Lorenz** complete: 3D projection, butterfly mode, equilibria and eigenvalues, tests, page en/es | Talk to 3–5 students or professors |
| 6 | ✅ **Taylor** complete + page en/es. ✅ Cross-engine determinism test (Chromium, Firefox, WebKit) in CI (ADR-025). | |
| 7 | **Video mode**: 9:16 route, presets, captions en/es. **Node render CLI** (script.json → MP4) for frame-exact videos, also used for OG images and golden frames. Accessibility pass (keyboard, reduced motion), mobile QA. | Start a regular posting rhythm: 2–3 videos per week per language |
| 8–11 | Validation window, light dev (~3–4 h/week): copy and landing iterations, bug fixes, one or two more video presets, a "would you pay?" question in the waitlist confirmation | Interviews (aim for 10), weekly metrics review. **Gate review at end of week 11** 🔒 |

**Go/no-go signals.** Set the thresholds before launch so the result can't be rationalized afterwards.
These are my suggested starting points to edit, not industry benchmarks:
- waitlist sign-ups and visitor-to-sign-up rate, split by language and source;
- share of sign-ups who are university students or teachers;
- share from Latin America vs elsewhere;
- video → site click-through per platform;
- answers to "would you pay, and how much?";
- how many interviewees describe a problem the product solves, in their own words.

## Phase 2: core MVP (12 weeks)

| Week | Build | You |
|---|---|---|
| 12 | Auth: email magic link + Google, `profiles` + sign-up trigger, middleware, account menu, locale and decimal-separator preference. Migration 0002 tested in CI with the Supabase CLI. | 🔒 Apply migration to production; configure Google OAuth in Supabase (your credentials, entered by you) |
| 13 | Dashboard shell; **saved experiments** (save/load scripts), share links, `/e/[slug]` replay page | |
| 14 | Sim 4: **Linear systems & trace–determinant plane** | |
| 15 | Sim 5: **Lotka–Volterra** (+ logistic prey) | |
| 16 | **Quiz engine**: YAML schema (zod), numeric and multiple-choice questions, server-side grading, an explanation for every wrong answer, attempts saved; `science/tests/test_quizzes.py` verifies every answer | |
| 17 | Quiz content for sims 1–5 (en/es); **progress and streaks** | Review the Spanish quiz text; you know the student voice |
| 18 | Sim 6: **Driven oscillator & resonance** | |
| 19 | Sim 7: **Matrices as transformations** | |
| 20 | Sim 8: **Riemann sums & numerical integration**; quizzes for 6–8 | **Decide the payment provider (P-2)** and start the account application, since approval can take time |
| 21 | In-browser MP4 export (WebCodecs + Mediabunny) from video mode, with feature detection and the Node CLI as fallback | |
| 22 | Hardening: Playwright end-to-end tests (sign-up, save, share, quiz), performance budget, accessibility audit, docs | 🔒 Private beta invite to the waitlist (email provider decision, P-5) |
| 23 | Buffer and beta feedback fixes. **Gate review** 🔒 | |

## Phase 3: payments (6 weeks)

> **2026-12-15:** the subscription structure was built early, at your request, in Paddle's sandbox and off for the public (ADR-027). The full sandbox run-through passed in production on the same day (sign-in, test payment, Pro, cancel). What remains of this phase is going live: validation first, then the approved legal texts, Paddle's account and domain review, live keys, a custom SMTP sender, and Vercel Pro.

| Week | Build | You |
|---|---|---|
| 24 | `BillingProvider` interface + adapter for the chosen provider (sandbox). Migration 0003 (`plan_prices`, `billing_events`, `apply_subscription_event`). Pricing page en/es with regional prices. | Final prices (P-3); provider account verified |
| 25 | Checkout (sandbox), webhook route: raw-body signature check, idempotent apply, out-of-order guard; subscription status on the account page | |
| 26 | Entitlement enforcement end to end: RLS quotas, server checks on paid features, paywall UI. Test matrix: free, trialing, active, past_due in grace, past_due expired, canceled at period end, canceled. | |
| 27 | Monthly ↔ annual switch, cancel at period end, failed-payment banner and grace period, refunds, customer-portal link | |
| 28 | **Terms of Service and Privacy Policy** (Law 1581 + GDPR: controller identity, purposes, rights and how to exercise them, retention, international transfers to Supabase/Vercel/provider), data export and account deletion | 🔒 Have a Colombian lawyer review the legal texts (recommended). Talk to a contador about RUT, export-of-services IVA and income tax. |
| 29 | Full sandbox run-through, switch to live keys, launch | 🔒 Go live with real payments |

## Running costs by phase (list prices found on 2026-12-14; verify before paying)

| Phase | Monthly | Notes |
|---|---|---|
| 1 | $0–20 + domains | Vercel Pro from public launch if you agree it's commercial use (P-1); otherwise $0 |
| 2 | $0–20 | Supabase Free still works if the project is active; watch the 1-week pause rule |
| 3 | about $45–50 + transaction fees | Vercel Pro + Supabase Pro ($25) + provider fees (e.g. Paddle 5% + $0.50) |

## Pricing proposal (you decide)

Public anchors found (third-party pages unless stated):
- Brilliant: about $25–28/month or about $130–150/year (US).
- Khanmigo: $4/month or $44/year, US only, on Khan's own pages.
- Wolfram|Alpha Pro: $9.99/month, or $5/month billed $60/year.
- Spotify Premium Estudiantes in Colombia: COP 10,100/month, on Spotify's Colombia page.
- Colombia's 2026 minimum wage: COP 1,750,905/month.

| Plan | Global | Latin America |
|---|---|---|
| Pro monthly | **US$7.99** | **US$3.99**, only if a local gateway is added |
| Pro annual | **US$59** (≈ $4.92/month) | **US$29**, the default for the region |

Why annual-first in Latin America: a merchant of record charging 5% + $0.50 takes about 17.5% of a $3.99 payment,
but about 6.7% of a $29 one. Paddle also lists separate terms for transactions under $10, so confirm the small-ticket fee before choosing. Monthly LatAm pricing only makes sense through a local gateway (Wompi lists
2.65% + COP 700 + IVA per online card payment), and that also means handling Colombian tax yourself.
