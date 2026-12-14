/**
 * The golden-hash harness. For every preset of every registered simulation it pins the timeline digest and
 * the draw digests of the first, middle and last frames. A change in any bit of the numbers or the drawing
 * fails here. If the change is intended, bump the module's version and run `UPDATE_GOLDEN=1 pnpm test`.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { RecordingCtx, timelineDigest, type AnySimModule } from "@phasorama/sim-core";
import { describe, expect, it } from "vitest";
import { catalogue, registry } from "../src/index";
import { configFor, STANDARD_THEME, STANDARD_VIEW } from "./harness";

interface Golden {
  id: string;
  version: string;
  presets: Record<string, { timeline: string; draw: Record<string, string> }>;
}

const update = process.env["UPDATE_GOLDEN"] === "1";

describe.each(catalogue.map((m) => [m.id, m] as const))("golden: %s", (id, mod) => {
  const path = fileURLToPath(new URL(`../src/${id}/__golden__.json`, import.meta.url));

  const actual: Golden = { id, version: mod.version, presets: {} };
  for (const name of Object.keys(mod.presets).sort()) {
    const config = configFor(mod, name);
    const run = mod.simulate(config);
    const draw: Record<string, string> = {};
    for (const k of [0, Math.floor(config.frames / 2), config.frames]) {
      const ctx = new RecordingCtx();
      mod.draw(ctx, run, k, STANDARD_VIEW, STANDARD_THEME);
      draw[String(k)] = ctx.digest();
    }
    actual.presets[name] = { timeline: timelineDigest(run), draw };
  }

  if (update) writeFileSync(path, JSON.stringify(actual, null, 2) + "\n");

  it("has a golden file", () => {
    expect(existsSync(path), `missing ${path}: run UPDATE_GOLDEN=1 pnpm test`).toBe(true);
  });

  it("matches it bit for bit", () => {
    const golden = JSON.parse(readFileSync(path, "utf8")) as Golden;
    expect(golden.version, "golden digests were taken with another version of this simulation").toBe(mod.version);
    expect(actual.presets).toEqual(golden.presets);
  });
});

describe("registry", () => {
  const mods = Object.entries(registry as Record<string, AnySimModule>);

  it("lists every registered module once in the catalogue", () => {
    expect(catalogue).toEqual(Object.values(registry));
  });

  it("keys are ids, versions are semver, slugs are unique", () => {
    const slugs = new Set<string>();
    for (const [key, mod] of mods) {
      expect(mod.id).toBe(key);
      expect(mod.version).toMatch(/^\d+\.\d+\.\d+$/);
      for (const slug of Object.values(mod.meta.slug)) {
        expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
        expect(slugs.has(slug)).toBe(false);
        slugs.add(slug);
      }
    }
  });

  it("defaults satisfy the schema and every preset is a valid config", () => {
    for (const [, mod] of mods) {
      expect(mod.schema.safeParse(mod.defaults).success).toBe(true);
      for (const name of Object.keys(mod.presets)) expect(() => configFor(mod, name)).not.toThrow();
    }
  });
});
