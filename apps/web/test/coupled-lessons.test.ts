import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { antiresonance, coupledOscillators, energies, exchangeOf, modes, normal, type CoupledParams } from "@phasorama/sims/coupled-oscillators";
import { describe, expect, it } from "vitest";
import { coupledRun, UNIT_VALUES } from "../src/content/learn/values";
import { LOCALES } from "../src/lib/learn/model";

/**
 * The coupled oscillators unit says what each of its simulations loads (ADR-047): "$\omega_0 = 2$ rad/s and
 * $\kappa = 0.42$ s⁻²; mass 1 starts at $x_1(0) = 1$ m" next to a preset must load those springs and that start,
 * and the damping and the drive when there are any. A setup may say "the same springs" (or "the same springs and
 * damping", "the push now") only when the simulation before it in the same lesson had the same ones. Its descriptions
 * in words ("the coupling spring's energy bar stays empty", "mode 1 alone", "close to F/κ") are checked against the
 * module that runs the laboratory.
 */

const dir = fileURLToPath(new URL("../../../content/learn/coupled-oscillators-and-normal-modes/", import.meta.url));
const lessons = (locale: string) =>
  readdirSync(dir)
    .filter((f) => f.endsWith(`.${locale}.mdx`))
    .sort()
    .map((f) => ({ file: f, src: readFileSync(dir + f, "utf8") }));

/** The setups a lesson describes, in order: the paragraph after a <Simulation>, or an experiment's setup. */
function setups(src: string) {
  const out: { at: number; preset: string; text: string }[] = [];
  for (const m of src.matchAll(/<Simulation preset="(\w+)" \/>\n\n([^\n]+)/g)) out.push({ at: m.index, preset: m[1]!, text: m[2]! });
  for (const m of src.matchAll(/<Experiment n=\{\d+\} title="[^"]*" preset="(\w+)">\n\n([\s\S]*?)\n\n<KnowledgeCheck/g)) out.push({ at: m.index, preset: m[1]!, text: m[2]! });
  return out.sort((a, b) => a.at - b.at);
}

/** A number as a lesson writes it in TeX: 0.42 in English, 0{,}42 in Spanish. */
const tex = (x: number, locale: string) => (locale === "es" ? String(x).replace(".", "{,}") : String(x));
const SAME = {
  en: { springs: "the same springs", damping: "the same springs and damping", push: "the push now", rest: "both at rest", still: "both masses start at rest" },
  es: { springs: "los mismos resortes", damping: "el mismo amortiguamiento", push: "el empuje ahora", rest: "las dos en reposo", still: "las dos masas empiezan en reposo" },
} as const;
const paramsOf = (preset: string): CoupledParams => ({ ...coupledOscillators.defaults, ...coupledOscillators.presets[preset]!.params });

describe("the coupled oscillators lessons describe what their presets load", () => {
  for (const locale of LOCALES) {
    it(`${locale}: every simulation and experiment names its springs, its damping and drive, and where each mass starts`, () => {
      const same = SAME[locale];
      let checked = 0;
      for (const { file, src } of lessons(locale)) {
        let before: CoupledParams | null = null;
        for (const { preset, text } of setups(src)) {
          const p = paramsOf(preset);
          const where = `${file} ${preset}`;
          if (text.includes(same.springs)) {
            expect(before, `${where}: "the same springs" with no simulation before it`).not.toBeNull();
            expect([p.omega0, p.kappa], `${where}: the same springs`).toEqual([before!.omega0, before!.kappa]);
          } else {
            expect(text, `${where}: ω₀`).toContain(`$\\omega_0 = ${tex(p.omega0, locale)}$ rad/s`);
            expect(text, `${where}: κ`).toContain(`$\\kappa = ${tex(p.kappa, locale)}$ s⁻²`);
          }
          if (p.gamma !== 0) {
            if (text.includes(same.damping)) expect(p.gamma, `${where}: the same damping`).toBe(before!.gamma);
            else expect(text, `${where}: γ`).toContain(`$\\gamma = ${tex(p.gamma, locale)}$ s⁻¹`);
          }
          if (p.force !== 0) {
            if (text.includes(same.push)) expect(p.force, `${where}: the same push`).toBe(before!.force);
            else expect(text, `${where}: F`).toContain(`$F = ${tex(p.force, locale)}$ m/s²`);
            // The drive's frequency: as a number, or as the antiresonance √(ω₀² + κ) with its value.
            if (Math.abs(p.omega - antiresonance(p)) < 1e-12) {
              expect(text, `${where}: ω`).toContain(`$\\omega = \\sqrt{\\omega_0^2 + \\kappa}$, <Value of="antiresonance" /> rad/s`);
            } else {
              expect(text, `${where}: ω`).toContain(`$\\omega = ${tex(p.omega, locale)}$ rad/s`);
            }
            expect(text, `${where}: from rest`).toContain(same.still);
          }
          const [x1, v1, x2, v2] = coupledOscillators.presets[preset]!.initial![0]!;
          expect([v1, v2], `${where}: the masses start at rest`).toEqual([0, 0]);
          if (p.force === 0) {
            const m = (x: number) => (x === 0 ? "$" : `$ m`);
            expect(text, `${where}: x₁(0)`).toContain(`$x_1(0) = ${tex(x1!, locale)}${m(x1!)}`);
            expect(text, `${where}: x₂(0)`).toContain(`$x_2(0) = ${tex(x2!, locale)}${m(x2!)}`);
            expect(text, `${where}: at rest`).toContain(same.rest);
          } else {
            expect([x1, x2], `${where}: a driven preset starts at rest at 0`).toEqual([0, 0]);
          }
          before = p;
          checked++;
        }
      }
      // Lessons 1 to 4 run 7 simulations, the laboratory 6 experiments.
      expect(checked).toBe(13);
    });
  }
});

describe("the coupled oscillators lessons' descriptions hold", () => {
  const n = UNIT_VALUES["coupled-oscillators-and-normal-modes"]!(".").numbers;
  /** The states of a run's frames, [x₁, v₁, x₂, v₂]. */
  const frames = (run: ReturnType<typeof coupledRun>) => {
    const tl = run.timeline[0]!;
    return Array.from({ length: tl.length / 4 }, (_, f) => [tl[4 * f]!, tl[4 * f + 1]!, tl[4 * f + 2]!, tl[4 * f + 3]!] as const);
  };

  it("lesson 1: the swing passes to mass 2 at π/(ω₂ − ω₁), and the run is long enough to see it come back", () => {
    const run = coupledRun("exchange");
    const p = run.config.params;
    expect(exchangeOf(p).transfer).toBeCloseTo(n.exchangeTransfer!, 9);
    expect(run.config.frames * run.config.dt * run.config.substeps).toBeGreaterThan(n.exchangeBeat!);
  });

  it("lesson 2: in `together` the coupling spring's energy stays empty; in `opposite` each mass is the other's mirror image", () => {
    const together = coupledRun("together");
    for (const u of frames(together)) expect(energies(together.config.params, u).coupling).toBeLessThan(1e-12);
    for (const [x1, , x2] of frames(coupledRun("opposite"))) expect(x1 + x2).toBeCloseTo(0, 9);
  });

  it("lesson 3: `mixed` holds equal parts of the two modes, and its transfer takes π s, barely more than one swing of mode 1", () => {
    const run = coupledRun("mixed");
    const [q1, , q2] = normal(run.config.initial[0]!);
    expect(q1).toBe(q2);
    const T = exchangeOf(run.config.params).transfer;
    expect(T).toBeCloseTo(Math.PI, 12);
    expect(T / ((2 * Math.PI) / modes(run.config.params)[0].omega)).toBeCloseTo(1, 12);
  });

  it("lesson 4: at mode 1 the masses settle nearly in step, at mode 2 nearly in opposition, and at the absorber mass 2 swings close to F/κ", () => {
    expect(n.firstGap!).toBeLessThan(15);
    expect(n.secondGap!).toBeGreaterThan(160);
    const p = coupledRun("absorber").config.params;
    expect(Math.abs(n.absorberA2! - p.force / p.kappa)).toBeLessThan(0.01);
    expect(n.absorberA1!).toBeLessThan(n.absorberA2! / 4);
  });

  it("laboratory: `together` is mode 1 alone, and the absorber preset is driven where mass 1 stands still", () => {
    const [, , q2] = normal(coupledRun("together").config.initial[0]!);
    expect(q2).toBe(0);
    const p = coupledRun("absorber").config.params;
    expect(p.omega).toBeCloseTo(n.antiresonance!, 2);
    expect(p.omega).toBe(antiresonance(p));
  });
});
