import { beforeEach, describe, expect, test } from "vitest";
import { ZodError } from "zod";
import type { NewTrip, TripDoc } from "@/core/trip";
import { createTripStorage, TRIP_KEY } from "./trip-storage";
import { createTripStore, MAX_UNDO_STEPS, type TripState } from "./trip-store";

const newTrip: NewTrip = { destination: { placeId: "goa", label: "Goa" }, startDate: "2027-01-10", dayCount: 2 };

/** Day 1: beach, hotel. Day 2: fort, which is not lodging. Day 3: market. */
const savedTrip: TripDoc = {
  version: 1,
  title: "Trip to Goa",
  destination: { placeId: "goa", label: "Goa" },
  startDate: "2027-01-10",
  days: [
    {
      id: "day-1",
      stops: [
        { id: "beach", placeId: "place-beach", label: "Beach" },
        { id: "hotel", placeId: "place-hotel", label: "Hotel", isLodging: true },
      ],
    },
    { id: "day-2", stops: [{ id: "fort", placeId: "place-fort", label: "Fort" }] },
    { id: "day-3", stops: [{ id: "market", placeId: "place-market", label: "Market" }] },
  ],
  commutes: { "beach:hotel": { mode: "WALK" } },
  checklist: [],
  notes: "",
};

let saved: Map<string, string>;
let storageIsFull: boolean;
const storage = createTripStorage(() => ({
  getItem: (key) => saved.get(key) ?? null,
  setItem: (key, value) => {
    if (storageIsFull) throw new Error("Storage is full");
    saved.set(key, value);
  },
  removeItem: (key) => void saved.delete(key),
}));

function newStore() {
  let nextId = 0;
  return createTripStore({ storage, createId: () => `new-${++nextId}` });
}

function openSavedTrip() {
  storage.save(savedTrip);
  const store = newStore();
  store.getState().load();
  return store;
}

beforeEach(() => {
  saved = new Map();
  storageIsFull = false;
});

describe("load", () => {
  test("loads the trip another store saved, without its undo history", () => {
    const first = newStore();
    first.getState().createTrip(newTrip);
    first.getState().renameTrip("Beach week");

    const second = newStore();
    second.getState().load();
    expect(second.getState()).toMatchObject({ past: [], loadStatus: "ready", saveStatus: "saved" });
    expect(second.getState().trip).toEqual(first.getState().trip);
    expect(second.getState().trip?.title).toBe("Beach week");
  });

  test("is ready without a trip when nothing is saved", () => {
    const store = newStore();
    expect(store.getState().loadStatus).toBe("pending");
    store.getState().load();
    expect(store.getState()).toMatchObject({ trip: null, loadStatus: "ready", saveStatus: "idle" });
  });

  test("reports invalid data, and a new trip can then be created", () => {
    saved.set(TRIP_KEY, "broken");
    const store = newStore();
    store.getState().load();
    expect(store.getState()).toMatchObject({ trip: null, loadStatus: "invalid" });

    store.getState().createTrip(newTrip);
    expect(store.getState()).toMatchObject({ loadStatus: "ready", saveStatus: "saved" });
    expect(storage.load()).toEqual({ kind: "loaded", trip: store.getState().trip });
  });

  test("has no effect the second time", () => {
    const store = openSavedTrip();
    store.getState().renameTrip("Beach week");
    storage.save({ ...savedTrip, title: "From another tab" });

    const before = store.getState();
    store.getState().load();
    expect(store.getState()).toBe(before);
  });
});

describe("edits and undo", () => {
  const edits: [string, (state: TripState) => void, (trip: TripDoc) => unknown, unknown][] = [
    ["renameTrip", (state) => state.renameTrip("Beach week"), (trip) => trip.title, "Beach week"],
    [
      "addStop",
      (state) => state.addStop({ dayId: "day-2", index: 0 }, { label: "Cafe" }),
      (trip) => trip.days[1].stops.map((stop) => stop.label),
      ["Cafe", "Fort"],
    ],
    [
      "updateStop",
      (state) => state.updateStop("fort", { placeId: "place-fort", label: "Old fort" }),
      (trip) => trip.days[1].stops[0].label,
      "Old fort",
    ],
    ["deleteStop", (state) => state.deleteStop("fort"), (trip) => trip.days[1].stops, []],
    [
      "moveStop",
      (state) => state.moveStop("beach", { dayId: "day-2", index: 1 }),
      (trip) => trip.days[1].stops.map((stop) => stop.id),
      ["fort", "beach"],
    ],
    [
      "moveStopUp",
      (state) => state.moveStopUp("fort"),
      (trip) => trip.days[0].stops.map((stop) => stop.id),
      ["beach", "hotel", "fort"],
    ],
    [
      "moveStopDown",
      (state) => state.moveStopDown("hotel"),
      (trip) => trip.days[1].stops.map((stop) => stop.id),
      ["hotel", "fort"],
    ],
    ["confirmStay", (state) => state.confirmStay("fort"), (trip) => trip.days[1].stops[0].stayConfirmed, true],
    [
      "addPreviousHotel",
      (state) => state.addPreviousHotel("day-2"),
      (trip) => trip.days[1].stops.map((stop) => stop.placeId),
      ["place-fort", "place-hotel"],
    ],
    [
      "setCommute",
      (state) => state.setCommute("hotel", "fort", { mode: "TRANSIT" }),
      (trip) => trip.commutes["hotel:fort"],
      { mode: "TRANSIT" },
    ],
    [
      "changeTripLength",
      (state) => state.changeTripLength(4),
      (trip) => trip.days.map((day) => day.id),
      ["day-1", "day-2", "day-3", "new-1"],
    ],
  ];

  test.each(edits)("%s changes and saves the trip, and one undo restores it", (_name, edit, read, expected) => {
    const store = openSavedTrip();
    edit(store.getState());
    const { trip, past } = store.getState();
    expect(trip && read(trip)).toEqual(expected);
    expect(past).toHaveLength(1);
    expect(storage.load()).toEqual({ kind: "loaded", trip });

    store.getState().undo();
    expect(store.getState()).toMatchObject({ trip: savedTrip, past: [] });
    expect(storage.load()).toEqual({ kind: "loaded", trip: savedTrip });
  });

  test("undo restores a customization removed by a move, and saves it", () => {
    const store = openSavedTrip();
    store.getState().moveStop("beach", { dayId: "day-2", index: 1 });
    expect(store.getState().trip?.commutes).toEqual({});

    store.getState().undo();
    expect(store.getState().trip?.commutes).toEqual({ "beach:hotel": { mode: "WALK" } });
    expect(storage.load()).toEqual({ kind: "loaded", trip: savedTrip });
  });

  test.each<[string, (state: TripState) => void]>([
    ["renaming to the same title", (state) => state.renameTrip("Trip to Goa")],
    ["saving the same details", (state) => state.updateStop("fort", { placeId: "place-fort", label: "Fort" })],
    ["moving to the same position", (state) => state.moveStop("beach", { dayId: "day-1", index: 0 })],
    ["setting the same commute", (state) => state.setCommute("beach", "hotel", { mode: "WALK" })],
    ["keeping the same length", (state) => state.changeTripLength(3)],
    ["undo without history", (state) => state.undo()],
  ])("%s does nothing", (_name, action) => {
    const store = openSavedTrip();
    const before = store.getState();
    saved.clear();
    action(before);
    expect(store.getState()).toBe(before);
    expect(saved.size).toBe(0);
  });

  test("keeps only the last steps", () => {
    const store = openSavedTrip();
    for (let step = 1; step <= MAX_UNDO_STEPS + 1; step++) store.getState().renameTrip(`Title ${step}`);
    expect(store.getState().past).toHaveLength(MAX_UNDO_STEPS);

    for (let step = 0; step <= MAX_UNDO_STEPS; step++) store.getState().undo();
    expect(store.getState().trip?.title).toBe("Title 1");
  });

  test("creating a trip replaces the current one and clears undo", () => {
    const store = openSavedTrip();
    store.getState().renameTrip("Beach week");
    store.getState().createTrip({ ...newTrip, destination: { placeId: "hampi", label: "Hampi" } });
    expect(store.getState().past).toEqual([]);

    store.getState().undo();
    expect(store.getState().trip?.title).toBe("Trip to Hampi");
  });
});

test("shortening asks before moving stops, and one undo restores the trip", () => {
  const store = openSavedTrip();
  const before = store.getState();
  expect(before.changeTripLength(1)).toEqual({
    ok: false,
    stopsToMove: [savedTrip.days[1].stops[0], savedTrip.days[2].stops[0]],
  });
  expect(store.getState()).toBe(before);

  expect(before.changeTripLength(1, { moveStops: true }).ok).toBe(true);
  expect(store.getState().trip?.days.map((day) => day.stops.map((stop) => stop.id))).toEqual([
    ["beach", "hotel", "fort", "market"],
  ]);

  store.getState().undo();
  expect(store.getState()).toMatchObject({ trip: savedTrip, past: [] });
});

describe("edits that are refused", () => {
  test("throw when no trip is open", () => {
    const state = newStore().getState();
    expect(() => state.renameTrip("Beach week")).toThrow("No trip is open");
    expect(() => state.changeTripLength(2)).toThrow("No trip is open");
  });

  test.each<[string, (state: TripState) => void, string | typeof ZodError | typeof RangeError]>([
    ["a blank label", (state) => state.addStop({ dayId: "day-1", index: 0 }, { label: " " }), ZodError],
    ["an invalid position", (state) => state.moveStop("beach", { dayId: "day-2", index: 9 }), RangeError],
    ["an unknown stop", (state) => state.deleteStop("missing"), "Unknown stop: missing"],
    ["an invalid length", (state) => state.changeTripLength(0), ZodError],
  ])("leave the trip and history unchanged for %s", (_name, edit, error) => {
    const store = openSavedTrip();
    store.getState().renameTrip("Beach week");
    const before = store.getState();
    expect(() => edit(before)).toThrow(error);
    expect(store.getState()).toBe(before);
  });
});

test("an edit applies when saving fails, and the next edit saves again", () => {
  const store = openSavedTrip();
  storageIsFull = true;
  store.getState().renameTrip("Beach week");
  expect(store.getState().trip?.title).toBe("Beach week");
  expect(store.getState().saveStatus).toBe("failed");

  storageIsFull = false;
  store.getState().confirmStay("fort");
  expect(store.getState().saveStatus).toBe("saved");
  expect(storage.load()).toEqual({ kind: "loaded", trip: store.getState().trip });
});
