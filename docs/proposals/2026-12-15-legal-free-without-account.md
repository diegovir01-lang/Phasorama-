# Proposal: legal texts for "free units without an account" (applied)

Status: **approved by the owner on 2026-12-15 and applied** (terms version `2026-12-15.2`, privacy notice version
`2026-12-15.4`). Phase 1.3 of the 2026-12-15 review asked
to compare what the terms say about quizzes and Pro with what the code does, and to show the differences before
changing any legal text.

## What the code does today

- The free units (simple pendulum, Lorenz attractor) open completely without an account: lessons, questions with
  their explanations, laboratory and final assessment.
- Progress (lessons visited and completed, answers, scores) is kept only in the browser, in localStorage under the
  key `phasorama.progress.v1`. It is never sent to Phasorama's servers.
- An account is needed only to subscribe to Pro. Pro opens the Pro units (today Taylor polynomials, whose first
  lesson is open to everyone) and every new unit.

## Differences found

| Where | It says | The code does |
|---|---|---|
| Terms, opening paragraph | "By creating an account or subscribing to Pro you accept them. The free pages stay open without an account." | Correct, but "free pages" undersells it: the free units are complete |
| Terms, "The plans", Free | "some simulations with their articles" | Complete units: lessons, questions, laboratory and assessment |
| Terms, "The plans", Pro | "every simulation, and the quizzes and course paths as they are published" | Quizzes and course paths are free in the free units; Pro opens the Pro units and every new unit |
| Terms, "Using Phasorama" | "the simulations, the articles and the quizzes" | The articles became lessons (ADR-030) |
| Privacy notice | Says nothing about progress | Progress is stored in the browser only |

## Proposed wording

### Terms of service (`content/legal/terms/{en,es}.mdx`), then `TERMS_VERSION` set to the approval date

Opening paragraph, last two sentences:

- en: "By creating an account or subscribing to Pro you accept them. The free units can be used without an
  account; an account is optional, and needed only to subscribe to Pro."
- es: "Al crear una cuenta o suscribirte a Pro los aceptas. Las unidades gratuitas se usan sin cuenta; la cuenta es
  opcional y solo hace falta para suscribirte a Pro."

"The plans" / "Los planes":

- en:
  - "**Free**: the units the pricing page marks as free, complete (lessons, questions with their explanations,
    laboratory and final assessment), at no cost and without an account."
  - "**Pro**: every unit, including those marked Pro, and each new unit as it is published. The pricing page says
    what each plan includes. We may add content to either plan at any time."
- es:
  - "**Gratis**: las unidades que la página de precios marca como gratuitas, completas (lecciones, preguntas con su
    explicación, laboratorio y evaluación final), sin costo y sin cuenta."
  - "**Pro**: todas las unidades, incluidas las marcadas Pro, y cada unidad nueva en cuanto se publique. La página
    de precios dice qué incluye cada plan. Podemos agregar contenido a cualquiera de los dos planes en cualquier
    momento."

"Using Phasorama" / "Uso de Phasorama", first sentence:

- en: "You may use the lessons, the simulations and the questions to learn and to teach, including showing them in
  class."
- es: "Puedes usar las lecciones, las simulaciones y las preguntas para aprender y para enseñar, incluso
  mostrándolos en clase."

These changes give the reader more, never less, so the 30-day notice for important changes should not apply; the
owner decides.

### Privacy notice (`content/legal/privacy/{en,es}.mdx`), then a new consent version

A new section after "What data we process" / "Qué datos tratamos":

- en: "**What stays in your browser.** Your progress in the units (the lessons you visited and completed, your
  answers and your scores) is kept only in your browser's local storage. It is not sent to us or to anyone else.
  You can erase it from the progress page, or by clearing this site's data in your browser."
- es: "**Lo que se queda en tu navegador.** Tu progreso en las unidades (las lecciones que visitaste y completaste,
  tus respuestas y tus puntajes) se guarda solo en el almacenamiento local de tu navegador. No nos llega a
  nosotros ni a nadie más. Puedes borrarlo desde la página de progreso, o borrando los datos de este sitio en tu
  navegador."
