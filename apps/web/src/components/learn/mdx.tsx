import { parseRunConfig, type AnySimModule } from "@phasorama/sim-core";
import { isSimId, registry, type SimId } from "@phasorama/sims";
import type { MDXComponents } from "mdx/types";
import type { getTranslations } from "next-intl/server";
import { Children, isValidElement, type ReactNode } from "react";
import { SimPlayer } from "@/components/sim/SimPlayer";
import type { UnitValues } from "@/content/learn/values";
import type { Locale, UnitDef } from "@/lib/learn/model";
import type { RenderedQuestion } from "@/lib/learn/questions";
import { Figure } from "./figures";
import { InteractiveGraph } from "./graphs/registry";
import { FinalAssessment, KnowledgeCheck } from "./KnowledgeCheck";
import { LabButton } from "./LabButton";
import { LabEquation } from "./LabEquation";
import { LAB_EQUATIONS } from "@/content/learn/lab-equations";
import { Reveal } from "./Reveal";

type T = Awaited<ReturnType<typeof getTranslations>>;

export interface LessonContext {
  locale: Locale;
  unit: UnitDef;
  values: UnitValues;
  /** Every question of the unit, rendered for this language. */
  questions: ReadonlyMap<string, RenderedQuestion>;
  /** The final assessment's ids, in order. */
  finalIds: readonly string[];
  t: T;
  /** The unit's recommended next units, rendered by the page. */
  nextUnits: ReactNode;
}

const Label = ({ children }: { children: ReactNode }) => <p className="font-mono text-xs tracking-wider text-muted uppercase">{children}</p>;

/** The block components every lesson can use (docs/LEARNING.md lists them with examples). */
export function lessonComponents(ctx: LessonContext): MDXComponents {
  const { t, unit, locale, values } = ctx;
  const decimal = locale === "es" ? "," : ".";
  const sim: AnySimModule | undefined = unit.sim && isSimId(unit.sim.id) ? registry[unit.sim.id] : undefined;

  const question = (id: string): RenderedQuestion => {
    const q = ctx.questions.get(id);
    if (!q) throw new Error(`${unit.id}: no question "${id}" in questions.yaml`);
    return q;
  };
  const figureOf = (q: RenderedQuestion) => (q.figure ? <Figure id={q.figure} bare locale={locale} numbers={values.numbers} /> : undefined);

  /** The text the canvas carries as its label, rendered on the server too: the stand-in until it paints. */
  const standIn = (preset: string) => {
    if (!sim) throw new Error(`${unit.id}: this unit has no simulation`);
    const p = sim.presets[preset];
    if (!p) throw new Error(`${unit.id}: the ${sim.id} simulation has no preset "${preset}"`);
    const run = sim.simulate(parseRunConfig(sim, { simId: sim.id, simVersion: sim.version, seed: 0, ...p, params: { ...sim.defaults, ...p.params } }));
    return t(`sims.${sim.id}.describe`, sim.describe?.(run, { decimal, digits: 2 }) ?? {});
  };
  /**
   * An experiment's observation and explanation, closed until its prediction is answered (ADR-031). `after`
   * names that prediction, which the experiment asks before it.
   */
  const RevealBlock = ({ after, children }: { after: string; children?: ReactNode }) => {
    question(after);
    return (
      <Reveal
        unit={unit.id}
        after={after}
        labels={{
          show: t("learn.blocks.reveal.show"),
          hide: t("learn.blocks.reveal.hide"),
          waiting: t("learn.blocks.reveal.waiting"),
          opened: t("learn.blocks.reveal.opened"),
        }}
      >
        {children}
      </Reveal>
    );
  };

  const player = (preset: string, presets: readonly string[], lab: boolean) => {
    if (!sim || !unit.sim) throw new Error(`${unit.id}: this unit has no simulation`);
    return (
      <SimPlayer
        simId={unit.sim.id as SimId}
        preset={preset}
        presets={presets}
        full={lab}
        readout={lab}
        listen={lab}
        aspect={lab ? "aspect-[3/4] sm:aspect-[4/3] lg:aspect-[16/9]" : "aspect-[4/3] sm:aspect-[16/10]"}
      >
        <div className="grid h-full place-items-center p-6">
          <p className="max-w-prose text-sm leading-relaxed text-muted">{standIn(preset)}</p>
        </div>
      </SimPlayer>
    );
  };

  return {
    /** A number the unit computes (values.ts), formatted for the reader's language. */
    Value: ({ of }: { of: string }) => {
      const v = values.text[of];
      if (v === undefined) throw new Error(`${unit.id}: no value named "${of}"`);
      return <span className="whitespace-nowrap tabular-nums">{v}</span>;
    },
    /** A preset's name, as its button in the player says it. */
    Preset: ({ name }: { name: string }) => {
      if (!sim?.presets[name]) throw new Error(`${unit.id}: no preset "${name}"`);
      return <strong className="font-bold">{t(`sims.${sim.id}.presets.${name}`)}</strong>;
    },

    ConceptSection: ({ title, children }: { title: string; children?: ReactNode }) => (
      <section className="mt-12">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-balance">{title}</h2>
        {children}
      </section>
    ),
    MathematicalDerivation: ({ title, children }: { title: string; children?: ReactNode }) => (
      <section className="mt-12">
        <Label>{t("learn.blocks.derivation")}</Label>
        <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-balance">{title}</h2>
        <div className="mt-2 border-l-2 border-primary pl-4 sm:pl-6">{children}</div>
      </section>
    ),
    WorkedExample: ({ title, children }: { title: string; children?: ReactNode }) => (
      <section className="mt-10 rounded-2xl border border-border bg-surface p-5 sm:p-6 [&>ol]:mt-3">
        <Label>{t("learn.blocks.example")}</Label>
        <h3 className="mt-1 text-lg font-bold">{title}</h3>
        {children}
      </section>
    ),
    KeyIdea: ({ children }: { children?: ReactNode }) => (
      <aside className="mt-6 rounded-xl border-l-4 border-primary bg-primary/5 px-4 py-3 [&>p:first-of-type]:mt-1">
        <Label>{t("learn.blocks.keyIdea")}</Label>
        {children}
      </aside>
    ),
    Definition: ({ term, children }: { term: string; children?: ReactNode }) => (
      <aside className="mt-6 rounded-xl border border-border px-4 py-3 [&>p:first-of-type]:mt-1">
        <Label>{t("learn.blocks.definition")}</Label>
        <p className="mt-1 font-bold">{term}</p>
        {children}
      </aside>
    ),
    Assumptions: ({ children }: { children?: ReactNode }) => (
      <aside className="mt-8 rounded-xl border border-border px-4 py-3 sm:px-5 [&>ul]:mt-2">
        <Label>{t("learn.blocks.assumptions")}</Label>
        {children}
      </aside>
    ),
    Summary: ({ children }: { children?: ReactNode }) => (
      <section className="mt-10 rounded-2xl border-2 border-primary p-5 sm:p-6 [&>ul]:mt-2">
        <Label>{t("learn.blocks.summary")}</Label>
        {children}
      </section>
    ),
    KeyEquations: ({ children }: { children?: ReactNode }) => (
      <section className="mt-8 rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <Label>{t("learn.blocks.keyEquations")}</Label>
        {children}
      </section>
    ),
    CommonMistakes: ({ children }: { children?: ReactNode }) => (
      <section className="mt-8 rounded-2xl border border-border p-5 sm:p-6 [&>ul]:mt-2">
        <Label>{t("learn.blocks.mistakes")}</Label>
        {children}
      </section>
    ),
    Checks: ({ children }: { children?: ReactNode }) => (
      <aside className="mt-12 rounded-2xl border border-border bg-surface p-6 [&>h2:first-child]:mt-0">{children}</aside>
    ),
    Figure: ({ id, caption }: { id: string; caption?: string }) => <Figure id={id} caption={caption} locale={locale} numbers={values.numbers} />,
    /**
     * A derivation, one key step at a time (ADR-033): each step's text and equations, with the drawing of that
     * step beside them on a wide screen and under them on a phone (`wide` puts a large drawing under the text
     * everywhere). `\hl{…}` in an equation highlights the term that changes.
     */
    Steps: ({ children }: { children?: ReactNode }) => <ol className="mt-6 grid gap-6">{children}</ol>,
    Step: ({ n, title, figure, wide, children }: { n: number; title: string; figure?: string; wide?: boolean; children?: ReactNode }) => (
      <li className={`grid gap-4 ${figure && !wide ? "md:grid-cols-[minmax(0,1fr)_16rem] md:items-start" : ""}`}>
        <div className="min-w-0 [&>p:first-of-type]:mt-1">
          <p className="font-mono text-xs tracking-wider text-muted uppercase">{t("learn.blocks.step", { n })}</p>
          <h3 className="mt-1 font-bold">{title}</h3>
          {children}
        </div>
        {figure && (
          <div className="rounded-xl border border-border bg-surface p-3">
            <Figure id={figure} bare locale={locale} numbers={values.numbers} />
          </div>
        )}
      </li>
    ),
    InteractiveGraph: ({ id, caption }: { id: string; caption?: string }) => (
      <figure className="my-8 rounded-2xl border border-border bg-surface p-4 sm:p-5">
        <InteractiveGraph id={id} />
        {caption && <figcaption className="mt-3 text-sm text-muted">{caption}</figcaption>}
      </figure>
    ),

    KnowledgeCheck: ({ id }: { id: string }) => {
      if (ctx.finalIds.includes(id)) throw new Error(`${unit.id}: "${id}" belongs to the final assessment`);
      const q = question(id);
      return <KnowledgeCheck q={q}>{figureOf(q)}</KnowledgeCheck>;
    },
    FinalAssessment: () => <FinalAssessment unit={unit.id} items={ctx.finalIds.map((id) => ({ q: question(id), figure: figureOf(question(id)) }))} />,

    /** A compact player inside a concept lesson: one preset, parameters only. */
    Simulation: ({ preset }: { preset: string }) => <div className="my-8">{player(preset, [preset], false)}</div>,
    /** The laboratory: the full player with every control, the unit's presets and the quantitative readout. */
    Laboratory: () => {
      if (!unit.sim) throw new Error(`${unit.id}: a laboratory needs a simulation`);
      const id = unit.sim.id as SimId;
      const eq = LAB_EQUATIONS[id];
      const note = t.has(`sims.${id}.equationNote`) ? t(`sims.${id}.equationNote`) : undefined;
      return (
        <>
          <LabEquation
            id={id}
            title={t("learn.blocks.equation.title")}
            lead={t("learn.blocks.equation.lead")}
            groups={[
              { name: t("player.parameters"), labels: Object.keys(eq.params).map((k) => t(`sims.${id}.params.${k}`)) },
              { name: t("player.start"), labels: Object.keys(eq.initial).map((k) => t(`sims.${id}.initial.${k}`)) },
            ]}
            note={note}
          />
          <div className="mt-4 scroll-mt-4">{player(unit.sim.preset, unit.sim.presets, true)}</div>
        </>
      );
    },
    Reveal: RevealBlock,
    /**
     * One guided experiment: what to set and a prediction to make first, then the button that loads it, then
     * what to observe and why, in a <Reveal> that the prediction opens. The Reveal goes last whatever its place
     * in the source, so the button always sits between the question and its answer.
     */
    Experiment: ({
      n,
      title,
      preset,
      params,
      start,
      children,
    }: {
      n: number;
      title: string;
      preset: string;
      params?: Record<string, number | string>;
      start?: Record<string, number>;
      children?: ReactNode;
    }) => {
      if (!sim?.presets[preset]) throw new Error(`${unit.id}: experiment ${n} uses an unknown preset "${preset}"`);
      // The setup is checked here, at build time: a typo in a parameter fails the build, not the reader.
      sim.schema.parse({ ...sim.defaults, ...sim.presets[preset]!.params, ...params });
      for (const key of Object.keys(start ?? {}))
        if (!sim.initialControls?.some((c) => c.key === key)) throw new Error(`${unit.id}: experiment ${n} sets an unknown start "${key}"`);
      const parts = Children.toArray(children);
      const isReveal = (c: ReactNode) => isValidElement(c) && c.type === RevealBlock;
      return (
        <section className="mt-10 rounded-2xl border border-border p-5 sm:p-6">
          <Label>{t("learn.blocks.experiment", { n })}</Label>
          <h3 className="mt-1 text-lg font-bold">{title}</h3>
          {parts.filter((c) => !isReveal(c))}
          <LabButton request={{ preset, ...(params ? { params } : {}), ...(start ? { start } : {}) }} label={t("learn.blocks.load")} />
          {parts.filter(isReveal)}
        </section>
      );
    },
    NextUnits: () => <>{ctx.nextUnits}</>,
  };
}
