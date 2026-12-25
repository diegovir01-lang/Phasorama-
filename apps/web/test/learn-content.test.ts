import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { formatScientific, parseRunConfig } from "@phasorama/sim-core";
import { catalogue, isSimId, linearKindOf, lorenz, registry, taylor } from "@phasorama/sims";
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import es from "../messages/es.json";
import { FIGURE_IDS } from "../src/components/learn/figure-ids";
import { GRAPH_IDS } from "../src/components/learn/graphs/ids";
import { CATALOG } from "../src/content/learn/catalog";
import { UNITS } from "../src/content/learn/units";
import { LN_TARGET, lvRun, resRun, sirRun, UNIT_VALUES, vdpCycle, vdpRun } from "../src/content/learn/values";
import { close, DEFAULT_TOLERANCE } from "../src/lib/learn/grading";
import { KATEX_FONT_DIR, KATEX_PRELOAD_FONTS } from "../src/lib/learn/katex-fonts";
import { allListings, findListing, labLesson } from "../src/lib/learn/catalog";
import { LOCALES, type Locale, type UnitDef } from "../src/lib/learn/model";
import { finalQuestions, loadQuestions, renderQuestion } from "../src/lib/learn/questions";

/**
 * The learning content (ADR-030): the catalog's shape, every lesson file and what it refers to, every question,
 * and the numbers they print. A typo in content fails here, before it can fail a reader.
 */

const MESSAGES = { en, es } as const;
const DECIMAL = { en: ".", es: "," } as const;
const repo = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));
const lessonFile = (unit: UnitDef, index: number, locale: Locale) =>
  `content/learn/${unit.id}/${String(index + 1).padStart(2, "0")}-${unit.lessons[index]!.id}.${locale}.mdx`;
const source = (unit: UnitDef, index: number, locale: Locale) => readFileSync(repo(lessonFile(unit, index, locale)), "utf8");
/** Every value of one attribute of one component in an MDX source, in order. */
const attrs = (src: string, tag: string, attr: string) =>
  [...src.matchAll(new RegExp(`<${tag}\\b[^>]*?\\s${attr}="([^"]+)"`, "g"))].map((m) => m[1]!);
/** The sequence of block components a lesson uses, with their ids: both languages must have the same. */
const skeleton = (src: string) => [...src.matchAll(/<([A-Z][A-Za-z]*)\b([^>]*?)\/?>/g)].map((m) => `${m[1]}${/\s(?:id|of|preset|name|n|after)=("[^"]*"|\{[^}]*\})/.exec(m[2]!)?.[0] ?? ""}`);

/**
 * The runs of prose in a lesson: consecutive paragraphs and lists with no figure, graph, question, example,
 * simulation, table or illustrated derivation step between them. Display equations neither count nor break a
 * run, and neither does the one sentence that leads into one ("Dividing by T₀:"). Reference blocks (summary, key
 * equations, common mistakes, assumptions, how we tested) and the inside of worked examples and experiments,
 * which have their own structure, are not prose runs.
 */
function proseRuns(src: string) {
  const BREAK = /^<(Figure|InteractiveGraph|KnowledgeCheck|WorkedExample|Simulation|Laboratory|Experiment|FinalAssessment|table)\b|^<Step\b[^>]*\sfigure="/;
  const SKIP = /^<(Summary|KeyEquations|CommonMistakes|Assumptions|Checks|WorkedExample|Experiment)\b/;
  const runs: { length: number; start: string }[] = [];
  let run = { length: 0, start: "" };
  let skip: string | null = null;
  const close = () => {
    if (run.length) runs.push(run);
    run = { length: 0, start: "" };
  };
  const blocks = src.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  blocks.forEach((block, k) => {
    if (skip) {
      if (block.startsWith(`</${skip}>`) || block.endsWith(`</${skip}>`)) skip = null;
      return;
    }
    const open = SKIP.exec(block);
    if (open && !block.endsWith("/>") && !block.endsWith(`</${open[1]}>`)) skip = open[1]!;
    if (BREAK.test(block) || open) return close();
    if (/^(<|\{\/\*|\$\$)/.test(block)) return;
    const sentences = block.replace(/\$[^$]*\$/g, "x").split(/[.?!]\s+(?=\S)/).length;
    if (block.endsWith(":") && sentences === 1 && blocks[k + 1]?.startsWith("$$")) return;
    if (!run.length) run.start = block.slice(0, 60);
    run.length++;
  });
  close();
  return runs;
}

describe("the catalog", () => {
  const listings = allListings();

  it("places every unit with pages exactly once, and nothing it does not know", () => {
    const placed = listings.filter((l) => l.listing.status === "available").map((l) => l.listing.id);
    expect([...placed].sort()).toEqual(UNITS.map((u) => u.id).sort());
    const ids = listings.map((l) => l.listing.id);
    expect(new Set(ids).size, "a unit id appears twice").toBe(ids.length);
  });

  it("has unique ids and URL-safe, unique slugs at every level", () => {
    const unique = (xs: string[], what: string) => expect(new Set(xs).size, what).toBe(xs.length);
    unique(CATALOG.map((d) => d.id), "discipline ids");
    unique(CATALOG.flatMap((d) => d.courses.map((c) => c.id)), "course ids");
    unique(CATALOG.flatMap((d) => d.courses.flatMap((c) => c.modules.map((m) => `${c.id}/${m.id}`))), "module ids");
    for (const locale of LOCALES) {
      unique(CATALOG.map((d) => d.slug[locale]), `${locale} discipline slugs`);
      for (const d of CATALOG) unique(d.courses.map((c) => c.slug[locale]), `${locale} course slugs in ${d.id}`);
      unique(UNITS.map((u) => u.slug[locale]), `${locale} unit slugs`);
      for (const u of UNITS) unique(u.lessons.map((l) => l.slug[locale]), `${locale} lesson slugs in ${u.id}`);
    }
  });

  it("only points at units it lists, as prerequisites or as what comes next", () => {
    for (const unit of UNITS) {
      for (const id of [...unit.prerequisites.units, ...unit.next]) expect(findListing(id), `${unit.id} → ${id}`).toBeDefined();
      expect(unit.next, `${unit.id} recommends itself`).not.toContain(unit.id);
    }
  });

  it("gives every unit lessons with unique ids, a laboratory for its simulation, and real presets", () => {
    for (const unit of UNITS) {
      expect(new Set(unit.lessons.map((l) => l.id)).size, unit.id).toBe(unit.lessons.length);
      expect(unit.objectives.length, unit.id).toBeGreaterThan(0);
      if (unit.sim) {
        expect(isSimId(unit.sim.id), unit.id).toBe(true);
        const presets = registry[unit.sim.id as keyof typeof registry].presets;
        expect(unit.sim.presets, unit.id).toContain(unit.sim.preset);
        for (const p of unit.sim.presets) expect(presets, `${unit.id}: ${p}`).toHaveProperty([p]);
        expect(labLesson(unit), `${unit.id} has no laboratory lesson`).toBeDefined();
      }
      // A Pro unit shows what it is: its first lesson is open to everyone.
      if (unit.access === "pro") expect(unit.lessons[0]!.preview, unit.id).toBe(true);
      else expect(unit.lessons.some((l) => l.preview), `${unit.id} is free; "preview" means nothing there`).toBe(false);
    }
  });
});

describe("lesson files", () => {
  it("are typeset by the KaTeX whose stylesheet the pages load", () => {
    // rehype-katex renders the lessons' math at build time, lib/learn/render.ts the questions', and the lesson
    // page imports katex/dist/katex.min.css. KaTeX renamed its classes between versions, so all three must
    // be one version (pnpm-workspace.yaml pins it), or subscripts and line breaks come out wrong.
    const web = createRequire(import.meta.url);
    const rehype = createRequire(join(realpathSync(fileURLToPath(new URL("../node_modules/rehype-katex", import.meta.url))), "package.json"));
    expect((rehype("katex/package.json") as { version: string }).version).toBe((web("katex/package.json") as { version: string }).version);
  });

  it("preload KaTeX's own fonts, declared as KaTeX declares them", () => {
    // katex-fonts.css repoints three of KaTeX's families at the address the lesson page preloads. Each must be a
    // font KaTeX ships, with the same family, style and weight as in KaTeX's stylesheet, or it would not replace it.
    const web = createRequire(import.meta.url);
    const katexCss = readFileSync(web.resolve("katex/dist/katex.min.css"), "utf8");
    const ours = readFileSync(fileURLToPath(new URL("../src/lib/learn/katex-fonts.css", import.meta.url)), "utf8");
    const faces = [...ours.matchAll(/@font-face\s*{([^}]*)}/g)].map((m) => m[1]!).filter((f) => f.includes("url("));
    expect(faces).toHaveLength(KATEX_PRELOAD_FONTS.length);
    for (const font of KATEX_PRELOAD_FONTS) {
      expect(existsSync(join(web.resolve("katex/package.json"), "..", "dist", "fonts", font)), font).toBe(true);
      const face = faces.find((f) => f.includes(`url("${KATEX_FONT_DIR}/${font}")`));
      expect(face, font).toBeDefined();
      const descriptor = (css: string, name: string) => css.match(new RegExp(`${name}:\\s*([^;]+)`))?.[1]!.trim();
      const theirs = katexCss.match(new RegExp(`@font-face{([^}]*url\\(fonts/${font.replace(".", "\\.")}\\)[^}]*)}`))?.[1];
      expect(theirs, font).toBeDefined();
      for (const name of ["font-family", "font-style", "font-weight"]) expect(descriptor(face!, name), `${font} ${name}`).toBe(descriptor(theirs!, name));
    }
  });

  it("set the math, until KaTeX's fonts arrive, in local fallbacks shaped like them", () => {
    // Without them a slow connection lays the inline math out in a narrower font, and lines rewrap when KaTeX's
    // fonts arrive. Each fallback is a local font only (nothing to download), scaled, and listed right after the
    // KaTeX family it stands in for, in rules that override the ones KaTeX's stylesheet sets those families in.
    const web = createRequire(import.meta.url);
    const katexCss = readFileSync(web.resolve("katex/dist/katex.min.css"), "utf8");
    const ours = readFileSync(fileURLToPath(new URL("../src/lib/learn/katex-fonts.css", import.meta.url)), "utf8");
    const fallbacks = [...ours.matchAll(/@font-face\s*{([^}]*)}/g)].map((m) => m[1]!).filter((f) => !f.includes("url("));
    const stack = (css: string, selector: string) => css.match(new RegExp(`${selector.replace(/\./g, "\\.")}\\s*{\\s*font(?:-family)?:([^;}]+)`))?.[1]!.trim();
    for (const [family, selector] of [["KaTeX_Main", ".katex"], ["KaTeX_Math", ".katex .mathnormal"]] as const) {
      const face = fallbacks.find((f) => f.includes(`font-family: "${family} Fallback"`));
      expect(face, family).toBeDefined();
      const sources = face!.match(/src:\s*([^;]+)/)![1]!.split(/,\s*(?=local)/);
      for (const source of sources) expect(source, family).toMatch(/^local\("[^"]+"\)$/);
      const size = Number(face!.match(/size-adjust:\s*([\d.]+)%/)?.[1]);
      expect(size, family).toBeGreaterThan(100);
      expect(size, family).toBeLessThan(130);
      expect(stack(katexCss, selector), `KaTeX's ${selector}`).toContain(family);
      expect(stack(ours, selector), `our ${selector}`).toMatch(new RegExp(`^${family}, "${family} Fallback"`));
    }
    expect(fallbacks).toHaveLength(2);
  });

  const table = readFileSync(fileURLToPath(new URL("../src/content/learn/lessons.ts", import.meta.url)), "utf8");
  const imported = [...table.matchAll(/import\("\.\.\/\.\.\/\.\.\/\.\.\/\.\.\/(content\/learn\/[^"]+)"\)/g)].map((m) => m[1]!);

  it("exist for every lesson in both languages, and lessons.ts imports exactly those", () => {
    const expected = UNITS.flatMap((u) => u.lessons.flatMap((_, i) => LOCALES.map((l) => lessonFile(u, i, l))));
    for (const file of expected) expect(existsSync(repo(file)), file).toBe(true);
    expect([...imported].sort()).toEqual([...expected].sort());
    // No stray lesson files that no unit lists.
    for (const unit of UNITS) {
      const onDisk = readdirSync(repo(`content/learn/${unit.id}`)).filter((f) => f.endsWith(".mdx")).map((f) => `content/learn/${unit.id}/${f}`);
      expect(onDisk.sort(), unit.id).toEqual(expected.filter((f) => f.startsWith(`content/learn/${unit.id}/`)).sort());
    }
  });

  for (const unit of UNITS) {
    const questions = new Map(loadQuestions(unit.id).map((q) => [q.id, q]));
    const finals = new Set(finalQuestions(unit.id));
    const presets = unit.sim ? Object.keys(registry[unit.sim.id as keyof typeof registry].presets) : [];

    it(`${unit.id}: every value, question, graph, figure and preset a lesson names exists`, () => {
      for (const locale of LOCALES) {
        const values = UNIT_VALUES[unit.id]!(DECIMAL[locale]);
        unit.lessons.forEach((lesson, i) => {
          const src = source(unit, i, locale);
          const where = `${locale} ${lesson.id}`;
          for (const name of attrs(src, "Value", "of")) expect(values.text, `${where}: <Value of="${name}" />`).toHaveProperty([name]);
          for (const id of attrs(src, "KnowledgeCheck", "id")) {
            expect(questions.has(id), `${where}: no question "${id}"`).toBe(true);
            expect(finals.has(id), `${where}: "${id}" belongs to the final assessment`).toBe(false);
          }
          for (const id of attrs(src, "InteractiveGraph", "id")) expect(GRAPH_IDS, `${where}: graph ${id}`).toContain(id);
          for (const id of [...attrs(src, "Figure", "id"), ...attrs(src, "Step", "figure")]) expect(FIGURE_IDS, `${where}: figure ${id}`).toContain(id);
          for (const name of [...attrs(src, "Preset", "name"), ...attrs(src, "Simulation", "preset"), ...attrs(src, "Experiment", "preset")])
            expect(presets, `${where}: preset ${name}`).toContain(name);
          expect(src, `${where}: no raw "NaN"`).not.toMatch(/NaN|undefined/);
        });
      }
    });

    it(`${unit.id}: asks every lesson question exactly once, in the same lesson in both languages`, () => {
      for (const locale of LOCALES) {
        const asked = unit.lessons.flatMap((_, i) => attrs(source(unit, i, locale), "KnowledgeCheck", "id"));
        const inline = [...questions.keys()].filter((id) => !finals.has(id));
        expect([...asked].sort(), locale).toEqual([...inline].sort());
      }
      unit.lessons.forEach((_, i) =>
        expect(attrs(source(unit, i, "es"), "KnowledgeCheck", "id"), unit.lessons[i]!.id).toEqual(attrs(source(unit, i, "en"), "KnowledgeCheck", "id")),
      );
    });

    it(`${unit.id}: has its laboratory and its final assessment where they belong`, () => {
      unit.lessons.forEach((lesson, i) => {
        for (const locale of LOCALES) {
          const src = source(unit, i, locale);
          expect((src.match(/<Laboratory \/>/g) ?? []).length, `${locale} ${lesson.id}`).toBe(lesson.kind === "lab" ? 1 : 0);
          expect((src.match(/<FinalAssessment \/>/g) ?? []).length, `${locale} ${lesson.id}`).toBe(lesson.kind === "assessment" && finals.size > 0 ? 1 : 0);
          // Experiments drive the laboratory, so they only make sense on its page.
          if (lesson.kind !== "lab") expect(src, `${locale} ${lesson.id}`).not.toMatch(/<Experiment\b/);
        }
      });
    });

    it(`${unit.id}: every experiment asks for a prediction and keeps its result closed until it is answered`, () => {
      // ADR-031: the observation and the explanation, and anything that gives the result away, sit in a
      // <Reveal> that the experiment's prediction opens. Before it come only the setup and the prediction.
      unit.lessons.forEach((lesson, i) => {
        for (const locale of LOCALES) {
          const src = source(unit, i, locale);
          const experiments = [...src.matchAll(/<Experiment n=\{(\d+)\}[^\n]*>\n([\s\S]*?)<\/Experiment>/g)];
          expect(experiments.length, `${locale} ${lesson.id}: an <Experiment> the test cannot read`).toBe((src.match(/<Experiment\b/g) ?? []).length);
          for (const [, n, body] of experiments) {
            const where = `${locale} ${lesson.id}, experiment ${n}`;
            const reveals = [...body!.matchAll(/<Reveal after="([^"]+)">\n([\s\S]*?)\n<\/Reveal>/g)];
            expect(reveals.length, `${where}: one <Reveal after="..."> holding the observation`).toBe(1);
            expect((body!.match(/<Reveal\b/g) ?? []).length, where).toBe(1);
            const [whole, after] = reveals[0]!;
            const before = body!.slice(0, body!.indexOf(whole!));
            const asked = attrs(before, "KnowledgeCheck", "id");
            expect(asked, `${where}: the prediction the <Reveal> waits for`).toEqual([after]);
            expect(questions.get(after!)?.kind, `${where}: "${after}" is a prediction`).toBe("prediction");
            // Nothing before the Reveal but the setup and the question: no Predict/Observe/Explain bullets.
            expect(before, `${where}: a bullet outside the <Reveal>`).not.toMatch(/^\s*[-*] /m);
            expect(before, `${where}: a labeled step outside the <Reveal>`).not.toMatch(/\*\*(?:Predict|Observe|Explain|Then|Predice|Observa|Explica|Después|Luego)\b/);
            expect(body!.slice(body!.indexOf(whole!) + whole!.length).trim(), `${where}: text after the <Reveal>`).toBe("");
          }
          // A Reveal belongs to an experiment.
          expect((src.match(/<Reveal\b/g) ?? []).length, `${locale} ${lesson.id}: a <Reveal> outside an experiment`).toBe(experiments.length);
        }
      });
    });

    it(`${unit.id}: the two languages have the same structure (blocks, ids, equations)`, () => {
      unit.lessons.forEach((lesson, i) => {
        const en = source(unit, i, "en");
        const es = source(unit, i, "es");
        expect(skeleton(es), lesson.id).toEqual(skeleton(en));
        expect(es.match(/^\$\$$/gm)?.length ?? 0, `${lesson.id}: display equations`).toBe(en.match(/^\$\$$/gm)?.length ?? 0);
        expect(attrs(es, "Value", "of"), `${lesson.id}: values`).toEqual(attrs(en, "Value", "of"));
        expect(attrs(es, "Step", "figure"), `${lesson.id}: step figures`).toEqual(attrs(en, "Step", "figure"));
        expect(es.match(/\\hl\{/g)?.length ?? 0, `${lesson.id}: highlighted terms`).toBe(en.match(/\\hl\{/g)?.length ?? 0);
      });
    });

    it(`${unit.id}: no more than three paragraphs in a row without a figure, a question or an example`, () => {
      unit.lessons.forEach((lesson, i) => {
        for (const locale of LOCALES) {
          for (const run of proseRuns(source(unit, i, locale))) expect.soft(run.length, `${locale} ${lesson.id}: ${run.start}`).toBeLessThanOrEqual(3);
        }
      });
    });
  }
});

describe("questions", () => {
  for (const unit of UNITS) {
    const questions = loadQuestions(unit.id);

    it(`${unit.id}: render in both languages, with every value, figure and number they name`, () => {
      for (const locale of LOCALES) {
        const values = UNIT_VALUES[unit.id]!(DECIMAL[locale]);
        for (const q of questions) {
          const r = renderQuestion(unit.id, q, locale, values);
          // The learning unit keys the learner's progress; a numeric answer's unit of measurement must not replace it.
          expect(r.unit, `${q.id}: the unit its answers are recorded under`).toBe(unit.id);
          if (r.type === "numeric") expect(r.measure, `${q.id}: unit of measurement`).toBe(q.type === "numeric" ? q.unit : undefined);
          if (r.figure) expect(FIGURE_IDS, `${q.id}: figure`).toContain(r.figure);
          // A placeholder left unreplaced, or a number that did not compute (TeX itself may hold "}}").
          expect(JSON.stringify(r), `${locale} ${q.id}`).not.toMatch(/\{\{[a-zA-Z0-9]+\}\}|NaN|undefined/);
        }
      }
    });

    it(`${unit.id}: every known mistake can be told apart from the right answer and from the others`, () => {
      const { numbers } = UNIT_VALUES[unit.id]!(".");
      for (const q of questions) {
        if (q.type !== "numeric") continue;
        const tol = q.tolerance ?? DEFAULT_TOLERANCE;
        const answer = numbers[q.answer]!;
        const mistakes = (q.mistakes ?? []).map((m) => numbers[m.answer]!);
        for (const [i, m] of mistakes.entries()) {
          expect(close(m, answer, tol), `${q.id}: mistake ${q.mistakes![i]!.answer} would be graded right`).toBe(false);
          expect(close(answer, m, tol), `${q.id}: the answer would match mistake ${q.mistakes![i]!.answer}`).toBe(false);
          for (const [j, other] of mistakes.entries()) if (j > i) expect(close(m, other, tol), `${q.id}: mistakes ${i} and ${j} overlap`).toBe(false);
        }
      }
    });

    it(`${unit.id}: each question explains every answer, and the final assessment has questions of several kinds`, () => {
      for (const q of questions) {
        if (q.type === "choice") for (const o of q.options) expect(o.feedback.en.length > 20 && o.feedback.es.length > 20, `${q.id}: thin feedback`).toBe(true);
        if (q.type === "numeric") expect(q.hint.en.length > 20 && q.solution.en.length > 20, q.id).toBe(true);
      }
      const finals = questions.filter((q) => q.final);
      if (finals.length > 0) {
        expect(finals.length, `${unit.id}: final assessment`).toBeGreaterThanOrEqual(5);
        expect(new Set(finals.map((q) => q.type)).size, `${unit.id}: final question types`).toBeGreaterThanOrEqual(2);
      }
    });
  }
});

describe("unit values", () => {
  for (const unit of UNITS) {
    it(`${unit.id}: are finite, and the same in both languages but for the decimal mark`, () => {
      const enV = UNIT_VALUES[unit.id]!(".");
      const esV = UNIT_VALUES[unit.id]!(",");
      expect(esV.numbers).toEqual(enV.numbers);
      for (const [k, v] of Object.entries(enV.numbers)) expect(Number.isFinite(v), k).toBe(true);
      for (const [k, v] of Object.entries(enV.text)) {
        expect(v, k).not.toMatch(/NaN|undefined|Infinity|^$/);
        // Spanish lists use "; " because the comma is the decimal mark, and put a space before %.
        expect(esV.text[k]!.replace(/; /g, "|").replace(/,/g, ".").replace(/\|/g, ", ").replace(" %", "%"), k).toBe(v);
        expect(esV.text[k], k).not.toMatch(/\d\.\d/);
      }
    });
  }

  it("lorenz: the lessons' fixed values are the module's defaults, and its numbers match the SciPy divergence reference", () => {
    // The lessons write σ = 10, β = 8/3 and ρ = 28 in TeX, where no Value can go.
    expect(lorenz.defaults).toMatchObject({ sigma: 10, rho: 28, beta: 8 / 3, separation: -9 });
    expect(lorenz.presets["butterfly"]!.params).toMatchObject({ rho: 28 });
    const fx = JSON.parse(readFileSync(repo("science/fixtures/lorenz-divergence.json"), "utf8")) as { rate: number; firstAboveOne: number };
    const v = UNIT_VALUES["lorenz-attractor"]!(".").text;
    // The equations are dimensionless: times and rates carry no unit (ADR-043).
    expect(v.rate).toBe(fx.rate.toFixed(2));
    expect(v.measured9).toBe(fx.firstAboveOne.toFixed(1));
    expect(v.step).toBe("0.001");
    expect(v.rhoH).toBe("24.74");
  });

  it("pendulum: the worked examples agree with the SciPy period reference", () => {
    const fx = JSON.parse(readFileSync(repo("science/fixtures/pendulum-period.json"), "utf8")) as {
      cases: { deg: number; m: number; K: number; ratio: number }[];
    };
    const at = (deg: number) => fx.cases.find((c) => c.deg === deg)!;
    const v = UNIT_VALUES["simple-pendulum"]!(".").text;
    expect(v.m170).toBe(at(170).m.toFixed(4));
    expect(v.K170).toBe(at(170).K.toFixed(4));
    expect(v.ratio170).toBe(at(170).ratio.toFixed(2));
    expect(v.ratio10).toBe(at(10).ratio.toFixed(4));
    expect(v.error10).toBe(`${((at(10).ratio - 1) * 100).toFixed(2)}%`);
    expect(v.T0).toBe(`${(2 * Math.PI * Math.sqrt(1 / 9.81)).toFixed(3)}\u00a0s`);
    expect(v.T170).toBe(`${(2 * Math.PI * Math.sqrt(1 / 9.81) * at(170).ratio).toFixed(3)}\u00a0s`);
  });

  it("pendulum: the questions' answers check out by hand", () => {
    const n = UNIT_VALUES["simple-pendulum"]!(".").numbers;
    const T0 = 2 * Math.PI * Math.sqrt(1 / 9.81);
    expect(n.T0).toBeCloseTo(T0, 12);
    expect(n.secondsL).toBeCloseTo(9.81 / Math.PI ** 2, 12);
    expect(n.T0Moon).toBeCloseTo(2 * Math.PI * Math.sqrt(1 / 1.62), 12);
    expect(n.T0FourMetres).toBeCloseTo(2 * T0, 12);
    expect(n.L3s).toBeCloseTo((9.81 * 9) / (4 * Math.PI ** 2), 12);
    expect(n.bottomSpeed60).toBeCloseTo(Math.sqrt(9.81), 12);
    expect(n.tension60).toBeCloseTo(2, 12);
    expect(n.tension90).toBeCloseTo(3, 12);
    expect(n.separatrixSpeed).toBeCloseTo(2 * Math.sqrt(9.81), 12);
    expect(n.spinPush).toBeGreaterThan(n.separatrixSpeed!);
    expect(n.push1).toBeLessThan(n.separatrixSpeed!);
    expect(n.push2).toBeGreaterThan(n.separatrixSpeed!);
    // T/T0 = 2K(m)/π, and the series 1 + θ²/16 sits below it at 60°.
    expect(n.ratio60).toBeCloseTo((2 * n.K60!) / Math.PI, 12);
    expect(n.T90).toBeCloseTo(4 * Math.sqrt(1 / 9.81) * n.K90!, 12);
    expect(n.series60).toBeLessThan(n.ratio60!);
    // The validity limits: the exact period is 1 % (0.1 %) longer than T0 there.
    expect(n.amplitudeFor1pct).toBeGreaterThan(20);
    expect(n.amplitudeFor1pct).toBeLessThan(25);
    expect(n.amplitudeFor01pct).toBeLessThan(n.amplitudeFor1pct!);
    // The damped twin is slower than T0, but by little.
    expect(n.dampedTwinPeriod).toBeGreaterThan(T0);
    expect(n.dampedTwinExcess).toBeLessThan(0.01);
  });

  it("taylor: the lessons' fixed inputs are the module's, and the worked example checks out by hand", () => {
    // The lessons write the center's range, the maximum order and 5 × 10⁻⁷ in TeX, where no Value can go.
    expect(taylor.presets["log"]!.params).toEqual({ fn: "ln1p", center: 0, order: 20 });
    expect(taylor.presets["arctan"]!.params).toMatchObject({ fn: "atan", center: 0 });
    expect(taylor.presets["sine"]!.params).toMatchObject({ fn: "sin", center: 0, order: 15 });
    const shape = (taylor.schema as unknown as { shape: Record<string, { minValue: number; maxValue: number }> }).shape;
    expect([shape["center"]!.minValue, shape["center"]!.maxValue, shape["order"]!.maxValue]).toEqual([-0.9, 0.9, 20]);
    expect(LN_TARGET).toBe(5e-7);
    const v = UNIT_VALUES["taylor-polynomials"]!(".").text;
    // The smallest n with (1/2)^(n+1)/(n+1) ≤ 5 × 10⁻⁷, found by plain arithmetic.
    let n = 0;
    while (0.5 ** (n + 1) / (n + 1) > LN_TARGET) n++;
    expect(v.nNeeded).toBe(String(n));
    expect(v.nBefore).toBe(String(n - 1));
    // The alternating tail: (1/2)^17/17 − (1/2)^18/18 + … , summed directly.
    let tail = 0;
    for (let k = 60; k > n; k--) tail += ((k % 2 === 1 ? 1 : -1) * 0.5 ** k) / k;
    expect(v.errorAt).toBe(formatScientific(tail, 1, "."));
    expect(v.tn).toBe(v.ln15);
    expect(v.atanR).toBe(Math.sqrt(1.25).toFixed(3));
    // The laboratory's second experiment runs that worked example, so its order is the one found here.
    const unit = UNITS.find((u) => u.id === "taylor-polynomials")!;
    const lab = unit.lessons.findIndex((l) => l.kind === "lab");
    for (const locale of LOCALES) expect(/<Experiment n=\{2\}[^>]*params=\{\{ order: (\d+) \}\}/.exec(source(unit, lab, locale))?.[1]).toBe(String(n));
  });

  it("taylor: the questions' answers and the lessons' bounds check out by hand", () => {
    const { numbers: n, text: v } = UNIT_VALUES["taylor-polynomials"]!(".");
    expect(n.expT2).toBeCloseTo(1 + 0.1 + 0.1 ** 2 / 2, 14);
    expect(n.sqrtT2).toBeCloseTo(1 + 0.2 / 2 - 0.2 ** 2 / 8, 14);
    expect(n.sqrtSignMistake).toBeCloseTo(1 + 0.2 / 2 + 0.2 ** 2 / 8, 14);
    expect(n.cosC4).toBeCloseTo(1 / 24, 14);
    expect(n.lnC5).toBeCloseTo(1 / 5, 14);
    expect(n.atanR1).toBeCloseTo(Math.SQRT2, 14);
    expect(n.geomR05).toBe(0.5);
    expect(n.atanTo).toBeCloseTo(0.5 + Math.sqrt(1.25), 14);
    // The smallest n with (1/2)^(n+1)/(n+1) ≤ 10⁻³, and with the exponent off by one.
    let order = 0;
    while (0.5 ** (order + 1) / (order + 1) > 1e-3) order++;
    let off = 1;
    while (0.5 ** off / off > 1e-3) off++;
    expect([n.lnOrder3, n.lnOrder3OffByOneMistake]).toEqual([order, off]);
    // Lagrange's bound with M = 1 for sin x ≈ x − x³/6 at x = 1/2, as T₃ and as T₄.
    expect(v.sinBound3).toBe(formatScientific(0.5 ** 4 / 24, 2, "."));
    expect(v.sinBound4).toBe(formatScientific(0.5 ** 5 / 120, 2, "."));
    expect(v.sinT3Error).toBe(formatScientific(Math.sin(0.5) - (0.5 - 0.5 ** 3 / 6), 2, "."));
    // ln(1 + x) at x = −0.6, order 20: the bound (|x|/(1 + x))^(n+1)/(n+1) of lesson 3, and the series' own tail.
    expect(v.farBound).toBe(((0.6 / 0.4) ** 21 / 21).toFixed(0));
    let tail = 0;
    for (let k = 400; k > 20; k--) tail += 0.6 ** k / k;
    expect(v.farError).toBe(formatScientific(tail, 1, "."));
    expect(v.logError1At15).toBe(Math.abs(Math.log(2.5) - 1.5).toFixed(2));
  });
});

describe("linear systems: the numbers and answers check out by hand", () => {
  const { numbers: n, text: v } = UNIT_VALUES["linear-systems-plane"]!(".");
  const questions = loadQuestions("linear-systems-plane");
  const correct = (id: string) => {
    const q = questions.find((x) => x.id === id)!;
    if (q.type !== "choice") throw new Error(`${id} is not a choice`);
    return q.options.find((o) => o.correct)!.text.en;
  };
  const kind = (a: number, b: number, c: number, d: number) => linearKindOf(a + d, a * d - b * c).kind;
  const roots = (p: number, q: number) => [(-p + Math.sqrt(p * p - 4 * q)) / 2, (-p - Math.sqrt(p * p - 4 * q)) / 2];

  it("lesson 1: the arrow at (1, 2) and the check's at (−1, 1), for A = (0, 1; −4, −1)", () => {
    expect(v.speedAt).toBe(Math.hypot(2, -6).toFixed(2));
    // A(−1, 1) = (1, 4 − 1) = (1, 3).
    expect(n.velocityCheck).toBeCloseTo(Math.hypot(1, 3), 14);
  });

  it("lesson 2: the node's start splits as 1.6 v₁ + 0.8 v₂, and the check's largest eigenvalue is 4", () => {
    expect([v.nodeStart, v.nodeC1, v.nodeC2]).toEqual(["(2.4, 0.0)", "1.6", "0.8"]);
    const x1 = 1.6 * Math.exp(-1) + 0.8 * Math.exp(-4);
    expect(v.nodeX1).toBe(x1.toFixed(3));
    expect(v.nodeFastShare).toBe(`${((100 * 0.8 * Math.exp(-4)) / x1).toFixed(1)}%`);
    // A = (3, 2; 2, 0): λ² − 3λ − 4 = (λ − 4)(λ + 1).
    expect(n.eigBig).toBeCloseTo(4, 14);
    expect(correct("ls-eigenvector")).toMatch(/5/);
  });

  it("lesson 3: the spring's α, β, period and shrink per turn, and the checks' springs", () => {
    const beta = Math.sqrt(15) / 2;
    expect(v.spiralAlpha).toBe("−0.5");
    expect(v.spiralBeta).toBe(beta.toFixed(3));
    expect(v.spiralPeriod).toBe(((2 * Math.PI) / beta).toFixed(2));
    expect(v.spiralShrink).toBe(Math.exp((-0.5 * 2 * Math.PI) / beta).toFixed(3));
    // ẍ + 2ẋ + 9x = 0: λ = −1 ± i√8; critical damping at p = 2√9.
    expect(n.springPeriod9).toBeCloseTo((2 * Math.PI) / Math.sqrt(8), 14);
    expect(n.critical9).toBe(6);
    // A = (1, −2; 5, −1) at (1, 0) moves along (1, 5): up, so counterclockwise.
    expect(correct("ls-rotation")).toMatch(/^Counterclockwise/);
  });

  it("lesson 4: the drug's two phases, from λ² + 1.05λ + 0.075 = 0", () => {
    const [slow, fast] = roots(1.05, 0.3 * 0.25);
    expect(v.pkFast).toBe(`${fast!.toFixed(3).replace("-", "−")}\u00a0h⁻¹`);
    expect(v.pkSlow).toBe(`${slow!.toFixed(4).replace("-", "−")}\u00a0h⁻¹`);
    expect(v.pkHalfFast).toBe(`${(Math.LN2 / -fast!).toFixed(2)}\u00a0h`);
    expect(v.pkHalfSlow).toBe(`${(Math.LN2 / -slow!).toFixed(1)}\u00a0h`);
  });

  it("the map's questions: each correct option is the kind the trace and determinant give", () => {
    // τ = −3, Δ = 2, as A = (0, 1; −2, −3).
    expect(kind(0, 1, -2, -3)).toBe("stable-node");
    expect(correct("ls-map-region")).toMatch(/^A stable node/);
    // (τ, Δ) = (4, 3), as A = (0, 1; −3, 4).
    expect(kind(0, 1, -3, 4)).toBe("unstable-node");
    expect(correct("final-map-point")).toMatch(/^An unstable node/);
    expect(kind(-1, 2, -2, -1)).toBe("stable-spiral");
    expect(correct("final-kind-spiral")).toMatch(/^A stable spiral/);
    // det < 0 is a saddle whatever the trace.
    for (const tau of [-5, 0, 5]) expect(linearKindOf(tau, -1).kind).toBe("saddle");
    expect(questions.find((q) => q.id === "ls-map-saddle")).toMatchObject({ answer: true });
  });

  it("the laboratory and the final assessment", () => {
    // ẍ + 5ẋ + 4x = 0 has λ = −1 and −4; ẍ − ẋ + 4x = 0 grows by e^(π·0.5/β) per turn, β = √15/2.
    expect(v.overEig).toBe(roots(5, 4).map((r) => String(r).replace("-", "−")).join(", "));
    expect(v.negGrowth).toBe(Math.exp((2 * Math.PI * 0.5) / (Math.sqrt(15) / 2)).toFixed(1));
    // ẍ + 2ẋ + 10x = 0: λ = −1 ± 3i; and e^(−t/2) falls to 1 % at t = 2 ln 100.
    expect(n.finalPeriod).toBeCloseTo((2 * Math.PI) / 3, 14);
    expect(n.finalDecay).toBeCloseTo(2 * Math.log(100), 14);
  });
});

describe("van der pol: the numbers and answers check out by hand", () => {
  const { numbers: n, text: v } = UNIT_VALUES["van-der-pol"]!(".");
  const questions = loadQuestions("van-der-pol");
  const correct = (id: string) => {
    const q = questions.find((x) => x.id === id)!;
    if (q.type !== "choice") throw new Error(`${id} is not a choice`);
    return q.options.find((o) => o.correct)!.text.en;
  };
  const rate = (mu: number, x: number, y: number) => mu * (1 - x * x) * y * y;
  const kindAt = (mu: number) => vdpRun("portrait", { mu }).run.scene.equilibrium.classification.kind;

  it("lesson 1: the energy rates of the worked example and of the check", () => {
    expect([v.rateIn, v.rateOut]).toEqual(["0.75", "−1.25"]);
    expect(n.energyRate).toBe(rate(1, 1.5, 2));
    expect(n.energyRate).toBe(-5);
    expect(correct("vdp-friction-sign")).toMatch(/^It pushes/);
  });

  it("lesson 2: the origin's eigenvalues, a small swing's growth per turn and the scaled oscillator's cycle", () => {
    // μ = 1.5: λ = 0.75 ± i√(4 − 2.25)/2.
    expect(v.portraitEig).toBe(`0.75 ± ${(Math.sqrt(4 - 2.25) / 2).toFixed(2)}i`);
    expect(v.eig3).toBe(`${((3 + Math.sqrt(5)) / 2).toFixed(2)}, ${((3 - Math.sqrt(5)) / 2).toFixed(2)}`);
    expect(kindAt(1.5)).toBe("unstable-focus");
    expect(kindAt(3)).toBe("unstable-node");
    expect(correct("vdp-origin-kind")).toMatch(/^An unstable node/);
    // μ = 0.5: α = 1/4, β = √15/4, one turn multiplies the size by e^(2π/√15).
    expect(n.smallGrowth).toBeCloseTo(Math.exp((2 * Math.PI) / Math.sqrt(15)), 12);
    // x = 3z turns ẍ − μ(1 − x²/9)ẋ + x = 0 into Van der Pol for z, whose cycle reaches 2: the simulation agrees.
    expect(Math.abs(vdpCycle(0.1).amplitude - 2)).toBeLessThan(0.001);
    expect(n.scaledAmplitude).toBe(3 * 2);
  });

  it("lesson 3: the jump lands at x = −2, and a slow branch at μ = 4 takes 4(3/2 − ln 2)", () => {
    // x³/3 − x + 2/3 = (x − 1)²(x + 2)/3.
    for (const x of [-3, -2, 0, 1, 2.5]) expect(x ** 3 / 3 - x + 2 / 3).toBeCloseTo(((x - 1) ** 2 * (x + 2)) / 3, 12);
    expect(correct("vdp-jump-landing")).toBe("$x = -2$");
    expect(n.branchTime).toBeCloseTo(4 * (1.5 - Math.LN2), 14);
    expect(v.slope).toBe((3 - 2 * Math.LN2).toFixed(3));
    expect(v.branchFactor).toBe((1.5 - Math.LN2).toFixed(3));
    expect(questions.find((q) => q.id === "vdp-relax-scaling")).toMatchObject({ answer: true });
  });

  it("the laboratory: the harmonic circles, the node's eigenvalues, and the readout's differences", () => {
    expect(v.harmonicAmps).toBe("1.000, 2.500");
    expect(v.harmonicPeriod).toBe(v.twoPi);
    // μ = 2.5: λ = (2.5 ± 1.5)/2.
    expect(v.nodeEig).toBe("2.0, 0.5");
    expect(kindAt(2.5)).toBe("unstable-node");
    // The readout's difference is |estimate − T| / T; the large-μ one shrinks from μ = 4 to 5.
    expect(Number.parseFloat(v.relaxDiff!)).toBeGreaterThan(Number.parseFloat(v.relaxDiff5!));
    expect(Number.parseFloat(v.weakDiff15!)).toBeLessThan(Number.parseFloat(v.weakDiff3!));
    for (const amp of [v.amp3, v.amp5, v.relaxAmp, v.portraitAmp]) expect(Number(amp)).toBeGreaterThan(2);
    for (const amp of [v.amp3, v.amp5, v.relaxAmp, v.portraitAmp]) expect(Number(amp)).toBeLessThan(2.03);
  });

  it("the final assessment", () => {
    expect(n.finalEnergy).toBe(rate(2, 0.5, -2));
    expect(n.finalRelax).toBeCloseTo((3 - 2 * Math.LN2) * 8, 14);
    expect(n.finalDouble).toBeCloseTo(Math.LN2 / (0.4 / 2), 14);
    expect(kindAt(1)).toBe("unstable-focus");
    expect(correct("final-vdp-origin")).toMatch(/^An unstable spiral/);
    expect(correct("final-vdp-cycle")).toBe("B");
    expect(questions.find((q) => q.id === "final-vdp-linear")).toMatchObject({ answer: false });
  });
});

describe("lotka-volterra: the numbers and answers check out by hand", () => {
  const { numbers: n, text: v } = UNIT_VALUES["lotka-volterra"]!(".");
  const questions = loadQuestions("lotka-volterra");
  const correct = (id: string) => {
    const q = questions.find((x) => x.id === id)!;
    if (q.type !== "choice") throw new Error(`${id} is not a choice`);
    return q.options.find((o) => o.correct)!.text.en;
  };
  // The example: α = 1, β = 0.5, γ = 1, δ = 0.25, so (x*, y*) = (γ/δ, α/β) = (4, 2).
  const ex = { alpha: 1, beta: 0.5, gamma: 1, delta: 0.25 };
  const V = (x: number, y: number) => ex.delta * x - ex.gamma * Math.log(x) + ex.beta * y - ex.alpha * Math.log(y);
  const coexistence = (preset: string, params = {}) => lvRun(preset, params).run.scene.coexistence;

  it("lesson 1: the example's equilibrium, the rates of the worked example and of the checks", () => {
    expect(lvRun("cycles").config.params).toMatchObject({ ...ex, fishing: 0, growth: "unlimited" });
    expect(coexistence("cycles")).toMatchObject({ x: 4, y: 2 });
    expect([v.rate10x, v.rate10y, v.rate3x, v.rate3y]).toEqual(["0", "3", "1.5", "−0.25"]);
    expect(n.rate63x).toBe(6 * (1 - 0.5 * 3));
    // lv-region: at (2, 3) both per-animal rates are −0.5.
    expect([ex.alpha - ex.beta * 3, ex.delta * 2 - ex.gamma]).toEqual([-0.5, -0.5]);
    expect(correct("lv-region")).toBe("Both are falling.");
    expect(correct("lv-lag")).toMatch(/^After the prey peak/);
    // The time plot's lag is about a year, a quarter of a turn of the orbit or less.
    expect(Math.abs(Number(v.cyclesLag) - 1)).toBeLessThan(0.05);
  });

  it("lesson 2: the origin is a saddle, the equilibrium a center with ±i, and V matches on the points it pairs", () => {
    const run = lvRun("cycles").run;
    const origin = run.scene.equilibria.find((e) => e.role === "extinction")!;
    expect(origin.classification.kind).toBe("saddle");
    expect(origin.eigenvalues.map((z) => z.re).sort()).toEqual([-1, 1]);
    const center = run.scene.coexistence!;
    expect(center.classification.kind).toBe("center");
    expect(Math.abs(center.eigenvalues[0].im)).toBeCloseTo(Math.sqrt(ex.alpha * ex.gamma), 12);
    // (10, 2) and (4, 5) share an orbit, as do (8, 2) and (4, 4): ln 4 + ln 5 = ln 10 + ln 2, and 2 ln 4 = ln 8 + ln 2.
    expect(V(4, 5)).toBeCloseTo(V(10, 2), 14);
    expect(V(4, 4)).toBeCloseTo(V(8, 2), 14);
    for (const q of [V(4, 3), V(8, 4), V(2, 2)]) expect(Math.abs(q - V(8, 2))).toBeGreaterThan(0.05);
    expect(V(4, 3)).toBeLessThan(V(8, 2));
    expect(V(2, 2)).toBeLessThan(V(8, 2));
    expect(correct("lv-same-orbit")).toBe("$(4, 4)$");
    // The small orbit starts 10 % from the equilibrium; small oscillations with α = 4, γ = 1 take π.
    expect(lvRun("small").config.initial[0]).toEqual([4.4, 2]);
    expect(n.smallT4).toBeCloseTo(Math.PI, 14);
  });

  it("lesson 3: fishing at f = 0.3 and 0.5 moves the equilibrium to ((γ + f)/δ, (α − f)/β)", () => {
    expect(coexistence("fishing")).toMatchObject({ x: expect.closeTo(5.2, 12), y: expect.closeTo(1.4, 12) });
    expect(lvRun("fishing").config.initial[0]).toEqual([10, 2]);
    expect(n.fishPrey).toBeCloseTo(6, 14);
    expect(correct("lv-war")).toMatch(/^More predators and fewer prey/);
    expect(correct("lv-pesticide")).toBe("There are more of them.");
  });

  it("lesson 4: logistic prey, K = 10, 20, 12 and 3", () => {
    const lim = coexistence("limited")!;
    expect(lim).toMatchObject({ x: 4, y: expect.closeTo(1.2, 12) });
    expect(lim.classification.kind).toBe("stable-focus");
    // τ = −αx*/K = −0.4, Δ = βδx*y* = 0.6: λ = −0.2 ± i√0.56.
    expect(lim.eigenvalues[0].re).toBeCloseTo(-0.2, 12);
    expect(Math.abs(lim.eigenvalues[0].im)).toBeCloseTo(Math.sqrt(0.56), 12);
    expect([v.limitedTau, v.limitedDet]).toEqual(["−0.4", "0.6"]);
    expect(n.coexistY).toBeCloseTo(2 * (1 - 4 / 20), 14);
    expect(n.finalLimited).toBeCloseTo(4 / 3, 14);
    // Below K = γ/δ = 4 there is no equilibrium where both live; at (K, 0) the eigenvalues are −α and δK − γ.
    expect(coexistence("limited", { capacity: 3 })).toBeNull();
    const alone = lvRun("limited", { capacity: 3 }).run.scene.equilibria.find((e) => e.role === "prey-only")!;
    expect(alone).toMatchObject({ x: 3, y: 0 });
    expect(alone.eigenvalues.map((z) => z.re).sort((a, b) => a - b)).toEqual([-1, expect.closeTo(-0.25, 12)]);
    // The node–spiral border: (4/K)² = 4(1 − 4/K) at K = 2(√2 + 1) ≈ 4.83, between the lab's 4.5 and 10.
    expect(coexistence("limited", { capacity: 4.5 })!.classification.kind).toBe("stable-node");
    expect(coexistence("limited", { capacity: 5 })!.classification.kind).toBe("stable-focus");
    expect(questions.find((q) => q.id === "lv-limited-end")).toMatchObject({ answer: false });
    expect(correct("lab-lv-limited")).toBe("The same, 4.");
  });

  it("the final assessment", () => {
    expect(n.finalPrey).toBeCloseTo(6, 14);
    expect(n.finalPeriod).toBeCloseTo((2 * Math.PI) / 0.6, 12);
    expect(n.finalFish).toBeCloseTo(4, 14);
    expect(correct("final-lv-portrait")).toBe("B");
    expect(correct("final-lv-lag")).toMatch(/^A, the one that peaks later/);
    expect(correct("final-lv-census")).toMatch(/^4 prey and 2 predators/);
  });
});

describe("resonance: the numbers and answers check out by hand", () => {
  const { numbers: n, text: v } = UNIT_VALUES.resonance!(".");
  const questions = loadQuestions("resonance");
  const correct = (id: string) => {
    const q = questions.find((x) => x.id === id)!;
    if (q.type !== "choice") throw new Error(`${id} is not a choice`);
    return q.options.find((o) => o.correct)!.text.en;
  };
  const truth = (id: string) => {
    const q = questions.find((x) => x.id === id)!;
    if (q.type !== "truefalse") throw new Error(`${id} is not true or false`);
    return q.answer;
  };
  // A(ω) = F/|D| and φ = arg D, with D = ω₀² − ω² + iγω.
  const A = (w0: number, g: number, F: number, w: number) => F / Math.hypot(w0 * w0 - w * w, g * w);
  const phi = (w0: number, g: number, w: number) => (Math.atan2(g * w, w0 * w0 - w * w) * 180) / Math.PI;

  it("lesson 1: the example's free motion, its steady swing and the decay check", () => {
    expect(resRun("transient").config.params).toEqual({ omega0: 2, gamma: 0.4, force: 1, omega: 1.5 });
    expect(Number(v.exOmegaD)).toBeCloseTo(Math.sqrt(4 - 0.04), 3);
    expect([v.exAmp, v.exPhase, v.decayTime]).toEqual([A(2, 0.4, 1, 1.5).toFixed(3), phi(2, 0.4, 1.5).toFixed(1), "5"]);
    // Over the free period around t = 20 s, the starts' 1.5 m gap has shrunk to between e^{−0.2(20 ± T/2)} of itself.
    const halfT = Math.PI / Math.sqrt(4 - 0.04);
    expect(Number(v.gap20)).toBeGreaterThan(1.5 * Math.exp(-0.2 * 20));
    expect(Number(v.gap20)).toBeLessThan(1.5 * Math.exp(-0.2 * (20 - halfT)) * 1.05);
    expect([n.decayCheck, n.decayCheckInverseMistake, n.decayCheckRateMistake]).toEqual([4, 2, 0.25]);
    expect(correct("res-steady-frequency")).toBe("1.5 rad/s, the drive's.");
    expect(correct("res-term-meaning")).toMatch(/^\$\\omega\$, the drive's/);
    expect(truth("res-start-matters")).toBe(false);
  });

  it("lesson 2: the complex amplitude, the three regimes and the amplitude check", () => {
    expect([v.exReal, v.exImag, v.exModulus]).toEqual(["1.75", "0.6", "1.85"]);
    expect([v.staticAmp, v.resAmp]).toEqual(["0.25", "1.25"]);
    expect(v.fastAmp).toBe(A(2, 0.4, 1, 4).toFixed(4));
    expect(Number(v.fastPhase)).toBeCloseTo(phi(2, 0.4, 4), 1);
    expect(Number(v.fastNoDamp)).toBeCloseTo(1 / 12, 4);
    expect(n.ampCheck).toBeCloseTo(A(2, 1, 3, 1.5), 14);
    expect(n.ampCheckNoDampingMistake).toBeCloseTo(3 / 1.75, 14);
    // Subtracting ω instead of ω² from ω₀².
    expect(n.ampCheckOmegaMistake).toBeCloseTo(3 / Math.hypot(4 - 1.5, 1.5), 14);
    expect(correct("res-fast-phase")).toBe("Small, and almost opposite to it.");
    expect(phi(2, 0.1, 10)).toBeGreaterThan(178);
    expect(truth("res-resonance-phase")).toBe(false);
    expect(phi(2, 0.4, 2)).toBeCloseTo(90, 12);
  });

  it("lesson 3: the peak, Q, the half-power band and its checks", () => {
    expect(Number(v.peakOmega)).toBeCloseTo(Math.sqrt(4 - 0.08), 3);
    // The peak is the largest value of A(ω), found by scanning.
    let best = 0;
    for (let w = 1.9; w < 2.05; w += 1e-5) best = Math.max(best, A(2, 0.4, 1, w));
    expect(Number(v.peakAmp)).toBeCloseTo(best, 3);
    // At the half-power points the power ½γω²A² is half its peak F²/2γ, and their gap is γ.
    const P = (w: number) => 0.5 * 0.4 * w * w * A(2, 0.4, 1, w) ** 2;
    expect(P(2)).toBeCloseTo(1.25, 12);
    for (const w of [Number(v.halfLo), Number(v.halfHi)]) expect(P(w) / P(2)).toBeCloseTo(0.5, 3);
    expect([v.width, v.qEx, v.powerMax, v.noPeakGamma]).toEqual(["0.4", "5", "1.25", "2.83"]);
    // A heavier damping than √2 ω₀ leaves A(ω) falling from ω = 0.
    expect(A(2, 2.9, 1, 0.3)).toBeLessThan(A(2, 2.9, 1, 0));
    expect(truth("res-no-peak")).toBe(false);
    expect(A(2, 0.8, 1, 2) / A(2, 0.4, 1, 2)).toBeCloseTo(0.5, 14);
    expect(correct("res-double-damping")).toBe("It halves.");
    expect([n.qCheck, n.qCheckInvertedMistake, n.qCheckHalfWidthMistake]).toEqual([50, 0.02, 100]);
    expect(correct("res-power-peak")).toBe("Exactly at $\\omega_0$.");
    // The preset: Q = 10, A = 2.5 m, and the measured swing at the end of 60 s within 0.5 % of it, 90° behind.
    expect([v.resQ, v.resPresetAmp, v.resPresetDecay]).toEqual(["10", "2.5", "10"]);
    expect(Math.abs(Number(v.resMeasuredAmp) - 2.5) / 2.5).toBeLessThan(0.005);
    expect(Number(v.resMeasuredPhase)).toBeCloseTo(90, 0);
  });

  it("lesson 4: beats, linear growth and the beat check", () => {
    const wd = Math.sqrt(4 - 0.05 ** 2 / 4);
    expect(Number(v.beatPeriod)).toBeCloseTo((2 * Math.PI) / (wd - 1.8), 1);
    expect(v.beatsAmp).toBe(A(2, 0.05, 1, 1.8).toFixed(3));
    // The first beat stays below 2A; the next one, a transient e^{−γT/2} weaker, lower still.
    expect(Number(v.beatsMax1)).toBeLessThan(Number(v.beatsTwoA));
    expect(Number(v.beatsMax2)).toBeLessThan(Number(v.beatsMax1));
    expect(Number(v.beatsMin1)).toBeGreaterThan(0);
    expect([v.undampedSlope, v.undamped60, v.reach95]).toEqual(["0.25", "15", "30"]);
    expect(Number(v.resAt30) / 2.5).toBeGreaterThan(0.93);
    expect([n.beatCheck, n.beatCheckNoTwoPiMistake]).toEqual([(2 * Math.PI) / 0.5, 2]);
    expect(correct("res-growth")).toMatch(/^In proportion to time/);
    expect(truth("res-tacoma")).toBe(false);
    // Undamped and in tune, the simulation's last maximum lies on F t/(2ω₀).
    expect(Number(v.undampedLastMax)).toBeCloseTo(Number(v.undampedLastT) / 4, 1);
  });

  it("the laboratory's predictions are the measured outcomes", () => {
    expect(v.transMeasuredAmp).toBe(v.transNegAmp);
    expect(Math.abs(Number(v.transMeasuredAmp) - Number(v.exAmp))).toBeLessThanOrEqual(0.002);
    expect(correct("lab-res-starts")).toBe("The same amplitude and the same lag.");
    expect(correct("lab-res-lag")).toBe("A quarter of a period, 90°.");
    expect(Number(v.fastMeasuredAmp)).toBeLessThan(Number(v.staticAmp));
    expect(Number(v.fastMeasuredPhase)).toBeGreaterThan(170);
    expect(correct("lab-res-fast")).toMatch(/^Smaller than the static stretch, and nearly opposite/);
    expect(Math.round(Number(v.beatPeriod))).toBe(31);
    expect(correct("lab-res-beats")).toMatch(/^About 31 s/);
    expect(Number(v.damp04Amp) / Number(v.resPresetAmp)).toBeCloseTo(0.5, 2);
    expect(correct("lab-res-damping")).toMatch(/^Half as large, and reached sooner/);
    expect(correct("lab-res-undamped")).toMatch(/^Grow steadily/);
  });

  it("the final assessment", () => {
    expect(n.finalAmp).toBeCloseTo(A(4, 0.8, 2, 4), 14);
    expect(n.finalAmpStaticMistake).toBeCloseTo(2 / 16, 14);
    expect([n.finalWidth, n.finalWidthInvertedMistake, n.finalWidthProductMistake, n.finalWidthHalfMistake]).toEqual([0.5, 2, 200, 0.25]);
    expect(n.finalBeat).toBeCloseTo((2 * Math.PI) / 0.3, 12);
    expect(correct("final-res-lags")).toBe("C");
    expect(correct("final-res-phase")).toMatch(/^It follows the force/);
    expect(truth("final-res-start")).toBe(true);
    expect(correct("final-res-power")).toMatch(/^All of it into the damping/);
    expect(correct("final-res-tacoma")).toMatch(/^A self-excited one, flutter/);
  });
});

describe("sir: the numbers and answers check out by hand", () => {
  const { numbers: n, text: v } = UNIT_VALUES.sir!(".");
  const { text: ves } = UNIT_VALUES.sir!(",");
  const questions = loadQuestions("sir");
  const correct = (id: string) => {
    const q = questions.find((x) => x.id === id)!;
    if (q.type !== "choice") throw new Error(`${id} is not a choice`);
    return q.options.find((o) => o.correct)!.text.en;
  };
  const truth = (id: string) => {
    const q = questions.find((x) => x.id === id)!;
    if (q.type !== "truefalse") throw new Error(`${id} is not true or false`);
    return q.answer;
  };
  // The peak and the final size for nearly everyone susceptible, by hand: i_max = 1 − (1 + ln R₀)/R₀, and
  // s∞ = exp(−R₀(1 − s∞)) solved by bisection below 1/R₀.
  const peak = (r0: number) => 1 - (1 + Math.log(r0)) / r0;
  const sInf = (r0: number, s0 = 1, i0 = 0) => {
    let [a, b] = [1e-15, Math.min(s0, 1 / r0)];
    const g = (x: number) => Math.log(x / s0) + r0 * (s0 + i0 - x);
    for (let k = 0; k < 200; k++) {
      const m = (a + b) / 2;
      if (g(a) * g(m) <= 0) b = m;
      else a = m;
    }
    return (a + b) / 2;
  };

  it("lesson 1: the rates of the worked example and of the check, and the outbreak's peak and end", () => {
    expect(sirRun("outbreak").config.params).toEqual({ beta: 0.5, gamma: 0.2 });
    expect([v.rateNew, v.rateRecover, v.rateI, v.rateCheck]).toEqual(["0.0225", "0.01", "0.0125", "0.01"]);
    expect([n.rateCheckNoRecoveryMistake, n.rateCheckPerCaseMistake]).toEqual([expect.closeTo(0.03, 14), expect.closeTo(0.1, 14)]);
    // sir-region: at (0.3, 0.2), βs − γ = −0.05 < 0, and s always falls.
    expect(0.5 * 0.3 - 0.2).toBeLessThan(0);
    expect(correct("sir-region")).toBe("Both shares are falling.");
    expect(correct("sir-term-meaning")).toMatch(/^New infections/);
    expect(correct("sir-peak-where")).toBe("40%, which is $\\gamma/\\beta$.");
    // The measured peak is the formula's, and the measured end is the final-size root.
    const s0 = 0.999;
    const i0 = 0.001;
    expect(n.outbreakPeak).toBeCloseTo(s0 + i0 - (1 + Math.log(2.5 * s0)) / 2.5, 6);
    expect(n.outbreakSEnd).toBeCloseTo(sInf(2.5, s0, i0), 10);
    expect(n.outbreakInfected).toBeCloseTo(1 - n.outbreakSEnd!, 3);
    expect([v.outbreakPeak, v.outbreakInfected, v.outbreakPeakDay]).toEqual(["23.4%", "89.3%", "24.4"]);
    expect([ves.outbreakPeak, ves.outbreakSEnd]).toEqual(["23,4\u00a0%", "10,7\u00a0%"]);
  });

  it("lesson 2: the growth rate, the doubling times, R₀ and the threshold", () => {
    expect(n.growth).toBeCloseTo(0.5 * 0.999 - 0.2, 14);
    expect(n.doubling).toBeCloseTo(Math.LN2 / 0.2995, 12);
    // Read off the simulation's frames, the doubling is a little slower than the start's rate predicts.
    expect(n.doublingMeasured! - n.doubling!).toBeGreaterThan(0);
    expect(n.doublingMeasured! - n.doubling!).toBeLessThan(0.05);
    expect([n.r0Check, n.r0CheckInvertedMistake, n.r0CheckDifferenceMistake]).toEqual([expect.closeTo(3, 14), expect.closeTo(1 / 3, 14), expect.closeTo(0.2, 14)]);
    expect(v.doublingCheck).toBe("1.98");
    expect(n.doublingCheckEFoldMistake).toBeCloseTo(1 / 0.35, 12);
    expect(n.lowEffective).toBeCloseTo(0.875, 14);
    expect(correct("sir-threshold")).toMatch(/^There is no outbreak/);
    expect(truth("sir-effective")).toBe(false);
  });

  it("lesson 3: the peak, the iteration to the final size, the overshoot and the checks at R₀ = 2", () => {
    expect(n.peakFormula).toBeCloseTo(1 - (1 + Math.log(2.5 * 0.999)) / 2.5, 12);
    // At the peak s = 1/R₀, so recovered = 1 − 0.4 − i_max.
    expect(n.peakRecovered).toBeCloseTo(0.6 - n.peakFormula!, 12);
    // The iteration x ← s₀ e^{−R₀(s₀ + i₀ − x)} from 0 climbs to the root.
    const its = [n.iterate1!, n.iterate2!, n.iterate3!, n.iterate4!];
    for (let k = 1; k < 4; k++) expect(its[k]!).toBeGreaterThan(its[k - 1]!);
    expect(n.iterate4!).toBeLessThan(n.outbreakSEnd!);
    expect(n.outbreakSEnd! - n.iterate4!).toBeLessThan(0.001);
    expect(v.sEndDigits).toBe("0.1072");
    expect(n.overshoot).toBeCloseTo(0.4 - n.outbreakSEnd!, 12);
    expect(n.peakCheck).toBeCloseTo(100 * peak(2), 8);
    expect(v.peakCheck).toBe("15.3%");
    expect([n.peakCheckHerdMistake, n.peakCheckNoOneMistake]).toEqual([50, expect.closeTo(100 * (1 - Math.LN2 / 2), 12)]);
    expect(n.finalCheck).toBeCloseTo(1 - sInf(2), 8);
    expect([v.finalCheck, v.finalCheckS]).toEqual(["80%", "0.203"]);
    expect(correct("sir-final-size")).toBe("About {{finalCheck}}.");
    expect(truth("sir-everyone")).toBe(false);
    expect(correct("sir-overshoot")).toMatch(/^At the peak many people are infectious at once/);
  });

  it("lesson 4: the herd threshold, vaccination, fewer contacts and a longer infection", () => {
    expect(n.herd).toBeCloseTo(0.6, 14);
    expect(v.herd).toBe("60%");
    expect([n.herdCheck, n.herdCheckInvertedMistake]).toEqual([75, 25]);
    // 40 % vaccinated: lower and later; the share infected falls by far more than 40 %.
    expect(n.vacc40Peak! / n.outbreakPeak!).toBeLessThan(0.2);
    expect(n.vacc40PeakDay! - n.outbreakPeakDay!).toBeGreaterThan(21);
    expect(n.vacc40Infected!).toBeLessThan(0.6 * n.vacc0Infected!);
    expect(n.vacc40Infected).toBeCloseTo(1 - sInf(2.5, 0.599, 0.001) - 0.4, 3);
    // 65 %: R₀s₀ < 1, and the chain i₀/(1 − R₀s₀) is close to what the run measures.
    expect(n.vacc65Effective).toBeCloseTo(2.5 * 0.349, 14);
    expect(Math.abs(n.vacc65Infected! - n.vacc65Chain!) / n.vacc65Chain!).toBeLessThan(0.1);
    expect(correct("sir-vaccinate")).toMatch(/^It lowers and delays the peak/);
    // β = 0.3: R₀ = 1.5, a peak about a quarter as high, more than a month later.
    expect(n.distR0).toBeCloseTo(1.5, 14);
    expect(n.distPeak! / n.outbreakPeak!).toBeGreaterThan(0.2);
    expect(n.distPeak! / n.outbreakPeak!).toBeLessThan(0.33);
    expect(n.distPeakDay! - n.outbreakPeakDay!).toBeGreaterThan(30);
    expect(n.distSEnd).toBeCloseTo(sInf(1.5, 0.999, 0.001), 10);
    expect(correct("sir-flatten")).toBe("It comes later and is lower.");
    // Both rates halved: the same peak, twice as late.
    expect(n.slowPeak).toBeCloseTo(n.outbreakPeak!, 6);
    expect(n.slowPeakDay).toBeCloseTo(2 * n.outbreakPeakDay!, 3);
    expect(truth("sir-same-r0")).toBe(true);
  });

  it("the laboratory", () => {
    expect(correct("lab-sir-peak")).toBe("40%, on the dashed line.");
    expect(n.beta06Peak).toBeCloseTo(0.999 + 0.001 - (1 + Math.log(3 * 0.999)) / 3, 6);
    // From the edge s + i = 1, the peak grows as s₀ falls toward 1/R₀.
    expect(n.peaks3Peak!).toBeGreaterThan(n.peaks2Peak!);
    expect(n.peaks2Peak!).toBeGreaterThan(n.outbreakPeak!);
    expect(n.peaks2Peak).toBeCloseTo(1 - (1 + Math.log(2.5 * 0.9)) / 2.5, 6);
    expect(correct("lab-sir-starts")).toMatch(/^\$\(0\.7, 0\.3\)\$/);
    expect(n.s35Infected!).toBeLessThan(0.01);
    expect(correct("lab-sir-below")).toMatch(/^Fall from the start/);
    expect(correct("lab-sir-vaccination")).toBe("By far more than 40%.");
    expect(correct("lab-sir-contacts")).toBe("Lower and later.");
    expect(correct("lab-sir-slow")).toBe("As high, but twice as late.");
    // s₀ = 0.5 peaks low and late and is still going at the end of the run.
    expect(n.s50Peak).toBeCloseTo(0.5 + 0.001 - (1 + Math.log(1.25)) / 2.5, 5);
    expect(n.s50EndI!).toBeGreaterThan(1e-3);
  });

  it("the final assessment", () => {
    expect([n.finalR0, n.finalR0InvertedMistake]).toEqual([expect.closeTo(3, 14), expect.closeTo(1 / 3, 14)]);
    expect(n.finalHerd).toBeCloseTo(200 / 3, 12);
    expect(n.finalPeak).toBeCloseTo(100 * peak(3), 8);
    expect(v.finalPeak).toBe("30.0%");
    expect(n.finalInfected3).toBeCloseTo(1 - sInf(3), 8);
    expect(v.finalInfected3).toBe("94%");
    expect(n.halvedInfected).toBeCloseTo(1 - sInf(1.25), 8);
    expect(correct("final-sir-curves")).toBe("B, which peaks highest and earliest.");
    expect(correct("final-sir-size")).toBe("About {{finalInfected3}}.");
    expect(truth("final-sir-slow")).toBe(false);
  });
});

describe("simulation texts", () => {
  for (const [locale, messages] of Object.entries(MESSAGES)) {
    // Keys are built from simulation ids at run time, so the translator is used untyped here.
    const t = createTranslator({ locale, messages }) as unknown as { has: (key: string) => boolean };
    it(`${locale}: every unit's simulation has its title and preset names, and every layer a label`, () => {
      for (const unit of UNITS) {
        if (!unit.sim) continue;
        expect(t.has(`sims.${unit.sim.id}.title`), unit.id).toBe(true);
        for (const name of unit.sim.presets) expect(t.has(`sims.${unit.sim.id}.presets.${name}`), `${unit.id} preset ${name}`).toBe(true);
      }
      for (const mod of catalogue) for (const layer of mod.layers ?? []) expect(t.has(`sims.${mod.id}.layers.${layer}`), `${mod.id} layer ${layer}`).toBe(true);
    });
  }

  it("taylor: the description reads for every preset, with the interval only when the radius is finite", () => {
    for (const [locale, messages] of Object.entries(MESSAGES)) {
      const t = createTranslator({ locale, messages }) as unknown as (key: string, values: Record<string, string>) => string;
      for (const name of Object.keys(taylor.presets)) {
        const run = taylor.simulate(parseRunConfig(taylor, { simId: "taylor", simVersion: taylor.version, seed: 0, ...taylor.presets[name]!, params: { ...taylor.defaults, ...taylor.presets[name]!.params } }));
        const text = t("sims.taylor.describe", taylor.describe!(run, { decimal: DECIMAL[locale as "en" | "es"], digits: 2 }));
        expect(text, `${locale} ${name}`).not.toMatch(/\{|\}|NaN/);
        expect(text.includes(" < x < "), `${locale} ${name}`).toBe(name !== "sine");
      }
    }
  });
});
