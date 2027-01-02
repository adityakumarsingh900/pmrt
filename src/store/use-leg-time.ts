"use client";

import { useShallow } from "zustand/react/shallow";
import { timeWithRoute, type Leg, type LegTime } from "@/core/legs";
import { useTripStore } from "./use-trip-store";

/**
 * Takes a leg from `tripLegs(trip, {})`, where every leg that needs a route is still loading.
 * Reads only that leg's route, so an arriving route redraws one connector and not the whole board.
 */
export function useLegTime({ time }: Leg): LegTime {
  return useTripStore(useShallow((state) => timeWithRoute(time, state.routes)));
}
