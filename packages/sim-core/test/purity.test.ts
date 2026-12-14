/**
 * The purity rules of ADR-001 are enforced by tooling. These tests prove the tooling catches violations,
 * so a config change can't silently switch the rules off.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import ts from "typescript";
import { afterAll, describe, expect, it } from "vitest";

const repoRoot = fileURLToPath(new URL("../../../", import.meta.url));
const pkgRoot = fileURLToPath(new URL("../", import.meta.url));

async function lint(code: string, file = "packages/sim-core/src/__probe__.ts"): Promise<string[]> {
  const eslint = new ESLint({ cwd: repoRoot });
  const [result] = await eslint.lintText(code, { filePath: join(repoRoot, file) });
  return (result?.messages ?? []).map((m) => `${m.ruleId}: ${m.message}`);
}

describe("ESLint purity rules", () => {
  const violations: Array<[string, string]> = [
    ["engine trigonometry", "export const y = Math.sin(1);"],
    ["engine exp", "export const y = Math.exp(1);"],
    ["engine pow", "export const y = Math.pow(2, 0.5);"],
    ["Math.random", "export const y = Math.random();"],
    ["computed Math access", 'export const y = Math["sin"](1);'],
    ["aliasing Math", "const M = Math; export const y = M.abs(1);"],
    ["the clock", "export const y = Date.now();"],
    ["new Date", "export const y = new Date();"],
    ["performance", "export const y = performance.now();"],
    ["the DOM", "export const y = document.title;"],
    ["window", "export const y = window.innerWidth;"],
    ["timers", "setTimeout(() => {}, 0);"],
    ["locale formatting", "export const y = (1.5).toLocaleString();"],
    ["Intl", "export const y = new Intl.NumberFormat();"],
    ["dynamic import", 'export const y = import("./x.js");'],
  ];

  it.each(violations)("rejects %s in sim-core sources", async (_name, code) => {
    expect((await lint(code)).some((m) => m.startsWith("no-restricted-"))).toBe(true);
  });

  it("allows exact Math functions and dmath", async () => {
    const ok = [
      'import { dmath } from "./numerics/dmath.js";',
      "export const a = dmath.sin(1) + Math.sqrt(2) + Math.abs(-1) + Math.floor(1.5) + Math.imul(3, 4);",
      "export const b = Math.min(1, 2) + Math.max(1, 2) + Math.PI;",
    ].join("\n");
    expect(await lint(ok)).toEqual([]);
  });

  it("applies to packages/sims too, but not to tests", async () => {
    const sims = await lint("export const y = Math.sin(1);", "packages/sims/src/__probe__.ts");
    expect(sims).toHaveLength(1);
    expect(sims[0]).toMatch(/^no-restricted-properties: 'Math\.sin' is restricted.*Use dmath/);
    expect(await lint("export const y = Math.sin(1);", "packages/sim-core/test/__probe__.ts")).toEqual([]);
  });
});

describe("TypeScript config", () => {
  const dir = mkdtempSync(join(tmpdir(), "sim-core-purity-"));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  function diagnostics(code: string): string[] {
    const file = join(dir, "probe.ts");
    writeFileSync(file, code);
    const parsed = ts.getParsedCommandLineOfConfigFile(join(pkgRoot, "tsconfig.json"), {}, {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: (d) => {
        throw new Error(ts.flattenDiagnosticMessageText(d.messageText, "\n"));
      },
    });
    if (!parsed) throw new Error("could not read tsconfig.json");
    const program = ts.createProgram([file], parsed.options);
    return ts
      .getPreEmitDiagnostics(program)
      .filter((d) => d.file?.fileName === file)
      .map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n"));
  }

  it("has no DOM or Node types in sim-core sources", () => {
    expect(diagnostics("export const t = document.title;").join()).toMatch(/Cannot find name 'document'/);
    expect(diagnostics("export const c: HTMLCanvasElement | null = null;").join()).toMatch(/HTMLCanvasElement/);
    expect(diagnostics("export const p = process.env;").join()).toMatch(/process/);
    expect(diagnostics("export const x: number = Math.sqrt(2);")).toEqual([]);
  });
});
