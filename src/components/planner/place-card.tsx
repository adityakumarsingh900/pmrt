"use client";

import { PhotoCard } from "@/components/ui/photo-card";
import type { Stop } from "@/core/trip";
import { usePlace } from "@/store/use-place";

/** For moving focus to a stop's card. */
export function stopElementId(stopId: string): string {
  return `stop-${stopId}`;
}

type PlaceCardProps = {
  stop: Stop;
  onEdit: () => void;
};

/** Shows the stop's own name, because the user may have changed it. */
export function PlaceCard({ stop, onEdit }: PlaceCardProps) {
  const photo = usePlace(stop.placeId)?.photo;
  return (
    <PhotoCard
      title={stop.label}
      subtitle={stop.note?.trim()}
      // The name is already on the card.
      photo={photo && { src: photo.url, alt: "" }}
      sizes="172px"
      className="h-[122px] w-stop-card shrink-0"
    >
      <button
        id={stopElementId(stop.id)}
        type="button"
        aria-label={`Edit ${stop.label}`}
        onClick={onEdit}
        className="absolute inset-0 cursor-pointer rounded-card hover:bg-ink/8 active:bg-ink/8"
      />
    </PhotoCard>
  );
}
