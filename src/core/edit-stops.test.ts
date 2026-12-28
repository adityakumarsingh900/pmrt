import { describe, expect, test } from "vitest";
import { ZodError } from "zod";
import {
  addStop,
  confirmStay,
  deleteStop,
  moveStop,
  moveStopDown,
  moveStopUp,
  updateStop,
  type StopDetails,
} from "./edit-stops";
import { tripDocSchema, type Commute, type Stop, type TripDoc } from "./trip";

const taxi: Commute = { mode: "DRIVE", customLabel: "Taxi", customMinutes: 25 };

function tripWith(days: Stop[][], commuteKeys: string[] = []): TripDoc {
  return {
    version: 1,
    title: "Trip to Goa",
    destination: { placeId: "place-goa", label: "Goa" },
    startDate: "2027-01-05",
    days: days.map((stops, index) => ({ id: `day-${index + 1}`, stops })),
    commutes: Object.fromEntries(commuteKeys.map((key) => [key, { ...taxi }])),
    checklist: [],
    notes: "",
  };
}

function place(id: string, extra: Partial<Stop> = {}): Stop {
  return { id, placeId: `place-${id}`, label: `Stop ${id}`, ...extra };
}

/** Day 1: a, b, c. Day 2: empty. Day 3: d, e. Every pair of neighbours has a commute. */
function fullTrip() {
  return tripWith(
    [[place("a"), place("b", { note: "Go early", stayConfirmed: true }), place("c")], [], [place("d"), place("e")]],
    ["a:b", "b:c", "c:d", "d:e"],
  );
}

function stopIds(trip: TripDoc) {
  return trip.days.map((day) => day.stops.map((stop) => stop.id));
}

function commuteKeys(trip: TripDoc) {
  return Object.keys(trip.commutes);
}

const createId = () => "new";

describe("addStop", () => {
  test.each([
    ["at the start of a day", "day-1", 0, [["new", "a", "b", "c"], [], ["d", "e"]]],
    ["in the middle of a day", "day-1", 1, [["a", "new", "b", "c"], [], ["d", "e"]]],
    ["at the end of a day", "day-1", 3, [["a", "b", "c", "new"], [], ["d", "e"]]],
    ["into an empty day", "day-2", 0, [["a", "b", "c"], ["new"], ["d", "e"]]],
  ])("adds a stop %s", (_name, dayId, index, expected) => {
    const trip = addStop(fullTrip(), { dayId, index }, { label: "Market" }, createId);

    expect(stopIds(trip)).toEqual(expected);
    expect(tripDocSchema.safeParse(trip).success).toBe(true);
  });

  test("keeps the details, trims the label and takes the id from createId", () => {
    const details = { placeId: "place-hotel", label: "  Beach Hotel ", note: "Sea view", isLodging: true };
    const trip = addStop(fullTrip(), { dayId: "day-2", index: 0 }, details, createId);

    expect(trip.days[1].stops).toEqual([{ ...details, id: "new", label: "Beach Hotel" }]);
  });

  test("removes only the commute between the two neighbours it splits", () => {
    const trip = addStop(fullTrip(), { dayId: "day-1", index: 1 }, { label: "Market" }, createId);

    expect(trip.commutes).toEqual({ "b:c": taxi, "c:d": taxi, "d:e": taxi });
  });

  test("on an empty day, removes the commute that crossed it", () => {
    const trip = addStop(fullTrip(), { dayId: "day-2", index: 0 }, { label: "Market" }, createId);

    expect(commuteKeys(trip)).toEqual(["a:b", "b:c", "d:e"]);
  });

  test("throws on a blank label", () => {
    expect(() => addStop(fullTrip(), { dayId: "day-1", index: 0 }, { label: "  " }, createId)).toThrow(ZodError);
  });

  test("throws on an unknown day", () => {
    expect(() => addStop(fullTrip(), { dayId: "gone", index: 0 }, { label: "Market" }, createId)).toThrow(
      "Unknown day: gone",
    );
  });

  test.each([-1, 1.5, 4])("throws on position %s in a day with 3 stops", (index) => {
    expect(() => addStop(fullTrip(), { dayId: "day-1", index }, { label: "Market" }, createId)).toThrow(RangeError);
  });
});

describe("updateStop", () => {
  test("with the same place, replaces the details and keeps stayConfirmed and commutes", () => {
    const trip = updateStop(fullTrip(), "b", { placeId: "place-b", label: "Fort", note: "Bring water" });

    expect(trip.days[0].stops).toEqual([
      place("a"),
      place("b", { label: "Fort", note: "Bring water", stayConfirmed: true }),
      place("c"),
    ]);
    expect(trip.commutes).toEqual(fullTrip().commutes);
  });

  test("removes a note that is left out", () => {
    const trip = updateStop(fullTrip(), "b", { placeId: "place-b", label: "Fort" });

    expect(trip.days[0].stops[1].note).toBeUndefined();
  });

  test.each<[string, Stop, StopDetails]>([
    ["unchanged details", place("b", { note: "Go early" }), { placeId: "place-b", label: "Stop b", note: "Go early" }],
    ["a confirmed stay", place("b", { stayConfirmed: true }), { placeId: "place-b", label: "Stop b" }],
    ["an optional field passed as undefined", place("b"), { placeId: "place-b", label: "Stop b", note: undefined }],
    ["a label that only differs in outer spaces", place("b"), { placeId: "place-b", label: " Stop b " }],
  ])("returns the same trip for %s", (_name, stop, details) => {
    const trip = tripWith([[place("a"), stop]], ["a:b"]);

    expect(updateStop(trip, "b", details)).toBe(trip);
  });

  test.each([
    ["changed", "Go late"],
    ["removed", undefined],
  ])("returns a new trip for a %s note", (_name, note) => {
    const trip = fullTrip();
    const updated = updateStop(trip, "b", { placeId: "place-b", label: "Stop b", note });

    expect(updated).not.toBe(trip);
    expect(updated.days[0].stops[1].note).toBe(note);
  });

  test("renaming a custom card keeps stayConfirmed and commutes", () => {
    const custom: Stop = { id: "b", label: "Picnic", stayConfirmed: true };
    const trip = updateStop(tripWith([[place("a"), custom, place("c")]], ["a:b", "b:c"]), "b", { label: "Lunch" });

    expect(trip.days[0].stops[1]).toEqual({ ...custom, label: "Lunch" });
    expect(commuteKeys(trip)).toEqual(["a:b", "b:c"]);
  });

  test.each([
    ["another place", { placeId: "place-hotel", label: "Beach Hotel", isLodging: true }],
    ["a custom card", { label: "Picnic" }],
  ])("changing to %s clears stayConfirmed and the commutes on both sides", (_name, details) => {
    const trip = updateStop(fullTrip(), "b", details);

    expect(trip.days[0].stops[1]).toEqual({ ...details, id: "b" });
    expect(commuteKeys(trip)).toEqual(["c:d", "d:e"]);
    expect(tripDocSchema.safeParse(trip).success).toBe(true);
  });

  test("changing a custom card to a place clears stayConfirmed and its commutes", () => {
    const custom: Stop = { id: "b", label: "Picnic", stayConfirmed: true };
    const details = { placeId: "place-park", label: "Park" };
    const trip = updateStop(tripWith([[place("a"), custom]], ["a:b"]), "b", details);

    expect(trip.days[0].stops[1]).toEqual({ ...details, id: "b" });
    expect(trip.commutes).toEqual({});
  });

  test("does not keep the old place's isLodging", () => {
    const trip = updateStop(tripWith([[place("a", { isLodging: true })]]), "a", { placeId: "place-fort", label: "Fort" });

    expect(trip.days[0].stops[0].isLodging).toBeUndefined();
  });

  test("throws on a blank label", () => {
    expect(() => updateStop(fullTrip(), "b", { placeId: "place-b", label: " " })).toThrow(ZodError);
  });

  test("throws on an unknown stop", () => {
    expect(() => updateStop(fullTrip(), "gone", { label: "Fort" })).toThrow("Unknown stop: gone");
  });
});

describe("deleteStop", () => {
  test.each([
    ["the first stop of the trip", "a", [["b", "c"], [], ["d", "e"]], ["b:c", "c:d", "d:e"]],
    ["a middle stop", "b", [["a", "c"], [], ["d", "e"]], ["c:d", "d:e"]],
    ["the last stop of a day", "c", [["a", "b"], [], ["d", "e"]], ["a:b", "d:e"]],
    ["the first stop of a later day", "d", [["a", "b", "c"], [], ["e"]], ["a:b", "b:c"]],
    ["the last stop of the trip", "e", [["a", "b", "c"], [], ["d"]], ["a:b", "b:c", "c:d"]],
  ])("deletes %s with the commutes on both sides", (_name, stopId, expectedStops, expectedCommutes) => {
    const trip = deleteStop(fullTrip(), stopId);

    expect(stopIds(trip)).toEqual(expectedStops);
    expect(commuteKeys(trip)).toEqual(expectedCommutes);
    expect(tripDocSchema.safeParse(trip).success).toBe(true);
  });

  test("keeps the day when its only stop is deleted", () => {
    const trip = deleteStop(tripWith([[place("a")], [place("b")], [place("c")]], ["a:b", "b:c"]), "b");

    expect(trip.days.map((day) => day.id)).toEqual(["day-1", "day-2", "day-3"]);
    expect(stopIds(trip)).toEqual([["a"], [], ["c"]]);
    expect(trip.commutes).toEqual({});
  });

  test("throws on an unknown stop", () => {
    expect(() => deleteStop(fullTrip(), "gone")).toThrow("Unknown stop: gone");
  });
});

describe("moveStop", () => {
  test.each([
    ["forwards within a day", "a", "day-1", 1, [["b", "a", "c"], [], ["d", "e"]], ["c:d", "d:e"]],
    ["to the end of its day", "a", "day-1", 2, [["b", "c", "a"], [], ["d", "e"]], ["b:c", "d:e"]],
    ["backwards within a day", "c", "day-1", 1, [["a", "c", "b"], [], ["d", "e"]], ["d:e"]],
    ["to the start of its day", "c", "day-1", 0, [["c", "a", "b"], [], ["d", "e"]], ["a:b", "d:e"]],
    ["to the start of another day", "a", "day-3", 0, [["b", "c"], [], ["a", "d", "e"]], ["b:c", "d:e"]],
    ["to the middle of another day", "a", "day-3", 1, [["b", "c"], [], ["d", "a", "e"]], ["b:c", "c:d"]],
    ["to the end of another day", "a", "day-3", 2, [["b", "c"], [], ["d", "e", "a"]], ["b:c", "c:d", "d:e"]],
    ["to an empty day", "b", "day-2", 0, [["a", "c"], ["b"], ["d", "e"]], ["d:e"]],
  ])("moves a stop %s and removes only broken commutes", (_name, stopId, dayId, index, expectedStops, expectedCommutes) => {
    const trip = moveStop(fullTrip(), stopId, { dayId, index });

    expect(stopIds(trip)).toEqual(expectedStops);
    expect(commuteKeys(trip)).toEqual(expectedCommutes);
    expect(tripDocSchema.safeParse(trip).success).toBe(true);
  });

  test("keeps the stop's details", () => {
    const trip = moveStop(fullTrip(), "b", { dayId: "day-2", index: 0 });

    expect(trip.days[1].stops).toEqual([place("b", { note: "Go early", stayConfirmed: true })]);
  });

  test("keeps the old day when its only stop moves away", () => {
    const trip = moveStop(tripWith([[place("a")], [place("b")]]), "a", { dayId: "day-2", index: 1 });

    expect(trip.days.map((day) => day.id)).toEqual(["day-1", "day-2"]);
    expect(stopIds(trip)).toEqual([[], ["b", "a"]]);
  });

  test("keeps a commute when its stop changes day but the trip order stays the same", () => {
    const trip = tripWith([[place("a"), place("b")], [place("c")]], ["a:b", "b:c"]);
    const moved = moveStop(trip, "b", { dayId: "day-2", index: 0 });

    expect(stopIds(moved)).toEqual([["a"], ["b", "c"]]);
    expect(moved.commutes).toEqual({ "a:b": taxi, "b:c": taxi });
  });

  test("moving a stop away and back does not restore its commutes", () => {
    const away = moveStop(fullTrip(), "b", { dayId: "day-3", index: 2 });
    const back = moveStop(away, "b", { dayId: "day-1", index: 1 });

    expect(stopIds(back)).toEqual(stopIds(fullTrip()));
    expect(commuteKeys(back)).toEqual(["c:d", "d:e"]);
  });

  test("leaves the removed commute in the input trip, so undo can restore it", () => {
    const trip = fullTrip();
    const moved = moveStop(trip, "b", { dayId: "day-3", index: 2 });

    expect(moved.commutes).not.toHaveProperty("a:b");
    expect(trip.commutes["a:b"]).toEqual(taxi);
  });

  test("returns the same trip when the position does not change", () => {
    const trip = fullTrip();

    expect(moveStop(trip, "b", { dayId: "day-1", index: 1 })).toBe(trip);
  });

  test("throws on an unknown stop", () => {
    expect(() => moveStop(fullTrip(), "gone", { dayId: "day-1", index: 0 })).toThrow("Unknown stop: gone");
  });

  test("throws on an unknown day", () => {
    expect(() => moveStop(fullTrip(), "a", { dayId: "gone", index: 0 })).toThrow("Unknown day: gone");
  });

  // The index counts after removal, so 3 is already too high in the stop's own day of 3.
  test.each([
    ["day-1", -1],
    ["day-1", 1.5],
    ["day-1", 3],
    ["day-3", 3],
  ])("throws on a move to %s position %s", (dayId, index) => {
    expect(() => moveStop(fullTrip(), "a", { dayId, index })).toThrow(RangeError);
  });
});

/** Day 1: a, b. Day 2: c, d. */
function twoFullDays() {
  return tripWith([
    [place("a"), place("b")],
    [place("c"), place("d")],
  ]);
}

describe("moveStopUp", () => {
  test.each([
    ["swaps with the stop before it", fullTrip(), "b", [["b", "a", "c"], [], ["d", "e"]]],
    ["moves a day's first stop to the end of the previous day", twoFullDays(), "c", [["a", "b", "c"], ["d"]]],
    ["moves a day's first stop into an empty previous day", fullTrip(), "d", [["a", "b", "c"], ["d"], ["e"]]],
  ])("%s", (_name, trip, stopId, expected) => {
    expect(stopIds(moveStopUp(trip, stopId))).toEqual(expected);
  });

  test("returns the same trip for the first stop of the first day", () => {
    const trip = fullTrip();

    expect(moveStopUp(trip, "a")).toBe(trip);
  });

  test("throws on an unknown stop", () => {
    expect(() => moveStopUp(fullTrip(), "gone")).toThrow("Unknown stop: gone");
  });
});

describe("moveStopDown", () => {
  test.each([
    ["swaps with the stop after it", fullTrip(), "b", [["a", "c", "b"], [], ["d", "e"]]],
    ["moves a day's last stop to the start of the next day", twoFullDays(), "b", [["a"], ["b", "c", "d"]]],
    ["moves a day's last stop into an empty next day", fullTrip(), "c", [["a", "b"], ["c"], ["d", "e"]]],
  ])("%s", (_name, trip, stopId, expected) => {
    expect(stopIds(moveStopDown(trip, stopId))).toEqual(expected);
  });

  test("returns the same trip for the last stop of the last day", () => {
    const trip = fullTrip();

    expect(moveStopDown(trip, "e")).toBe(trip);
  });

  test("throws on an unknown stop", () => {
    expect(() => moveStopDown(fullTrip(), "gone")).toThrow("Unknown stop: gone");
  });
});

describe("confirmStay", () => {
  test("sets stayConfirmed on that stop only, and keeps its details and all commutes", () => {
    const cafe = place("b", { note: "Go early", isLodging: false });
    const trip = tripWith([[place("a"), cafe], [place("c")]], ["a:b", "b:c"]);

    expect(confirmStay(trip, "b")).toEqual({
      ...trip,
      days: [{ id: "day-1", stops: [place("a"), { ...cafe, stayConfirmed: true }] }, trip.days[1]],
    });
  });

  test("returns the same trip when the stop is already confirmed", () => {
    const trip = fullTrip();

    expect(confirmStay(trip, "b")).toBe(trip);
  });

  test("throws on an unknown stop", () => {
    expect(() => confirmStay(fullTrip(), "gone")).toThrow("Unknown stop: gone");
  });
});

test.each<[string, (trip: TripDoc) => TripDoc]>([
  ["addStop", (trip) => addStop(trip, { dayId: "day-1", index: 1 }, { label: "Market" }, createId)],
  ["updateStop", (trip) => updateStop(trip, "b", { label: "Picnic" })],
  ["deleteStop", (trip) => deleteStop(trip, "b")],
  ["moveStop", (trip) => moveStop(trip, "b", { dayId: "day-3", index: 2 })],
  ["moveStopUp", (trip) => moveStopUp(trip, "b")],
  ["moveStopDown", (trip) => moveStopDown(trip, "b")],
  ["confirmStay", (trip) => confirmStay(trip, "c")],
])("%s leaves the input trip unchanged", (_name, edit) => {
  const trip = fullTrip();

  expect(edit(trip)).not.toEqual(trip);
  expect(trip).toEqual(fullTrip());
});
