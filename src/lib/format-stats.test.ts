import { describe, expect, it } from "vitest";
import { formatMissingTimes, unitFor } from "./format-stats";

describe("unitFor", () => {
  it.each([
    [1, "day", "day"],
    [5, "day", "days"],
    [0, "night", "nights"],
    [1, "night", "night"],
    [4, "night", "nights"],
  ] as const)("after %i, %s becomes %s", (count, unit, expected) => {
    expect(unitFor(count, unit)).toBe(expected);
  });
});

describe("formatMissingTimes", () => {
  it.each([
    [1, "1 travel time is missing"],
    [3, "3 travel times are missing"],
  ])("describes %i missing as %s", (count, expected) => {
    expect(formatMissingTimes(count)).toBe(expected);
  });
});
