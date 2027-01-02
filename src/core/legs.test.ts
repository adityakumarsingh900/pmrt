import { describe, expect, test } from "vitest";
import { moveStop } from "./edit-stops";
import { dayTravel, routeKey, routeTime, timeWithRoute, tripLegs, type LegTime, type Route, type RouteResults } from "./legs";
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
const custom: Stop = { id: "custom", label: "Friend's house" };
const otherCustom: Stop = { id: "other", label: "Picnic spot" };

const route: Route = { minutes: 25, meters: 8200 };

function request(from: Stop, to: Stop, mode: Commute["mode"] = "DRIVE") {
  return { fromPlaceId: `place-${from.id}`, toPlaceId: `place-${to.id}`, mode };
}

function loading(from: Stop, to: Stop, mode?: Commute["mode"]): LegTime {
  return { kind: "loading", request: request(from, to, mode) };
}

describe("tripLegs", () => {
  test("joins neighbouring stops on the same day, in order", () => {
    expect(tripLegs(tripWith([[a, b, c]]), {})).toEqual([
      [
        { key: "a:b", from: a, to: b, isDayCommute: false, mode: "DRIVE", time: loading(a, b) },
        { key: "b:c", from: b, to: c, isDayCommute: false, mode: "DRIVE", time: loading(b, c) },
      ],
    ]);
  });

  test("puts the day commute first in the later day's list", () => {
    expect(tripLegs(tripWith([[a], [b, c]]), {})).toEqual([
      [],
      [
        { key: "a:b", from: a, to: b, isDayCommute: true, mode: "DRIVE", time: loading(a, b) },
        { key: "b:c", from: b, to: c, isDayCommute: false, mode: "DRIVE", time: loading(b, c) },
      ],
    ]);
  });

  test.each([
    ["one empty day", 1],
    ["several empty days", 3],
  ])("a day commute crosses %s", (_name, emptyCount) => {
    const emptyDays = Array.from({ length: emptyCount }, () => []);
    expect(tripLegs(tripWith([[a, b], ...emptyDays, [c]]), {})).toEqual([
      [{ key: "a:b", from: a, to: b, isDayCommute: false, mode: "DRIVE", time: loading(a, b) }],
      ...emptyDays,
      [{ key: "b:c", from: b, to: c, isDayCommute: true, mode: "DRIVE", time: loading(b, c) }],
    ]);
  });

  test("has no leg before the trip's first stop when earlier days are empty", () => {
    expect(tripLegs(tripWith([[], [], [a, b]]), {})).toEqual([
      [],
      [],
      [{ key: "a:b", from: a, to: b, isDayCommute: false, mode: "DRIVE", time: loading(a, b) }],
    ]);
  });

  test.each<[string, Stop[][]]>([
    ["no stops", [[], [], []]],
    ["one stop", [[], [a], []]],
  ])("a trip with %s has an empty list for every day", (_name, days) => {
    expect(tripLegs(tripWith(days), {})).toEqual([[], [], []]);
  });

  test("uses a customized mode for its own leg only", () => {
    const [legs] = tripLegs(tripWith([[a, b, c]], { "a:b": { mode: "WALK" } }), {});
    expect(legs.map((leg) => leg.mode)).toEqual(["WALK", "DRIVE"]);
  });

  test("trims a custom label", () => {
    const [[leg]] = tripLegs(tripWith([[a, b]], { "a:b": { mode: "TRANSIT", customLabel: " Overnight ferry " } }), {});
    expect(leg.customLabel).toBe("Overnight ferry");
  });

  test("leaves out a blank custom label", () => {
    const [[leg]] = tripLegs(tripWith([[a, b]], { "a:b": { mode: "DRIVE", customLabel: "  " } }), {});
    expect(leg).not.toHaveProperty("customLabel");
  });

  test("ignores a customization for the reverse direction", () => {
    const [[leg]] = tripLegs(tripWith([[a, b]], { "b:a": { mode: "WALK", customLabel: "Riverside path" } }), {});
    expect(leg).toEqual({ key: "a:b", from: a, to: b, isDayCommute: false, mode: "DRIVE", time: loading(a, b) });
  });
});

describe("tripLegs after moveStop", () => {
  const trip: TripDoc = {
    version: 1,
    title: "Trip",
    destination: { placeId: "place-destination", label: "Destination" },
    startDate: "2027-01-10",
    ...tripWith([[a, b], [c]], { "a:b": { mode: "WALK", customLabel: "Riverside path", customMinutes: 40 } }),
    checklist: [],
    notes: "",
  };

  test("returns the new legs without the broken customization", () => {
    expect(tripLegs(trip, {})[0][0]).toMatchObject({ mode: "WALK", customLabel: "Riverside path" });

    const moved = moveStop(trip, "b", { dayId: "day-2", index: 1 });
    expect(tripLegs(moved, {})).toEqual([
      [],
      [
        { key: "a:c", from: a, to: c, isDayCommute: true, mode: "DRIVE", time: loading(a, c) },
        { key: "c:b", from: c, to: b, isDayCommute: false, mode: "DRIVE", time: loading(c, b) },
      ],
    ]);
  });

  test("does not bring the customization back when the stop is moved back", () => {
    const moved = moveStop(trip, "b", { dayId: "day-2", index: 1 });
    const movedBack = moveStop(moved, "b", { dayId: "day-1", index: 1 });
    expect(tripLegs(movedBack, {})[0]).toEqual([
      { key: "a:b", from: a, to: b, isDayCommute: false, mode: "DRIVE", time: loading(a, b) },
    ]);
  });
});

describe("leg times", () => {
  const drive: RouteResults = { [routeKey(request(a, b))]: route };

  /** The only leg of a one-day trip with two stops. */
  function onlyLeg(from: Stop, to: Stop, routes: RouteResults, commute?: Commute) {
    const commutes = commute ? { [`${from.id}:${to.id}`]: commute } : {};
    return tripLegs(tripWith([[from, to]], commutes), routes)[0][0];
  }

  test.each<[string, Stop[][]]>([
    ["same-day leg", [[a, b]]],
    ["day commute", [[a], [b]]],
  ])("a loaded route gives a %s its minutes and meters", (_name, days) => {
    const [leg] = tripLegs(tripWith(days), drive).flat();
    expect(leg.time).toEqual({ kind: "known", minutes: 25, meters: 8200 });
  });

  test("an absent result is loading and says what to fetch", () => {
    expect(onlyLeg(a, b, {}).time).toEqual({
      kind: "loading",
      request: { fromPlaceId: "place-a", toPlaceId: "place-b", mode: "DRIVE" },
    });
  });

  test("a null result means there is no route", () => {
    expect(onlyLeg(a, b, { [routeKey(request(a, b))]: null }).time).toEqual({ kind: "missing" });
  });

  test("a route key depends on direction and mode", () => {
    const keys = [request(a, b), request(b, a), request(a, b, "WALK")].map(routeKey);
    expect(new Set(keys).size).toBe(3);
  });

  test("a leg does not use a result for the reverse direction or another mode", () => {
    const routes = { [routeKey(request(b, a))]: route, [routeKey(request(a, b, "WALK"))]: route };
    expect(onlyLeg(a, b, routes).time).toEqual(loading(a, b));
  });

  test("a mode-only customization uses the route for that mode", () => {
    const walk = { minutes: 90, meters: 7000 };
    const routes = { ...drive, [routeKey(request(a, b, "WALK"))]: walk };
    expect(onlyLeg(a, b, routes, { mode: "WALK" }).time).toEqual({ kind: "known", ...walk });
    expect(onlyLeg(a, b, drive, { mode: "WALK" }).time).toEqual(loading(a, b, "WALK"));
  });

  test("different stops with the same places and mode share a result", () => {
    const legs = tripLegs(tripWith([[a, b], [{ ...a, id: "a2" }, { ...b, id: "b2" }]]), drive).flat();
    expect(legs.map((leg) => leg.key)).toEqual(["a:b", "b:a2", "a2:b2"]);
    expect(legs[2].time).toEqual({ kind: "known", ...route });
    expect(legs[0].time).toEqual(legs[2].time);
  });

  test.each<[string, Stop[][], Record<string, Commute>]>([
    ["within a day", [[a, { ...a, id: "a2" }]], {}],
    ["across days", [[a], [{ ...a, id: "a2" }]], {}],
    ["with a custom duration", [[a, { ...a, id: "a2" }]], { "a:a2": { mode: "DRIVE", customMinutes: 15 } }],
  ])("the same place has no time %s", (_name, days, commutes) => {
    const [leg] = tripLegs(tripWith(days, commutes), {}).flat();
    expect(leg.time).toEqual({ kind: "samePlace" });
  });

  test.each<[string, Stop, Stop]>([
    ["at both ends", custom, otherCustom],
    ["at the start", custom, b],
    ["at the end", a, custom],
  ])("a custom card %s has a missing time", (_name, from, to) => {
    expect(onlyLeg(from, to, drive).time).toEqual({ kind: "missing" });
    expect(onlyLeg(from, to, drive, { mode: "WALK" }).time).toEqual({ kind: "missing" });
  });

  test("a custom duration gives a custom card's leg a time", () => {
    const leg = onlyLeg(a, custom, {}, { mode: "DRIVE", customMinutes: 40 });
    expect(leg.time).toEqual({ kind: "known", minutes: 40 });
  });

  test("a custom label with a duration replaces the route and has no distance", () => {
    const leg = onlyLeg(a, b, drive, { mode: "DRIVE", customLabel: "Overnight ferry", customMinutes: 480 });
    expect(leg.customLabel).toBe("Overnight ferry");
    expect(leg.time).toStrictEqual({ kind: "known", minutes: 480 });
  });

  test("a custom label without a duration is missing a time, even when a route exists", () => {
    const leg = onlyLeg(a, b, drive, { mode: "DRIVE", customLabel: "Overnight ferry" });
    expect(leg.customLabel).toBe("Overnight ferry");
    expect(leg.time).toEqual({ kind: "missing" });
  });

  test.each([0, 35])("a custom duration of %i without a label is known", (customMinutes) => {
    expect(onlyLeg(a, b, drive, { mode: "DRIVE", customMinutes }).time).toEqual({ kind: "known", minutes: customMinutes });
  });

  test("a blank custom label without a duration uses the route", () => {
    expect(onlyLeg(a, b, drive, { mode: "DRIVE", customLabel: "  " }).time).toEqual({ kind: "known", ...route });
  });
});

describe("routeTime", () => {
  test.each<[string, Route | null | undefined, LegTime]>([
    ["an absent result is loading", undefined, loading(a, b)],
    ["a null result has no route", null, { kind: "missing" }],
    ["a route is known", route, { kind: "known", minutes: 25, meters: 8200 }],
  ])("%s", (_name, result, expected) => {
    expect(routeTime(request(a, b), result)).toEqual(expected);
  });

  test("gives the same times when routes are looked up one leg at a time", () => {
    const d = place("d");
    const days = [[a, b, { ...b, id: "b2" }, c], [], [d, custom, otherCustom, { ...a, id: "a2" }, { ...c, id: "c2" }]];
    const trip = tripWith(days, {
      "c:d": { mode: "TRANSIT", customLabel: "Overnight ferry" },
      "custom:other": { mode: "WALK", customMinutes: 15 },
    });
    const routes: RouteResults = {
      [routeKey(request(a, b))]: route,
      [routeKey(request(b, c))]: null,
      [routeKey(request(c, d))]: route, // not used, because of the custom label
    };

    const expected = tripLegs(trip, routes).flat().map((leg) => leg.time);
    const resolved = tripLegs(trip, {})
      .flat()
      .map(({ time }) => timeWithRoute(time, routes));

    expect(resolved).toEqual(expected);
    expect(expected.map((time) => time.kind)).toEqual([
      "known", // a to b
      "samePlace", // b to b2
      "missing", // b2 to c, no route
      "missing", // c to d, custom label
      "missing", // d to custom
      "known", // custom to other, custom minutes
      "missing", // other to a2
      "loading", // a2 to c2
    ]);
  });
});

describe("timeWithRoute", () => {
  const routes: RouteResults = { [routeKey(request(a, b))]: route, [routeKey(request(b, c))]: null };

  test.each<[string, LegTime, LegTime]>([
    ["a loaded route makes the time known", loading(a, b), { kind: "known", minutes: 25, meters: 8200 }],
    ["a route that has not loaded stays loading", loading(a, c), loading(a, c)],
    ["the opposite direction stays loading", loading(b, a), loading(b, a)],
    ["another mode stays loading", loading(a, b, "WALK"), loading(a, b, "WALK")],
    ["no route makes the time missing", loading(b, c), { kind: "missing" }],
    ["a missing time stays missing", { kind: "missing" }, { kind: "missing" }],
    ["the same place stays without a time", { kind: "samePlace" }, { kind: "samePlace" }],
    ["custom minutes stay", { kind: "known", minutes: 480 }, { kind: "known", minutes: 480 }],
  ])("%s", (_name, time, expected) => {
    expect(timeWithRoute(time, routes)).toEqual(expected);
  });
});

describe("dayTravel", () => {
  const routes: RouteResults = {
    [routeKey(request(a, b))]: route,
    [routeKey(request(b, c))]: { minutes: 40, meters: 30000 },
  };

  /** Each day's total, in day order. */
  function totals(days: Stop[][], commutes: Record<string, Commute> = {}, results: RouteResults = routes) {
    return tripLegs(tripWith(days, commutes), results).map(dayTravel);
  }

  test("adds up same-day legs", () => {
    expect(totals([[a, b, c]])).toEqual([{ minutes: 65, loading: false, missing: 0 }]);
  });

  test("counts the day commute in the later day only", () => {
    const d = place("d");
    const results = { ...routes, [routeKey(request(c, d))]: { minutes: 10, meters: 2000 } };
    expect(totals([[a, b], [c, d]], {}, results)).toEqual([
      { minutes: 25, loading: false, missing: 0 },
      { minutes: 50, loading: false, missing: 0 },
    ]);
  });

  test("counts a custom duration instead of the route", () => {
    const commutes: Record<string, Commute> = {
      "a:b": { mode: "DRIVE", customLabel: "Overnight ferry", customMinutes: 480 },
    };
    expect(totals([[a, b, c]], commutes)).toEqual([{ minutes: 520, loading: false, missing: 0 }]);
  });

  test("a same-place leg adds nothing and is neither loading nor missing", () => {
    expect(totals([[a, b, { ...b, id: "b2" }]])).toEqual([{ minutes: 25, loading: false, missing: 0 }]);
  });

  test("a loading leg is not missing and keeps the known minutes", () => {
    const results = { ...routes, [routeKey(request(b, c))]: undefined };
    expect(totals([[a, b, c]], {}, results)).toEqual([{ minutes: 25, loading: true, missing: 0 }]);
  });

  test.each<[string, Stop, Record<string, Commute>, RouteResults]>([
    ["a leg with no route", c, {}, { ...routes, [routeKey(request(b, c))]: null }],
    ["a custom card", custom, {}, routes],
    ["a custom label without a duration", c, { "b:c": { mode: "DRIVE", customLabel: "Overnight ferry" } }, routes],
  ])("%s is missing, not loading, and keeps the known minutes", (_name, last, commutes, results) => {
    expect(totals([[a, b, last]], commutes, results)).toEqual([{ minutes: 25, loading: false, missing: 1 }]);
  });

  test("counts loading and missing legs on the same day separately", () => {
    const results = { [routeKey(request(a, b))]: route };
    expect(totals([[a, b, c, custom, otherCustom]], {}, results)).toEqual([{ minutes: 25, loading: true, missing: 2 }]);
  });

  test("adds up the whole trip from its flattened legs", () => {
    const d = place("d");
    const legs = tripLegs(tripWith([[a, b], [], [c, custom], [otherCustom, d]]), routes);
    expect(dayTravel(legs.flat())).toEqual({ minutes: 65, loading: false, missing: 3 });
  });

  test("a custom duration of 0 is known", () => {
    expect(totals([[a, b, c]], { "b:c": { mode: "WALK", customMinutes: 0 } })).toEqual([
      { minutes: 25, loading: false, missing: 0 },
    ]);
  });

  test("an empty day and a first day with one stop have no travel", () => {
    expect(totals([[a], []])).toEqual([
      { minutes: 0, loading: false, missing: 0 },
      { minutes: 0, loading: false, missing: 0 },
    ]);
  });
});
