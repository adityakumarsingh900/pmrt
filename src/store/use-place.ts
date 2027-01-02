"use client";

import { useEffect } from "react";
import { useStore } from "zustand";
import { useShallow } from "zustand/react/shallow";
import { fakePlaceProvider } from "@/providers/fake";
import type { PlaceDetails } from "@/providers/types";
import { createPlaceStore } from "./place-store";

const placeStore = createPlaceStore(fakePlaceProvider);

/** Resolves with `undefined` after a failure, and never rejects. The result also reaches `usePlace`. */
export function requestPlace(placeId: string): Promise<PlaceDetails | undefined> {
  return placeStore.getState().request(placeId);
}

/** Returns `undefined` while loading, after a failure, and without a `placeId`. */
export function usePlace(placeId: string | undefined): PlaceDetails | undefined {
  useEffect(() => {
    if (placeId) void requestPlace(placeId);
  }, [placeId]);

  return useStore(placeStore, (state) => (placeId ? state.places[placeId] : undefined));
}

/** The photos that have arrived so far, in the order of `placeIds`. Looks nothing up, unlike `usePlace`. */
export function usePlacePhotoUrls(placeIds: string[]): string[] {
  return useStore(
    placeStore,
    useShallow((state) => placeIds.flatMap((placeId) => state.places[placeId]?.photo?.url ?? [])),
  );
}
