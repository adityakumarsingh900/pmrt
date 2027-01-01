"use client";

import { useDroppable } from "@dnd-kit/core";
import type { ReactNode } from "react";
import type { GapData, RowData } from "./gap-collision";

// dnd-kit redraws every component that uses its hooks when the target changes.
// So these draw almost nothing themselves, and a long trip stays fast.

/** The part of a day where cards can be dropped. It fills the space beside the date. */
export function DropRow({ dayId, children }: { dayId: string; children: ReactNode }) {
  const data: RowData = { dayId };
  const { setNodeRef } = useDroppable({ id: `row-${dayId}`, data });
  return (
    <div ref={setNodeRef} className="flex min-w-0 flex-1">
      {children}
    </div>
  );
}

type DropGapProps = {
  dayId: string;
  /** 0 is before the first card. */
  index: number;
  /** The cards on both sides, if any. Dropping one of them here changes nothing, so then no line shows. */
  previousStopId?: string;
  nextStopId?: string;
};

/** Covers its parent, which must be `relative`, and shows a line in its centre while a card is over it. */
export function DropGap({ dayId, index, previousStopId, nextStopId }: DropGapProps) {
  const data: GapData = { dayId, index };
  // Not the index, which would register all later gaps again when a card is added or removed.
  const id = nextStopId ? `gap-before-${nextStopId}` : `gap-end-${dayId}`;
  const { setNodeRef, isOver, active } = useDroppable({ id, data });
  const showLine = isOver && active?.id !== previousStopId && active?.id !== nextStopId;
  return (
    // Above the copy of the dragged card, which dnd-kit puts at z-index 999.
    <div ref={setNodeRef} className="pointer-events-none absolute inset-0 z-1000 flex justify-center">
      {showLine && (
        // The white edge keeps it clear over the connector.
        <div data-drop-line className="w-1 rounded-full bg-accent ring-2 ring-card" />
      )}
    </div>
  );
}

/** Covers the button of an empty day, which must be in a `relative` parent, and highlights it. */
export function EmptyDayGap({ dayId }: { dayId: string }) {
  const data: GapData = { dayId, index: 0 };
  const { setNodeRef, isOver } = useDroppable({ id: `gap-end-${dayId}`, data });
  return (
    // Above the copy of the dragged card, like the line.
    <div
      ref={setNodeRef}
      data-drop-line={isOver || undefined}
      className={`pointer-events-none absolute inset-0 z-1000 rounded-card ${
        isOver ? "border-2 border-accent bg-accent/15" : ""
      }`}
    />
  );
}
