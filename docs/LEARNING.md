# Writing a unit

How the learning area is built and how to add to it. The decisions behind it are in ADR-030
([DECISIONS.md](DECISIONS.md)). The simple pendulum (`content/learn/simple-pendulum/`) is the reference unit: when
in doubt, do what it does.

## The hierarchy

Discipline → Course → Module → Unit → Lessons.

- **Disciplines and courses** have pages. A course only gets a page once one of its units is available.
- **Modules** group units on the course page. They do not appear in addresses.
- **A unit** is the thing you write. It has its own page (introduction, applications, objectives,
  prerequisites, lesson list) and 5 or 6 lessons.
- Every unit covers the same six parts:

| Part | Where it lives |
|---|---|
| A. Introduction and objectives | the unit page, from `units.ts` |
| B. Foundations | lessons of kind `concepts` |
| C. Mathematical development | lessons of kind `derivation`: derivations, assumptions, worked examples, dimensional checks |
| D. Verification | knowledge checks inside every lesson, and lessons of kind `analysis` (interpretation, prediction) |
| E. Laboratory | the lesson of kind `lab`: the full simulation, numbered experiments, assumptions and checks |
| F. Synthesis | the lesson of kind `assessment`: summary, key equations, common mistakes, final assessment, next units |

Addresses: `/en/learn/<discipline>/<course>/<unit>/<lesson>` and `/es/aprender/<disciplina>/<curso>/<unidad>/<lección>`.
Every segment uses the slug for its language.

## Where things live

| File | What it holds |
|---|---|
| `apps/web/src/content/learn/catalog.ts` | The map: disciplines, courses, modules, and units with their status (`soon`, `planned`), or `{ unit: id }` for a unit with pages |
| `apps/web/src/content/learn/units.ts` | Each unit with pages: slugs, titles, access, simulation and presets, introduction, applications, objectives, prerequisites, lessons, what comes next |
| `apps/web/src/content/learn/lessons.ts` | One `import()` per lesson and language, so the bundler can see each file |
| `apps/web/src/content/learn/values.ts` | Every number the lessons and questions show, computed from the models |
| `content/learn/<unit>/<nn>-<lesson>.<locale>.mdx` | The prose of each lesson, e.g. `03-equation.es.mdx` |
| `content/learn/<unit>/questions.yaml` | Every question of the unit, both languages side by side |
| `apps/web/src/components/learn/` | Lesson blocks (`mdx.tsx`), course blocks (`course.tsx`), figures, graphs, navigation, progress |
| `apps/web/src/lib/learn/` | Schemas (`model.ts`), catalog queries, grading, progress, rendering, addresses |
| `apps/web/test/learn-content.test.ts` | The checks that keep content, values and languages in step |

## Adding a unit

1. **The simulation**, if the unit has one, goes in `packages/sims` with its tests and references (ADR-001):
   analytic solutions, SciPy or mpmath fixtures, invariants.
2. **`units.ts`**: add the unit:
   - `id`, `slug` per language, `title`, `summary`, `intro`, `applications`, `objectives`, `prerequisites`
     and `next`;
   - `access`: `"free"` or `"pro"`. In a Pro unit, mark the free sample lesson with `preview: true`;
   - `sim`: the simulation id, the preset the laboratory opens with, and the presets the lessons may use;
   - `lessons`: one entry per lesson, with `id`, `slug`, `title`, `summary` (what the lesson leaves you able
     to do), `kind` and `minutes`.
3. **`catalog.ts`**: replace the planned entry with `{ unit: "<id>" }`. If the course has no page yet, give it
   an `intro`, and optionally `objectives` and `prerequisites`.
4. **`values.ts`**: write a `<unit>Values(decimal)` function that returns `{ text, numbers }`, and register it in
   `UNIT_VALUES`.
   - `numbers` holds raw values in SI units, used for grading.
   - `text` holds each value formatted for the language's decimal mark, with its unit.
   - Use `formatFixed` and `formatScientific` from `@phasorama/sim-core`. Put a non-breaking space before a unit
     (`1.62 m/s²`), and in Spanish before a `%` too.
   - Name the result of a known mistake `<something>Mistake`.
5. **The lessons**: one MDX file per lesson and language, numbered in order. Add their imports to `lessons.ts`.
6. **The questions**: write `questions.yaml`.
7. **Run the checks** (see the last section), then open every page in both languages, on a phone too.

## Lesson blocks

Write prose in Markdown with TeX math (`$…$` inline, `$$…$$` displayed). Use these blocks; the page supplies
everything else (title, table of contents, navigation, progress).

| Block | Props | Use |
|---|---|---|
| `<Value of="name" />` | a key of the unit's `text` values | Any number that comes from a calculation. Never type a result by hand |
| `<Preset name="large" />` | a preset of the unit's simulation | Prints the preset button's own label, in bold |
| `<ConceptSection title>` | | A section of explanation |
| `<MathematicalDerivation title>` | | A derivation, step by step, with the assumptions it makes |
| `<WorkedExample title>` | | A problem solved in full, with a dimensional check |
| `<Definition term>` | | A definition the rest of the unit relies on |
| `<KeyIdea>` | | The one sentence to remember from a section |
| `<Assumptions>` | | What the model or the derivation assumes (lab lessons list the simulation's) |
| `<Summary>`, `<KeyEquations>`, `<CommonMistakes>` | | The synthesis lesson's parts; a summary can also close any lesson |
| `<Checks>` | | How the simulation was verified (lab lessons) |
| `<Figure id caption?>` | an id from `figure-ids.ts` | A static SVG figure in a frame, drawn from the unit's model (ADR-033). Only where it shows what the text cannot |
| `<Steps>`, `<Step n title figure? wide?>` | `figure`: a figure id; `wide`: the figure under the text instead of beside it | A derivation step by step, each key step beside its figure (below it on a phone) |
| `\hl{…}` | inside display math | Highlights the term that changes in a step: the one cancelled, dropped or substituted |
| `<InteractiveGraph id caption?>` | an id from `graphs/ids.ts` | A small plot the reader can move |
| `<KnowledgeCheck id />` | a question id | Asks one question, where its idea has just appeared |
| `<Simulation preset />` | a preset | A compact player, without the readout |
| `<Laboratory />` | | The full player with its readout (only in the `lab` lesson) |
| `<Experiment n title preset params? start?>` | `params`: parameters on top of the preset; `start`: starting-state values | A numbered experiment with a "Load it in the laboratory" button. Its setup is checked against the simulation's schema when the site is built. Inside it: the setup, one `<KnowledgeCheck>` of kind `prediction`, then one `<Reveal>` (ADR-031) |
| `<Reveal after>` | the id of the experiment's prediction | What to observe and why it happens, closed until that prediction is answered, with a "See the explanation" button for anyone who would rather skip it. Only inside an `<Experiment>`, after its prediction, and nothing after it; the button that loads the experiment goes between the two. Anything that gives the result away goes inside |
| `<FinalAssessment />` | | The questions marked `final`, in file order (only in the `assessment` lesson) |
| `<NextUnits />` | | Links to the units in `next` |

## Questions

Every question lives in `content/learn/<unit>/questions.yaml`; the schema is `apps/web/src/lib/learn/model.ts`.

- **Use each question exactly once.** A question without `final` must appear in one lesson, the same one in both
  languages. Questions with `final: true` make up the final assessment, which needs at least 5 questions of at
  least 2 types.
- **`kind`** labels what is being asked: `concept`, `interpretation`, `prediction`, `problem` or `graph`. `figure`
  draws a figure above the prompt.
- **Every answer gets its own feedback.** A wrong answer says what it confuses, and how to reason instead.
- **Inside the text** you can write `$…$` for math, `{{name}}` for a value, `**bold**` and `*italic*`.

```yaml
# From the pendulum unit, shortened.
- id: moon-period            # lowercase words joined by hyphens
  kind: problem
  type: numeric
  prompt:
    en: The same 1 m pendulum is taken to the Moon, where $g =$ {{gMoon}}. What is its small-angle period there, in seconds?
    es: El mismo péndulo de 1 m se lleva a la Luna, donde $g =$ {{gMoon}}. ¿Cuál es allí su período de ángulo pequeño, en segundos?
  answer: T0Moon             # a key of `numbers`: the answer is computed, never typed
  unit: s
  correct: { en: "…why it is right…", es: "…" }
  mistakes:                  # results of known mistakes, each with its own explanation
    - answer: T0MoonLinearMistake
      feedback: { en: "…what went wrong…", es: "…" }
  hint: { en: "…the method, without the number…", es: "…" }
  solution: { en: "…worked solution…", es: "…" }

- id: isochronism            # pendulum unit
  kind: concept
  type: choice               # 2 to 6 options, one with `correct: true`
  prompt: { en: "…", es: "…" }
  options:
    - text: { en: "…", es: "…" }
      correct: true
      feedback: { en: "…", es: "…" }
    - text: { en: "…", es: "…" }
      feedback: { en: "…what it confuses…", es: "…" }

- id: taylor-bound-not-error # Taylor unit
  kind: interpretation
  type: truefalse
  prompt: { en: "…", es: "…" }
  answer: false
  correct: { en: "…", es: "…" }
  incorrect: { en: "…the misconception, and the right reasoning…", es: "…" }
```

- **Numeric answers** are graded with a relative `tolerance`: 1 % if omitted, at most 0.2. They accept both
  decimal marks, spaces between digit groups, and a trailing unit. Each known
  mistake must lie outside the answer's tolerance, and outside every other mistake's, so its feedback can be
  told apart; a test checks this. If two mistakes give the same number, merge their feedback.
- **YAML:** use `>-` for long texts. Quote any single-line text that contains `: `.

## Two languages

- **Both versions must have the same structure.** The test compares their blocks and the props that name things
  (`id`, `of`, `preset`, `name`, `n`), in order, along with the number of displayed equations and the sequence of
  values. Translate the text; do not restructure it.
- **English** uses American spelling.
- **Spanish math:** write `\operatorname{sen}` for the sine and `{,}` for the decimal comma (`0{,}5`). Values
  already come formatted for each language.
- Values must agree between the two languages, apart from the decimal mark.

## Math

- KaTeX runs in strict mode, so invalid TeX fails the build. There is one KaTeX version for everything (the pnpm
  override in `pnpm-workspace.yaml`): the lessons, the questions and the stylesheet.
- Write `^\circ` for degrees.
- For equations over several lines, use `\begin{aligned}…\end{aligned}` with `\\[4pt]` or `\\[6pt]` between
  lines.
- On a phone, wide displayed equations scroll sideways. Keep them short; split a long one rather than shrink it.
- There are no Markdown tables in lessons (remark-gfm is not installed). Use lists, or a displayed `aligned`
  block.

## Access

- `access: "free"` opens the whole unit. `access: "pro"` opens only the lessons marked `preview: true` to people
  without Pro. The others show the locked page at their own address, once billing applies to the visitor
  (ADR-029).
- Lessons are never locked by order: anyone can open any lesson they have access to.
- Lessons and units are marked Pro only once `BILLING=public`.

## Checks

```bash
pnpm -s check                                         # lint, typecheck and every test (silent when all pass)
cd apps/web && npx vitest run test/learn-content.test.ts   # only the content checks, faster while writing
cd apps/web && npx next build                         # compiles every lesson: invalid TeX or a bad experiment fails here
```

For every unit and language, the content tests check:

- that every lesson file exists and is imported;
- that every question is used once, and that every value, preset, figure and graph a lesson names exists;
- that both languages match;
- that final assessments are complete;
- the rhythm (ADR-033): no more than three paragraphs in a row without a figure, a graph, a question, an example
  or an illustrated step;
- that numeric mistakes can be told apart;
- the questions' answers, recomputed by hand or against the SciPy and mpmath references.

Every laboratory shows, above its player, the equation its simulation integrates, with what the controls change
marked (ADR-039); a new simulation needs its entry in `src/content/learn/lab-equations.ts`, which
`lab-equations.test.ts` checks against the schema and the start controls. Its clock, the counter beside the timeline, must read what
advances in the lessons' notation, with its unit (ADR-042): give the module a `clock`, and a `sims.<id>.clock` label
when it is not time; `clock.test.ts` checks every canvas prints the same reading.

When a unit states a number, add a test that recomputes it independently, as `learn-content.test.ts` does for
every unit today. When a lesson prints a matrix or a start beside a simulation, check it is the one the simulation
loads, as `linear-lessons.test.ts` does for the linear-systems unit, `vdp-lessons.test.ts` for the Van der Pol
unit (its μ and its starts), `lv-lessons.test.ts` for the predator–prey unit (its starts, fishing rate and
capacity), `resonance-lessons.test.ts` for the resonance unit (its ω₀, γ, F, ω and starts),
`sir-lessons.test.ts` for the epidemic unit (its β, γ, s₀, i₀ and starts), `maps-lessons.test.ts` for the matrix
unit (its matrices and vectors) and `riemann-lessons.test.ts` for the integration unit (its function, rule and n,
and the comparisons its lessons state in words), `logistic-lessons.test.ts` for the logistic map (its r, x₀ and
separation, and the behaviour its lessons describe in words) `equilibria-lessons.test.ts` for the double well
(its γ, F and every start a setup names, and where its balls end), `orbits-lessons.test.ts` for the orbits
unit (its star's mass, its starts and their velocities, and the orbits its lessons describe in words) and
`coupled-lessons.test.ts` for the coupled oscillators (their ω₀, κ, γ, F, ω and starts, "the same springs" only
after a simulation with the same ones, and the motions its lessons describe in words) and `string-lessons.test.ts`
for the string (its T, μ, c, γ, start shape, x₀ or n and height, and the bars and points its lessons say stay still),
`projectile-lessons.test.ts` for the thrown ball (its v₀, θ, h₀, g, air and vₜ, and the landings, tops, best
angles and energy its lessons state in words), `uniform-acceleration-lessons.test.ts` for motion along a line (A's
x₀, v₀, a and reaction time, the rule at rest, B and t_max, and the gaps, stops, turns, meetings and falls its lessons
state in words), `newtons-laws-lessons.test.ts` for the block (its m, v₀, floor or slope, friction, push and
t_max, and the velocities kept, the friction that holds or vanishes, the stops and the turns its lessons state in
words), `work-lessons.test.ts` for the pulled block (its m, x₀, v₀, floor or slope, friction, rope, spring and
t_max, and the works, stops, turns and returns its lessons state in words, with ΣW = ΔK in every run) and
`energy-lessons.test.ts` for the car on its track (its m, x₀, v₀, track and height, spring, h_ref and t_max, and the
speeds, turns, compressions and rests its lessons state in words, with E kept in every run) and
`conservation-lessons.test.ts` for the car on a rough track (its m, x₀, v₀, track and height, μ with x_a and x_b or
"without friction", spring and t_max, and the heat, stops, turns and crossings its lessons state in words, with
E + Q = E₀ in every run).
