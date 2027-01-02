import { withTimeout } from "@/lib/with-timeout";
import { requestPlace } from "./use-place";
import { currentTrip, whenTravelLoaded } from "./use-trip-store";

export const PRINT_WAIT_MS = 3000;

/** Also loads the photos that are not on screen yet, which are lazy. Ignores those that fail. */
async function loadShownPhotos(): Promise<void> {
  // The planner can still be in `main`, hidden.
  const photos = [...document.querySelectorAll<HTMLImageElement>("main img")].filter((photo) =>
    photo.checkVisibility(),
  );
  await Promise.allSettled(
    photos.map((photo) => {
      photo.loading = "eager";
      return photo.decode();
    }),
  );
}

async function loadPlaces(): Promise<void> {
  const stops = currentTrip()?.days.flatMap((day) => day.stops) ?? [];
  const placeIds = new Set(stops.flatMap(({ placeId }) => placeId ?? []));
  await Promise.all([...placeIds].map(requestPlace));
  // React draws the new photos before the next task.
  await new Promise((resolve) => setTimeout(resolve, 0));
}

/** Waits for the trip's travel times and photos, but never longer than `PRINT_WAIT_MS`. Never rejects. */
export async function waitForPrint(): Promise<void> {
  const limit = new AbortController();
  await withTimeout(
    Promise.allSettled([
      whenTravelLoaded(limit.signal),
      // Right away too, so one slow place does not hold up the photos of the others.
      loadShownPhotos(),
      loadPlaces().then(loadShownPhotos),
    ]),
    PRINT_WAIT_MS,
  );
  limit.abort();
}
