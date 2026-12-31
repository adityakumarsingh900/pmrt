"use client";

import { useEffect } from "react";
import { useStore } from "zustand";
import { fakePlaceProvider } from "@/providers/fake";
import type { PlaceDetails } from "@/providers/types";
import { createPlaceStore } from "./place-store";

const placeStore = createPlaceStore(fakePlaceProvider);

/** Returns `undefined` while loading, after a failure, and without a `placeId`. */
export function usePlace(placeId: string | undefined): PlaceDetails | undefined {
  useEffect(() => {
    if (placeId) placeStore.getState().request(placeId);
  }, [placeId]);

  return useStore(placeStore, (state) => (placeId ? state.places[placeId] : undefined));
}
