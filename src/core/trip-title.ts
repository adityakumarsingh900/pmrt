import type { TripDoc } from "./trip";

/** The name to show for a trip, because its own title may be blank. */
export function tripTitle(trip: Pick<TripDoc, "title" | "destination">): string {
  return trip.title.trim() || `Trip to ${trip.destination.label}`;
}
