# Phasorama

A bilingual (English / Spanish) web platform where university and advanced high-school students learn
mathematics and physics by experimenting with interactive, scientifically verified simulations, with short
explanations, worked examples and quizzes that explain every wrong answer. The flagship is a dynamical-systems lab.

## Status

**Phase 1, week 1 in progress.** The architecture was approved on 2026-12-14 (ADR-002 to ADR-008), and Phases 2 and 3
follow Phase 1 without a gate review (ADR-009).

| Done | Next |
|---|---|
| `packages/sim-core`: the deterministic contract, `dmath`, PCG32, RK4, trajectory integrator, config validation, golden digests, recording canvas, purity rules; 84 tests | `apps/web`: Next.js scaffold with `/en` `/es`, brand tokens, fonts |
| `science/`: SciPy reference fixtures (damped oscillator, Van der Pol) with 7 checks | Week 2: Newton, Jacobians, eigenvalues, drawing helpers, web Player |

## Read this first (resuming work)

| Document | What it holds |
|---|---|
| [docs/DECISIONS.md](docs/DECISIONS.md) | Every decision so far and the **pending decisions** list |
| [docs/research/step0-market-research.md](docs/research/step0-market-research.md) | Competitors, prices, complaints, gaps, payment options, sources |
| [docs/brand/BRAND.md](docs/brand/BRAND.md) | Name, mark, fonts, color tokens (validated) |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Stack, the **deterministic simulation contract**, folder structure, security model |
| [docs/DATABASE.md](docs/DATABASE.md) | Tables, RLS, entitlements, webhook flow; SQL draft + passing test harness in `docs/database/` |
| [docs/SIMULATIONS.md](docs/SIMULATIONS.md) | The 3 Phase 1 and 8 Phase 2 simulations, with their verification plans |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Week-by-week plan for Phases 1–3, costs, pricing proposal |

## Working rules (from the founder's brief)

- Small increments: one feature per branch, with tests and a "what changed / how to try it" note.
- No secrets in code or chat; environment variables and `.env.example` only.
- No production deploys, destructive migrations, payment changes or spending without explicit approval.
- No fake testimonials, user counts, reviews or statistics.
- Every simulation is tested against analytic solutions, SciPy references and invariants, and is deterministic (ADR-001).

## Repository layout

```
packages/sim-core/   pure TypeScript simulation core (no DOM, no clock, no engine math)
science/             the only Python: SciPy reference solutions and their checks
docs/                decisions, architecture, schema draft, simulations, roadmap, research, brand
.github/workflows/   CI: lint, typecheck, Vitest, pytest
```

## Running the checks

Requirements: Node 22.12 or later, pnpm 10, Python 3.11 or later.

```bash
pnpm install
pnpm check                      # lint + typecheck + tests (sim-core: 84 tests)

cd science
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python -m pytest -q   # 7 checks of the reference fixtures
.venv/bin/python -m phasorama_science.references          # regenerate fixtures
.venv/bin/python -m phasorama_science.references --check  # compare with the committed ones
```

## Re-running the schema tests

```bash
cd docs/database
npm init -y && npm install @electric-sql/pglite@0.2.17
node rls.test.mjs schema-draft.sql      # expect: 21 passed, 0 failed
```
