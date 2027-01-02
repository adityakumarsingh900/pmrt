import { beforeEach, describe, expect, test, vi } from "vitest";
import { ZodError } from "zod";
import { routeKey, type Route, type RouteRequest } from "@/core/legs";
import type { ChecklistItem, NewTrip, TripDoc } from "@/core/trip";
import type { RouteProvider } from "@/providers/types";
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

const idleRoutes: RouteProvider = { getRoute: () => new Promise(() => {}) };

function newStore(routeProvider = idleRoutes) {
  let nextId = 0;
  return createTripStore({ storage, routeProvider, createId: () => `new-${++nextId}` });
}

function openSavedTrip(routeProvider = idleRoutes) {
  storage.save(savedTrip);
  const store = newStore(routeProvider);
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
      "changeTripDates with only a new length",
      (state) => state.changeTripDates({ startDate: "2027-01-10", dayCount: 4 }),
      (trip) => [trip.startDate, trip.days.map((day) => day.id)],
      ["2027-01-10", ["day-1", "day-2", "day-3", "new-1"]],
    ],
    [
      "changeTripDates with only a new date",
      (state) => state.changeTripDates({ startDate: "2027-02-01", dayCount: 3 }),
      (trip) => [trip.startDate, trip.days],
      ["2027-02-01", savedTrip.days],
    ],
    [
      "changeTripDates with a new date and length",
      (state) => state.changeTripDates({ startDate: "2027-02-01", dayCount: 4 }),
      (trip) => [trip.startDate, trip.days.length],
      ["2027-02-01", 4],
    ],
    [
      "changeTripDates clearing the date",
      (state) => state.changeTripDates({ startDate: undefined, dayCount: 3 }),
      (trip) => ["startDate" in trip, trip.days],
      [false, savedTrip.days],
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
    [
      "keeping the same date and length",
      (state) => state.changeTripDates({ startDate: "2027-01-10", dayCount: 3 }),
    ],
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

describe("customTravelRemoved", () => {
  /** The saved trip after a move that removed its custom commute. */
  function openTripWithTravelRemoved() {
    const store = openSavedTrip();
    store.getState().moveStop("beach", { dayId: "day-2", index: 1 });
    expect(store.getState().customTravelRemoved).toBe(true);
    return store;
  }

  test.each<[string, (state: TripState) => void, boolean]>([
    ["moveStop that breaks a custom pair", (state) => state.moveStop("beach", { dayId: "day-2", index: 1 }), true],
    ["moveStopUp that breaks a custom pair", (state) => state.moveStopUp("hotel"), true],
    ["moveStopDown that breaks a custom pair", (state) => state.moveStopDown("beach"), true],
    ["a move that breaks no custom pair", (state) => state.moveStop("market", { dayId: "day-2", index: 0 }), false],
    ["deleting a stop of a custom pair", (state) => state.deleteStop("beach"), false],
  ])("after %s", (_name, edit, expected) => {
    const store = openSavedTrip();
    expect(store.getState().customTravelRemoved).toBe(false);
    edit(store.getState());
    expect(store.getState().past).toHaveLength(1);
    expect(store.getState().customTravelRemoved).toBe(expected);
  });

  test.each<[string, (state: TripState) => void]>([
    ["a later edit", (state) => state.renameTrip("Beach week")],
    ["a later move that breaks nothing", (state) => state.moveStop("market", { dayId: "day-2", index: 0 })],
    ["creating a trip", (state) => state.createTrip(newTrip)],
  ])("%s clears it", (_name, action) => {
    const store = openTripWithTravelRemoved();
    action(store.getState());
    expect(store.getState().customTravelRemoved).toBe(false);
  });

  test("undo clears it and restores the commute", () => {
    const store = openTripWithTravelRemoved();
    store.getState().undo();
    expect(store.getState()).toMatchObject({ trip: savedTrip, customTravelRemoved: false });
  });

  test("a move to the same position keeps it", () => {
    const store = openTripWithTravelRemoved();
    store.getState().moveStop("beach", { dayId: "day-2", index: 1 });
    expect(store.getState().customTravelRemoved).toBe(true);
  });

  test("dismissing clears it without saving or changing the trip or history", () => {
    const store = openTripWithTravelRemoved();
    const { trip, past } = store.getState();
    saved.clear();
    store.getState().dismissCustomTravelRemoved();
    expect(store.getState().customTravelRemoved).toBe(false);
    expect(store.getState().trip).toBe(trip);
    expect(store.getState().past).toBe(past);
    expect(saved.size).toBe(0);
  });
});

describe("checklist and notes", () => {
  const passport: ChecklistItem = { id: "passport", category: "Documents", label: "Passport", done: false };
  const charger: ChecklistItem = { id: "charger", category: "Electronics", label: "Charger", done: false };
  const tripWithList: TripDoc = { ...savedTrip, checklist: [passport, charger], notes: "Book the ferry" };

  function openTripWithList() {
    storage.save(tripWithList);
    const store = newStore();
    store.getState().load();
    return store;
  }

  const edits: [string, (state: TripState) => void, (trip: TripDoc) => unknown, unknown][] = [
    ["setItemDone", (state) => state.setItemDone("passport", true), (trip) => trip.checklist[0].done, true],
    [
      "addChecklistItem",
      (state) => state.addChecklistItem({ category: "Health", label: "Sunscreen" }),
      (trip) => trip.checklist.map((item) => item.label),
      ["Passport", "Charger", "Sunscreen"],
    ],
    ["removeChecklistItem", (state) => state.removeChecklistItem("passport"), (trip) => trip.checklist, [charger]],
    ["resetChecklist", (state) => state.resetChecklist(), (trip) => trip.checklist.length, 12],
    ["setNotes", (state) => state.setNotes("Pack light "), (trip) => trip.notes, "Pack light "],
  ];

  test.each(edits)("%s saves, without an undo step or a changed plan", (_name, edit, read, expected) => {
    const store = openTripWithList();
    store.getState().moveStop("beach", { dayId: "day-2", index: 1 }); // also sets customTravelRemoved
    const before = store.getState();
    edit(before);

    const { trip, past, customTravelRemoved } = store.getState();
    expect(trip && read(trip)).toEqual(expected);
    expect(storage.load()).toEqual({ kind: "loaded", trip });
    expect(past).toBe(before.past);
    expect(customTravelRemoved).toBe(true);
    expect(trip?.days).toBe(before.trip?.days);
    expect(trip?.commutes).toBe(before.trip?.commutes);
  });

  test("addChecklistItem returns the new item's id", () => {
    const store = openTripWithList();
    const itemId = store.getState().addChecklistItem({ category: "Health", label: "Sunscreen" });
    expect(store.getState().trip?.checklist.at(-1)?.id).toBe(itemId);
  });

  test("undo reverts trip edits one by one and keeps the current checklist and notes", () => {
    const store = openTripWithList();
    store.getState().renameTrip("Beach week");
    store.getState().setItemDone("passport", true);
    store.getState().deleteStop("fort");
    store.getState().addChecklistItem({ category: "Health", label: "Sunscreen" });
    store.getState().removeChecklistItem("charger");
    store.getState().setNotes("Pack light");
    const { checklist, notes } = store.getState().trip!;
    expect(checklist.map((item) => [item.label, item.done])).toEqual([
      ["Passport", true],
      ["Sunscreen", false],
    ]);

    store.getState().undo();
    const afterOne = { ...tripWithList, title: "Beach week", checklist, notes };
    expect(store.getState().trip).toEqual(afterOne);
    expect(storage.load()).toEqual({ kind: "loaded", trip: afterOne });

    store.getState().undo();
    const afterTwo = { ...tripWithList, checklist, notes };
    expect(store.getState()).toMatchObject({ trip: afterTwo, past: [] });
    expect(storage.load()).toEqual({ kind: "loaded", trip: afterTwo });
  });

  test.each<[string, (state: TripState) => void]>([
    ["the same tick", (state) => state.setItemDone("passport", false)],
    ["the same notes", (state) => state.setNotes("Book the ferry")],
  ])("%s neither saves nor notifies", (_name, edit) => {
    const store = openTripWithList();
    const listener = vi.fn();
    store.subscribe(listener);
    saved.clear();
    edit(store.getState());
    expect(listener).not.toHaveBeenCalled();
    expect(saved.size).toBe(0);
  });

  test("a failed save keeps the edit and is reported", () => {
    const store = openTripWithList();
    storageIsFull = true;
    store.getState().setNotes("Pack light");
    expect(store.getState()).toMatchObject({ saveStatus: "failed", trip: { notes: "Pack light" } });
  });

  test("edits throw when no trip is open", () => {
    expect(() => newStore().getState().setNotes("Pack light")).toThrow("No trip is open");
  });
});

test("addStop returns the id of the stop now at that position", () => {
  const store = openSavedTrip();
  const stopId = store.getState().addStop({ dayId: "day-1", index: 1 }, { label: "Cafe" });
  expect(store.getState().trip?.days[0].stops[1]).toEqual({ id: stopId, label: "Cafe" });
});

test("shortening asks before moving stops or changing the date, and one undo restores both", () => {
  const store = openSavedTrip();
  const before = store.getState();
  const dates = { startDate: "2027-02-01", dayCount: 1 };
  expect(before.changeTripDates(dates)).toEqual({
    ok: false,
    stopsToMove: [savedTrip.days[1].stops[0], savedTrip.days[2].stops[0]],
  });
  expect(store.getState()).toBe(before);

  const result = before.changeTripDates(dates, { moveStops: true });
  expect(result).toEqual({ ok: true, trip: store.getState().trip });
  expect(store.getState().past).toHaveLength(1);
  expect(store.getState().trip?.startDate).toBe("2027-02-01");
  expect(store.getState().trip?.days.map((day) => day.stops.map((stop) => stop.id))).toEqual([
    ["beach", "hotel", "fort", "market"],
  ]);

  store.getState().undo();
  expect(store.getState()).toMatchObject({ trip: savedTrip, past: [] });
});

test("moving places to the new last day keeps custom commutes", () => {
  const store = openSavedTrip();
  store.getState().setCommute("hotel", "fort", { mode: "TRANSIT" });
  store.getState().setCommute("fort", "market", { mode: "DRIVE", customLabel: "Taxi" });
  const commutes = store.getState().trip?.commutes;

  store.getState().changeTripDates({ startDate: "2027-01-10", dayCount: 1 }, { moveStops: true });
  expect(Object.keys(commutes ?? {})).toHaveLength(3);
  expect(store.getState().trip?.commutes).toEqual(commutes);
  expect(store.getState().customTravelRemoved).toBe(false);
});

test("a new store loads the changed date", () => {
  openSavedTrip().getState().changeTripDates({ startDate: "2027-02-01", dayCount: 3 });

  const reloaded = newStore();
  reloaded.getState().load();
  expect(reloaded.getState().trip).toEqual({ ...savedTrip, startDate: "2027-02-01" });
});

describe("edits that are refused", () => {
  test("throw when no trip is open", () => {
    const state = newStore().getState();
    expect(() => state.renameTrip("Beach week")).toThrow("No trip is open");
    expect(() => state.changeTripDates({ startDate: undefined, dayCount: 2 })).toThrow("No trip is open");
  });

  test.each<[string, (state: TripState) => void, string | typeof ZodError | typeof RangeError]>([
    ["a blank label", (state) => state.addStop({ dayId: "day-1", index: 0 }, { label: " " }), ZodError],
    ["an invalid position", (state) => state.moveStop("beach", { dayId: "day-2", index: 9 }), RangeError],
    ["an unknown stop", (state) => state.deleteStop("missing"), "Unknown stop: missing"],
    ["an invalid length", (state) => state.changeTripDates({ startDate: "2027-02-01", dayCount: 0 }), ZodError],
    ["an invalid date", (state) => state.changeTripDates({ startDate: "2027-02-30", dayCount: 4 }), ZodError],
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

describe("routes", () => {
  const route: Route = { minutes: 25, meters: 8200 };
  const beachToHotel: RouteRequest = { fromPlaceId: "place-beach", toPlaceId: "place-hotel", mode: "WALK" };
  const hotelToFort: RouteRequest = { fromPlaceId: "place-hotel", toPlaceId: "place-fort", mode: "DRIVE" };
  const fortToMarket: RouteRequest = { fromPlaceId: "place-fort", toPlaceId: "place-market", mode: "DRIVE" };

  /** A provider whose requests stay open until the test settles them. */
  function manualRoutes() {
    const open: { resolve: (route: Route | null) => void; reject: (error: Error) => void }[] = [];
    const getRoute = vi.fn<RouteProvider["getRoute"]>(
      () => new Promise((resolve, reject) => void open.push({ resolve, reject })),
    );
    return {
      getRoute,
      requests: () => getRoute.mock.calls.map(([request]) => request),
      async settle(action: (request: (typeof open)[number]) => void = (request) => request.resolve(route)) {
        open.splice(0).forEach(action);
        await flush();
      },
    };
  }

  /** Lets the store handle every settled request. */
  const flush = () => new Promise((resolve) => setTimeout(resolve));

  /** A two-day trip with one stop per place, all on day 1. */
  function openTripWith(provider: RouteProvider, ...placeIds: string[]) {
    const store = newStore(provider);
    store.getState().createTrip(newTrip);
    placeIds.forEach((placeId) => addPlace(store, placeId));
    return store;
  }

  function addPlace(store: ReturnType<typeof newStore>, placeId: string | undefined) {
    const day = store.getState().trip!.days[0];
    store.getState().addStop({ dayId: day.id, index: day.stops.length }, { placeId, label: placeId ?? "Custom" });
    return store.getState().trip!.days[0].stops.at(-1)!.id;
  }

  test("adding a second place requests one route", async () => {
    const provider = manualRoutes();
    const store = openTripWith(provider, "a");
    expect(provider.requests()).toEqual([]);

    addPlace(store, "b");
    const request: RouteRequest = { fromPlaceId: "a", toPlaceId: "b", mode: "DRIVE" };
    expect(provider.requests()).toEqual([request]);
    expect(store.getState().routes).toEqual({});

    await provider.settle();
    expect(store.getState().routes).toEqual({ [routeKey(request)]: route });
  });

  test("loading a saved trip requests its routes", () => {
    const provider = manualRoutes();
    openSavedTrip(provider);
    expect(provider.requests()).toEqual([beachToHotel, hotelToFort, fortToMarket]);
  });

  test("a move requests only the new legs, and undoing it requests nothing", async () => {
    const provider = manualRoutes();
    const store = openSavedTrip(provider);
    await provider.settle();
    provider.getRoute.mockClear();

    store.getState().moveStop("beach", { dayId: "day-2", index: 1 });
    expect(provider.requests()).toEqual([
      { fromPlaceId: "place-fort", toPlaceId: "place-beach", mode: "DRIVE" },
      { fromPlaceId: "place-beach", toPlaceId: "place-market", mode: "DRIVE" },
    ]);
    await provider.settle();
    provider.getRoute.mockClear();

    store.getState().undo();
    expect(provider.requests()).toEqual([]);
    expect(Object.keys(store.getState().routes)).toHaveLength(5);
  });

  test("a date change requests nothing", async () => {
    const provider = manualRoutes();
    const store = openSavedTrip(provider);
    await provider.settle();
    provider.getRoute.mockClear();

    store.getState().changeTripDates({ startDate: "2027-02-01", dayCount: 3 });
    expect(store.getState().trip?.startDate).toBe("2027-02-01");
    expect(provider.requests()).toEqual([]);
  });

  test("legs with the same places and mode share one request", () => {
    const provider = manualRoutes();
    openTripWith(provider, "a", "b", "a", "b");
    expect(provider.requests()).toEqual([
      { fromPlaceId: "a", toPlaceId: "b", mode: "DRIVE" },
      { fromPlaceId: "b", toPlaceId: "a", mode: "DRIVE" }, // the reverse direction is its own request
    ]);
  });

  test("two matching legs in one loaded trip share one request", () => {
    const stops = ["a", "b", "a", "b"].map((placeId, index) => ({ id: `stop-${index}`, placeId, label: placeId }));
    storage.save({ ...savedTrip, days: [{ id: "day-1", stops }], commutes: {} });
    const provider = manualRoutes();
    newStore(provider).getState().load();
    expect(provider.getRoute).toHaveBeenCalledTimes(2);
  });

  test("edits made while a request is running do not repeat it", () => {
    const provider = manualRoutes();
    const store = openSavedTrip(provider);
    store.getState().renameTrip("Beach week");
    store.getState().confirmStay("fort");
    store.getState().undo();
    expect(provider.getRoute).toHaveBeenCalledTimes(3);
  });

  test("another mode is a separate request", async () => {
    const provider = manualRoutes();
    const store = openSavedTrip(provider);
    await provider.settle();
    provider.getRoute.mockClear();

    store.getState().setCommute("hotel", "fort", { mode: "TRANSIT" });
    expect(provider.requests()).toEqual([{ ...hotelToFort, mode: "TRANSIT" }]);
  });

  test("a same-place leg and legs to or from a custom card request nothing", () => {
    const provider = manualRoutes();
    const store = openTripWith(provider, "a", "a");
    addPlace(store, undefined);
    addPlace(store, "b");
    expect(provider.requests()).toEqual([]);
  });

  test.each([
    ["label", { customLabel: "Overnight ferry" }],
    ["duration", { customMinutes: 90 }],
  ])("a leg with a custom %s requests nothing", (_name, custom) => {
    storage.save({
      ...savedTrip,
      days: savedTrip.days.slice(0, 1),
      commutes: { "beach:hotel": { mode: "DRIVE", ...custom } },
    });
    const provider = manualRoutes();
    const store = newStore(provider);
    store.getState().load();
    expect(store.getState().loadStatus).toBe("ready");
    expect(provider.requests()).toEqual([]);
  });

  test.each<[string, RouteProvider["getRoute"]]>([
    ["a rejected request", () => Promise.reject(new Error("Offline"))],
    [
      "a provider that throws directly",
      () => {
        throw new Error("Offline");
      },
    ],
    ["no route", () => Promise.resolve(null)],
  ])("%s is stored as null, is not requested again, and does not block editing", async (_name, respond) => {
    const getRoute = vi.fn(respond);
    const store = openSavedTrip({ getRoute });
    await flush();
    const noRoutes = {
      [routeKey(beachToHotel)]: null,
      [routeKey(hotelToFort)]: null,
      [routeKey(fortToMarket)]: null,
    };
    expect(store.getState().routes).toEqual(noRoutes);

    store.getState().renameTrip("Beach week");
    await flush();
    expect(store.getState()).toMatchObject({ saveStatus: "saved", trip: { title: "Beach week" } });
    expect(store.getState().routes).toEqual(noRoutes);
    expect(getRoute).toHaveBeenCalledTimes(3);
  });

  test("editing and saving work while requests run, and late results are kept", async () => {
    const provider = manualRoutes();
    const store = openSavedTrip(provider);
    store.getState().deleteStop("market"); // its route is still on the way
    const { trip } = store.getState();
    expect(trip?.days[2].stops).toEqual([]);
    expect(storage.load()).toEqual({ kind: "loaded", trip });

    await provider.settle();
    expect(store.getState().trip).toBe(trip);
    expect(store.getState().routes[routeKey(fortToMarket)]).toEqual(route);

    store.getState().undo();
    expect(provider.getRoute).toHaveBeenCalledTimes(3);
  });

  test("routes are not saved with the trip", async () => {
    const provider = manualRoutes();
    const store = openSavedTrip(provider);
    await provider.settle();
    store.getState().renameTrip("Beach week");
    expect(JSON.parse(saved.get(TRIP_KEY)!)).toEqual({ ...savedTrip, title: "Beach week" });
  });
});
