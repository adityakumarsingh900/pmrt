import { ESLint } from "eslint";
import { describe, expect, test } from "vitest";

const eslint = new ESLint();

async function errorRules(code: string, filePath = "src/core/sample.ts") {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.filter((m) => m.severity === 2).map((m) => m.ruleId);
}

describe("src/core boundary", { timeout: 30_000 }, () => {
  test.each([
    ["react", `import { useState } from "react"; export const a = useState;`, "no-restricted-imports"],
    ["react type", `import type { ReactNode } from "react"; export type A = ReactNode;`, "no-restricted-imports"],
    ["react subpath", `import { jsx } from "react/jsx-runtime"; export const a = jsx;`, "no-restricted-imports"],
    ["react-dom", `import { createPortal } from "react-dom"; export const a = createPortal;`, "no-restricted-imports"],
    ["next subpath", `import Link from "next/link"; export const a = Link;`, "no-restricted-imports"],
    ["re-export", `export { useState } from "react";`, "no-restricted-imports"],
    ["dynamic import", `export const a = import("react");`, "no-restricted-syntax"],
    ["app code by alias", `import Page from "@/app/page"; export const a = Page;`, "import/no-restricted-paths"],
    ["app code by path", `import Page from "../app/page"; export const a = Page;`, "import/no-restricted-paths"],
    ["window", `export const a = window.innerWidth;`, "no-restricted-globals"],
    ["typeof window", `export const a = typeof window;`, "no-restricted-globals"],
    ["document", `export const a = document.title;`, "no-restricted-globals"],
    ["navigator", `export const a = navigator.language;`, "no-restricted-globals"],
    ["localStorage", `export const a = localStorage.getItem("a");`, "no-restricted-globals"],
    ["fetch", `export const a = fetch("/a");`, "no-restricted-globals"],
    ["crypto", `export const a = crypto.randomUUID();`, "no-restricted-globals"],
    ["globalThis", `export const a = globalThis;`, "no-restricted-globals"],
  ])("rejects %s", async (_name, code, rule) => {
    expect(await errorRules(code)).toContain(rule);
  });

  test("covers nested folders", async () => {
    expect(await errorRules(`export const a = window;`, "src/core/a/b.ts")).toContain("no-restricted-globals");
  });

  test("accepts plain code", async () => {
    const code = `import { z } from "./other";
export const dates = new Map<string, Date>();
export function area(event: { location: string }) { return Math.max(event.location.length, z); }`;
    expect(await errorRules(code)).toEqual([]);
  });

  test("does not apply outside src/core", async () => {
    expect(await errorRules(`export const a = window.innerWidth;`, "src/app/sample.ts")).toEqual([]);
  });
});
