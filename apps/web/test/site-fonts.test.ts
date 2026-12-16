import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SITE_FONT_DIR, SITE_FONTS } from "../src/lib/site-fonts";

/**
 * site-fonts.css declares the site's fonts at the address the layout preloads, in place of Fontsource's
 * stylesheets. Each face must be a file the Fontsource package ships, with Fontsource's own family, style, weight,
 * display and range; and Fontsource's stylesheets must not be imported as well, or every face would load twice.
 */
describe("the preloaded site fonts", () => {
  const web = createRequire(import.meta.url);
  const ours = readFileSync(fileURLToPath(new URL("../src/app/site-fonts.css", import.meta.url)), "utf8");
  const faces = [...ours.matchAll(/@font-face\s*{([^}]*)}/g)].map((m) => m[1]!);
  const descriptor = (css: string, name: string) => css.match(new RegExp(`${name}:\\s*([^;]+)`))?.[1]!.trim().replace(/['"]/g, "");

  it("declares each file once, as Fontsource declares it", () => {
    expect(faces).toHaveLength(SITE_FONTS.length);
    for (const { pkg, file } of SITE_FONTS) {
      const dir = dirname(web.resolve(`${pkg}/package.json`));
      expect(existsSync(join(dir, "files", file)), file).toBe(true);
      const face = faces.find((f) => f.includes(`url("${SITE_FONT_DIR}/${file}")`));
      expect(face, file).toBeDefined();
      const weight = file.match(/-(\d{3})-normal/)![1]!;
      const theirs = readFileSync(join(dir, `${weight}.css`), "utf8").match(new RegExp(`@font-face\\s*{([^}]*files/${file.replace(/\./g, "\\.")}[^}]*)}`))?.[1];
      expect(theirs, file).toBeDefined();
      for (const name of ["font-family", "font-style", "font-weight", "font-display", "unicode-range"]) expect(descriptor(face!, name), `${file} ${name}`).toBe(descriptor(theirs!, name));
    }
  });

  it("cover both subsets of every face, and replace Fontsource's stylesheets instead of adding to them", () => {
    for (const { pkg, file } of SITE_FONTS) {
      const twin = file.includes("-latin-ext-") ? file.replace("-latin-ext-", "-latin-") : file.replace("-latin-", "-latin-ext-");
      expect(SITE_FONTS.some((f) => f.pkg === pkg && f.file === twin), twin).toBe(true);
    }
    expect(SITE_FONTS.filter((f) => f.preload).every((f) => !f.file.includes("latin-ext"))).toBe(true);
    for (const root of ["[locale]/layout.tsx", "admin/layout.tsx"]) {
      const src = readFileSync(fileURLToPath(new URL(`../src/app/${root}`, import.meta.url)), "utf8");
      expect(src, root).toContain('import "../site-fonts.css"');
      expect(src, root).not.toMatch(/@fontsource/);
    }
  });
});
