import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { escapeSpeed, measurePeriod, orbitOf, orbits, sweptArea } from "@phasorama/sims/orbits";
import { describe, expect, it } from "vitest";
import { orbitRun, UNIT_VALUES } from "../src/content/learn/values";
import { LOCALES } from "../src/lib/learn/model";

/**
 * The orbits unit says what each of its simulations loads (ADR-045): "the planet starts at $(1, 0)$, at 7.5 AU/yr
 * straight across" next to a preset must load that start and that speed, and the star's mass when it is not the
 * Sun's; every other point a setup names must be one of the preset's starts or velocities. Its descriptions in words
 * ("the start is the aphelion", "beyond Jupiter's orbit", "it escapes on a hyperbola") are checked against the module
 * that runs the laboratory.
 */

const dir = fileURLToPath(new URL("../../../content/learn/orbits-and-keplers-laws/", import.meta.url));
const lessons = (locale: string) =>
  readdirSync(dir)
    .filter((f) => f.endsWith(`.${locale}.mdx`))
    .sort()
    .map((f) => ({ file: f, src: readFileSync(dir + f, "utf8") }));

/** The setup a lesson describes for a preset: the paragraph after a <Simulation>, or an experiment's setup. */
function setups(src: string) {
  const out: { preset: string; text: string }[] = [];
  for (const m of src.matchAll(/<Simulation preset="(\w+)" \/>\n\n([^\n]+)/g)) out.push({ preset: m[1]!, text: m[2]! });
  for (const m of src.matchAll(/<Experiment n=\{\d+\} title="[^"]*" preset="(\w+)">\n\n([\s\S]*?)\n\n<KnowledgeCheck/g)) out.push({ preset: m[1]!, text: m[2]! });
  return out;
}

/** A number as a lesson writes it in TeX: 0.3 in English, 0{,}3 in Spanish. */
const tex = (x: number, locale: string) => (locale === "es" ? String(x).replace(".", "{,}") : String(x));
/** A point as a lesson writes it: (1, 0) in English, (1;\ 0) in Spanish. */
const point = (x: number, y: number, locale: string) => (locale === "es" ? `$(${tex(x, locale)};\\ ${tex(y, locale)})$` : `$(${x}, ${y})$`);
const POINT = { en: /\$\((-?[\d.]+), (-?[\d.]+)\)\$/g, es: /\$\((-?[\d{},]+);\\ (-?[\d{},]+)\)\$/g } as const;
const num = (s: string) => Number(s.replace("{,}", "."));
const UNIT = { en: "AU/yr", es: "UA/año" } as const;

/** How a lesson writes a start's speed straight across: 2π and the escape speed by name, anything else as a number. */
function speedText(v: number, locale: "en" | "es") {
  if (Math.abs(v - 2 * Math.PI) < 1e-12) return `$2\\pi$ ${UNIT[locale]}`;
  if (Math.abs(v - escapeSpeed({ mass: 1 }, 1)) < 1e-12) return `<Value of="escapeSpeed" /> ${UNIT[locale]}`;
  return `${locale === "es" ? String(v).replace(".", ",") : String(v)} ${UNIT[locale]}`;
}

describe("the orbits lessons describe what their presets load", () => {
  for (const locale of LOCALES) {
    it(`${locale}: every simulation and experiment names its star's mass, its start and its velocity`, () => {
      let checked = 0;
      for (const { file, src } of lessons(locale)) {
        for (const { preset, text } of setups(src)) {
          const p = orbits.presets[preset]!;
          const where = `${file} ${preset}`;
          const mass = p.params?.mass ?? orbits.defaults.mass;
          if (mass !== 1) expect(text, `${where}: M`).toContain(`$M = ${tex(mass, locale)}$`);
          const [x0, y0, u0, v0] = p.initial![0]!;
          expect(y0, `${where}: starts on the x axis`).toBe(0);
          expect(text, `${where}: followed start`).toContain(point(x0!, 0, locale));
          if (u0 === 0) expect(text, `${where}: speed across`).toContain(speedText(v0!, locale));
          else expect(text, `${where}: velocity`).toContain(point(u0!, v0!, locale));
          for (const m of text.matchAll(POINT[locale])) {
            const at = [num(m[1]!), num(m[2]!)];
            const known = p.initial!.some(([x, y, u, v]) => (x === at[0] && y === at[1]) || (u === at[0] && v === at[1]));
            expect(known, `${where}: ${m[0]} is not one of the preset's starts or velocities`).toBe(true);
          }
          checked++;
        }
      }
      // Lessons 1 to 4 run 7 simulations, the laboratory 6 experiments.
      expect(checked).toBe(13);
    });
  }
});

describe("the orbits lessons' descriptions hold", () => {
  const n = UNIT_VALUES["orbits-and-keplers-laws"]!(".").numbers;
  const text = UNIT_VALUES["orbits-and-keplers-laws"]!(".").text;
  const SUN = { mass: 1 };
  const duration = (run: ReturnType<typeof orbitRun>) => run.config.frames * run.config.dt * run.config.substeps;

  it("lesson 1: in the four-year run the Earth goes around four times, Venus six and a half and Mars just over twice", () => {
    const run = orbitRun("planets");
    const T = duration(run);
    expect(T).toBeCloseTo(4, 9);
    expect(T / run.scene.orbits[0]!.period).toBeCloseTo(4, 9);
    expect(Math.abs(T / n.venusPeriod! - 6.5)).toBeLessThan(0.05);
    expect(T / n.marsPeriod!).toBeGreaterThan(2);
    expect(T / n.marsPeriod!).toBeLessThan(2.2);
  });

  it("lesson 1: Venus's and Mars's periods are within a day of the 224.7 and 687.0 days astronomers measure", () => {
    expect(Math.abs(n.venusPeriod! * 365.25 - 224.7)).toBeLessThan(1);
    expect(Math.abs(n.marsPeriod! * 365.25 - 687.0)).toBeLessThan(1);
  });

  it("lesson 2: faster than circular, the start is the perihelion, and e = f² − 1 for every start straight across", () => {
    const o = orbitOf(SUN, 1, 0, 0, 7.5);
    expect(o.periapsis).toBeCloseTo(1, 12);
    expect(o.eccentricity).toBeCloseTo(n.ellipseRatio! ** 2 - 1, 12);
    for (const f of [0.3, 0.7, 0.85, 1.1, 1.2, 1.4]) expect(orbitOf(SUN, 1, 0, 0, f * 2 * Math.PI).eccentricity).toBeCloseTo(Math.abs(f * f - 1), 12);
  });

  it("lesson 2: the turned ellipse has passed its perihelion, which lies clockwise from the start", () => {
    const o = orbits.presets.oblique!.initial![0]!;
    const orbit = orbitOf(SUN, o[0]!, o[1]!, o[2]!, o[3]!);
    expect(orbit.periapsisAngle).toBeLessThan(0);
    expect((-orbit.periapsisAngle * 180) / Math.PI).toBeCloseTo(n.obliqueAngle!, 9);
  });

  it("lesson 3: the comet reaches beyond Jupiter's orbit, and every sector of equal time has the same area to the digits shown", () => {
    expect(n.cometQ).toBeGreaterThan(5.203);
    expect(text.cometAreaMin).toBe(text.cometAreaMax);
    expect(text.areasAreaMin).toBe(text.areasAreaMax);
    expect(text.areasAreaMin).toBe(text.areasSector);
    expect(text.cometAreaMin).toBe(text.cometSector);
  });

  it("lesson 4: around a star of two Suns the Earth's start is the aphelion, and the circle takes 1/√2 of a year", () => {
    const o = orbitRun("heavy").scene.orbits;
    expect(o[0]!.apoapsis).toBeCloseTo(1, 12);
    expect(o[0]!.periapsis).toBeLessThan(1);
    expect(o[1]!.kind).toBe("circle");
    expect(o[1]!.period).toBeCloseTo(Math.SQRT1_2, 12);
  });

  it("lesson 4: the escape preset follows a parabola, and the other start a hyperbola", () => {
    const o = orbitRun("escape").scene.orbits;
    expect(o[0]!.kind).toBe("parabola");
    expect(o[1]!.kind).toBe("hyperbola");
  });

  it("lab 1: slowed to 5 AU/yr the start becomes the aphelion of an ellipse smaller than 0.75 AU", () => {
    const o = orbitOf(SUN, 1, 0, 0, 5);
    expect(o.apoapsis).toBeCloseTo(1, 12);
    expect(o.semiMajor).toBeLessThan(0.75);
    expect(o.period).toBeLessThan(1);
  });

  it("lab 2: at 10 AU/yr the sectors are still equal to each other", () => {
    const run = orbitRun("areas", {}, [0.5, 0, 0, 10]);
    const span = run.scene.sectorFrames[0]!;
    const areas: number[] = [];
    for (let s = 0; (s + 1) * span <= run.config.frames; s++) areas.push(sweptArea(run.config, run.timeline[0]!, s * span, (s + 1) * span));
    expect(areas.length).toBeGreaterThan(5);
    for (const a of areas) expect(a).toBeCloseTo(areas[0]!, 6);
  });

  it("lab 3: a circle at 2.5 AU takes almost the whole run; at 2π AU/yr the planet escapes from there", () => {
    const run = orbitRun("planets", {}, [2.5, 0, 0, 3.97]);
    const T = measurePeriod(run.config, run.timeline[0]!)!;
    expect(T).toBeLessThan(duration(run));
    expect(T).toBeGreaterThan(0.9 * duration(run));
    expect(orbitOf(SUN, 2.5, 0, 0, 2 * Math.PI).kind).toBe("hyperbola");
  });

  it("lab 4: the same speed straight across gives a rounder ellipse with the same period", () => {
    expect(n.turnedE).toBeLessThan(n.obliqueE!);
    expect(n.turnedPeriod).toBeCloseTo(n.obliquePeriod!, 2);
  });

  it("lab 5: with M = 0.5 the Earth's start escapes on a parabola; with M = 4 it is the aphelion again", () => {
    expect(orbitOf({ mass: 0.5 }, 1, 0, 0, 2 * Math.PI).kind).toBe("parabola");
    const heavy = orbitOf({ mass: 4 }, 1, 0, 0, 2 * Math.PI);
    expect(heavy.apoapsis).toBeCloseTo(1, 12);
    expect(heavy.eccentricity).toBeCloseTo(0.75, 12);
  });

  it("lab 6: from 2 AU the escape speed of 1 AU gives a hyperbola with e = 3; just under it at 1 AU, an ellipse longer than the run", () => {
    const wide = orbitOf(SUN, 2, 0, 0, escapeSpeed(SUN, 1));
    expect(wide.kind).toBe("hyperbola");
    expect(wide.eccentricity).toBeCloseTo(3, 12);
    const near = orbitOf(SUN, 1, 0, 0, 8.8);
    expect(near.kind).toBe("ellipse");
    expect(near.period).toBeGreaterThan(duration(orbitRun("escape")));
  });
});
