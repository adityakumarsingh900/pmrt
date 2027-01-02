"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PrintButton } from "@/components/dashboard/print-button";
import { CheckIcon } from "@/components/ui/icons";
import type { TripDoc } from "@/core/trip";
import { tripTitle } from "@/core/trip-title";
import { formatTripSummary } from "@/lib/format-date";
import { useTripStore } from "@/store/use-trip-store";
import { TripDatesButton } from "./trip-dates-button";
import { TripNameField } from "./trip-name-field";
import { UndoButton } from "./undo-button";

const VIEWS = [
  { href: "/planner", label: "Planner" },
  { href: "/dashboard", label: "Dashboard" },
] as const;

export function TripHeader({ trip }: { trip: TripDoc }) {
  const pathname = usePathname();
  // The dashboard is read-only.
  const isPlanner = pathname === "/planner";
  const hasStops = trip.days.some((day) => day.stops.length > 0);
  const saveFailed = useTripStore((state) => state.saveStatus === "failed");

  return (
    // `!` on paper, because the styles for a mouse come later and would win.
    <header className="flex flex-wrap items-center gap-x-6 gap-y-3 py-4 print:pt-0">
      <div className="min-w-0 flex-[1_1_300px]">
        {isPlanner ? (
          <>
            <h1 className="sr-only">{tripTitle(trip)}</h1>
            <TripNameField trip={trip} />
          </>
        ) : (
          // As tall as the field, so the view switch stays in place.
          <h1 className="flex min-h-11 items-center text-24 font-semibold wrap-anywhere pointer-fine:min-h-9 print:min-h-0!">
            {tripTitle(trip)}
          </h1>
        )}
        {/* As tall on both pages, so the view switch stays in place. */}
        <div className="flex min-h-11 flex-wrap items-center gap-x-1.5 text-14 text-on-backdrop-soft pointer-fine:min-h-9 print:min-h-0!">
          <p className="min-w-0 wrap-anywhere">
            {trip.destination.label},
            {!isPlanner && ` ${formatTripSummary(trip.startDate ?? null, trip.days.length)}`}
          </p>
          {isPlanner && <TripDatesButton trip={trip} />}
        </div>
      </div>
      <nav aria-label="View" className="flex rounded-card bg-panel p-1 text-ink print:hidden">
        {VIEWS.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            aria-current={pathname === href ? "page" : undefined}
            className="inline-flex min-h-11 items-center rounded-button px-4.5 text-14 font-semibold transition-[background-color] not-aria-[current=page]:hover:bg-ink/8 aria-[current=page]:bg-accent aria-[current=page]:text-on-accent pointer-fine:min-h-9"
          >
            {label}
          </Link>
        ))}
      </nav>
      {/* As wide as the name's side, so the view switch stays in place with any button here, or none. */}
      <div className="flex flex-[1_1_300px] items-center gap-4 print:hidden">
        {isPlanner ? <UndoButton /> : hasStops && <PrintButton />}
        {/* Always in the page, because screen readers can miss a status that arrives with its text. */}
        <p
          role="status"
          className="flex flex-1 items-center gap-1.5 text-14 text-on-backdrop-soft md:justify-end"
        >
          {saveFailed ? (
            "Couldn't save on this device"
          ) : (
            <>
              <CheckIcon />
              Saved on this device
            </>
          )}
        </p>
      </div>
    </header>
  );
}
