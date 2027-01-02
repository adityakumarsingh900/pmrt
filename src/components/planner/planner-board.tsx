"use client";

import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { tripDates } from "@/core/dates";
import type { StopPosition } from "@/core/edit-stops";
import { tripLegs } from "@/core/legs";
import { tripStays } from "@/core/stays";
import type { Day } from "@/core/trip";
import { focusAfterDelete } from "@/lib/focus-after-delete";
import { dayElementId, dayIdFromHash } from "@/lib/day-link";
import { dayName } from "@/lib/format-date";
import { useMediaQuery } from "@/lib/use-media-query";
import { useTripStore } from "@/store/use-trip-store";
import { AddPlaceDialog } from "./add-place-dialog";
import { CommuteDialog } from "./commute-dialog";
import { DayBoards } from "./day-boards";
import type { PlannerDay } from "./day-layout";
import { addPlaceElementId } from "./day-panel";
import { DayTimeline } from "./day-timeline";
import { DeletePlaceDialog } from "./delete-place-dialog";
import { EditPlaceDialog } from "./edit-place-dialog";
import { stopElementId } from "./place-card";

type PopUp =
  | { kind: "add"; position: StopPosition; dayName: string }
  | { kind: "edit" | "delete"; stopId: string }
  | { kind: "commute"; legKey: string };

function focusAndShow(elementId: string) {
  const element = document.getElementById(elementId);
  element?.focus({ preventScroll: true });
  element?.scrollIntoView({ block: "nearest", inline: "center" });
}

/** Goes to the day that the address names, such as "/planner#day-abc". An unknown day changes nothing. */
function openLinkedDay() {
  const dayId = dayIdFromHash(window.location.hash);
  if (dayId === undefined) return;
  const heading = document.getElementById(dayElementId(dayId));
  heading?.focus({ preventScroll: true });
  // The whole panel, because on desktop the heading is halfway down it.
  heading?.closest("section")?.scrollIntoView({ block: "start" });
  // So that a refresh does not jump to the day again.
  window.history.replaceState(window.history.state, "", window.location.pathname);
}

export function PlannerBoard() {
  const trip = useTripStore((state) => state.trip);
  const deleteStop = useTripStore((state) => state.deleteStop);
  const dismissCustomTravelRemoved = useTripStore((state) => state.dismissCustomTravelRemoved);
  const isWide = useMediaQuery("(min-width: 768px)");
  const [popUp, setPopUp] = useState<PopUp | null>(null);
  const hasTrip = trip !== null;

  // Next.js can hide this page and show it again later, and then no pop-up should be open.
  useEffect(() => () => setPopUp(null), []);
  // Not in the message itself: development mode runs effects twice, which would dismiss it at once.
  useEffect(() => () => dismissCustomTravelRemoved(), [dismissCustomTravelRemoved]);

  // Also runs each time Next.js shows this page again.
  useEffect(() => {
    if (hasTrip) openLinkedDay();
  }, [hasTrip]);

  if (!trip) return null;

  const dates = tripDates(trip);
  const stays = tripStays(trip);
  // Without routes, or every arriving route would redraw the whole board. Each connector reads its own.
  const legs = tripLegs(trip, {});
  const days = trip.days.map(
    (day, index): PlannerDay => ({
      day,
      name: dayName(trip.startDate, index),
      date: dates?.[index].date,
      stay: stays[index],
      legs: legs[index],
    }),
  );

  // The card that the edit pop-up or the delete confirmation is about.
  const openStopId =
    popUp?.kind === "edit" || popUp?.kind === "delete" ? popUp.stopId : undefined;
  const openDayIndex = trip.days.findIndex((day) =>
    day.stops.some((stop) => stop.id === openStopId),
  );
  const openStop = trip.days[openDayIndex]?.stops.find((stop) => stop.id === openStopId);
  const openLeg =
    popUp?.kind === "commute" ? legs.flat().find(({ key }) => key === popUp.legKey) : undefined;

  function deletePlace(day: Day, stopId: string) {
    const nextStopId = focusAfterDelete(day.stops, stopId);
    // The card and the pop-ups must be gone before focus moves.
    flushSync(() => {
      deleteStop(stopId);
      setPopUp(null);
    });
    focusAndShow(nextStopId ? stopElementId(nextStopId) : addPlaceElementId(day.id));
  }

  // Only one of them, because both use the same element ids.
  const DayLayout = isWide ? DayBoards : DayTimeline;

  return (
    <div className="flex flex-col gap-2.5">
      <DayLayout
        days={days}
        onAdd={({ day, name }, index) =>
          setPopUp({ kind: "add", position: { dayId: day.id, index }, dayName: name })
        }
        onEdit={(stopId) => setPopUp({ kind: "edit", stopId })}
        onDelete={(stopId) => setPopUp({ kind: "delete", stopId })}
        onEditTravel={(leg) => setPopUp({ kind: "commute", legKey: leg.key })}
      />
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
          dayName={dayName(trip.startDate, openDayIndex)}
          onClose={() => setPopUp(null)}
          onDelete={() => deletePlace(trip.days[openDayIndex], openStop.id)}
        />
      )}
      {popUp?.kind === "delete" && openStop && (
        <DeletePlaceDialog
          open
          label={openStop.label}
          dayName={dayName(trip.startDate, openDayIndex)}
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
    </div>
  );
}
