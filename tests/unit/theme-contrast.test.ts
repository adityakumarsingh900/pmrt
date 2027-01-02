import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { blend, contrast, parseColor } from "./contrast";

const css = readFileSync(new URL("../../src/app/globals.css", import.meta.url), "utf8");

function token(name: string) {
  const value = new RegExp(`--color-${name}:\\s*([^;]+);`).exec(css)?.[1];
  if (!value) throw new Error(`No --color-${name} in globals.css`);
  return parseColor(value.trim());
}

/** The panel under a hovered ghost button, which adds 8% ink. */
function hoveredPanel(backdrop: string) {
  return blend({ ...token("ink"), alpha: 0.08 }, blend(token("panel"), token(backdrop)));
}

const surfaces = {
  card: token("card"),
  "accent-soft": token("accent-soft"),
  accent: token("accent"),
  "accent-light": token("accent-light"),
  danger: token("danger"),
  backdrop: token("backdrop"),
  "backdrop-light": token("backdrop-light"),
  "panel over backdrop": blend(token("panel"), token("backdrop")),
  "panel over backdrop-light": blend(token("panel"), token("backdrop-light")),
  "hovered panel over backdrop": hoveredPanel("backdrop"),
  "hovered panel over backdrop-light": hoveredPanel("backdrop-light"),
};
type Surface = keyof typeof surfaces;

const panels: Surface[] = ["panel over backdrop", "panel over backdrop-light"];
const hoveredPanels: Surface[] = [
  "hovered panel over backdrop",
  "hovered panel over backdrop-light",
];
const backdrops: Surface[] = ["backdrop", "backdrop-light"];

function pairs(names: string[], on: Surface[]) {
  return names.flatMap((name) => on.map((surface) => [name, surface] as const));
}

describe("contrast helper", () => {
  test("gives 21 for black on white", () => {
    expect(contrast(parseColor("#000000"), parseColor("#ffffff"))).toBeCloseTo(21, 5);
  });

  test("blends a translucent colour over another", () => {
    const grey = blend(parseColor("rgba(255, 255, 255, 0.5)"), parseColor("#000000"));
    expect(grey).toEqual({ r: 127.5, g: 127.5, b: 127.5, alpha: 1 });
  });

  test("matches the known value for danger on a panel", () => {
    expect(contrast(token("danger"), surfaces["panel over backdrop"])).toBeCloseTo(4.94, 2);
  });
});

describe("theme contrast", () => {
  test.each([
    ...pairs(["ink", "ink-soft", "accent", "danger"], ["card", "accent-soft", ...panels]),
    ...pairs(["accent", "ink-soft"], hoveredPanels),
    ...pairs(["on-backdrop", "on-backdrop-soft"], backdrops),
    ...pairs(["on-accent"], ["accent", "accent-light", "danger"]),
  ])("text: %s on %s is at least 4.5:1", (name, surface) => {
    expect(contrast(token(name), surfaces[surface])).toBeGreaterThanOrEqual(4.5);
  });

  test.each([
    ...pairs(["field-line"], ["card", ...panels]),
    // The two tones of the focus ring.
    ...pairs(["on-backdrop"], backdrops),
    ...pairs(["ink"], ["card", ...panels]),
  ])("edge: %s on %s is at least 3:1", (name, surface) => {
    expect(contrast(token(name), surfaces[surface])).toBeGreaterThanOrEqual(3);
  });
});
