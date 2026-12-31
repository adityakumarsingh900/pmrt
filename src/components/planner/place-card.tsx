"use client";

import { IconButton } from "@/components/ui/icon-button";
import { TrashIcon } from "@/components/ui/icons";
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
  /** Ask for confirmation here. */
  onDelete: () => void;
};

/** Shows the stop's own name, because the user may have changed it. */
export function PlaceCard({ stop, onEdit, onDelete }: PlaceCardProps) {
  const photo = usePlace(stop.placeId)?.photo;
  return (
    <PhotoCard
      title={stop.label}
      subtitle={stop.note?.trim()}
      // The name is already on the card.
      photo={photo && { src: photo.url, alt: "" }}
      sizes="172px"
      className="group h-[122px] w-stop-card shrink-0"
    >
      <button
        id={stopElementId(stop.id)}
        type="button"
        aria-label={`Edit ${stop.label}`}
        onClick={onEdit}
        className="absolute inset-0 cursor-pointer rounded-card hover:bg-ink/8 active:bg-ink/8"
      />
      {/* Transparent and not `hidden`, so Tab still reaches it. While it cannot be seen, clicks and
          taps go to the card. Touch screens have no hover, so there Delete is in the edit pop-up. */}
      <div className="pointer-events-none absolute top-1.5 right-1.5 opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 group-has-focus-visible:pointer-events-auto group-has-focus-visible:opacity-100">
        <IconButton label={`Delete ${stop.label}`} variant="surface" onClick={onDelete}>
          <TrashIcon />
        </IconButton>
      </div>
    </PhotoCard>
  );
}
