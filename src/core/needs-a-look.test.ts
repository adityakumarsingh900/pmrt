import { describe, expect, test } from "vitest";
import { routeKey, type RouteResults } from "./legs";
import { needsALook } from "./needs-a-look";
import type { Commute, Stop, TripDoc } from "./trip";

function tripWith(days: Stop[][], commutes: Record<string, Commute> = {}): Pick<TripDoc, "days" | "commutes"> {
  return { days: days.map((stops, index) => ({ id: `day-${index + 1}`, stops })), commutes };
}

function drive(from: Stop, to: Stop) {
  return routeKey({ fromPlaceId: from.placeId!, toPlaceId: to.placeId!, mode: "DRIVE" });
}

const hotel: Stop = { id: "hotel", placeId: "place-hotel", label: "Hotel", isLodging: true };
const fort: Stop = { id: "fort", placeId: "place-fort", label: "Fort" };
const custom: Stop = { id: "custom", label: "Picnic spot" };

/** Stops at one place, so the legs between them have no travel time. */
function fortStops(count: number): Stop[] {
  return Array.from({ length: count }, (_, index) => ({ ...fort, id: `fort-${index + 1}` }));
}

const routes: RouteResults = {
  [drive(fort, hotel)]: { minutes: 25, meters: 8000 },
  [drive(hotel, fort)]: { minutes: 30, meters: 9000 },
};

describe("needsALook", () => {
  test("is empty when nothing is wrong", () => {
    expect(needsALook(tripWith([[fort, hotel], [], [fort]]), routes)).toEqual([]);
  });

  test("lists each night without any stay", () => {
    expect(needsALook(tripWith([[], [], [hotel]]), routes)).toEqual([
      { kind: "noHotel", dayId: "day-1", dayIndex: 0 },
      { kind: "noHotel", dayId: "day-2", dayIndex: 1 },
    ]);
  });

  test("lists an unresolved night and the empty day that inherits it", () => {
    expect(needsALook(tripWith([[hotel], [fort], [], []]), routes)).toEqual([
      { kind: "noHotel", dayId: "day-2", dayIndex: 1 },
      { kind: "noHotel", dayId: "day-3", dayIndex: 2 },
    ]);
  });

  test("lists a day packed by its stops", () => {
    expect(needsALook(tripWith([[hotel], fortStops(7)]), routes)).toEqual([
      { kind: "packed", dayId: "day-2", dayIndex: 1 },
    ]);
  });

  test("lists the later day when the day commute makes it packed", () => {
    const slow = { [drive(hotel, fort)]: { minutes: 301, meters: 200000 } };
    expect(needsALook(tripWith([[hotel], [fort]]), slow)).toEqual([{ kind: "packed", dayId: "day-2", dayIndex: 1 }]);
  });

  test("lists a leg without a route on its day", () => {
    expect(needsALook(tripWith([[fort, hotel]]), { [drive(fort, hotel)]: null })).toEqual([
      { kind: "missingTime", dayId: "day-1", dayIndex: 0, leg: expect.objectContaining({ key: "fort:hotel" }) },
    ]);
  });

  test("lists a missing day commute on the later day", () => {
    expect(needsALook(tripWith([[hotel], [], [custom]]), routes)).toEqual([
      {
        kind: "missingTime",
        dayId: "day-3",
        dayIndex: 2,
        leg: expect.objectContaining({ key: "hotel:custom", isDayCommute: true }),
      },
    ]);
  });

  test("lists a custom label without a duration, until it has one", () => {
    const ferry: Commute = { mode: "TRANSIT", customLabel: "Overnight ferry" };
    const days = [[fort, hotel]];

    expect(needsALook(tripWith(days, { "fort:hotel": ferry }), routes)).toEqual([
      {
        kind: "missingTime",
        dayId: "day-1",
        dayIndex: 0,
        leg: expect.objectContaining({ key: "fort:hotel", customLabel: "Overnight ferry" }),
      },
    ]);
    expect(needsALook(tripWith(days, { "fort:hotel": { ...ferry, customMinutes: 90 } }), routes)).toEqual([]);
  });

  test("leaves out a loading leg and the pace of its day", () => {
    const days = [[hotel], fortStops(7)];

    expect(needsALook(tripWith(days), {})).toEqual([]);
  });

  test("lists nights, then packed days, then missing times, each in trip order", () => {
    const days = [[custom, ...fortStops(6)], [hotel, { ...custom, id: "custom-2" }], []];

    expect(needsALook(tripWith(days), routes).map(({ kind, dayIndex }) => [kind, dayIndex])).toEqual([
      ["noHotel", 0],
      ["noHotel", 1],
      ["packed", 0],
      ["missingTime", 0],
      ["missingTime", 1],
    ]);
  });
});
