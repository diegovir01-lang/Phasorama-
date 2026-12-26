import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DT, energy, fly, lambertW0, launch, projectile, vacuumRange, vertical, type ProjectileParams } from "@phasorama/sims/projectile";
import { describe, expect, it } from "vitest";
import { projectileRun, UNIT_VALUES } from "../src/content/learn/values";
import { LOCALES } from "../src/lib/learn/model";

/**
 * The projectile unit says what each of its simulations loads (ADR-049): "$v_0 = 20$ m/s at $\theta = 45^\circ$ from
 * $h_0 = 0$ m, with $g = 9.81$ m/s², with drag proportional to the speed, $v_t = 20$ m/s" next to a preset must load
 * that speed, angle, height, gravity, law of the air and terminal speed. Its descriptions in words ("it peaks past the
 * middle", "the ticks are 2 m apart", "the dropped one lands first") are checked against the module that runs the
 * laboratory.
 */

const dir = fileURLToPath(new URL("../../../content/learn/projectile-motion/", import.meta.url));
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

/** A number as a lesson writes it in TeX: 9.81 in English, 9{,}81 in Spanish. */
const tex = (x: number, locale: string) => (locale === "es" ? String(x).replace(".", "{,}") : String(x));
const WORDS = {
  en: { none: "without air resistance", linear: "with drag proportional to the speed,", quadratic: "with drag that grows as $v^2$,", at: "at", from: "from" },
  es: { none: "sin resistencia del aire", linear: "con arrastre proporcional a la rapidez,", quadratic: "con arrastre que crece como $v^2$,", at: "con", from: "desde" },
} as const;
const paramsOf = (preset: string): ProjectileParams => ({ ...projectile.defaults, ...projectile.presets[preset]!.params });

describe("the projectile lessons describe what their presets load", () => {
  for (const locale of LOCALES) {
    it(`${locale}: every simulation and experiment names its speed, angle, height, gravity and air`, () => {
      const w = WORDS[locale];
      let checked = 0;
      for (const { file, src } of lessons(locale)) {
        for (const { preset, text } of setups(src)) {
          const p = paramsOf(preset);
          const where = `${file} ${preset}`;
          expect(text, `${where}: v₀, θ, h₀`).toContain(
            `$v_0 = ${tex(p.speed, locale)}$ m/s ${w.at} $\\theta = ${p.angle}^\\circ$ ${w.from} $h_0 = ${tex(p.height, locale)}$ m`,
          );
          expect(text, `${where}: g`).toContain(`$g = ${tex(p.gravity, locale)}$ m/s²`);
          if (p.law === "none") expect(text, `${where}: no air`).toContain(w.none);
          else expect(text, `${where}: air`).toContain(`${w[p.law]} $v_t = ${tex(p.terminal, locale)}$ m/s`);
          checked++;
        }
      }
      // Lessons 1 to 4 run 5 simulations, the laboratory 6 experiments.
      expect(checked).toBe(11);
    });

    it(`${locale}: lesson 4 names the fast ball's speed, angle and terminal speed`, () => {
      const src = lessons(locale).find((l) => l.file.startsWith("04-"))!.src;
      const p = paramsOf("fast");
      expect(p.law).toBe("quadratic");
      expect(src).toContain(`$v_0 = ${p.speed}$ m/s`);
      expect(src).toContain(`$\\theta = ${p.angle}^\\circ$`);
      expect(src).toContain(`$v_t = ${p.terminal}$ m/s`);
    });
  }
});

describe("the projectile lessons' descriptions hold", () => {
  const n = UNIT_VALUES["projectile-motion"]!(".").numbers;
  /** A run's states [x, y, ẋ, ẏ], frame by frame. */
  const frames = (run: ReturnType<typeof projectileRun>) => Array.from({ length: run.frameCount }, (_, k) => Array.from(run.timeline[0]!.subarray(k * run.dim, (k + 1) * run.dim)));
  /** The ground ticks, every 10 frames (0.2 s), while the ball is in the air. */
  const ticks = (run: ReturnType<typeof projectileRun>) => frames(run).slice(0, -1).filter((_, k) => k % 10 === 0).map((u) => u[0]!);

  it("lesson 1: thrown level off the cliff, the ticks are 2 m apart, the speed across never changes and the fall takes √(2h₀/g)", () => {
    const run = projectileRun("cliff");
    const xs = ticks(run);
    for (let i = 1; i < xs.length; i++) expect(xs[i]! - xs[i - 1]!).toBeCloseTo(2, 9);
    for (const u of frames(run)) expect(u[2]).toBeCloseTo(10, 12);
    expect(n.cliffTime).toBeCloseTo(Math.sqrt((2 * 20) / 9.81), 9);
    expect(n.oneSecondY).toBeCloseTo(launch(paramsOf("basic"))[1] - 9.81 / 2, 12);
  });

  it("lesson 2: 30° and 60° land together, 45° goes farthest, the best angle from the cliff is the formula's, the Moon goes 9.81/1.62 times as far", () => {
    expect(n.angle30Range).toBeCloseTo(n.angle60Range!, 9);
    expect(n.angle60Time).toBeGreaterThan(n.angle30Time!);
    for (const a of [30, 40, 44, 46, 50, 60]) expect(vacuumRange(paramsOf("basic"), a)).toBeLessThan(n.basicRange!);
    const cliff = paramsOf("cliff");
    for (const d of [-0.5, 0.5]) expect(vacuumRange(cliff, n.cliffBest! + d)).toBeLessThan(n.cliffBestRange!);
    expect(n.moonRange! / n.basicRange!).toBeCloseTo(n.moonRatio!, 9);
    expect(n.moonTime! / n.basicTime!).toBeCloseTo(n.moonRatio!, 9);
  });

  it("lesson 3: the flight with drag ∝ v lands at Lambert's W, peaks past the middle, comes down longer, steeper and slower, and never passes x∞", () => {
    const p = paramsOf("linear");
    const k = 9.81 / p.terminal;
    const a = 1 + launch(p)[1] / p.terminal;
    expect(n.linearTime).toBeCloseTo((a + lambertW0(-a * Math.exp(-a))) / k, 9);
    expect(n.linearTopTime).toBeCloseTo(Math.log(a) / k, 9);
    expect(n.linearTopX).toBeGreaterThan(n.linearHalfRange!);
    expect(n.linearDown).toBeGreaterThan(n.linearTopTime!);
    expect(n.linearImpact).toBeLessThan(p.speed);
    expect(n.linearImpactAngle).toBeGreaterThan(45);
    for (const u of frames(projectileRun("linear"))) expect(u[0]).toBeLessThan(n.linearAsymptote!);
    // "About half of the 40.77 m it would reach without air".
    expect(n.linearRange! / n.basicRange!).toBeGreaterThan(0.45);
    expect(n.linearRange! / n.basicRange!).toBeLessThan(0.55);
    expect(n.linearBest).toBeLessThan(45);
  });

  it("lesson 4: with drag ∝ v² a ball thrown level lands after a dropped one; with drag ∝ v, and without air, they land together", () => {
    const base = { ...projectile.defaults, height: 20, angle: 0 };
    for (const law of ["none", "linear"] as const) {
      const dropped = fly({ ...base, law, speed: 0 }, DT).time;
      const thrown = fly({ ...base, law, speed: 25 }, DT).time;
      expect(thrown).toBeCloseTo(dropped, 9);
    }
    const dropped = fly({ ...base, law: "quadratic", speed: 0 }, DT).time;
    const thrown = fly({ ...base, law: "quadratic", speed: 25 }, DT).time;
    expect(thrown - dropped).toBeGreaterThan(0.01);
  });

  it("lesson 4: straight up with drag ∝ v², the fall is longer than the climb and lands at v₀vₜ/√(v₀² + vₜ²)", () => {
    expect(n.verticalDown).toBeGreaterThan(n.verticalUp!);
    expect(n.verticalImpact).toBeCloseTo((30 * 20) / Math.sqrt(30 * 30 + 20 * 20), 6);
    expect(n.verticalImpact).toBeLessThan(20);
    expect(n.topQuadCheck).toBeCloseTo(vertical({ speed: 30, terminal: 15, height: 0, gravity: 9.81 }).apexHeight, 12);
  });

  it("lesson 4: the light ball's best angle is below 45° and 30° beats 45°; the fast ball goes about half as far as without air", () => {
    expect(n.lightBest).toBeLessThan(40);
    expect(n.light30Range).toBeGreaterThan(n.lightRange!);
    expect(n.lightBestRange).toBeGreaterThan(n.light30Range!);
    expect(n.fastRange! / n.fastVacuumRange!).toBeGreaterThan(0.45);
    expect(n.fastRange! / n.fastVacuumRange!).toBeLessThan(0.6);
    expect(n.fastLost! + n.fastLeft!).toBeCloseTo(100, 9);
  });

  it("laboratory: twice the speed off the cliff lands at the same moment, twice as far, with ticks 4 m apart", () => {
    expect(n.cliffFastTime).toBeCloseTo(n.cliffTime!, 9);
    expect(n.cliffFastRange).toBeCloseTo(2 * n.cliffRange!, 9);
    const xs = ticks(projectileRun("cliff", { speed: 20 }));
    for (let i = 1; i < xs.length; i++) expect(xs[i]! - xs[i - 1]!).toBeCloseTo(4, 9);
  });

  it("laboratory: more drag lowers the best angle; without air the ball thrown up comes down as long as it went up, at its launch speed", () => {
    expect(n.linear10Best).toBeLessThan(n.linearBest!);
    const off = projectileRun("vertical", { law: "none" }).scene.flight;
    expect(off.time - off.apexTime).toBeCloseTo(off.apexTime, 9);
    expect(off.impactSpeed).toBeCloseTo(30, 9);
    expect(n.verticalVacuumTop).toBeGreaterThan(1.8 * n.verticalTop!);
  });

  it("laboratory: the light ball keeps a small part of its energy, and its path comes down steeply", () => {
    const run = projectileRun("light");
    const s = run.scene;
    expect(energy(run.config.params, s.flight.landing) / energy(run.config.params, s.start)).toBeLessThan(0.15);
    expect(n.lightImpactAngle).toBeGreaterThan(65);
  });
});
