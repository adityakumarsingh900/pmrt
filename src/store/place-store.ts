import { createStore } from "zustand/vanilla";
import type { PlaceDetails, PlaceProvider } from "@/providers/types";

export type PlaceState = {
  /** Kept in memory for the session only. A place is missing while it loads and after a failure. */
  places: Readonly<Record<string, PlaceDetails | undefined>>;
  /**
   * Looks the place up unless it is stored. Calls made while it loads share one lookup.
   * Never rejects: a failure gives `undefined`, and the next call tries again.
   */
  request(placeId: string): Promise<PlaceDetails | undefined>;
};

export function createPlaceStore(provider: PlaceProvider) {
  return createStore<PlaceState>()((set, get) => {
    const running = new Map<string, Promise<PlaceDetails | undefined>>();

    async function lookUp(placeId: string): Promise<PlaceDetails | undefined> {
      try {
        const place = await provider.getPlace(placeId);
        set((state) => ({ places: { ...state.places, [placeId]: place } }));
        return place;
      } catch {
        return undefined; // Nothing is stored, so the next request tries again.
      }
    }

    return {
      places: {},

      request(placeId) {
        const stored = get().places[placeId];
        if (stored) return Promise.resolve(stored);

        let lookup = running.get(placeId);
        if (!lookup) {
          lookup = lookUp(placeId).finally(() => running.delete(placeId));
          running.set(placeId, lookup);
        }
        return lookup;
      },
    };
  });
}
