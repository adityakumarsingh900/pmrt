"use client";

import type { ReactNode } from "react";
import { Panel } from "@/components/ui/panel";
import { Spinner } from "@/components/ui/spinner";
import type { DayTravel } from "@/core/legs";
import { tripStats } from "@/core/trip-stats";
import { formatMissingTimes, unitFor } from "@/lib/format-stats";
import { formatMinutes } from "@/lib/format-travel";
import { useTripStore } from "@/store/use-trip-store";

const LABEL = "text-14 text-ink-soft";
const VALUE = "mt-0.5 text-24 font-semibold lg:text-36 print:text-18";
const DETAIL = "mt-1 text-14 text-ink-soft";
const UNIT = "text-15 lg:text-18 print:text-14";
const LEFT_DIVIDER = "border-l border-line pl-4 lg:pl-7 print:pl-4";

/** One row on paper and from `lg`, where the longest travel time fits beside the other totals. */
export function StatStrip() {
  // Not the whole trip, or every change to the notes or the checklist would redraw the strip.
  const tripDays = useTripStore((state) => state.trip?.days);
  const commutes = useTripStore((state) => state.trip?.commutes);
  const routes = useTripStore((state) => state.routes);
  if (!tripDays || !commutes) return null;

  const { days, nights, stays, stops, travel } = tripStats({ days: tripDays, commutes }, routes);
  const { value, detail } = travelText(travel);

  return (
    <Panel as="section" aria-label="Trip totals" className="p-4 lg:px-7 lg:py-5.5 print:break-inside-avoid print:p-0">
      <dl className="grid grid-cols-[1.3fr_1fr_1fr] gap-x-3 gap-y-3.5 lg:grid-cols-[1.5fr_0.7fr_0.7fr_1.6fr] lg:gap-x-7 print:grid-cols-[1fr_0.7fr_0.7fr_1.8fr] print:gap-x-3">
        <div className="lg:flex lg:flex-wrap lg:content-start lg:gap-x-4 print:block">
          <dt className={`${LABEL} lg:w-full`}>Length</dt>
          <dd className={VALUE}>
            {days} <span className={UNIT}>{unitFor(days, "day")}</span>
          </dd>
          <dd className="mt-1 text-14 text-ink-soft lg:mt-0.5 lg:text-36 lg:font-semibold lg:text-ink print:mt-1 print:text-14 print:font-normal print:text-ink-soft">
            {nights} <span className="lg:text-18 print:text-14">{unitFor(nights, "night")}</span>
          </dd>
        </div>
        <div className={LEFT_DIVIDER}>
          <dt className={LABEL}>Stays</dt>
          <dd className={VALUE}>{stays}</dd>
        </div>
        <div className={LEFT_DIVIDER}>
          <dt className={LABEL}>Stops</dt>
          <dd className={VALUE}>{stops}</dd>
        </div>
        <div className="col-span-full border-t border-line pt-3.5 lg:col-span-1 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-7 print:col-span-1 print:border-t-0 print:border-l print:pt-0 print:pl-4">
          <dt className={LABEL}>Total travel time</dt>
          <dd className={VALUE}>{value}</dd>
          <dd className={DETAIL}>{detail}</dd>
        </div>
      </dl>
    </Panel>
  );
}

function travelText({ minutes, loading, missing }: DayTravel): { value: ReactNode; detail: string } {
  if (loading) {
    return {
      // As tall as a total, so the page does not jump when loading ends.
      value: (
        <span className="flex h-7.5 items-center gap-2.5 text-18 text-ink-soft lg:h-10 lg:text-24 print:h-7 print:text-18">
          <Spinner />
          Adding up
        </span>
      ),
      detail: "Travel times are loading",
    };
  }
  if (missing > 0 && minutes === 0) {
    return { value: "No times yet", detail: formatMissingTimes(missing) };
  }
  return {
    value: formatMinutes(minutes),
    detail: missing > 0 ? `At least. ${formatMissingTimes(missing)}` : "Between all places",
  };
}
