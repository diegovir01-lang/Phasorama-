/**
 * Cross-engine determinism check (ADR-001, roadmap week 6c). The golden digests in src/<id>/__golden__.json
 * are taken in Node (V8). This bundles the same harness for the browser, computes the digests in Chromium
 * (V8), Firefox (SpiderMonkey) and WebKit (JavaScriptCore), and fails unless every engine matches the
 * golden files bit for bit: same timeline numbers, same drawing commands.
 *
 *   pnpm --filter @phasorama/sims cross-engine            # all three engines
 *   pnpm --filter @phasorama/sims cross-engine chromium   # just one
 *
 * Browsers come from `pnpm exec playwright install chromium firefox webkit` (CI does this).
 */
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, firefox, webkit } from "playwright";
import { build } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
const ENGINES = { chromium, firefox, webkit };
const wanted = process.argv.slice(2);
const engines = wanted.length ? wanted : Object.keys(ENGINES);
for (const name of engines) if (!(name in ENGINES)) throw new Error(`unknown engine "${name}"`);

const out = mkdtempSync(join(tmpdir(), "phasorama-cross-engine-"));
let failed = false;
try {
  await build({
    root,
    logLevel: "warn",
    configFile: false,
    build: {
      outDir: out,
      emptyOutDir: true,
      minify: false,
      target: "es2022",
      lib: { entry: join(root, "test/browser-entry.ts"), formats: ["iife"], name: "phasoramaCrossEngine", fileName: () => "bundle.js" },
    },
  });
  const bundle = readFileSync(join(out, "bundle.js"), "utf8");

  for (const name of engines) {
    const browser = await ENGINES[name].launch();
    try {
      const page = await browser.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.addScriptTag({ content: bundle });
      const results = await page.evaluate(() => globalThis.phasoramaGolden());
      const version = browser.version();
      if (errors.length) throw new Error(errors.join("\n"));
      let mismatches = 0;
      for (const actual of results) {
        const golden = JSON.parse(readFileSync(join(root, "src", actual.id, "__golden__.json"), "utf8"));
        if (golden.version !== actual.version) {
          console.error(`  ${name}: ${actual.id} golden file is for version ${golden.version}, module is ${actual.version}`);
          mismatches++;
          continue;
        }
        for (const [preset, want] of Object.entries(golden.presets)) {
          const got = actual.presets[preset];
          const diffs = [];
          if (!got) diffs.push("missing");
          else {
            if (got.timeline !== want.timeline) diffs.push("timeline");
            for (const k of Object.keys(want.draw)) if (got.draw[k] !== want.draw[k]) diffs.push(`frame ${k}`);
          }
          if (diffs.length) {
            console.error(`  ${name}: ${actual.id}/${preset} differs: ${diffs.join(", ")}`);
            mismatches++;
          }
        }
      }
      const presets = results.reduce((n, r) => n + Object.keys(r.presets).length, 0);
      console.log(`${mismatches ? "FAIL" : "ok  "} ${name} ${version}: ${results.length} simulations, ${presets} presets${mismatches ? `, ${mismatches} mismatches` : ", all digests match the golden files"}`);
      if (mismatches) failed = true;
    } finally {
      await browser.close();
    }
  }
} finally {
  rmSync(out, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
