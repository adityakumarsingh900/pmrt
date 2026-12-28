import { tripDocSchema, type TripDoc } from "@/core/trip";

export const TRIP_KEY = "pmrt.trip";
export const BACKUP_KEY = "pmrt.trip.backup";

export type LoadResult = { kind: "empty" } | { kind: "loaded"; trip: TripDoc } | { kind: "invalid" };
export type TripStorage = {
  load(): LoadResult;
  /** Returns false when the trip is invalid or the browser refuses to store it. The last saved trip is then kept. */
  save(trip: TripDoc): boolean;
};
type KeyValueStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function parseTrip(text: string): TripDoc | undefined {
  try {
    return tripDocSchema.safeParse(JSON.parse(text)).data;
  } catch {
    return undefined; // not JSON
  }
}

/** Takes a function because reading `window.localStorage` itself throws when the browser blocks storage. */
export function createTripStorage(getStorage: () => KeyValueStorage): TripStorage {
  return {
    load() {
      let text: string | null;
      try {
        text = getStorage().getItem(TRIP_KEY);
      } catch {
        return { kind: "empty" };
      }
      if (text === null) return { kind: "empty" };

      const trip = parseTrip(text);
      if (trip) return { kind: "loaded", trip };

      try {
        // Keep the data for recovery. The original is removed only after the copy succeeds.
        getStorage().setItem(BACKUP_KEY, text);
        getStorage().removeItem(TRIP_KEY);
      } catch {}
      return { kind: "invalid" };
    },

    save(trip) {
      const result = tripDocSchema.safeParse(trip);
      if (!result.success) return false;
      try {
        getStorage().setItem(TRIP_KEY, JSON.stringify(result.data));
        return true;
      } catch {
        return false;
      }
    },
  };
}
