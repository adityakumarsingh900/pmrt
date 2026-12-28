import type { TripDoc } from "./trip";

export function commuteKey(fromStopId: string, toStopId: string): string {
  return `${fromStopId}:${toStopId}`;
}

/** Stops are neighbours in trip order, so a pair can cross days and skip empty ones. */
export function removeBrokenCommutes(trip: TripDoc): TripDoc {
  const stops = trip.days.flatMap((day) => day.stops);
  const pairs = new Set(stops.slice(1).map((stop, index) => commuteKey(stops[index].id, stop.id)));
  const commutes = Object.fromEntries(Object.entries(trip.commutes).filter(([key]) => pairs.has(key)));
  return { ...trip, commutes };
}
