"use client";

import { tripDates } from "@/core/dates";
import { tripStays } from "@/core/stays";
import { useTripStore } from "@/store/use-trip-store";
import { DayPanel } from "./day-panel";

export function PlannerBoard() {
  const trip = useTripStore((state) => state.trip);
  if (!trip) return null;

  const dates = tripDates(trip);
  const stays = tripStays(trip);
  const firstDayWithPlaces = trip.days.findIndex((day) => day.stops.length > 0);
  return (
    <div className="flex flex-col gap-2.5">
      {trip.days.map((day, index) => (
        <DayPanel
          key={day.id}
          day={day}
          dayNumber={index + 1}
          date={dates?.[index].date}
          stay={stays[index]}
          startsTrip={index === firstDayWithPlaces}
        />
      ))}
    </div>
  );
}
