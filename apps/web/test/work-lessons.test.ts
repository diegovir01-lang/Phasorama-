import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { workBlock, type WorkParams } from "@phasorama/sims/work-block";
import { describe, expect, it } from "vitest";
import { UNIT_VALUES, workRun } from "../src/content/learn/values";
import { LOCALES } from "../src/lib/learn/model";

/**
 * The mechanical work unit says what each of its simulations loads (ADR-052): "a block of $m = 5$ kg starts at
 * $x_0 = 0$ m with $v_0 = 0$ m/s on a level floor with $\mu_s = 0.4$ and $\mu_k = 0.3$, pulled with $F = 25$ N at
 * $\varphi = 0^\circ$ over the first $L = 50$ m, for $t_{\max} = 4$ s" next to a preset must load that mass, start,
 * surface, friction, rope, spring and duration. Its descriptions in words ("the rope's bar stays at 50 J", "every bar
 * stays at zero", "gravity's work is zero again", "the friction has taken back all the rope gave", "the spring's work
 * over the whole contact is zero") are checked against the module that runs the laboratory.
 */

const dir = fileURLToPath(new URL("../../../content/learn/work/", import.meta.url));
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

/** A number as a lesson writes it in TeX: 0.4 in English, 0{,}4 in Spanish. */
const tex = (x: number, locale: string) => (locale === "es" ? String(x).replace(".", "{,}") : String(x));
const WORDS = {
  en: {
    block: (p: WorkParams, l: string) => `a block of $m = ${tex(p.m, l)}$ kg starts at $x_0 = ${tex(p.x0, l)}$ m with $v_0 = ${tex(p.v0, l)}$ m/s`,
    level: " on a level floor",
    slope: (p: WorkParams) => ` on a slope of $\\theta = ${p.theta}^\\circ$`,
    smooth: " without friction",
    rough: (p: WorkParams, l: string) => ` with $\\mu_s = ${tex(p.muS, l)}$ and $\\mu_k = ${tex(p.muK, l)}$`,
    none: ", with no rope",
    rope: (p: WorkParams, l: string) => `, pulled with $F = ${tex(p.F, l)}$ N at $\\varphi = ${p.phi}^\\circ$ over the first $L = ${tex(p.reach, l)}$ m`,
    spring: (p: WorkParams) => `, with a spring of $k = ${p.k}$ N/m`,
    end: (p: WorkParams, l: string) => `, for $t_{\\max} = ${tex(p.duration, l)}$ s.`,
  },
  es: {
    block: (p: WorkParams, l: string) => `un bloque de $m = ${tex(p.m, l)}$ kg parte de $x_0 = ${tex(p.x0, l)}$ m con $v_0 = ${tex(p.v0, l)}$ m/s`,
    level: " sobre un piso horizontal",
    slope: (p: WorkParams) => ` sobre una pendiente de $\\theta = ${p.theta}^\\circ$`,
    smooth: " sin rozamiento",
    rough: (p: WorkParams, l: string) => ` con $\\mu_s = ${tex(p.muS, l)}$ y $\\mu_k = ${tex(p.muK, l)}$`,
    none: ", sin cuerda",
    rope: (p: WorkParams, l: string) => `, tirado con $F = ${tex(p.F, l)}$ N a $\\varphi = ${p.phi}^\\circ$ a lo largo de los primeros $L = ${tex(p.reach, l)}$ m`,
    spring: (p: WorkParams) => `, con un resorte de $k = ${p.k}$ N/m`,
    end: (p: WorkParams, l: string) => `, durante $t_{\\max} = ${tex(p.duration, l)}$ s.`,
  },
} as const;
const paramsOf = (preset: string): WorkParams => ({ ...workBlock.defaults, ...workBlock.presets[preset]!.params });
const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);

describe("the mechanical work lessons describe what their presets load", () => {
  for (const locale of LOCALES) {
    it(`${locale}: every simulation and experiment names the mass, start, surface, friction, rope, spring and duration`, () => {
      const w = WORDS[locale];
      let checked = 0;
      for (const { file, src } of lessons(locale)) {
        for (const { preset, text } of setups(src)) {
          const p = paramsOf(preset);
          const expected =
            w.block(p, locale) +
            (p.theta === 0 ? w.level : w.slope(p)) +
            (p.muS === 0 && p.muK === 0 ? w.smooth : w.rough(p, locale)) +
            (p.F === 0 || p.reach === 0 ? w.none : w.rope(p, locale)) +
            (p.k > 0 ? w.spring(p) : "") +
            w.end(p, locale);
          expect(text.includes(expected) || text.includes(capital(expected)), `${file} ${preset}: ${text}\n  expected: ${expected}`).toBe(true);
          checked++;
        }
      }
      // Lessons 1 to 4 run 11 simulations, the laboratory 6 experiments.
      expect(checked).toBe(17);
    });
  }
});

describe("the mechanical work lessons' descriptions hold", () => {
  const n = UNIT_VALUES.work!(".").numbers;
  const g = 9.81;
  type WRun = ReturnType<typeof workRun>;
  /** A run's frames [t, x, v, a, P, N, f, Fₑ, W_F, W_g, W_f, W_e, K]. */
  const frames = (run: WRun) => Array.from({ length: run.frameCount }, (_, k) => Array.from(run.timeline[0]!.subarray(k * run.dim, (k + 1) * run.dim)));
  const after = (run: WRun, t: number) => frames(run).filter((u) => u[0]! > t + 1e-9);
  const net = (u: number[]) => u[8]! + u[9]! + u[10]! + u[11]!;

  it("every run: the net work is the change in kinetic energy, and the normal force does no work", () => {
    for (const name of Object.keys(workBlock.presets)) {
      const run = workRun(name);
      const K0 = run.scene.K0;
      for (const u of frames(run)) expect(net(u), `${name} at ${u[0]}`).toBeCloseTo(u[12]! - K0, 9);
    }
  });

  it("lesson 1: the rope works only over its stretch; at 60° it does half; a pull that moves nothing does nothing", () => {
    const pull = workRun("pull");
    const release = pull.scene.releases[0]!;
    expect(n.pullW).toBe(50);
    expect(release.v).toBeCloseTo(Math.sqrt((2 * 50) / 2), 12);
    for (const u of after(pull, release.time)) {
      expect(u[8]).toBeCloseTo(50, 12);
      expect(u[2]).toBeCloseTo(release.v, 12);
    }
    expect(n.angleW).toBeCloseTo(n.pullW! / 2, 12);
    expect(n.angleLift).toBeCloseTo(10 * Math.sin(Math.PI / 3), 12);
    for (const u of frames(workRun("hold"))) {
      expect(u[1]).toBe(0);
      for (const k of [8, 9, 10, 11, 12]) expect(u[k]).toBe(0);
    }
    expect(n.holdMax).toBeGreaterThan(15);
    expect(n.angleCheck).toBeCloseTo(1000 * Math.cos(Math.PI / 6), 9);
  });

  it("lesson 2: friction does −μₖN s; a rope at 30° lowers N and leaves the block faster; gravity's work is −mgΔh and returns to zero", () => {
    expect(n.dragWf).toBeCloseTo(-0.3 * 5 * g * n.dragX!, 9);
    expect(n.dragWF).toBeCloseTo(25 * n.dragX!, 9);
    expect(n.tiltNormal).toBeCloseTo(5 * g - 25 * Math.sin(Math.PI / 6), 12);
    expect(n.tiltWF).toBeLessThan(n.dragWF!);
    expect(n.tiltNet).toBeGreaterThan(n.dragNet!);
    expect(n.tiltV).toBeGreaterThan(n.dragV!);
    const up = workRun("updown");
    const turn = up.scene.turns[0]!;
    const back = up.scene.returns[0]!;
    // Static friction cannot hold the block at the top: it slides back.
    expect(Math.tan(Math.PI / 6)).toBeGreaterThan(0.2);
    for (const u of after(up, turn.time)) expect(u[2]).toBeLessThan(0);
    expect(n.updownWgTop).toBeCloseTo(-g * n.updownHeight!, 12);
    expect(n.updownWf).toBeCloseTo(-n.updownFriction! * 2 * turn.x, 12);
    expect(0.5 * back.v * back.v).toBeCloseTo(0.5 * 25 + n.updownWf!, 9);
    expect(n.exNet).toBeCloseTo((60 - 0.4 * 10 * g) * 5, 9);
    expect(n.gravityCheck).toBeCloseTo(-3 * g * 4, 12);
  });

  it("lesson 3: the work–energy theorem stops the brake at v₀²/(2μₖg) whatever the mass; friction takes back all a pull gave", () => {
    for (const m of [0.5, 2, 10]) expect(workRun("brake", { m }).scene.stops[0]!.x).toBeCloseTo(16 / (2 * 0.4 * g), 9);
    expect(n.brakeX).toBeCloseTo(n.brakeK0! / n.brakeFriction!, 9);
    expect(workRun("brake", { v0: 8 }).scene.stops[0]!.x).toBeCloseTo(4 * n.brakeX!, 9);
    const letgo = workRun("letgo");
    const stop = letgo.scene.stops[0]!;
    expect(stop.x).toBeCloseTo((25 * 4) / (0.3 * 5 * g), 9);
    for (const u of after(letgo, stop.time)) {
      expect(u[2]).toBe(0);
      expect(u[10]).toBeCloseTo(-100, 9);
    }
    expect(n.theoremCheck).toBe(6);
    expect(n.letgoCheck).toBeCloseTo(300 / (0.25 * 20 * g), 12);
  });

  it("lesson 4: the spring does ½kx₀² on the launch, nothing over the whole catch, and balances gravity at the bounce's deepest point", () => {
    expect(n.launchWe).toBeCloseTo(0.5 * 200 * 0.01, 12);
    expect(n.launchV).toBeCloseTo(2, 12);
    const caught = workRun("catch");
    const leave = caught.scene.contacts[1]!;
    expect(caught.scene.compression).toBeCloseTo(3 * Math.sqrt(2 / 200), 12);
    expect(leave.v).toBeCloseTo(3, 9);
    for (const u of after(caught, leave.time)) expect(u[11]).toBeCloseTo(0, 9);
    const c = workRun("bounce").scene.compression;
    expect(g * (2 + c) * Math.sin(Math.PI / 6)).toBeCloseTo(0.5 * 100 * c * c, 9);
    expect(n.dragPower).toBeCloseTo(25 * n.dragV!, 9);
    expect(n.dragAvgPower).toBeCloseTo(n.dragWF! / 4, 9);
  });

  it("the laboratory: its six changes give what the lessons say", () => {
    expect(n.labAngleW).toBeCloseTo(50 * Math.SQRT1_2, 12);
    expect(n.labAngleV).toBeCloseTo(n.pullReleaseV! * Math.sqrt(Math.SQRT1_2), 9);
    expect(n.labLongerV).toBeCloseTo(n.pullReleaseV! * Math.SQRT2, 9);
    expect(n.labFastX).toBeCloseTo(4 * n.brakeX!, 9);
    expect(n.labDeeperW).toBeCloseTo(4 * n.launchWe!, 12);
    expect(n.labDeeperV).toBeCloseTo(2 * n.launchV!, 9);
    expect(n.labSoonerX).toBeCloseTo(n.letgoStopX! / 2, 9);
    expect(n.labSmoothV).toBeCloseTo(5, 9);
    expect(n.labSmoothTurnX).toBeGreaterThan(n.updownTurnX!);
  });
});
