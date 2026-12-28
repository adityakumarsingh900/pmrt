import type { TripDoc } from "./trip";

/** Returns the same trip when the title is unchanged. An empty title is allowed. */
export function renameTrip(trip: TripDoc, title: string): TripDoc {
  return title === trip.title ? trip : { ...trip, title };
}
