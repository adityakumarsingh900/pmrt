"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { ChevronRightIcon } from "@/components/ui/icons";
import { Panel } from "@/components/ui/panel";
import { dayTravel, tripLegs } from "@/core/legs";
import { needsALook, type NeedsALookItem } from "@/core/needs-a-look";
import { dayHref } from "@/lib/day-link";
import { dayName } from "@/lib/format-date";
import { useTripStore } from "@/store/use-trip-store";

const SHORT_LENGTH = 6;

/** What to fix in the planner. Waits for every travel time, so it appears once and does not grow. */
export function NeedsALook() {
  // Not the whole trip, or every change to the notes or the checklist would redraw the strip.
  const days = useTripStore((state) => state.trip?.days);
  const commutes = useTripStore((state) => state.trip?.commutes);
  const startDate = useTripStore((state) => state.trip?.startDate);
  const routes = useTripStore((state) => state.routes);
  const [showsAll, setShowsAll] = useState(false);
  const headingId = useId();

  // Next.js can hide this page and show it again later, and then the list should be short.
  useEffect(() => () => setShowsAll(false), []);

  if (!days || !commutes) return null;
  const trip = { days, commutes };
  if (dayTravel(tripLegs(trip, routes).flat()).loading) return null;
  const items = needsALook(trip, routes);
  if (items.length === 0) return null;

  return (
    <Panel as="section" aria-labelledby={headingId} className="p-4 lg:px-7 lg:pt-4.5 lg:pb-5.5 print:hidden">
      <h2 id={headingId} className="text-18 font-semibold">
        Needs a look
      </h2>
      <ul className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-3">
        {(showsAll ? items : items.slice(0, SHORT_LENGTH)).map((item) => {
          const { title, detail } = itemText(item, dayName(startDate, item.dayIndex));
          return (
            // The shadow is here, because on the link it would replace the focus ring's dark part.
            <li key={itemKey(item)} className="rounded-card bg-card shadow-card">
              <Link
                href={dayHref(item.dayId)}
                className="flex h-full min-h-11 items-center gap-3 rounded-card px-3.5 py-3 hover:bg-ink/8 active:bg-ink/8"
              >
                <span className="min-w-0 flex-1 wrap-anywhere">
                  <span className="block text-16 font-semibold">{title}</span>{" "}
                  <span className="block text-14 text-ink-soft">{detail}</span>
                </span>
                <span className="shrink-0 text-accent">
                  <ChevronRightIcon />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {items.length > SHORT_LENGTH && (
        <Button
          variant="ghost"
          aria-expanded={showsAll}
          onClick={() => setShowsAll(!showsAll)}
          className="mt-3"
        >
          {showsAll ? "Show fewer" : `Show all ${items.length}`}
        </Button>
      )}
    </Panel>
  );
}

function itemKey(item: NeedsALookItem): string {
  return item.kind === "missingTime" ? item.leg.key : `${item.kind}-${item.dayId}`;
}

function itemText(item: NeedsALookItem, day: string): { title: string; detail: string } {
  switch (item.kind) {
    case "noHotel":
      return { title: "No hotel", detail: `Night of ${day}` };
    case "packed":
      return { title: "Packed day", detail: day };
    case "missingTime":
      return { title: "Travel time missing", detail: `${day}, to ${item.leg.to.label}` };
  }
}
