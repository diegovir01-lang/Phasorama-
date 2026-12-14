// @ts-check
import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import globals from "globals";
import tseslint from "typescript-eslint";

/** Packages that must stay pure (ADR-001): same input, same output, on every engine. */
const PURE_SOURCES = ["packages/sim-core/src/**/*.ts", "packages/sims/src/**/*.ts"];

const PURE_MSG = "Simulation code is pure (ADR-001): no environment, clock, randomness or I/O.";
const MATH_MSG = "Use dmath (ADR-001): engines may return different last bits for this Math function.";

/** Math functions whose accuracy the ECMAScript spec leaves to each engine. */
const ENGINE_MATH = [
  "random", "sin", "cos", "tan", "asin", "acos", "atan", "atan2", "sinh", "cosh", "tanh",
  "asinh", "acosh", "atanh", "exp", "expm1", "log", "log1p", "log10", "log2", "pow", "cbrt", "hypot",
];

const IMPURE_GLOBALS = [
  "window", "document", "navigator", "self", "globalThis", "location", "localStorage", "sessionStorage",
  "indexedDB", "performance", "Date", "setTimeout", "setInterval", "requestAnimationFrame", "queueMicrotask",
  "fetch", "crypto", "Intl", "process", "Worker", "devicePixelRatio", "getComputedStyle",
];

export default defineConfig(
  { ignores: ["**/node_modules/**", "**/dist/**", "**/.next/**", "**/coverage/**", "**/next-env.d.ts", "docs/**", "science/**"] },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ["apps/web/**/*.{ts,tsx,js,mjs}"],
    extends: [nextCoreWebVitals],
    settings: { next: { rootDir: "apps/web" } },
  },
  {
    files: ["**/*.{js,mjs,cjs}"],
    languageOptions: { globals: globals.node },
  },
  {
    files: PURE_SOURCES,
    rules: {
      "no-restricted-globals": ["error", ...IMPURE_GLOBALS.map((name) => ({ name, message: PURE_MSG }))],
      "no-restricted-properties": [
        "error",
        ...ENGINE_MATH.map((property) => ({ object: "Math", property, message: MATH_MSG })),
        { property: "toLocaleString", message: "Number and date formatting comes from View.number, not the locale." },
        { property: "toLocaleDateString", message: PURE_MSG },
        { property: "toLocaleTimeString", message: PURE_MSG },
        { property: "localeCompare", message: "Locale-dependent ordering; compare explicitly." },
      ],
      "no-restricted-syntax": [
        "error",
        { selector: "MemberExpression[object.name='Math'][computed=true]", message: MATH_MSG },
        { selector: "VariableDeclarator[init.name='Math']", message: MATH_MSG },
        { selector: "ImportExpression", message: "No dynamic imports in simulation code." },
      ],
    },
  },
);
