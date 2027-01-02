"use client";

import { useShallow } from "zustand/react/shallow";
import { dayTravel, timeWithRoute, type DayTravel, type Leg } from "@/core/legs";
import { useTripStore } from "./use-trip-store";

/** Takes one day's legs from `tripLegs(trip, {})`. Redraws only when that day's total changes. */
export function useDayTravel(legs: Leg[]): DayTravel {
  return useTripStore(
    useShallow((state) =>
      dayTravel(legs.map((leg) => ({ ...leg, time: timeWithRoute(leg.time, state.routes) }))),
    ),
  );
}
