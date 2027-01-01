"use client";

import { routeKey, routeTime, type Leg, type LegTime } from "@/core/legs";
import { useTripStore } from "./use-trip-store";

/**
 * Takes a leg from `tripLegs(trip, {})`, where every leg that needs a route is still loading.
 * Reads only that leg's route, so an arriving route redraws one connector and not the whole board.
 */
export function useLegTime({ time }: Leg): LegTime {
  const request = time.kind === "loading" ? time.request : undefined;
  const route = useTripStore((state) => (request ? state.routes[routeKey(request)] : undefined));
  return request ? routeTime(request, route) : time;
}
