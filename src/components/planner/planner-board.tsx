"use client";

import {
  DndContext,
  MouseSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from "@dnd-kit/core";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { tripDates } from "@/core/dates";
import { dropPosition } from "@/core/drop-position";
import type { StopPosition } from "@/core/edit-stops";
import { tripLegs } from "@/core/legs";
import { tripStays } from "@/core/stays";
import type { Day } from "@/core/trip";
import { focusAfterDelete } from "@/lib/focus-after-delete";
import { formatDay } from "@/lib/format-date";
import { useTripStore } from "@/store/use-trip-store";
import { AddPlaceDialog } from "./add-place-dialog";
import { CommuteDialog } from "./commute-dialog";
import { addPlaceElementId, DayPanel } from "./day-panel";
import { DeletePlaceDialog } from "./delete-place-dialog";
import { DraggedCard } from "./dragged-card";
import { EditPlaceDialog } from "./edit-place-dialog";
import { nearestGap, type GapData } from "./gap-collision";
import { stopElementId } from "./place-card";
import { TravelRemovedMessage } from "./travel-removed-message";

type PopUp =
  | { kind: "add"; position: StopPosition; dayName: string }
  | { kind: "edit" | "delete"; stopId: string }
  | { kind: "commute"; legKey: string };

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

function focusAndShow(elementId: string) {
  const element = document.getElementById(elementId);
  element?.focus({ preventScroll: true });
  element?.scrollIntoView({ block: "nearest", inline: "center" });
}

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

export function PlannerBoard() {
  const trip = useTripStore((state) => state.trip);
  const deleteStop = useTripStore((state) => state.deleteStop);
  const dismissCustomTravelRemoved = useTripStore((state) => state.dismissCustomTravelRemoved);
  const moveStop = useTripStore((state) => state.moveStop);
  // Only the mouse: on touch screens, swiping scrolls.
  const sensors = useSensors(useSensor(MouseSensor, DRAG_START));
  const [popUp, setPopUp] = useState<PopUp | null>(null);

  // Next.js can hide this page and show it again later, and then no pop-up should be open.
  useEffect(() => () => setPopUp(null), []);
  // Not in the message itself: development mode runs effects twice, which would dismiss it at once.
  useEffect(() => () => dismissCustomTravelRemoved(), [dismissCustomTravelRemoved]);

  if (!trip) return null;

  const dates = tripDates(trip);
  const stays = tripStays(trip);
  // Without routes, or every arriving route would redraw the whole board. Each connector reads its own.
  const legs = tripLegs(trip, {});
  const dayName = (index: number) => {
    const date = dates?.[index].date;
    return date ? formatDay(date) : `Day ${index + 1}`;
  };

  // The card that the edit pop-up or the delete confirmation is about.
  const openStopId =
    popUp?.kind === "edit" || popUp?.kind === "delete" ? popUp.stopId : undefined;
  const openDayIndex = trip.days.findIndex((day) =>
    day.stops.some((stop) => stop.id === openStopId),
  );
  const openStop = trip.days[openDayIndex]?.stops.find((stop) => stop.id === openStopId);
  const openLeg =
    popUp?.kind === "commute" ? legs.flat().find(({ key }) => key === popUp.legKey) : undefined;

  function dropCard({ active, over }: DragEndEvent) {
    if (!trip || !over) return;
    const stopId = String(active.id);
    const position = dropPosition(trip, stopId, over.data.current as GapData);
    if (position) moveStop(stopId, position);
  }

  function deletePlace(day: Day, stopId: string) {
    const nextStopId = focusAfterDelete(day.stops, stopId);
    // The card and the pop-ups must be gone before focus moves.
    flushSync(() => {
      deleteStop(stopId);
      setPopUp(null);
    });
    focusAndShow(nextStopId ? stopElementId(nextStopId) : addPlaceElementId(day.id));
  }

  return (
    <div className="flex flex-col gap-2.5">
      <DndContext
        id="planner-board"
        sensors={sensors}
        collisionDetection={nearestGap}
        accessibility={ACCESSIBILITY}
        autoScroll={AUTO_SCROLL}
        onDragEnd={dropCard}
        onDragCancel={ignoreClickOfCancelledDrag}
      >
        {trip.days.map((day, index) => {
          const name = dayName(index);
          return (
            <DayPanel
              key={day.id}
              day={day}
              name={name}
              date={dates?.[index].date}
              stay={stays[index]}
              legs={legs[index]}
              onAdd={(stopIndex) =>
                setPopUp({
                  kind: "add",
                  position: { dayId: day.id, index: stopIndex },
                  dayName: name,
                })
              }
              onEdit={(stopId) => setPopUp({ kind: "edit", stopId })}
              onDelete={(stopId) => setPopUp({ kind: "delete", stopId })}
              onEditTravel={(leg) => setPopUp({ kind: "commute", legKey: leg.key })}
            />
          );
        })}
        <DraggedCard />
      </DndContext>
      {popUp?.kind === "add" && (
        <AddPlaceDialog
          position={popUp.position}
          dayName={popUp.dayName}
          nearPlaceId={trip.destination.placeId}
          onClose={() => setPopUp(null)}
          onAdded={(stopId) => focusAndShow(stopElementId(stopId))}
        />
      )}
      {popUp?.kind === "edit" && openStop && (
        <EditPlaceDialog
          stop={openStop}
          dayName={dayName(openDayIndex)}
          onClose={() => setPopUp(null)}
          onDelete={() => deletePlace(trip.days[openDayIndex], openStop.id)}
        />
      )}
      {popUp?.kind === "delete" && openStop && (
        <DeletePlaceDialog
          open
          label={openStop.label}
          dayName={dayName(openDayIndex)}
          onKeep={() => setPopUp(null)}
          onDelete={() => deletePlace(trip.days[openDayIndex], openStop.id)}
        />
      )}
      {openLeg && (
        <CommuteDialog
          leg={openLeg}
          commute={trip.commutes[openLeg.key]}
          onClose={() => setPopUp(null)}
        />
      )}
      <TravelRemovedMessage />
    </div>
  );
}
