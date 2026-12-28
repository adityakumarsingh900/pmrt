import { describe, expect, test } from "vitest";
import { commuteKey, removeBrokenCommutes } from "./commutes";
import type { Commute, TripDoc } from "./trip";

const taxi: Commute = { mode: "DRIVE", customLabel: "Taxi", customMinutes: 25 };

/** Each inner array lists one day's stop ids. */
function tripWith(days: string[][], commuteKeys: string[]): TripDoc {
  return {
    version: 1,
    title: "Trip to Goa",
    destination: { placeId: "place-goa", label: "Goa" },
    startDate: "2027-01-05",
    days: days.map((stopIds, index) => ({
      id: `day-${index + 1}`,
      stops: stopIds.map((id) => ({ id, label: `Stop ${id}` })),
    })),
    commutes: Object.fromEntries(commuteKeys.map((key) => [key, { ...taxi }])),
    checklist: [],
    notes: "",
  };
}

test("commuteKey joins the ids in travel order", () => {
  expect(commuteKey("a", "b")).toBe("a:b");
});

describe("removeBrokenCommutes", () => {
  test.each([
    ["within a day", [["a", "b"]]],
    ["across two days", [["a"], ["b"]]],
    ["across an empty day", [["a"], [], ["b"]]],
  ])("keeps a pair %s with its contents", (_name, days) => {
    expect(removeBrokenCommutes(tripWith(days, ["a:b"])).commutes).toEqual({ "a:b": taxi });
  });

  test.each([
    ["a pair with another stop between", [["a", "c", "b"]], "a:b"],
    ["a pair with another stop between on a later day", [["a"], ["c", "b"]], "a:b"],
    ["a reversed pair", [["a", "b"]], "b:a"],
    ["a key for missing stops", [["a", "b"]], "gone-1:gone-2"],
    ["any pair when the trip has no stops", [[], []], "a:b"],
    ["any pair when the trip has one stop", [["a"], []], "a:b"],
  ])("removes %s", (_name, days, key) => {
    expect(removeBrokenCommutes(tripWith(days, [key])).commutes).toEqual({});
  });

  test("removes only the broken pairs and leaves the input unchanged", () => {
    const buildTrip = () => tripWith([["a", "b"], ["c"]], ["a:b", "b:c", "a:c"]);
    const trip = buildTrip();

    expect(removeBrokenCommutes(trip)).toEqual({ ...buildTrip(), commutes: { "a:b": taxi, "b:c": taxi } });
    expect(trip).toEqual(buildTrip());
  });
});
