"use client";

import { PhotoCard } from "@/components/ui/photo-card";
import type { Stop } from "@/core/trip";
import { usePlace } from "@/store/use-place";

/** Shows the stop's own name, because the user may have changed it. */
export function PlaceCard({ stop }: { stop: Stop }) {
  const photo = usePlace(stop.placeId)?.photo;
  return (
    <PhotoCard
      title={stop.label}
      subtitle={stop.note?.trim()}
      // The name is already on the card.
      photo={photo && { src: photo.url, alt: "" }}
      sizes="172px"
      className="h-[122px] w-stop-card shrink-0"
    />
  );
}
