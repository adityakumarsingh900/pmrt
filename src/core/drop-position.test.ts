import { describe, expect, test } from "vitest";
import { dropPosition } from "./drop-position";
import { moveStop } from "./edit-stops";
import type { TripDoc } from "./trip";

/** Day 1: a, b, c. Day 2: empty. Day 3: d, e. Day 4: f. */
const trip: TripDoc = {
  version: 1,
  title: "Trip to Goa",
  destination: { placeId: "place-goa", label: "Goa" },
  days: [["a", "b", "c"], [], ["d", "e"], ["f"]].map((ids, index) => ({
    id: `day-${index + 1}`,
    stops: ids.map((id) => ({ id, label: `Stop ${id}` })),
  })),
  commutes: {},
  checklist: [],
  notes: "",
};

const stopIds = ({ days }: TripDoc) => days.map((day) => day.stops.map((stop) => stop.id));

describe("dropPosition", () => {
  test.each([
    ["right, past one card", "a", "day-1", 2, 1],
    ["right, to the last gap", "a", "day-1", 3, 2],
    ["left, past one card", "c", "day-1", 1, 1],
    ["left, to the first gap", "c", "day-1", 0, 0],
    ["to the start of another day", "b", "day-3", 0, 0],
    ["to the middle of another day", "b", "day-3", 1, 1],
    ["to the end of another day", "b", "day-3", 2, 2],
    ["to an earlier day", "e", "day-1", 3, 3],
    ["to an empty day", "b", "day-2", 0, 0],
  ])("moves a card %s", (_name, stopId, dayId, gap, index) => {
    expect(dropPosition(trip, stopId, { dayId, index: gap })).toEqual({ dayId, index });
  });

  test.each([
    ["the gap before the card", "b", "day-1", 1],
    ["the gap after the card", "b", "day-1", 2],
    ["the gap before a day's only card", "f", "day-4", 0],
    ["the gap after a day's only card", "f", "day-4", 1],
    ["an unknown stop", "gone", "day-1", 0],
    ["an unknown day", "a", "gone", 0],
    ["a negative index", "a", "day-3", -1],
    ["an index past the last gap", "a", "day-3", 3],
    ["an index past the last gap of the card's own day", "a", "day-1", 4],
    ["an index that is not whole", "a", "day-3", 0.5],
  ])("gives undefined for %s", (_name, stopId, dayId, index) => {
    expect(dropPosition(trip, stopId, { dayId, index })).toBeUndefined();
  });

  const everyDrop = trip.days.flatMap((day) =>
    Array.from({ length: day.stops.length + 1 }, (_, index) => ({ dayId: day.id, index })).flatMap((gap) =>
      stopIds(trip).flat().map((stopId) => ({ stopId, ...gap })),
    ),
  );

  test.each(everyDrop)("moveStop puts $stopId in gap $index of $dayId", ({ stopId, dayId, index }) => {
    const expected = trip.days.map((day) => {
      const ids = day.stops.map((stop) => (stop.id === stopId ? "original" : stop.id));
      return (day.id === dayId ? ids.toSpliced(index, 0, stopId) : ids).filter((id) => id !== "original");
    });

    const position = dropPosition(trip, stopId, { dayId, index });
    expect(stopIds(position ? moveStop(trip, stopId, position) : trip)).toEqual(expected);
  });
});
