import { createStore } from "zustand/vanilla";
import type { PlaceDetails, PlaceProvider } from "@/providers/types";

export type PlaceState = {
  /** Kept in memory for the session only. A place is missing while it loads and after a failure. */
  places: Readonly<Record<string, PlaceDetails | undefined>>;
  /** Looks the place up unless it is stored or already loading. After a failure, the next call tries again. */
  request(placeId: string): void;
};

export function createPlaceStore(provider: PlaceProvider) {
  return createStore<PlaceState>()((set, get) => {
    const running = new Set<string>();

    async function requestPlace(placeId: string) {
      running.add(placeId);
      try {
        const place = await provider.getPlace(placeId);
        set((state) => ({ places: { ...state.places, [placeId]: place } }));
      } catch {
        // Nothing is stored, so the next request tries again.
      } finally {
        running.delete(placeId);
      }
    }

    return {
      places: {},

      request(placeId) {
        if (!get().places[placeId] && !running.has(placeId)) void requestPlace(placeId);
      },
    };
  });
}
