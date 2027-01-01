"use client";

import {
  DndContext,
  MouseSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from "@dnd-kit/core";
import { dropPosition } from "@/core/drop-position";
import { useTripStore } from "@/store/use-trip-store";
import type { DayLayoutProps } from "./day-layout";
import { DayPanel } from "./day-panel";
import { DraggedCard } from "./dragged-card";
import { nearestGap, type GapData } from "./gap-collision";
import { TravelRemovedMessage } from "./travel-removed-message";

// dnd-kit's own texts read out ids and describe keyboard dragging, which does not exist yet.
const SILENT: Announcements = {
  onDragStart: () => undefined,
  onDragOver: () => undefined,
  onDragEnd: () => undefined,
  onDragCancel: () => undefined,
};
const ACCESSIBILITY = { announcements: SILENT, screenReaderInstructions: { draggable: "" } };
// A shorter move is still a click.
const DRAG_START = { activationConstraint: { distance: 6 } };
// Half of dnd-kit's default speed, with which cards near the edge of a row pass too fast to aim.
const AUTO_SCROLL = { acceleration: 5 };

/** Releasing the mouse after Escape is a click when it is over the same card, and that would open the card. */
function ignoreClickOfCancelledDrag() {
  const done = new AbortController();
  const options = { capture: true, signal: done.signal };
  window.addEventListener(
    "click",
    (event) => {
      // 0 is a click by keyboard.
      if (event.detail > 0) event.stopPropagation();
      done.abort();
    },
    options,
  );
  // The mouse can also be released outside the window, and then the next press is a new one.
  window.addEventListener("mousedown", () => done.abort(), options);
}

/** The desktop layout: a row of cards per day, with drag and drop. */
export function DayBoards({ days, onAdd, onEdit, onDelete, onEditTravel }: DayLayoutProps) {
  const trip = useTripStore((state) => state.trip);
  const moveStop = useTripStore((state) => state.moveStop);
  // Only the mouse: on touch screens, swiping scrolls.
  const sensors = useSensors(useSensor(MouseSensor, DRAG_START));

  function dropCard({ active, over }: DragEndEvent) {
    if (!trip || !over) return;
    const stopId = String(active.id);
    const position = dropPosition(trip, stopId, over.data.current as GapData);
    if (position) moveStop(stopId, position);
  }

  return (
    <DndContext
      id="planner-board"
      sensors={sensors}
      collisionDetection={nearestGap}
      accessibility={ACCESSIBILITY}
      autoScroll={AUTO_SCROLL}
      onDragEnd={dropCard}
      onDragCancel={ignoreClickOfCancelledDrag}
    >
      {days.map((plannerDay) => (
        <DayPanel
          key={plannerDay.day.id}
          {...plannerDay}
          onAdd={(index) => onAdd(plannerDay, index)}
          onEdit={onEdit}
          onDelete={onDelete}
          onEditTravel={onEditTravel}
        />
      ))}
      <DraggedCard />
      <TravelRemovedMessage />
    </DndContext>
  );
}
