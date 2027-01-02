import { describe, expect, it } from "vitest";
import { dayName, dayParts, formatDay, formatStayRange, formatTripRange, formatTripSummary } from "./format-date";

describe("dayParts", () => {
  it("splits a date into its weekday, day and month", () => {
    expect(dayParts("2027-01-06")).toEqual({ weekday: "Wednesday", day: "6", month: "January" });
  });
});

describe("formatDay", () => {
  it("shows the weekday, day and month without a comma", () => {
    expect(formatDay("2026-12-30")).toBe("Wednesday 30 December");
  });
});

describe("dayName", () => {
  it("shows the date of the day, also in the next month", () => {
    expect(dayName("2027-01-30", 0)).toBe("Saturday 30 January");
    expect(dayName("2027-01-30", 2)).toBe("Monday 1 February");
  });

  it("counts from 1 without a start date", () => {
    expect(dayName(undefined, 0)).toBe("Day 1");
    expect(dayName(undefined, 3)).toBe("Day 4");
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

describe("formatTripSummary", () => {
  it.each([
    ["in one month", "2027-01-16", 5, "16 to 20 January, 5 days"],
    ["across months", "2027-01-30", 4, "30 January to 2 February, 4 days"],
    ["across years", "2026-12-30", 3, "30 December to 1 January, 3 days"],
    ["for 1 day", "2027-01-16", 1, "16 January, 1 day"],
    ["without a date", null, 5, "5 days"],
    ["for 1 day without a date", null, 1, "1 day"],
  ])("shows a trip %s", (_, startDate, dayCount, expected) => {
    expect(formatTripSummary(startDate, dayCount)).toBe(expected);
  });
});

describe("formatStayRange", () => {
  it.each([
    ["in one month", "2027-01-16", 0, 2, "16 to 18 January"],
    ["later in the trip", "2027-01-16", 2, 4, "18 to 20 January"],
    ["across months", "2027-01-30", 0, 3, "30 January to 2 February"],
    ["across years", "2026-12-30", 1, 2, "31 December to 1 January"],
    ["without a date", undefined, 0, 2, "Day 1 to Day 3"],
  ])("shows a stay %s", (_, startDate, fromDay, toDay, expected) => {
    expect(formatStayRange(startDate, fromDay, toDay)).toBe(expected);
  });
});
