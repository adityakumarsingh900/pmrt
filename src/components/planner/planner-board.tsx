"use client";

import { Panel } from "@/components/ui/panel";
import { tripDates } from "@/core/dates";
import { formatDay } from "@/lib/format-date";
import { useTripStore } from "@/store/use-trip-store";

export function PlannerBoard() {
  const trip = useTripStore((state) => state.trip);
  if (!trip) return null;

  const dates = tripDates(trip);
  return (
    <Panel className="max-w-md p-5">
      <ol className="flex flex-col gap-2 text-16">
        {trip.days.map((day, index) => (
          <li key={day.id}>{dates ? formatDay(dates[index].date) : `Day ${index + 1}`}</li>
        ))}
      </ol>
    </Panel>
  );
}
