import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { linearMaps } from "@phasorama/sims";
import { describe, expect, it } from "vitest";
import { LOCALES } from "../src/lib/learn/model";

/**
 * The matrix unit prints the matrices and vectors its simulations load (ADR-035): a lesson that says
 * "A = (1, 1; 0, 1) and v = (1, 1)" next to a button must load that matrix and that vector.
 */

const dir = fileURLToPath(new URL("../../../content/learn/linear-maps/", import.meta.url));
const lessons = (locale: string) =>
  readdirSync(dir)
    .filter((f) => f.endsWith(`.${locale}.mdx`))
    .sort()
    .map((f) => ({ file: f, src: readFileSync(dir + f, "utf8") }));

const num = (s: string) => Number(s.replace("{,}", ".").replace("−", "-"));
const NUM = String.raw`(-?\d+(?:\{,\}\d+|\.\d+)?)`;
/** A point, (x, y) in English or (x;\ y) in Spanish, inside TeX. */
const POINT = String.raw`\(${NUM}(?:,|;\\ )\s*${NUM}\)`;
const pair = (m: RegExpMatchArray, at = 1) => [num(m[at]!), num(m[at + 1]!)];

type Matrix = [number, number, number, number];
const matrices = (text: string) =>
  [...text.matchAll(new RegExp(String.raw`\\begin\{pmatrix\} ${NUM} & ${NUM} \\\\ ${NUM} & ${NUM} \\end\{pmatrix\}`, "g"))].map(
    (m) => [num(m[1]!), num(m[2]!), num(m[3]!), num(m[4]!)] as Matrix,
  );
/** "rows $(a, b)$ and $(c, d)$" or "columns $(a, c)$ and $(b, d)$", in either language. */
const described = (text: string) =>
  [...text.matchAll(new RegExp(String.raw`(rows|filas|columns|columnas) \$${POINT}\$ (?:and|y) \$${POINT}\$`, "gi"))].map((m) => {
    const [p, q] = [pair(m, 2), pair(m, 4)];
    return (/rows|filas/i.test(m[1]!) ? [p[0], p[1], q[0], q[1]] : [p[0], q[0], p[1], q[1]]) as Matrix;
  });
const vectors = (text: string) => [...text.matchAll(new RegExp(String.raw`\\mathbf v = ${POINT}`, "g"))].map((m) => pair(m));
/** The vectors the text names as such: "the black vector $(1, 1)$", "el vector gris $(2;\ -1)$". */
const namedVectors = (text: string) => [...text.matchAll(new RegExp(String.raw`vector(?: \p{L}+)?,? \$${POINT}\$`, "gu"))].map((m) => pair(m));
const object = (src: string | undefined) => Object.fromEntries([...(src ?? "").matchAll(/(\w+):\s*(-?[\d.]+)/g)].map((m) => [m[1]!, Number(m[2])]));

function run(name: string, params: Record<string, number> = {}, start?: Record<string, number>) {
  const preset = linearMaps.presets[name]!;
  const p = { ...linearMaps.defaults, ...preset.params, ...params };
  const initial = preset.initial!.map((u) => [...u]);
  if (start) initial[0] = [start.x0 ?? initial[0]![0]!, start.y0 ?? initial[0]![1]!];
  return { matrix: [p.a, p.b, p.c, p.d] as Matrix, initial };
}

function check(text: string, name: string, where: string, params?: Record<string, number>, start?: Record<string, number>) {
  const r = run(name, params, start);
  let checked = 0;
  for (const m of [...matrices(text), ...described(text)]) {
    expect(m, `${where}: a matrix`).toEqual(r.matrix);
    checked++;
  }
  for (const v of vectors(text)) {
    expect(v, `${where}: v`).toEqual(r.initial[0]);
    checked++;
  }
  for (const v of namedVectors(text)) {
    expect(r.initial, `${where}: a named vector`).toContainEqual(v);
    checked++;
  }
  return checked;
}

describe("the matrix lessons print what their simulations load", () => {
  for (const locale of LOCALES) {
    it(`${locale}: the matrix and vectors a lesson names beside a preset are that preset's`, () => {
      let checked = 0;
      for (const { file, src } of lessons(locale)) {
        if (file.startsWith("05-")) continue;
        // What a paragraph says from a preset's button on is about that preset.
        for (const paragraph of src.split(/\n\s*\n/).filter((p) => p.includes("<Preset name="))) {
          for (const part of paragraph.split(/(?=<Preset name=)/).slice(1)) {
            const name = /<Preset name="([^"]+)"/.exec(part)![1]!;
            checked += check(part, name, `${file}: ${name}`);
          }
        }
      }
      expect(checked).toBeGreaterThanOrEqual(8);
    });

    it(`${locale}: every matrix and vector an experiment's setup prints is the one its button loads`, () => {
      const lab = lessons(locale).find((l) => l.file.startsWith("05-"))!.src;
      const experiments = [...lab.matchAll(/<Experiment ([^>]*)>([\s\S]*?)<KnowledgeCheck/g)];
      expect(experiments).toHaveLength(6);
      let checked = 0;
      for (const [, head, setup] of experiments) {
        const name = /preset="([^"]+)"/.exec(head!)![1]!;
        const params = object(/params=\{\{([^}]*)\}\}/.exec(head!)?.[1]);
        const start = /start=\{\{([^}]*)\}\}/.exec(head!)?.[1];
        checked += check(setup!, name, head!, params, start ? object(start) : undefined);
        // Any other point the setup lists is one of the vectors the run starts from.
        const rest = setup!.replace(new RegExp(String.raw`(rows|filas|columns|columnas) \$${POINT}\$ (?:and|y) \$${POINT}\$`, "gi"), "");
        for (const m of rest.matchAll(new RegExp(String.raw`\$${POINT}\$`, "g"))) {
          expect(run(name, params, start ? object(start) : undefined).initial, `${head}: a listed vector`).toContainEqual(pair(m));
          checked++;
        }
      }
      expect(checked).toBeGreaterThanOrEqual(12);
    });
  }

  it("the presets are the matrices the lessons build them from", () => {
    const m = (name: string) => run(name).matrix;
    const mul = ([a, b, c, d]: Matrix, [e, f, g, h]: Matrix): Matrix => [a * e + b * g, a * f + b * h, c * e + d * g, c * f + d * h];
    const shear = m("shear");
    const turn: Matrix = [0, -1, 1, 0];
    expect(shear).toEqual([1, 1, 0, 1]);
    // RS: the shear, then the quarter turn; SR the other order.
    expect(m("shearturn")).toEqual(mul(turn, shear));
    expect(m("turnshear")).toEqual(mul(shear, turn));
    // The singular preset's columns lie on one line, and (2, −1) is on the line it flattens to the origin.
    const [a, b, c, d] = m("singular");
    expect(a * d - b * c).toBe(0);
    expect([a * 2 + b * -1, c * 2 + d * -1]).toEqual([0, 0]);
    expect(m("reflection")).toEqual([0, 1, 1, 0]);
    expect(m("columns")).toEqual([2, -1, 1, 1]);
    expect(m("eigen")).toEqual([2, 1, 1, 2]);
  });
});
