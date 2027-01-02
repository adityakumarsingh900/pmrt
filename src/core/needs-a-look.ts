import { dayTravel, tripLegs, type Leg, type RouteResults } from "./legs";
import { dayPace } from "./pace";
import { stayBlocks } from "./stay-blocks";
import { tripStays } from "./stays";
import type { TripDoc } from "./trip";

export type NeedsALookItem = { dayId: string; dayIndex: number } & (
  | { kind: "noHotel" }
  | { kind: "packed" }
  | { kind: "missingTime"; leg: Leg }
);

/**
 * Nights without a hotel, then packed days, then legs without a time, each in trip order.
 * Anything still loading is left out.
 */
export function needsALook(trip: Pick<TripDoc, "days" | "commutes">, routes: RouteResults): NeedsALookItem[] {
  const legsByDay = tripLegs(trip, routes);
  const gaps = stayBlocks(tripStays(trip)).filter((block) => block.kind === "gap");

  return [
    ...gaps.flatMap(({ fromDay, toDay }) =>
      trip.days
        .slice(fromDay, toDay)
        .map((day, index): NeedsALookItem => ({ kind: "noHotel", dayId: day.id, dayIndex: fromDay + index })),
    ),
    ...trip.days.flatMap((day, dayIndex): NeedsALookItem[] =>
      dayPace(dayTravel(legsByDay[dayIndex]), day.stops.length) === "packed"
        ? [{ kind: "packed", dayId: day.id, dayIndex }]
        : [],
    ),
    ...trip.days.flatMap((day, dayIndex) =>
      legsByDay[dayIndex]
        .filter((leg) => leg.time.kind === "missing")
        .map((leg): NeedsALookItem => ({ kind: "missingTime", dayId: day.id, dayIndex, leg })),
    ),
  ];
}
