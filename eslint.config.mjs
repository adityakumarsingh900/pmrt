import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import globals from "globals";

// Browser globals that src/core may use. Keep this short and justify each entry.
const CORE_ALLOWED_GLOBALS = [];

// globals.browser also lists names shared with Node (localStorage, fetch, crypto).
// Only names that are part of the JavaScript language itself are exempt.
const languageGlobals = new Set(Object.keys(globals.builtin));
const coreRestrictedGlobals = [
  ...Object.keys(globals.browser).filter(
    (name) => !languageGlobals.has(name) && !CORE_ALLOWED_GLOBALS.includes(name),
  ),
  "globalThis",
];

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/core/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [{
        regex: "^(react|react-dom|next|@next)(/|$)",
        message: "src/core must stay free of React and Next.js.",
      }] }],
      "import/no-restricted-paths": ["error", { zones: [{
        target: "./src/core", from: "./src", except: ["./core"],
        message: "src/core must not import app code.",
      }] }],
      "no-restricted-globals": ["error", ...coreRestrictedGlobals.map((name) => ({
        name, message: "Browser APIs are not allowed in src/core.",
      }))],
      "no-restricted-syntax": ["error", {
        selector: "ImportExpression",
        message: "Dynamic imports are not allowed in src/core.",
      }],
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "playwright-report/**", "test-results/**"]),
]);
