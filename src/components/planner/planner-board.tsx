"use client";

import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { tripDates } from "@/core/dates";
import type { StopPosition } from "@/core/edit-stops";
import { tripStays } from "@/core/stays";
import type { Day } from "@/core/trip";
import { focusAfterDelete } from "@/lib/focus-after-delete";
import { formatDay } from "@/lib/format-date";
import { useTripStore } from "@/store/use-trip-store";
import { AddPlaceDialog } from "./add-place-dialog";
import { addPlaceElementId, DayPanel } from "./day-panel";
import { EditPlaceDialog } from "./edit-place-dialog";
import { stopElementId } from "./place-card";

type PopUp =
  | { kind: "add"; position: StopPosition; dayName: string }
  | { kind: "edit"; stopId: string };

function focusAndShow(elementId: string) {
  const element = document.getElementById(elementId);
  element?.focus({ preventScroll: true });
  element?.scrollIntoView({ block: "nearest", inline: "center" });
}

export function PlannerBoard() {
  const trip = useTripStore((state) => state.trip);
  const deleteStop = useTripStore((state) => state.deleteStop);
  const [popUp, setPopUp] = useState<PopUp | null>(null);

  // Next.js can hide this page and show it again later, and then no pop-up should be open.
  useEffect(() => () => setPopUp(null), []);

  if (!trip) return null;

  const dates = tripDates(trip);
  const stays = tripStays(trip);
  const firstDayWithPlaces = trip.days.findIndex((day) => day.stops.length > 0);
  const dayName = (index: number) => {
    const date = dates?.[index].date;
    return date ? formatDay(date) : `Day ${index + 1}`;
  };

  const editedStopId = popUp?.kind === "edit" ? popUp.stopId : undefined;
  const editedDayIndex = trip.days.findIndex((day) =>
    day.stops.some((stop) => stop.id === editedStopId),
  );
  const editedStop = trip.days[editedDayIndex]?.stops.find((stop) => stop.id === editedStopId);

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
      {trip.days.map((day, index) => {
        const name = dayName(index);
        return (
          <DayPanel
            key={day.id}
            day={day}
            name={name}
            date={dates?.[index].date}
            stay={stays[index]}
            startsTrip={index === firstDayWithPlaces}
            onAdd={(stopIndex) =>
              setPopUp({
                kind: "add",
                position: { dayId: day.id, index: stopIndex },
                dayName: name,
              })
            }
            onEdit={(stopId) => setPopUp({ kind: "edit", stopId })}
          />
        );
      })}
      {popUp?.kind === "add" && (
        <AddPlaceDialog
          position={popUp.position}
          dayName={popUp.dayName}
          nearPlaceId={trip.destination.placeId}
          onClose={() => setPopUp(null)}
          onAdded={(stopId) => focusAndShow(stopElementId(stopId))}
        />
      )}
      {editedStop && (
        <EditPlaceDialog
          stop={editedStop}
          dayName={dayName(editedDayIndex)}
          onClose={() => setPopUp(null)}
          onDelete={() => deletePlace(trip.days[editedDayIndex], editedStop.id)}
        />
      )}
    </div>
  );
}
