import { commuteKey } from "./commutes";
import type { Commute, Stop, TripDoc } from "./trip";

export type RouteRequest = { fromPlaceId: string; toPlaceId: string; mode: Commute["mode"] };
export type Route = { minutes: number; meters: number }; // whole minutes, so a total equals the sum of its legs
/** Keyed by `routeKey`. `null` means there is no route. A missing key means the result has not loaded yet. */
export type RouteResults = Readonly<Record<string, Route | null | undefined>>;

export type LegTime =
  | { kind: "samePlace" } // show no time
  | { kind: "known"; minutes: number; meters?: number } // no `meters` for a custom duration
  | { kind: "loading"; request: RouteRequest }
  | { kind: "missing" }; // show the custom label, or "Add travel time" without one

export type Leg = {
  key: string; // from `commuteKey`, the key in `trip.commutes`
  from: Stop;
  to: Stop;
  isDayCommute: boolean; // starts on an earlier day
  mode: Commute["mode"];
  customLabel?: string;
  time: LegTime;
};

/** Identifies a route by its places, direction and mode, so moved stops can reuse a result. */
export function routeKey({ fromPlaceId, toPlaceId, mode }: RouteRequest): string {
  return JSON.stringify([fromPlaceId, toPlaceId, mode]);
}

/** `null` means there is no route, and `undefined` means the result has not loaded yet. */
export function routeTime(request: RouteRequest, route: Route | null | undefined): LegTime {
  if (route === undefined) return { kind: "loading", request };
  return route ? { kind: "known", minutes: route.minutes, meters: route.meters } : { kind: "missing" };
}

/** Fills in a time that `tripLegs(trip, {})` left loading. Every other time stays as it is. */
export function timeWithRoute(time: LegTime, routes: RouteResults): LegTime {
  return time.kind === "loading" ? routeTime(time.request, routes[routeKey(time.request)]) : time;
}

function legTime(from: Stop, to: Stop, commute: Commute | undefined, routes: RouteResults): LegTime {
  // Two custom cards both lack a `placeId`, which does not make them the same place.
  if (from.placeId && from.placeId === to.placeId) return { kind: "samePlace" };
  if (commute?.customMinutes !== undefined) return { kind: "known", minutes: commute.customMinutes };
  if (commute?.customLabel?.trim() || !from.placeId || !to.placeId) return { kind: "missing" };

  const request = { fromPlaceId: from.placeId, toPlaceId: to.placeId, mode: commute?.mode ?? "DRIVE" };
  return routeTime(request, routes[routeKey(request)]);
}

/** One list per day, in day order. A day's list includes its day commute. The trip's first stop has no leg before it. */
export function tripLegs(trip: Pick<TripDoc, "days" | "commutes">, routes: RouteResults): Leg[][] {
  let previous: Stop | undefined;
  return trip.days.map((day) =>
    day.stops.flatMap((to, index): Leg[] => {
      const from = previous;
      previous = to;
      if (!from) return [];

      const key = commuteKey(from.id, to.id);
      const commute: Commute | undefined = trip.commutes[key];
      const customLabel = commute?.customLabel?.trim();
      return [
        {
          key,
          from,
          to,
          isDayCommute: index === 0,
          mode: commute?.mode ?? "DRIVE",
          ...(customLabel && { customLabel }),
          time: legTime(from, to, commute, routes),
        },
      ];
    }),
  );
}

export type DayTravel = {
  minutes: number; // only the known times
  loading: boolean; // at least one leg has not loaded yet
  missing: number; // legs without a time, not counting those still loading
};

/** Adds up legs from `tripLegs`: one day's list, which includes its day commute, or the whole trip's with `.flat()`. */
export function dayTravel(legs: Leg[]): DayTravel {
  return {
    minutes: legs.reduce((total, { time }) => total + (time.kind === "known" ? time.minutes : 0), 0),
    loading: legs.some(({ time }) => time.kind === "loading"),
    missing: legs.filter(({ time }) => time.kind === "missing").length,
  };
}
