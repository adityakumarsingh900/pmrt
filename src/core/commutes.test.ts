import { describe, expect, test } from "vitest";
import { ZodError } from "zod";
import { commuteKey, removeBrokenCommutes, setCommute } from "./commutes";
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

describe("setCommute", () => {
  const ferry: Commute = { mode: "TRANSIT", customLabel: "Overnight ferry", customMinutes: 600 };

  /** Day 1: a, b. Day 2: empty. Day 3: c. */
  const buildTrip = (commuteKeys: string[]) => tripWith([["a", "b"], [], ["c"]], commuteKeys);

  describe.each([
    ["within a day", "a", "b", "b:c"],
    ["across an empty day", "b", "c", "a:b"],
  ])("%s", (_name, from, to, otherKey) => {
    const key = `${from}:${to}`;

    test("adds a customization and leaves other pairs alone", () => {
      expect(setCommute(buildTrip([otherKey]), from, to, ferry)).toEqual({
        ...buildTrip([]),
        commutes: { [otherKey]: taxi, [key]: ferry },
      });
    });

    test("replaces a customization", () => {
      const trip = setCommute(buildTrip([key, otherKey]), from, to, ferry);

      expect(trip.commutes).toEqual({ [otherKey]: taxi, [key]: ferry });
    });

    test("clears a customization", () => {
      expect(setCommute(buildTrip([key, otherKey]), from, to, undefined).commutes).toEqual({ [otherKey]: taxi });
    });
  });

  test("stores a change of mode only", () => {
    expect(setCommute(buildTrip([]), "a", "b", { mode: "WALK" }).commutes).toEqual({ "a:b": { mode: "WALK" } });
  });

  test.each<[string, Commute]>([
    ["plain Drive", { mode: "DRIVE" }],
    ["Drive with a blank label", { mode: "DRIVE", customLabel: "  " }],
  ])("%s clears a customization", (_name, commute) => {
    expect(setCommute(buildTrip(["a:b"]), "a", "b", commute).commutes).toEqual({});
  });

  test("trims the label", () => {
    const trip = setCommute(buildTrip([]), "a", "b", { mode: "DRIVE", customLabel: "  Taxi " });

    expect(trip.commutes).toEqual({ "a:b": { mode: "DRIVE", customLabel: "Taxi" } });
  });

  test("keeps a duration of 0", () => {
    const commute: Commute = { mode: "DRIVE", customMinutes: 0 };

    expect(setCommute(buildTrip([]), "a", "b", commute).commutes).toEqual({ "a:b": commute });
  });

  test("returns the same trip for the same values", () => {
    const trip = buildTrip(["a:b"]);

    expect(setCommute(trip, "a", "b", { ...taxi })).toBe(trip);
  });

  test.each<[string, Commute | undefined]>([
    ["undefined", undefined],
    ["plain Drive", { mode: "DRIVE" }],
  ])("returns the same trip when %s clears a leg that is not customized", (_name, commute) => {
    const trip = buildTrip(["b:c"]);

    expect(setCommute(trip, "a", "b", commute)).toBe(trip);
  });

  test.each([
    ["a reversed pair", "b", "a"],
    ["a separated pair", "a", "c"],
    ["an unknown pair", "a", "gone"],
  ])("throws on %s", (_name, from, to) => {
    expect(() => setCommute(buildTrip([]), from, to, taxi)).toThrow(`Not neighbouring stops: ${from}:${to}`);
  });

  test.each([-1, 1.5])("throws on a duration of %s", (customMinutes) => {
    expect(() => setCommute(buildTrip([]), "a", "b", { mode: "DRIVE", customMinutes })).toThrow(ZodError);
  });

  test.each([
    ["replacing", ferry],
    ["clearing", undefined],
  ])("%s leaves the input trip unchanged", (_name, commute) => {
    const trip = buildTrip(["a:b", "b:c"]);

    expect(setCommute(trip, "a", "b", commute)).not.toEqual(trip);
    expect(trip).toEqual(buildTrip(["a:b", "b:c"]));
  });
});
