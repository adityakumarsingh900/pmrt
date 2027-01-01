import { describe, expect, it } from "vitest";
import { parseCustomTravel, toCustomTravelInput } from "./commute-input";

const BLANK = { label: "", hours: "", minutes: "" };
const HOURS_ERROR = "Enter a whole number from 0 to 99";
const MINUTES_ERROR = "Enter a whole number from 0 to 999";

describe("toCustomTravelInput", () => {
  it.each([
    [{}, BLANK],
    [{ customLabel: "Overnight ferry" }, { ...BLANK, label: "Overnight ferry" }],
    [{ customMinutes: 85 }, { ...BLANK, hours: "1", minutes: "25" }],
    [{ customMinutes: 60 }, { ...BLANK, hours: "1", minutes: "0" }],
    [{ customMinutes: 45 }, { ...BLANK, minutes: "45" }],
    [{ customMinutes: 0 }, { ...BLANK, minutes: "0" }],
    [{ customMinutes: 99 * 60 + 999 }, { ...BLANK, hours: "99", minutes: "999" }],
  ])("turns %o into %o", (travel, expected) => {
    expect(toCustomTravelInput(travel)).toEqual(expected);
  });
});

describe("parseCustomTravel", () => {
  it.each([
    ["a label only", { label: "Overnight ferry" }, { customLabel: "Overnight ferry" }],
    ["a trimmed label", { label: "  Ferry " }, { customLabel: "Ferry" }],
    ["minutes only", { minutes: "25" }, { customMinutes: 25 }],
    ["hours only", { hours: "2" }, { customMinutes: 120 }],
    ["hours and minutes", { hours: "1", minutes: "25" }, { customMinutes: 85 }],
    ["a label and a time", { label: "Ferry", hours: "9" }, { customLabel: "Ferry", customMinutes: 540 }],
    ["a blank label with a time", { label: "  ", minutes: "5" }, { customMinutes: 5 }],
    ["90 minutes", { minutes: "90" }, { customMinutes: 90 }],
    ["0 minutes", { minutes: "0" }, { customMinutes: 0 }],
    ["spaces around a number", { minutes: " 5 " }, { customMinutes: 5 }],
    ["the highest numbers", { hours: "99", minutes: "999" }, { customMinutes: 6939 }],
  ])("accepts %s", (_, input, travel) => {
    // `toStrictEqual`, so a value left blank is absent and not `undefined`.
    expect(parseCustomTravel({ ...BLANK, ...input })).toStrictEqual({ travel });
  });

  it.each([
    ["nothing", BLANK],
    ["only spaces", { label: " ", hours: " ", minutes: " " }],
  ])("refuses %s", (_, input) => {
    expect(parseCustomTravel(input)).toEqual({ errors: { label: "Enter a label or a travel time" } });
  });

  it.each(["1.5", "1,5", "-1", "abc", "1e1", "1 0"])("refuses %s in both number fields", (text) => {
    expect(parseCustomTravel({ label: "Ferry", hours: text, minutes: text })).toEqual({
      errors: { hours: HOURS_ERROR, minutes: MINUTES_ERROR },
    });
  });

  it("refuses numbers above the limits, each on its own field", () => {
    expect(parseCustomTravel({ ...BLANK, hours: "100", minutes: "5" })).toEqual({
      errors: { hours: HOURS_ERROR },
    });
    expect(parseCustomTravel({ ...BLANK, hours: "5", minutes: "1000" })).toEqual({
      errors: { minutes: MINUTES_ERROR },
    });
  });
});
