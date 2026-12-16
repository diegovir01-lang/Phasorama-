import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { linearPlane } from "@phasorama/sims";
import { describe, expect, it } from "vitest";
import { LOCALES } from "../src/lib/learn/model";

/**
 * The linear-systems unit prints the matrices and starts its simulations load (ADR-033): a lesson that says
 * "A = …" next to a button must load that A. Matrices are read as printed, either as a pmatrix or as the spring
 * ẍ + pẋ + qx = 0, whose matrix is (0, 1; −q, −p).
 */

type M = readonly [number, number, number, number];
const dir = fileURLToPath(
  new URL("../../../content/learn/linear-systems-plane/", import.meta.url),
);
const lessons = (locale: string) =>
  readdirSync(dir)
    .filter((f) => f.endsWith(`.${locale}.mdx`))
    .sort()
    .map((f) => ({ file: f, src: readFileSync(dir + f, "utf8") }));

const num = (s: string) => Number(s.replace("{,}", ".").replace("−", "-"));
const NUM = String.raw`(-?\d+(?:\{,\}\d+|\.\d+)?)`;

function matrices(text: string): M[] {
  const out: M[] = [];
  const pm = new RegExp(
    String.raw`\\begin\{pmatrix\}\s*${NUM}\s*&\s*${NUM}\s*\\\\\s*${NUM}\s*&\s*${NUM}\s*\\end\{pmatrix\}`,
    "g",
  );
  for (const m of text.matchAll(pm))
    out.push([num(m[1]!), num(m[2]!), num(m[3]!), num(m[4]!)]);
  const spring =
    /\\ddot x\s*(?:([+-])\s*(\d+(?:\{,\}\d+|\.\d+)?)?\s*\\dot x)?\s*\+\s*(\d+(?:\{,\}\d+|\.\d+)?)?\s*x\s*=\s*0/g;
  for (const m of text.matchAll(spring)) {
    const p = m[1] ? (m[1] === "-" ? -1 : 1) * (m[2] ? num(m[2]) : 1) : 0;
    const q = m[3] ? num(m[3]) : 1;
    out.push([0, 1, -q, -p === 0 ? 0 : -p]);
  }
  return out;
}

/** Points printed as $(x, y)$ (or $(x;\ y)$ in Spanish). */
const points = (text: string) =>
  [
    ...text.matchAll(
      new RegExp(String.raw`\$\(${NUM}(?:,|;\\ |;)\s*${NUM}\)\$`, "g"),
    ),
  ].map((m) => [num(m[1]!), num(m[2]!)] as const);

const matrixOf = (p: Record<string, number>): M => [p.a!, p.b!, p.c!, p.d!];
const object = (src: string | undefined) =>
  Object.fromEntries(
    [...(src ?? "").matchAll(/(\w+):\s*(-?[\d.]+)/g)].map((m) => [
      m[1]!,
      Number(m[2]),
    ]),
  );

describe("the linear-systems lessons print what their simulations load", () => {
  for (const locale of LOCALES) {
    it(`${locale}: the lesson that first shows a preset prints its matrix`, () => {
      const seen = new Set<string>();
      for (const { file, src } of lessons(locale)) {
        for (const m of src.matchAll(/<Simulation preset="([^"]+)"/g)) {
          const name = m[1]!;
          if (seen.has(name)) continue;
          seen.add(name);
          const preset = linearPlane.presets[name]!;
          expect(matrices(src), `${file}: ${name}`).toContainEqual(
            matrixOf(preset.params as Record<string, number>),
          );
        }
      }
      expect([...seen].sort()).toEqual(["center", "node", "spiral"]);
    });

    it(`${locale}: every matrix and start an experiment's setup prints is the one its button loads`, () => {
      const lab = lessons(locale).find((l) => l.file.startsWith("05-"))!.src;
      const experiments = [
        ...lab.matchAll(/<Experiment ([^>]*)>([\s\S]*?)<KnowledgeCheck/g),
      ];
      expect(experiments).toHaveLength(6);
      for (const [, head, setup] of experiments) {
        const preset =
          linearPlane.presets[/preset="([^"]+)"/.exec(head!)![1]!]!;
        const params = {
          ...(preset.params as Record<string, number>),
          ...object(/params=\{\{([^}]*)\}\}/.exec(head!)?.[1]),
        };
        const start = object(/start=\{\{([^}]*)\}\}/.exec(head!)?.[1]);
        const followed = [
          start.x0 ?? preset.initial![0]![0],
          start.y0 ?? preset.initial![0]![1],
        ];
        const printed = matrices(setup!);
        const starts = points(setup!);
        expect(printed.length + starts.length, head).toBeGreaterThan(0);
        for (const A of printed) expect(A, head).toEqual(matrixOf(params));
        for (const u of starts) expect(u, head).toEqual(followed);
      }
    });
  }

  it("the reader of the map finds the presets where the figure's text puts them", () => {
    const at = (name: string) => {
      const p = linearPlane.presets[name]!.params as Record<string, number>;
      return [p.a! + p.d!, p.a! * p.d! - p.b! * p.c!];
    };
    expect(at("saddle")).toEqual([2, -3]);
    expect(at("node")).toEqual([-5, 4]);
    expect(at("spiral")).toEqual([-1, 4]);
    expect(at("center")).toEqual([0, 4]);
  });
});
