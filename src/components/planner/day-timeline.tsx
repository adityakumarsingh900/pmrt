import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import type { TripDoc } from "@/core/trip";
import { currentTrip, useTripStore } from "@/store/use-trip-store";
import type { DayLayoutProps } from "./day-layout";
import { moveButtonId, type MoveDirection } from "./timeline-card";
import { TimelineDay } from "./timeline-day";
import { TravelRemovedMessage } from "./travel-removed-message";

type LastMove = {
  trip: TripDoc | null;
  text: string;
  /** Whether the pressed button is in the lower half of the screen. */
  isLow: boolean;
};

/** The phone layout: the cards of each day below each other, with Move buttons instead of dragging. */
export function DayTimeline({ days, onAdd, onEdit, onDelete, onEditTravel }: DayLayoutProps) {
  const trip = useTripStore((state) => state.trip);
  const moveStopUp = useTripStore((state) => state.moveStopUp);
  const moveStopDown = useTripStore((state) => state.moveStopDown);
  // With the trip it is about, so the text goes away at the next change.
  const [lastMove, setLastMove] = useState<LastMove | null>(null);

  // Next.js can hide this page and show it again later, and then the move is old news.
  useEffect(() => () => setLastMove(null), []);

  function describeMove(movedTrip: TripDoc | null, stopId: string) {
    for (const [dayIndex, { stops }] of (movedTrip?.days ?? []).entries()) {
      const index = stops.findIndex((stop) => stop.id === stopId);
      if (index === -1) continue;
      const { label } = stops[index];
      return `${label} moved to ${days[dayIndex].name}, place ${index + 1} of ${stops.length}`;
    }
    return "";
  }

  /** The pressed button keeps focus and its place on the screen, so a second tap moves the same card again. */
  function moveCard(stopId: string, direction: MoveDirection) {
    const buttonId = moveButtonId(stopId, direction);
    const topOf = (element: HTMLElement | null) => element?.getBoundingClientRect().top ?? 0;
    const topBefore = topOf(document.getElementById(buttonId));
    flushSync(() => {
      if (direction === "up") moveStopUp(stopId);
      else moveStopDown(stopId);
      const movedTrip = currentTrip();
      setLastMove({
        trip: movedTrip,
        text: describeMove(movedTrip, stopId),
        isLow: topBefore > window.innerHeight / 2,
      });
    });
    // Looked up again, because a card that changes day is a new element.
    const button = document.getElementById(buttonId);
    button?.focus({ preventScroll: true });
    window.scrollBy({ top: topOf(button) - topBefore, behavior: "instant" });
  }

  return (
    <>
      {/* Always in the page, because screen readers can miss a status that arrives with its text. */}
      <p role="status" className="sr-only">
        {lastMove?.trip === trip && lastMove?.text}
      </p>
      {days.map((plannerDay, index) => (
        <TimelineDay
          key={plannerDay.day.id}
          {...plannerDay}
          isFirstDay={index === 0}
          isLastDay={index === days.length - 1}
          onAdd={(position) => onAdd(plannerDay, position)}
          onMove={moveCard}
          onEdit={onEdit}
          onDelete={onDelete}
          onEditTravel={onEditTravel}
        />
      ))}
      {/* Away from the pressed button, or a quick second tap would hit the message's Undo. */}
      <TravelRemovedMessage atTop={lastMove?.isLow} />
    </>
  );
}
