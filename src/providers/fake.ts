import type { RouteRequest } from "@/core/legs";
import { FAILING_PLACE_ID, FAKE_PLACES, NO_ROUTE_PLACE_ID, SLOW_PLACE_ID } from "./fake-places";
import type { PlaceDetails, PlaceProvider, RouteProvider } from "./types";

export const FAKE_DELAY_MS = 300;
export const FAKE_SLOW_DELAY_MS = 3000;

const KM_PER_HOUR: Record<RouteRequest["mode"], number> = { DRIVE: 40, TRANSIT: 25, BICYCLE: 15, WALK: 5 };

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function findPlace(placeId: string): PlaceDetails {
  const place = FAKE_PLACES.find((candidate) => candidate.placeId === placeId);
  if (!place) throw new Error(`Unknown fake place: ${placeId}`);
  return place;
}

/** Straight-line distance, which is close enough for sample data. */
function metersBetween(from: PlaceDetails, to: PlaceDetails): number {
  const metersPerDegree = 111_320;
  const north = (to.location.lat - from.location.lat) * metersPerDegree;
  const averageLat = ((from.location.lat + to.location.lat) / 2) * (Math.PI / 180);
  const east = (to.location.lng - from.location.lng) * metersPerDegree * Math.cos(averageLat);
  return Math.round(Math.hypot(north, east));
}

/** Searching for "slow" takes longer, and searching for "fail" fails. */
export const fakePlaceProvider: PlaceProvider = {
  async search(query, { nearPlaceId, signal } = {}) {
    const text = query.trim().toLowerCase();
    await wait(text === "slow" ? FAKE_SLOW_DELAY_MS : FAKE_DELAY_MS, signal);
    if (text === "fail") throw new Error("Fake search failure");
    if (!text) return [];

    const matches = FAKE_PLACES.filter(({ label, address }) => `${label} ${address}`.toLowerCase().includes(text));
    const near = FAKE_PLACES.find((place) => place.placeId === nearPlaceId);
    if (near) matches.sort((a, b) => metersBetween(near, a) - metersBetween(near, b));
    return matches.map(({ placeId, label, address }) => ({ placeId, label, address }));
  },

  async getPlace(placeId, { signal } = {}) {
    await wait(placeId === SLOW_PLACE_ID ? FAKE_SLOW_DELAY_MS : FAKE_DELAY_MS, signal);
    if (placeId === FAILING_PLACE_ID) throw new Error("Fake place failure");
    return findPlace(placeId);
  },
};

export const fakeRouteProvider: RouteProvider = {
  async getRoute({ fromPlaceId, toPlaceId, mode }) {
    const ends = [fromPlaceId, toPlaceId];
    await wait(ends.includes(SLOW_PLACE_ID) ? FAKE_SLOW_DELAY_MS : FAKE_DELAY_MS);
    if (ends.includes(FAILING_PLACE_ID)) throw new Error("Fake route failure");
    if (ends.includes(NO_ROUTE_PLACE_ID)) return null;

    const meters = metersBetween(findPlace(fromPlaceId), findPlace(toPlaceId));
    return { meters, minutes: Math.max(1, Math.round((meters / 1000 / KM_PER_HOUR[mode]) * 60)) };
  },
};
