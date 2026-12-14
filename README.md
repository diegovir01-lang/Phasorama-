# Phasorama

A bilingual (English / Spanish) web platform where university and advanced high-school students learn
mathematics and physics by experimenting with interactive, scientifically verified simulations, with short
explanations, worked examples and quizzes that explain every wrong answer. The flagship is a dynamical-systems lab.

## Status

**Phase 0 (research and planning) is done; waiting for approval to start Phase 1.** There is no application code yet.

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

## Re-running the schema tests

```bash
cd docs/database
npm init -y && npm install @electric-sql/pglite@0.2.17
node rls.test.mjs schema-draft.sql      # expect: 21 passed, 0 failed
```
