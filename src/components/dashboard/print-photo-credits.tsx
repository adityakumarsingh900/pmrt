"use client";

import { usedPhotos } from "@/content/photos";
import { usePlacePhotoUrls } from "@/store/use-place";
import { useTripStore } from "@/store/use-trip-store";

/** Only on paper. Names the trip's own photos, with the addresses written out because links do not work there. */
export function PrintPhotoCredits() {
  const days = useTripStore((state) => state.trip?.days);
  const placeIds = days?.flatMap((day) => day.stops.flatMap((stop) => stop.placeId ?? [])) ?? [];
  const photos = usedPhotos(usePlacePhotoUrls(placeIds));

  if (photos.length === 0) return null;

  return (
    <footer className="hidden text-13 wrap-anywhere text-ink-soft print:block">
      <p className="print:break-after-avoid">Photos from Wikimedia Commons, cropped</p>
      <ul>
        {photos.map((photo) => (
          <li key={photo.src} className="mt-1 print:break-inside-avoid">
            {photo.title} by {photo.author}, {photo.licence}. Source: {photo.sourceUrl} Licence:{" "}
            {photo.licenceUrl}
          </li>
        ))}
      </ul>
    </footer>
  );
}
