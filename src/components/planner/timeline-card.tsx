import Image from "next/image";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { IconButton } from "@/components/ui/icon-button";
import { ArrowDownIcon, ArrowUpIcon, TrashIcon } from "@/components/ui/icons";
import type { Stop } from "@/core/trip";
import { usePlace } from "@/store/use-place";
import { stopElementId } from "./place-card";

export type MoveDirection = "up" | "down";

/** Lets a move find the button again when the card is on another day. */
export const moveButtonId = (stopId: string, direction: MoveDirection) =>
  `move-${direction}-${stopId}`;

type TimelineCardProps = {
  stop: Stop;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMove: (direction: MoveDirection) => void;
  onEdit: () => void;
  /** Ask for confirmation here. */
  onDelete: () => void;
};

export function TimelineCard({
  stop,
  canMoveUp,
  canMoveDown,
  onMove,
  onEdit,
  onDelete,
}: TimelineCardProps) {
  const photoUrl = usePlace(stop.placeId)?.photo?.url;
  // The address and not a flag, so a different photo is still tried.
  const [failedUrl, setFailedUrl] = useState<string>();
  const note = stop.note?.trim();

  return (
    // On narrow phones the controls go below the name, which would otherwise have no room.
    <Card className="relative flex flex-col gap-1 p-2.5 min-[390px]:flex-row min-[390px]:items-center min-[390px]:gap-2">
      {/* As high as the photo from the start, so the page does not move when photos arrive. */}
      <div
        className={`flex min-w-0 items-center gap-2.5 min-[390px]:flex-1 ${stop.placeId ? "min-h-15" : ""}`}
      >
        {photoUrl && photoUrl !== failedUrl && (
          <span className="relative size-15 shrink-0 overflow-hidden rounded-button">
            <Image
              src={photoUrl}
              // The name is already on the card.
              alt=""
              fill
              sizes="60px"
              className="object-cover"
              onError={() => setFailedUrl(photoUrl)}
            />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-16 font-semibold wrap-anywhere">{stop.label}</p>
          {note && <p className="truncate text-14 text-ink-soft">{note}</p>}
        </div>
      </div>
      <button
        id={stopElementId(stop.id)}
        type="button"
        aria-label={`Edit ${stop.label}`}
        onClick={onEdit}
        className="absolute inset-0 cursor-pointer rounded-card hover:bg-ink/8 active:bg-ink/8"
      />
      {/* `relative` puts the controls above the card's button. No wider than they are, so taps
          beside them still open the card. */}
      <div className="relative flex shrink-0 self-end min-[390px]:self-auto">
        {/* Not `disabled`: that would drop keyboard focus when the card reaches the end of the trip. */}
        <IconButton
          id={moveButtonId(stop.id, "up")}
          label={`Move up ${stop.label}`}
          aria-disabled={!canMoveUp}
          onClick={canMoveUp ? () => onMove("up") : undefined}
          className="touch-manipulation"
        >
          <ArrowUpIcon />
        </IconButton>
        <IconButton
          id={moveButtonId(stop.id, "down")}
          label={`Move down ${stop.label}`}
          aria-disabled={!canMoveDown}
          onClick={canMoveDown ? () => onMove("down") : undefined}
          className="touch-manipulation"
        >
          <ArrowDownIcon />
        </IconButton>
        <IconButton label={`Delete ${stop.label}`} onClick={onDelete}>
          <TrashIcon />
        </IconButton>
      </div>
    </Card>
  );
}
