import { describe, expect, test } from "vitest";
import { ZodError } from "zod";
import { tripDocSchema, type Commute, type Stop, type TripDoc } from "./trip";
import { changeTripLength, type TripLengthResult } from "./trip-length";

const taxi: Commute = { mode: "DRIVE", customLabel: "Taxi", customMinutes: 25 };

function tripWith(days: string[][], commuteKeys: string[] = []): TripDoc {
  return {
    version: 1,
    title: "Trip to Goa",
    destination: { placeId: "place-goa", label: "Goa" },
    startDate: "2027-01-05",
    days: days.map((ids, index) => ({ id: `day-${index + 1}`, stops: ids.map(place) })),
    commutes: Object.fromEntries(commuteKeys.map((key) => [key, { ...taxi }])),
    checklist: [],
    notes: "",
  };
}

function place(id: string): Stop {
  return { id, placeId: `place-${id}`, label: `Stop ${id}` };
}

/** Day 1: a, b. Day 2: c. Day 3: empty. Day 4: d, e. Every pair of neighbours has a commute. */
function fullTrip() {
  return tripWith([["a", "b"], ["c"], [], ["d", "e"]], ["a:b", "b:c", "c:d", "d:e"]);
}

function stopIds(trip: TripDoc) {
  return trip.days.map((day) => day.stops.map((stop) => stop.id));
}

function idCounter() {
  let count = 0;
  return () => `new-${++count}`;
}

function changedTrip(result: TripLengthResult): TripDoc {
  if (!result.ok) throw new Error("Expected the trip length to change");
  return result.trip;
}

describe("changeTripLength", () => {
  test("adds empty days at the end and keeps existing days and commutes", () => {
    const before = fullTrip();
    const trip = changedTrip(changeTripLength(before, 6, idCounter()));

    expect(trip.days).toEqual([...before.days, { id: "new-1", stops: [] }, { id: "new-2", stops: [] }]);
    expect(trip.commutes).toEqual(before.commutes);
    expect(tripDocSchema.safeParse(trip).success).toBe(true);
  });

  test("returns the same trip for the same length", () => {
    const trip = fullTrip();

    expect(changedTrip(changeTripLength(trip, 4, idCounter()))).toBe(trip);
  });

  test("removes empty days without asking", () => {
    const trip = changedTrip(changeTripLength(tripWith([["a"], ["b"], [], []], ["a:b"]), 2, idCounter()));

    expect(stopIds(trip)).toEqual([["a"], ["b"]]);
    expect(trip.commutes).toEqual({ "a:b": taxi });
  });

  test("returns the stops of removed days in trip order instead of deleting them", () => {
    const result = changeTripLength(fullTrip(), 1, idCounter());

    expect(result).toEqual({ ok: false, stopsToMove: [place("c"), place("d"), place("e")] });
  });

  test.each([
    ["after the new last day's own stops", 2, [["a", "b"], ["c", "d", "e"]]],
    ["to an empty new last day", 3, [["a", "b"], ["c"], ["d", "e"]]],
    ["from several days to a single day", 1, [["a", "b", "c", "d", "e"]]],
  ])("with moveStops, moves stops %s and keeps every commute", (_name, dayCount, expected) => {
    const before = fullTrip();
    const trip = changedTrip(changeTripLength(before, dayCount, idCounter(), { moveStops: true }));

    expect(stopIds(trip)).toEqual(expected);
    expect(trip.commutes).toEqual(before.commutes);
    expect(tripDocSchema.safeParse(trip).success).toBe(true);
  });

  test.each([0, 31, 1.5])("throws on %s days", (dayCount) => {
    expect(() => changeTripLength(fullTrip(), dayCount, idCounter(), { moveStops: true })).toThrow(ZodError);
  });

  test.each([1, 30])("allows %s days", (dayCount) => {
    const trip = changedTrip(changeTripLength(fullTrip(), dayCount, idCounter(), { moveStops: true }));

    expect(trip.days).toHaveLength(dayCount);
    expect(tripDocSchema.safeParse(trip).success).toBe(true);
  });

  test.each([
    ["growing", 6, false],
    ["shrinking without moving", 2, false],
    ["shrinking and moving", 2, true],
  ])("does not change the input trip when %s", (_name, dayCount, moveStops) => {
    const trip = fullTrip();
    changeTripLength(trip, dayCount, idCounter(), { moveStops });

    expect(trip).toEqual(fullTrip());
  });
});
