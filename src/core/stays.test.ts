import { describe, expect, test } from "vitest";
import { addStop, confirmStay, moveStop } from "./edit-stops";
import { addPreviousHotel, tripStays } from "./stays";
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

const hotel = place("hotel", { isLodging: true });
const cafe = place("cafe");
const none = { kind: "none" };
const tripEnds = { kind: "tripEnds" };

describe("tripStays", () => {
  test.each([
    ["a hotel after another place", [cafe, hotel], hotel],
    ["a plain place after a hotel", [hotel, cafe], cafe],
  ])("uses the day's last stop: %s", (_name, stops, expected) => {
    expect(tripStays(tripWith([stops, []]))[0]).toMatchObject({ kind: "stay", stop: expected, inherited: false });
  });

  test.each<[string, Stop, boolean]>([
    ["lodging", hotel, true],
    ["a confirmed place", place("a", { stayConfirmed: true }), true],
    ["a plain place", cafe, false],
    ["a custom card", { id: "a", label: "Friend's house" }, false],
  ])("for %s, sets resolved", (_name, stop, resolved) => {
    expect(tripStays(tripWith([[stop], []]))).toEqual([{ kind: "stay", stop, inherited: false, resolved }, tripEnds]);
  });

  test("an empty first day has no stay", () => {
    expect(tripStays(tripWith([[], [hotel], []]))).toEqual([
      none,
      { kind: "stay", stop: hotel, inherited: false, resolved: true },
      tripEnds,
    ]);
  });

  test("several empty days before the first stop have no stay", () => {
    expect(tripStays(tripWith([[], [], [hotel], []])).map((stay) => stay.kind)).toEqual([
      "none",
      "none",
      "stay",
      "tripEnds",
    ]);
  });

  test.each([
    ["a resolved", hotel, true],
    ["an unresolved", cafe, false],
  ])("several empty days in a row keep %s earlier stay", (_name, stop, resolved) => {
    const inherited = { kind: "stay", stop, inherited: true, resolved };

    expect(tripStays(tripWith([[stop], [], [], []]))).toEqual([
      { ...inherited, inherited: false },
      inherited,
      inherited,
      tripEnds,
    ]);
  });

  test("an empty day keeps the most recent of several earlier stays", () => {
    expect(tripStays(tripWith([[hotel], [cafe], [], []]))[2]).toMatchObject({ stop: cafe, inherited: true });
  });

  test.each([
    ["with stops", [cafe, hotel]],
    ["without stops", []],
  ])("the final day %s has no night", (_name, stops) => {
    expect(tripStays(tripWith([[hotel], stops])).at(-1)).toEqual(tripEnds);
  });

  test.each([
    ["with stops", [hotel]],
    ["without stops", []],
  ])("a one-day trip %s has no nights", (_name, stops) => {
    expect(tripStays(tripWith([stops]))).toEqual([tripEnds]);
  });

  test("a trip with no stops has no stay on any night", () => {
    expect(tripStays(tripWith([[], [], []]))).toEqual([none, none, tripEnds]);
  });
});

describe("tripStays previous hotel", () => {
  const beach = place("beach");
  const olderHotel = place("older-hotel", { isLodging: true });
  const customHotel: Stop = { id: "custom-hotel", label: "Friend's house", isLodging: true };
  const confirmed = place("confirmed", { stayConfirmed: true });

  test.each<[string, Stop[][], number]>([
    ["from the previous day", [[hotel], [cafe], []], 1],
    ["from further back, across empty days", [[hotel], [], [], [cafe], []], 3],
    ["from earlier the same day", [[hotel, cafe, beach], []], 0],
    ["that is the nearest of two on different days", [[olderHotel], [hotel], [cafe], []], 2],
    ["that is the nearest of two on the same day", [[olderHotel, hotel, cafe], []], 0],
    ["past a confirmed place that is not lodging", [[hotel], [confirmed], [cafe], []], 2],
  ])("offers a hotel %s", (_name, days, night) => {
    expect(tripStays(tripWith(days))[night]).toMatchObject({ resolved: false, previousHotel: hotel });
  });

  test.each<[string, Stop[][], number]>([
    ["there is no earlier lodging", [[cafe], [beach], []], 1],
    ["the only lodging comes later in the trip", [[cafe], [hotel], []], 0],
    ["the only earlier place is confirmed but not lodging", [[confirmed], [cafe], []], 1],
    ["the nearest lodging is a custom card", [[customHotel], [cafe], []], 1],
    ["a custom card is nearer than an older hotel", [[hotel], [customHotel], [cafe], []], 2],
    ["the stay is lodging", [[olderHotel], [hotel], []], 1],
    ["the stay is confirmed", [[hotel], [confirmed], []], 1],
    ["the stay is inherited", [[hotel], [cafe], [], []], 2],
  ])("offers nothing when %s", (_name, days, night) => {
    const stay = tripStays(tripWith(days))[night];

    expect(stay.kind).toBe("stay");
    expect(stay).not.toHaveProperty("previousHotel");
  });

  test("offers nothing on the final day", () => {
    expect(tripStays(tripWith([[hotel], [cafe]]))[1]).toEqual(tripEnds);
  });
});

/** Whether each night is resolved, in day order. Undefined when the day has no stay. */
function resolvedNights(trip: TripDoc) {
  return tripStays(trip).map((stay) => (stay.kind === "stay" ? stay.resolved : undefined));
}

describe("stays after confirmStay", () => {
  test("resolves that night and the empty days that inherit it, but no other night", () => {
    const trip = tripWith([[cafe], [], [place("beach")], []]);

    expect(resolvedNights(trip)).toEqual([false, false, false, undefined]);
    expect(resolvedNights(confirmStay(trip, "cafe"))).toEqual([true, true, false, undefined]);
  });

  test("a confirmed stop that moves to the end of another day is still resolved there", () => {
    const trip = confirmStay(tripWith([[hotel, cafe], [place("beach")], []]), "cafe");
    const moved = moveStop(trip, "cafe", { dayId: "day-2", index: 1 });

    expect(tripStays(moved)[1]).toMatchObject({ stop: { id: "cafe" }, inherited: false, resolved: true });
  });

  test("a new last stop after a confirmed one is unresolved", () => {
    const trip = confirmStay(tripWith([[cafe], []]), "cafe");
    const added = addStop(trip, { dayId: "day-1", index: 1 }, { label: "Market" }, () => "new");

    expect(tripStays(added)[0]).toMatchObject({ stop: { id: "new" }, resolved: false });
  });
});

describe("addPreviousHotel", () => {
  const createId = () => "new";
  const renamedHotel = place("hotel", {
    label: "Our beach hotel",
    note: "Late check-in",
    isLodging: true,
    stayConfirmed: true,
  });

  /** Day 1: hotel. Day 2: cafe, beach. Day 3: empty. Day 4: fort, market. Every pair of neighbours has a commute. */
  function hintTrip() {
    return tripWith(
      [[renamedHotel], [cafe, place("beach")], [], [place("fort"), place("market")]],
      ["hotel:cafe", "cafe:beach", "beach:fort", "fort:market"],
    );
  }

  test("adds the hotel as the day's last stop, without its note or stayConfirmed", () => {
    const trip = addPreviousHotel(hintTrip(), "day-2", createId);

    expect(trip.days[1].stops).toStrictEqual([
      cafe,
      place("beach"),
      { id: "new", placeId: "place-hotel", label: "Our beach hotel", isLodging: true },
    ]);
    expect(tripDocSchema.safeParse(trip).success).toBe(true);
  });

  test("resolves that night and the empty days that inherit it", () => {
    const trip = hintTrip();

    expect(resolvedNights(trip)).toEqual([true, false, false, undefined]);
    expect(resolvedNights(addPreviousHotel(trip, "day-2", createId))).toEqual([true, true, true, undefined]);
  });

  test("removes only the commute from the old last stop to the next day's first stop", () => {
    const trip = addPreviousHotel(hintTrip(), "day-2", createId);

    expect(trip.commutes).toEqual({ "hotel:cafe": taxi, "cafe:beach": taxi, "fort:market": taxi });
  });

  test("throws on an unknown day", () => {
    expect(() => addPreviousHotel(hintTrip(), "gone", createId)).toThrow("Unknown day: gone");
  });

  test.each<[string, TripDoc, string]>([
    ["an inherited stay", hintTrip(), "day-3"],
    ["a resolved stay", hintTrip(), "day-1"],
    ["the final day", hintTrip(), "day-4"],
    ["a day without an earlier hotel", tripWith([[cafe], []]), "day-1"],
    ["a day without a stay", tripWith([[], []]), "day-1"],
  ])("throws on %s", (_name, trip, dayId) => {
    expect(() => addPreviousHotel(trip, dayId, createId)).toThrow(`No previous hotel to offer: ${dayId}`);
  });

  test("leaves the input trip unchanged", () => {
    const trip = hintTrip();

    expect(addPreviousHotel(trip, "day-2", createId)).not.toEqual(trip);
    expect(trip).toEqual(hintTrip());
  });
});
