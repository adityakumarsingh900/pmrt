import type { Route, RouteRequest } from "@/core/legs";

export type PlaceSuggestion = { placeId: string; label: string; address: string };
export type PlaceDetails = PlaceSuggestion & {
  isLodging: boolean;
  location: { lat: number; lng: number };
  photo?: { url: string; attribution: string };
};

/** A rejected promise means the request failed or was aborted. */
export type PlaceProvider = {
  /** Results near `nearPlaceId` come first, but places elsewhere are never left out. */
  search(query: string, options?: { nearPlaceId?: string; signal?: AbortSignal }): Promise<PlaceSuggestion[]>;
  getPlace(placeId: string, options?: { signal?: AbortSignal }): Promise<PlaceDetails>;
};

/** `null` means there is no route. A rejected promise means the request failed. Minutes must be whole. */
export type RouteProvider = {
  getRoute(request: RouteRequest): Promise<Route | null>;
};
