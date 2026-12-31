import { describe, expect, test } from "vitest";
import { addDays, isPastDate, tripDates, weekday } from "./dates";

describe("addDays", () => {
  test.each([
    ["a month end", "2027-01-31", 1, "2027-02-01"],
    ["a year end", "2027-12-31", 1, "2028-01-01"],
    ["28 February in a leap year", "2028-02-28", 1, "2028-02-29"],
    ["29 February", "2028-02-29", 1, "2028-03-01"],
    ["28 February in a common year", "2027-02-28", 1, "2027-03-01"],
    ["zero days", "2027-01-05", 0, "2027-01-05"],
    ["the start of US daylight saving", "2027-03-14", 1, "2027-03-15"],
    ["the end of US daylight saving", "2027-11-07", 1, "2027-11-08"],
  ])("handles %s: %s + %i = %s", (_name, date, count, expected) => {
    expect(addDays(date, count)).toBe(expected);
  });
});

describe("weekday", () => {
  test.each([
    ["2028-02-27", 0],
    ["2028-02-29", 2],
  ])("%s is %i", (date, expected) => {
    expect(weekday(date)).toBe(expected);
  });
});

describe("isPastDate", () => {
  test.each([
    ["yesterday", "2027-01-04", "2027-01-05", true],
    ["today", "2027-01-05", "2027-01-05", false],
    ["tomorrow", "2027-01-06", "2027-01-05", false],
    ["the last day of the previous year", "2026-12-31", "2027-01-01", true],
    ["the first day of the next year", "2027-01-01", "2026-12-31", false],
  ])("handles %s", (_name, date, today, expected) => {
    expect(isPastDate(date, today)).toBe(expected);
  });
});

describe("tripDates", () => {
  test("returns null without a start date", () => {
    expect(tripDates({ days: [{ id: "day-1", stops: [] }] })).toBeNull();
  });

  test("gives each day its date and weekday without changing the trip", () => {
    const fourDayTrip = () => ({
      startDate: "2028-02-27",
      days: ["day-1", "day-2", "day-3", "day-4"].map((id) => ({ id, stops: [] })),
    });
    const trip = fourDayTrip();

    expect(tripDates(trip)).toEqual([
      { date: "2028-02-27", weekday: 0 },
      { date: "2028-02-28", weekday: 1 },
      { date: "2028-02-29", weekday: 2 },
      { date: "2028-03-01", weekday: 3 },
    ]);
    expect(trip).toEqual(fourDayTrip());
  });
});
