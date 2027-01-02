import { describe, expect, test } from "vitest";
import { routeKey, type RouteResults } from "./legs";
import type { Stop, TripDoc } from "./trip";
import { tripStats } from "./trip-stats";

function tripWith(days: Stop[][]): Pick<TripDoc, "days" | "commutes"> {
  return { days: days.map((stops, index) => ({ id: `day-${index + 1}`, stops })), commutes: {} };
}

function drive(from: string, to: string) {
  return routeKey({ fromPlaceId: from, toPlaceId: to, mode: "DRIVE" });
}

const hotel: Stop = { id: "hotel", placeId: "place-hotel", label: "Hotel", isLodging: true };
const hotelAgain: Stop = { ...hotel, id: "hotel-again" };
const fort: Stop = { id: "fort", placeId: "place-fort", label: "Fort" };
const custom: Stop = { id: "custom", label: "Picnic spot" };

const routes: RouteResults = {
  [drive("place-fort", "place-hotel")]: { minutes: 25, meters: 8000 },
  [drive("place-hotel", "place-fort")]: { minutes: 30, meters: 9000 },
};
const noTravel = { minutes: 0, loading: false, missing: 0 };

describe("tripStats", () => {
  test("counts days, nights, stays and stops, and the day commute once", () => {
    expect(tripStats(tripWith([[hotel], [fort], []]), routes)).toEqual({
      days: 3,
      nights: 2,
      stays: 1,
      stops: 2,
      travel: { minutes: 30, loading: false, missing: 0 },
    });
  });

  test("a hotel added twice is two stops and one stay", () => {
    expect(tripStats(tripWith([[hotel], [fort, hotelAgain], []]), routes)).toEqual({
      days: 3,
      nights: 2,
      stays: 1,
      stops: 3,
      travel: { minutes: 55, loading: false, missing: 0 },
    });
  });

  test("counts a leg without a time as missing and keeps the known minutes", () => {
    expect(tripStats(tripWith([[fort, hotel], [custom]]), routes).travel).toEqual({
      minutes: 25,
      loading: false,
      missing: 1,
    });
  });

  test("a leg that has not loaded is loading, not missing", () => {
    expect(tripStats(tripWith([[fort, hotel]]), {}).travel).toEqual({ minutes: 0, loading: true, missing: 0 });
  });

  test("a one-day trip has no nights and no stays", () => {
    expect(tripStats(tripWith([[hotel]]), routes)).toEqual({ days: 1, nights: 0, stays: 0, stops: 1, travel: noTravel });
  });

  test("a trip without stops has only days and nights", () => {
    expect(tripStats(tripWith([[], []]), routes)).toEqual({ days: 2, nights: 1, stays: 0, stops: 0, travel: noTravel });
  });

  test("does not change the trip", () => {
    const trip = tripWith([[hotel], [fort, hotelAgain], []]);
    const before = JSON.parse(JSON.stringify(trip));
    tripStats(trip, routes);
    expect(trip).toEqual(before);
  });
});
