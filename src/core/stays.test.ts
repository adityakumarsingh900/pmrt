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
