"use client";

import { useEffect } from "react";
import { useStore } from "zustand";
import { dayTravel, tripLegs } from "@/core/legs";
import { fakeRouteProvider } from "@/providers/fake";
import { createTripStorage } from "./trip-storage";
import { createTripStore, type TripState } from "./trip-store";

/** `crypto.randomUUID` is missing on plain http, such as when testing on a phone over the local network. */
function createId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

const tripStore = createTripStore({
  storage: createTripStorage(() => window.localStorage),
  routeProvider: fakeRouteProvider,
  createId,
});

export function useTripStore<T>(selector: (state: TripState) => T): T {
  return useStore(tripStore, selector);
}

/** The trip right now, for code that runs just after a change and before the next render. */
export const currentTrip = () => tripStore.getState().trip;

const isTravelLoaded = ({ trip, routes }: TripState) =>
  !trip || !dayTravel(tripLegs(trip, routes).flat()).loading;

/** Resolves once every route of the trip has arrived or failed. Aborting stops the waiting, and it then never resolves. */
export function whenTravelLoaded(signal: AbortSignal): Promise<void> {
  if (isTravelLoaded(tripStore.getState())) return Promise.resolve();
  return new Promise((resolve) => {
    const unsubscribe = tripStore.subscribe((state) => {
      if (!isTravelLoaded(state)) return;
      unsubscribe();
      resolve();
    });
    signal.addEventListener("abort", unsubscribe, { once: true });
  });
}

/** Loads the saved trip after mounting, so the first browser render matches the server's HTML. */
export function useLoadTrip(): void {
  useEffect(() => tripStore.getState().load(), []);
}
