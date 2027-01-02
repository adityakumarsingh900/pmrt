import type { TripDoc } from "./trip";

/** Keeps the text exactly as typed. Returns the same trip when it is unchanged. */
export function setNotes(trip: TripDoc, notes: string): TripDoc {
  return notes === trip.notes ? trip : { ...trip, notes };
}
