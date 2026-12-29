import { beforeEach, describe, expect, test } from "vitest";
import { createTrip } from "@/core/create-trip";
import type { TripDoc } from "@/core/trip";
import { BACKUP_KEY, createTripStorage, TRIP_KEY } from "./trip-storage";

function buildTrip(label = "Goa"): TripDoc {
  let nextId = 0;
  const trip = createTrip(
    { destination: { placeId: "goa", label }, startDate: "2027-01-10", dayCount: 2 },
    () => `id-${++nextId}`,
  );
  return {
    ...trip,
    days: [
      {
        ...trip.days[0],
        stops: [
          { id: "beach", placeId: "place-beach", label: "Beach", note: "Bring a towel" },
          { id: "hotel", placeId: "place-hotel", label: "Hotel", isLodging: true },
        ],
      },
      trip.days[1],
    ],
    commutes: { "beach:hotel": { mode: "WALK" } },
  };
}

function withDuplicateStop(trip: TripDoc): TripDoc {
  const [first, second] = trip.days;
  return { ...trip, days: [first, { ...second, stops: [first.stops[0]] }] };
}

let saved: Map<string, string>;
const keyValueStorage = {
  getItem: (key: string) => saved.get(key) ?? null,
  setItem: (key: string, value: string) => void saved.set(key, value),
  removeItem: (key: string) => void saved.delete(key),
};
const fullStorage = {
  ...keyValueStorage,
  setItem: () => {
    throw new Error("Storage is full");
  },
};
const tripStorage = createTripStorage(() => keyValueStorage);

beforeEach(() => {
  saved = new Map();
});

describe("saving and loading", () => {
  test("loads a saved trip back unchanged", () => {
    const trip = buildTrip();
    expect(tripStorage.save(trip)).toBe(true);
    expect(tripStorage.load()).toEqual({ kind: "loaded", trip });
  });

  test("loads a trip without a start date back unchanged", () => {
    const trip = buildTrip();
    delete trip.startDate;
    expect(tripStorage.save(trip)).toBe(true);

    const result = tripStorage.load();
    expect(result).toEqual({ kind: "loaded", trip });
    expect(result).not.toHaveProperty("trip.startDate");
  });

  test("is empty when nothing is saved", () => {
    expect(tripStorage.load()).toEqual({ kind: "empty" });
  });
});

describe("invalid saved data", () => {
  test.each([
    ["broken JSON", '{"version":1'],
    ["null", "null"],
    ["a wrong version", JSON.stringify({ ...buildTrip(), version: 2 })],
    ["an unknown field", JSON.stringify({ ...buildTrip(), budget: 100 })],
    ["a duplicate stop id", JSON.stringify(withDuplicateStop(buildTrip()))],
  ])("moves %s to the backup", (_name, text) => {
    saved.set(TRIP_KEY, text);
    expect(tripStorage.load()).toEqual({ kind: "invalid" });
    expect(saved.get(BACKUP_KEY)).toBe(text);
    expect(saved.has(TRIP_KEY)).toBe(false);
  });

  test("is reported once, and a new trip can be saved after it", () => {
    saved.set(TRIP_KEY, "broken");
    tripStorage.load();
    expect(tripStorage.load()).toEqual({ kind: "empty" });

    const trip = buildTrip();
    expect(tripStorage.save(trip)).toBe(true);
    expect(tripStorage.load()).toEqual({ kind: "loaded", trip });
    expect(saved.get(BACKUP_KEY)).toBe("broken");
  });

  test("replaces an older backup", () => {
    saved.set(BACKUP_KEY, "older");
    saved.set(TRIP_KEY, "newer");
    tripStorage.load();
    expect(saved.get(BACKUP_KEY)).toBe("newer");
  });

  test("stays in place when the backup cannot be written", () => {
    saved.set(TRIP_KEY, "broken");
    expect(createTripStorage(() => fullStorage).load()).toEqual({ kind: "invalid" });
    expect(saved.get(TRIP_KEY)).toBe("broken");
  });
});

describe("saves that fail", () => {
  test("keeps the last saved trip when the new one is invalid", () => {
    const trip = buildTrip();
    tripStorage.save(trip);
    expect(tripStorage.save(withDuplicateStop(buildTrip("Hampi")))).toBe(false);
    expect(tripStorage.load()).toEqual({ kind: "loaded", trip });
  });

  test("returns false when the browser refuses to store the trip", () => {
    expect(createTripStorage(() => fullStorage).save(buildTrip())).toBe(false);
  });

  test("does not throw when storage is blocked", () => {
    const blocked = createTripStorage(() => {
      throw new Error("Storage is blocked");
    });
    expect(blocked.load()).toEqual({ kind: "empty" });
    expect(blocked.save(buildTrip())).toBe(false);
  });
});
