"use client";

import { useEffect, useState } from "react";
import { PencilIcon } from "@/components/ui/icons";
import type { TripDoc } from "@/core/trip";
import { formatTripSummary } from "@/lib/format-date";
import { TripDatesDialog } from "./trip-dates-dialog";

/** The trip's dates and length. Opens a pop-up that changes them. */
export function TripDatesButton({ trip }: { trip: TripDoc }) {
  const [open, setOpen] = useState(false);
  const summary = formatTripSummary(trip.startDate ?? null, trip.days.length);

  // Next.js can hide this page and show it again later, which must not bring the pop-up back.
  useEffect(() => () => setOpen(false), []);

  return (
    <>
      <button
        type="button"
        aria-label={`Change dates and length: ${summary}`}
        onClick={() => setOpen(true)}
        // The negative margin lines the text up with the destination when it wraps below it.
        className="-ml-1.75 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-button border border-transparent px-1.5 text-left font-semibold text-on-backdrop hover:border-on-backdrop-soft pointer-fine:min-h-9"
      >
        {summary}
        <PencilIcon />
      </button>
      {open && <TripDatesDialog trip={trip} onClose={() => setOpen(false)} />}
    </>
  );
}
