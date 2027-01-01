"use client";

import { DragOverlay, useDndContext } from "@dnd-kit/core";
import { useTripStore } from "@/store/use-trip-store";
import { PlaceCardFace } from "./place-card";

/** The copy of the dragged card under the pointer. Keep it mounted inside `DndContext`. */
export function DraggedCard() {
  const activeId = useDndContext().active?.id;
  const stop = useTripStore(({ trip }) => {
    if (activeId === undefined) return undefined;
    return trip?.days.flatMap((day) => day.stops).find(({ id }) => id === activeId);
  });
  return (
    // It takes pointer events, so the connectors below it do not open their previews.
    <DragOverlay dropAnimation={null} className="cursor-grabbing">
      {stop && <PlaceCardFace stop={stop} />}
    </DragOverlay>
  );
}
