import { describe, expect, it } from "vitest";
import { formatDay, formatTripRange } from "./format-date";

describe("formatDay", () => {
  it("shows the weekday, day and month without a comma", () => {
    expect(formatDay("2026-12-30")).toBe("Wednesday 30 December");
  });
});

describe("formatTripRange", () => {
  it.each([
    ["in one month", "2027-01-16", 5, "Saturday 16 January to Wednesday 20 January"],
    ["across months", "2027-01-30", 4, "Saturday 30 January to Tuesday 2 February"],
    ["across years", "2026-12-30", 3, "Wednesday 30 December to Friday 1 January"],
    ["for 1 day", "2026-12-30", 1, "Wednesday 30 December"],
  ])("shows dates %s", (_, startDate, dayCount, expected) => {
    expect(formatTripRange(startDate, dayCount)).toBe(expected);
  });

  it("counts days without a date", () => {
    expect(formatTripRange(null, 3)).toBe("Day 1 to Day 3, no dates yet");
    expect(formatTripRange(null, 1)).toBe("Day 1, no dates yet");
  });
});
