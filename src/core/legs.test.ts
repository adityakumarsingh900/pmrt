import { describe, expect, test } from "vitest";
import { tripLegs } from "./legs";
import type { Commute, Stop, TripDoc } from "./trip";

function tripWith(days: Stop[][], commutes: Record<string, Commute> = {}): Pick<TripDoc, "days" | "commutes"> {
  return { days: days.map((stops, index) => ({ id: `day-${index + 1}`, stops })), commutes };
}

function place(id: string): Stop {
  return { id, placeId: `place-${id}`, label: `Stop ${id}` };
}

const a = place("a");
const b = place("b");
const c = place("c");

describe("tripLegs", () => {
  test("joins neighbouring stops on the same day, in order", () => {
    expect(tripLegs(tripWith([[a, b, c]]))).toEqual([
      [
        { key: "a:b", from: a, to: b, isDayCommute: false, mode: "DRIVE" },
        { key: "b:c", from: b, to: c, isDayCommute: false, mode: "DRIVE" },
      ],
    ]);
  });

  test("puts the day commute first in the later day's list", () => {
    expect(tripLegs(tripWith([[a], [b, c]]))).toEqual([
      [],
      [
        { key: "a:b", from: a, to: b, isDayCommute: true, mode: "DRIVE" },
        { key: "b:c", from: b, to: c, isDayCommute: false, mode: "DRIVE" },
      ],
    ]);
  });

  test.each([
    ["one empty day", 1],
    ["several empty days", 3],
  ])("a day commute crosses %s", (_name, emptyCount) => {
    const emptyDays = Array.from({ length: emptyCount }, () => []);
    expect(tripLegs(tripWith([[a, b], ...emptyDays, [c]]))).toEqual([
      [{ key: "a:b", from: a, to: b, isDayCommute: false, mode: "DRIVE" }],
      ...emptyDays,
      [{ key: "b:c", from: b, to: c, isDayCommute: true, mode: "DRIVE" }],
    ]);
  });

  test("has no leg before the trip's first stop when earlier days are empty", () => {
    expect(tripLegs(tripWith([[], [], [a, b]]))).toEqual([
      [],
      [],
      [{ key: "a:b", from: a, to: b, isDayCommute: false, mode: "DRIVE" }],
    ]);
  });

  test.each<[string, Stop[][]]>([
    ["no stops", [[], [], []]],
    ["one stop", [[], [a], []]],
  ])("a trip with %s has an empty list for every day", (_name, days) => {
    expect(tripLegs(tripWith(days))).toEqual([[], [], []]);
  });

  test("uses a customized mode for its own leg only", () => {
    const [legs] = tripLegs(tripWith([[a, b, c]], { "a:b": { mode: "WALK" } }));
    expect(legs.map((leg) => leg.mode)).toEqual(["WALK", "DRIVE"]);
  });

  test("trims a custom label", () => {
    const [[leg]] = tripLegs(tripWith([[a, b]], { "a:b": { mode: "TRANSIT", customLabel: " Overnight ferry " } }));
    expect(leg.customLabel).toBe("Overnight ferry");
  });

  test("leaves out a blank custom label", () => {
    const [[leg]] = tripLegs(tripWith([[a, b]], { "a:b": { mode: "DRIVE", customLabel: "  " } }));
    expect(leg).not.toHaveProperty("customLabel");
  });

  test("ignores a customization for the reverse direction", () => {
    const [[leg]] = tripLegs(tripWith([[a, b]], { "b:a": { mode: "WALK", customLabel: "Riverside path" } }));
    expect(leg).toEqual({ key: "a:b", from: a, to: b, isDayCommute: false, mode: "DRIVE" });
  });
});
