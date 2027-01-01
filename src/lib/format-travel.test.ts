import { describe, expect, it } from "vitest";
import { formatDistance, formatMinutes } from "./format-travel";

describe("formatMinutes", () => {
  it.each([
    [0, "0 min"],
    [25, "25 min"],
    [59, "59 min"],
    [60, "1 hr"],
    [61, "1 hr 1 min"],
    [65, "1 hr 5 min"],
    [1570, "26 hr 10 min"],
  ])("shows %i minutes as %s", (minutes, expected) => {
    expect(formatMinutes(minutes)).toBe(expected);
  });
});

describe("formatDistance", () => {
  it.each([
    [850, "850 m"],
    [994, "990 m"],
    [995, "1 km"],
    [999, "1 km"],
    [1000, "1 km"],
    [8200, "8.2 km"],
    [12000, "12 km"],
    [99_940, "99.9 km"],
    [99_960, "100 km"],
    [412_000, "412 km"],
  ])("shows %i metres as %s", (meters, expected) => {
    expect(formatDistance(meters)).toBe(expected);
  });
});
