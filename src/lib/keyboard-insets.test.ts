import { describe, expect, it } from "vitest";
import { keyboardInsets } from "./keyboard-insets";

const NONE = { top: 0, bottom: 0 };

describe("keyboardInsets", () => {
  it.each([
    ["no keyboard", { height: 700, offsetTop: 0, scale: 1 }, NONE],
    ["a keyboard", { height: 340, offsetTop: 0, scale: 1 }, { top: 0, bottom: 360 }],
    ["a keyboard and a moved page", { height: 340, offsetTop: 120, scale: 1 }, { top: 120, bottom: 240 }],
    ["a page moved to its end", { height: 340, offsetTop: 360, scale: 1 }, { top: 360, bottom: 0 }],
    ["a keyboard and a rounded scale", { height: 340, offsetTop: 0, scale: 1.005 }, { top: 0, bottom: 360 }],
    ["zoomed in", { height: 350, offsetTop: 200, scale: 2 }, NONE],
    ["zoomed in with a keyboard", { height: 170, offsetTop: 50, scale: 2 }, NONE],
    ["only the browser's bars", { height: 601, offsetTop: 0, scale: 1 }, NONE],
    ["100 px covered", { height: 600, offsetTop: 0, scale: 1 }, { top: 0, bottom: 100 }],
    ["a visible part taller than the page", { height: 760, offsetTop: 0, scale: 1 }, NONE],
    ["a page pulled down past its start", { height: 340, offsetTop: -20, scale: 1 }, { top: 0, bottom: 380 }],
    ["a page pushed up past its end", { height: 340, offsetTop: 380, scale: 1 }, { top: 380, bottom: 0 }],
  ])("%s", (_, visible, expected) => {
    expect(keyboardInsets(visible, 700)).toEqual(expected);
  });
});
