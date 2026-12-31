"use client";

import { useEffect, useState } from "react";
import { tripDates } from "@/core/dates";
import type { StopPosition } from "@/core/edit-stops";
import { tripStays } from "@/core/stays";
import { formatDay } from "@/lib/format-date";
import { useTripStore } from "@/store/use-trip-store";
import { AddPlaceDialog } from "./add-place-dialog";
import { DayPanel } from "./day-panel";
import { EditPlaceDialog } from "./edit-place-dialog";
import { stopElementId } from "./place-card";

type PopUp =
  | { kind: "add"; position: StopPosition; dayName: string }
  | { kind: "edit"; stopId: string };

function focusCard(stopId: string) {
  const card = document.getElementById(stopElementId(stopId));
  card?.focus({ preventScroll: true });
  card?.scrollIntoView({ block: "nearest", inline: "center" });
}

export function PlannerBoard() {
  const trip = useTripStore((state) => state.trip);
  const [popUp, setPopUp] = useState<PopUp | null>(null);

  // Next.js can hide this page and show it again later, and then no pop-up should be open.
  useEffect(() => () => setPopUp(null), []);

  if (!trip) return null;

  const dates = tripDates(trip);
  const stays = tripStays(trip);
  const firstDayWithPlaces = trip.days.findIndex((day) => day.stops.length > 0);
  const editedStop =
    popUp?.kind === "edit"
      ? trip.days.flatMap((day) => day.stops).find((stop) => stop.id === popUp.stopId)
      : undefined;
  return (
    <div className="flex flex-col gap-2.5">
      {trip.days.map((day, index) => {
        const date = dates?.[index].date;
        const name = date ? formatDay(date) : `Day ${index + 1}`;
        return (
          <DayPanel
            key={day.id}
            day={day}
            name={name}
            date={date}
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
          onAdded={focusCard}
        />
      )}
      {editedStop && <EditPlaceDialog stop={editedStop} onClose={() => setPopUp(null)} />}
    </div>
  );
}
