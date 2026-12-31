"use client";

import { PhotoCard } from "@/components/ui/photo-card";
import type { Stop } from "@/core/trip";
import { usePlace } from "@/store/use-place";

/** For moving focus to a stop's card. */
export function stopElementId(stopId: string): string {
  return `stop-${stopId}`;
}

/** Shows the stop's own name, because the user may have changed it. */
export function PlaceCard({ stop }: { stop: Stop }) {
  const photo = usePlace(stop.placeId)?.photo;
  return (
    // The corners are for the focus ring.
    <div id={stopElementId(stop.id)} tabIndex={-1} className="shrink-0 rounded-card">
      <PhotoCard
        title={stop.label}
        subtitle={stop.note?.trim()}
        // The name is already on the card.
        photo={photo && { src: photo.url, alt: "" }}
        sizes="172px"
        className="h-[122px] w-stop-card"
      />
    </div>
  );
}
