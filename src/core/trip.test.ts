import { describe, expect, test } from "vitest";
import { MAX_DAYS, newTripSchema, tripDocSchema, type TripDoc } from "./trip";

function validTrip(): TripDoc {
  return {
    version: 1,
    title: "Trip to Goa",
    destination: { placeId: "place-goa", label: "Goa" },
    startDate: "2027-01-05",
    days: [
      {
        id: "day-1",
        stops: [
          { id: "stop-1", placeId: "place-fort", label: "Fort Aguada", note: "Go early" },
          { id: "stop-2", placeId: "place-hotel", label: "Beach Hotel", isLodging: true },
        ],
      },
      { id: "day-2", stops: [{ id: "stop-3", placeId: "place-market", label: "Market", stayConfirmed: true }] },
    ],
    commutes: { "stop-1:stop-2": { mode: "DRIVE", customLabel: "Taxi", customMinutes: 25 } },
    checklist: [
      { id: "item-1", category: "Documents", label: "ID or passport", done: false },
      { id: "item-2", category: "Finance", label: "Cash", done: true },
    ],
    notes: "",
  };
}

function emptyDays(count: number) {
  return Array.from({ length: count }, (_, index) => ({ id: `day-${index}`, stops: [] }));
}

function withStop(stop: object) {
  return { ...validTrip(), days: [{ id: "day-1", stops: [stop] }] };
}

function withCommute(key: string, commute: object = { mode: "WALK" }) {
  return { ...validTrip(), commutes: { [key]: commute } };
}

function withoutStartDate() {
  const trip = validTrip();
  delete trip.startDate;
  return trip;
}

function withoutNotes() {
  const trip: Partial<TripDoc> = validTrip();
  delete trip.notes;
  return trip;
}

describe("tripDocSchema", () => {
  test.each<[string, unknown]>([
    ["a complete document", validTrip()],
    ["an empty title", { ...validTrip(), title: "" }],
    ["a custom stop without placeId", withStop({ id: "stop-1", label: "Picnic" })],
    ["a commute key for missing stops", withCommute("gone-1:gone-2")],
    ["a missing start date", withoutStartDate()],
    ["a past start date", { ...validTrip(), startDate: "2001-03-04" }],
    ["1 day", { ...validTrip(), days: emptyDays(1) }],
    ["30 days", { ...validTrip(), days: emptyDays(MAX_DAYS) }],
  ])("accepts %s", (_name, doc) => {
    expect(tripDocSchema.parse(doc)).toEqual(doc);
  });

  // Each case also names where the error must be, so it cannot pass for an unrelated reason.
  test.each<[string, unknown, PropertyKey[]]>([
    ["an extra top-level field", { ...validTrip(), nights: 1 }, []],
    ["an extra field on a day", { ...validTrip(), days: [{ id: "day-1", stops: [], date: "2027-01-05" }] }, ["days", 0]],
    ["an extra field on a stop", withStop({ id: "stop-1", label: "Fort", address: "Goa" }), ["days", 0, "stops", 0]],
    ["a missing field", withoutNotes(), ["notes"]],
    ["version 2", { ...validTrip(), version: 2 }, ["version"]],
    ["0 days", { ...validTrip(), days: [] }, ["days"]],
    ["31 days", { ...validTrip(), days: emptyDays(31) }, ["days"]],
    ["an impossible date", { ...validTrip(), startDate: "2027-02-29" }, ["startDate"]],
    ["an unpadded date", { ...validTrip(), startDate: "2027-1-5" }, ["startDate"]],
    ["an empty date", { ...validTrip(), startDate: "" }, ["startDate"]],
    ["an unknown commute mode", withCommute("a:b", { mode: "FLY" }), ["commutes", "a:b", "mode"]],
    [
      "negative customMinutes",
      withCommute("a:b", { mode: "DRIVE", customMinutes: -1 }),
      ["commutes", "a:b", "customMinutes"],
    ],
    ["an empty stop label", withStop({ id: "stop-1", label: "" }), ["days", 0, "stops", 0, "label"]],
    [
      "duplicate day ids",
      {
        ...validTrip(),
        days: [
          { id: "day-1", stops: [] },
          { id: "day-1", stops: [] },
        ],
      },
      ["days"],
    ],
    [
      "the same stop id on two days",
      {
        ...validTrip(),
        days: [
          { id: "day-1", stops: [{ id: "stop-1", label: "Fort" }] },
          { id: "day-2", stops: [{ id: "stop-1", label: "Market" }] },
        ],
      },
      ["days"],
    ],
    [
      "duplicate checklist ids",
      {
        ...validTrip(),
        checklist: [
          { id: "item-1", category: "Finance", label: "Cash", done: false },
          { id: "item-1", category: "Finance", label: "Cards", done: false },
        ],
      },
      ["checklist"],
    ],
    ["an id containing a colon", withStop({ id: "stop:1", label: "Fort" }), ["days", 0, "stops", 0, "id"]],
    ["a commute key without a colon", withCommute("stop-1"), ["commutes", "stop-1"]],
  ])("rejects %s", (_name, doc, path) => {
    const result = tripDocSchema.safeParse(doc);
    expect(result.error?.issues.map((issue) => issue.path)).toEqual([path]);
  });
});

describe("newTripSchema", () => {
  const input = { destination: { placeId: "place-goa", label: "Goa" }, startDate: "2027-01-05" };

  test.each([1, MAX_DAYS])("accepts a dayCount of %s", (dayCount) => {
    expect(newTripSchema.safeParse({ ...input, dayCount }).success).toBe(true);
  });

  test.each([0, 31, 1.5])("rejects a dayCount of %s", (dayCount) => {
    const result = newTripSchema.safeParse({ ...input, dayCount });
    expect(result.error?.issues.map((issue) => issue.path)).toEqual([["dayCount"]]);
  });

  test("accepts a missing start date", () => {
    expect(newTripSchema.safeParse({ destination: input.destination, dayCount: 3 }).success).toBe(true);
  });

  test.each([
    ["an impossible", "2027-02-29"],
    ["an unpadded", "2027-1-5"],
    ["an empty", ""],
  ])("rejects %s start date", (_name, startDate) => {
    const result = newTripSchema.safeParse({ ...input, startDate, dayCount: 3 });
    expect(result.error?.issues.map((issue) => issue.path)).toEqual([["startDate"]]);
  });
});
