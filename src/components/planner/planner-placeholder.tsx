"use client";

import Link from "next/link";
import { Panel } from "@/components/ui/panel";
import { tripDates } from "@/core/dates";
import { formatDay } from "@/lib/format-date";
import { useLoadTrip, useTripStore } from "@/store/use-trip-store";

/** PMR-10 replaces this with the real planner. */
export function PlannerPlaceholder() {
  useLoadTrip();
  const trip = useTripStore((state) => state.trip);
  const loadStatus = useTripStore((state) => state.loadStatus);
  const saveStatus = useTripStore((state) => state.saveStatus);

  if (loadStatus === "pending") return null;

  if (!trip) {
    return (
      <>
        <h1 className="text-32 font-semibold">No trip yet</h1>
        <Link
          href="/"
          className="mt-2 inline-flex min-h-11 items-center rounded-button text-16 font-semibold underline"
        >
          Start a trip on the home page
        </Link>
      </>
    );
  }

  const dates = tripDates(trip);
  return (
    <>
      <h1 className="text-32 font-semibold wrap-anywhere">{trip.title}</h1>
      <p className="mt-1 text-16">The planner is coming soon.</p>
      <Panel className="mt-5 max-w-md p-5">
        <ol className="flex flex-col gap-2 text-16">
          {trip.days.map((day, index) => (
            <li key={day.id}>{dates ? formatDay(dates[index].date) : `Day ${index + 1}`}</li>
          ))}
        </ol>
      </Panel>
      <p className="mt-4 text-14 text-on-backdrop-soft">
        {saveStatus === "failed" ? "Couldn't save on this device" : "Saved on this device"}
      </p>
    </>
  );
}
