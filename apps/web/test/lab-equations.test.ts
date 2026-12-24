import { registry, type SimId } from "@phasorama/sims";
import { describe, expect, it } from "vitest";
import { labEquationHtml } from "../src/components/learn/LabEquation";
import { LAB_EQUATIONS } from "../src/content/learn/lab-equations";
import { UNITS } from "../src/content/learn/units";

/** The contents of every \p{…} in a TeX string, braces balanced. */
function marked(tex: string): string[] {
  const out: string[] = [];
  for (let i = tex.indexOf("\\p{"); i >= 0; i = tex.indexOf("\\p{", i + 1)) {
    let depth = 0;
    let j = i + 2;
    for (; j < tex.length; j++) {
      if (tex[j] === "{") depth++;
      else if (tex[j] === "}" && --depth === 0) break;
    }
    out.push(tex.slice(i + 3, j));
  }
  return out;
}

describe("each laboratory shows the equation it integrates (ADR-039)", () => {
  const ids = Object.keys(registry) as SimId[];

  it("every simulation, and so every unit's laboratory, has one", () => {
    for (const id of ids) expect(LAB_EQUATIONS[id], id).toBeDefined();
    for (const u of UNITS) if (u.sim) expect(LAB_EQUATIONS[u.sim.id as SimId], u.id).toBeDefined();
  });

  for (const id of ids) {
    it(`${id}: it marks every parameter and start the controls set, and nothing else`, () => {
      const mod = registry[id];
      const eq = LAB_EQUATIONS[id];
      const shape = (mod.schema as unknown as { shape: Record<string, unknown> }).shape;
      expect(Object.keys(eq.params).sort()).toEqual(Object.keys(shape).sort());
      expect(Object.keys(eq.initial).sort()).toEqual((mod.initialControls ?? []).map((c) => c.key).sort());
      const symbols = new Set([...Object.values(eq.params), ...Object.values(eq.initial)]);
      const marks = new Set(marked(eq.tex));
      expect([...marks].sort()).toEqual([...symbols].sort());
      // It sets with strict KaTeX, each mark as one colored span.
      const html = labEquationHtml(id);
      expect(html).toContain("katex-display");
      expect((html.match(/color:blue/g) ?? []).length).toBeGreaterThanOrEqual(marks.size);
    });
  }
});
