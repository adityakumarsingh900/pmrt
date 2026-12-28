import { describe, expect, test } from "vitest";
import { tripStays } from "./stays";
import type { Stop, TripDoc } from "./trip";

function tripWith(days: Stop[][]): Pick<TripDoc, "days"> {
  return { days: days.map((stops, index) => ({ id: `day-${index + 1}`, stops })) };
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
