"use client";

import { memo, useId } from "react";
import { DateHeading } from "@/components/trip/date-heading";
import { StopPhoto } from "@/components/trip/stop-photo";
import { routeMode } from "@/components/trip/travel-modes";
import { Badge } from "@/components/ui/badge";
import { BedIcon } from "@/components/ui/icons";
import { Panel } from "@/components/ui/panel";
import { Spinner } from "@/components/ui/spinner";
import type { Leg, LegTime } from "@/core/legs";
import { dayPace } from "@/core/pace";
import type { DayStay } from "@/core/stays";
import type { Stop } from "@/core/trip";
import { formatDayTravel, formatMinutes } from "@/lib/format-travel";
import { useDayTravel } from "@/store/use-day-travel";
import { useLegTime } from "@/store/use-leg-time";

type JourneyDayProps = {
  stops: Stop[];
  /** Such as "Saturday 16 January", or "Day 1" when the trip has no start date. */
  name: string;
  /** YYYY-MM-DD, absent when the trip has no start date. */
  date?: string;
  /** This day's legs from `tripLegs(trip, {})`. The trip's first stop has none. */
  legs: Leg[];
  stay: DayStay;
};

/** Three columns from `lg` and on landscape paper, and stacked below `lg`.
    On portrait paper the stay is below the date, so two stops fit on a line.
    Paper needs `landscape:` here, because `md:` counts the margins and so applies to portrait paper too. */
export const JourneyDay = memo(function JourneyDay({
  stops,
  name,
  date,
  legs,
  stay,
}: JourneyDayProps) {
  const headingId = useId();

  return (
    <Panel
      as="section"
      aria-labelledby={headingId}
      className="p-4 lg:grid lg:grid-cols-[190px_minmax(0,1fr)_170px] lg:items-center lg:gap-7 lg:px-7 lg:py-5 print:grid print:break-inside-avoid print:grid-cols-[130px_minmax(0,1fr)] print:grid-rows-[auto_1fr] print:items-start print:gap-x-4 print:gap-y-2 print:px-0 print:py-3 landscape:print:grid-cols-[130px_minmax(0,1fr)_130px] landscape:print:grid-rows-none"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 lg:flex-col lg:items-start print:flex-col print:items-start print:gap-1.5">
        <DateHeading as="h3" id={headingId} name={name} date={date} />
        {stops.length > 0 && <DayTotal legs={legs} stopCount={stops.length} />}
      </div>
      {stops.length > 0 ? (
        <ol className="mt-3.5 flex flex-col gap-1.5 lg:mt-0 lg:flex-row lg:flex-wrap lg:items-center lg:gap-3 print:row-span-2 print:mt-0 print:flex-row print:flex-wrap print:items-center print:gap-2 landscape:print:row-span-1">
          {stops.map((stop) => {
            const leg = legs.find(({ to }) => to.id === stop.id);
            return (
              // The leg stays beside its stop when the row wraps.
              <li
                key={stop.id}
                className="flex min-w-0 flex-col gap-1.5 lg:max-w-full lg:flex-row lg:flex-wrap lg:items-center lg:gap-3 print:max-w-full print:break-inside-avoid print:flex-row print:flex-nowrap print:items-center print:gap-2"
              >
                {leg && <JourneyLeg leg={leg} />}
                <StopChip stop={stop} />
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="mt-3.5 text-14 text-ink-soft lg:mt-0 print:row-span-2 print:mt-0 landscape:print:row-span-1">No places yet</p>
      )}
      <div className="mt-3.5 border-t border-line pt-3 lg:mt-0 lg:border-t-0 lg:pt-0 print:col-start-1 print:mt-0 print:border-t-0 print:pt-0 landscape:print:col-start-auto">
        <TonightsStay stay={stay} />
      </div>
    </Panel>
  );
});

const PACE_LABELS = { packed: "Packed", balanced: "Balanced", easy: "Easy" };

/** Apart from the day, so an arriving route redraws only this and its leg. */
function DayTotal({ legs, stopCount }: { legs: Leg[]; stopCount: number }) {
  const travel = useDayTravel(legs);
  const pace = dayPace(travel, stopCount);

  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-14">
      {pace && pace !== "loading" && (
        <Badge tone={pace === "packed" ? "accent" : "neutral"}>{PACE_LABELS[pace]}</Badge>
      )}
      <p className="flex items-center gap-2">
        {travel.loading && <Spinner />}
        {formatDayTravel(travel)}
      </p>
    </div>
  );
}

/** The travel to a stop. Shows nothing between two stops at the same place. */
function JourneyLeg({ leg }: { leg: Leg }) {
  const time = useLegTime(leg);
  if (time.kind === "samePlace") return null;

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 pl-5 text-14 wrap-anywhere lg:block lg:pl-0 print:block print:max-w-40 print:shrink-0 print:pl-0">
      {leg.isDayCommute && <p className="text-ink-soft">Day commute</p>}
      <LegText leg={leg} time={time} />
    </div>
  );
}

function LegText({ leg, time }: { leg: Leg; time: LegTime }) {
  const mode = routeMode(leg, time);
  if (mode) {
    return (
      <p className="flex items-center gap-1.5 whitespace-nowrap">
        <span className="text-ink-soft">
          <mode.Icon />
        </span>
        <span className="sr-only">{mode.label},</span>{" "}
        {time.kind === "known" ? (
          formatMinutes(time.minutes)
        ) : (
          <>
            <Spinner />
            <span className="sr-only print:hidden">calculating</span>
            {/* Printing can start before the route arrives. */}
            <span className="hidden text-ink-soft print:inline">No time yet</span>
          </>
        )}
      </p>
    );
  }
  const duration = time.kind === "known" ? formatMinutes(time.minutes) : undefined;
  if (leg.customLabel) return <p>{`${leg.customLabel}, ${duration ?? "no time yet"}`}</p>;
  return duration ? <p>{duration}</p> : <p className="text-ink-soft">No time yet</p>;
}

function StopChip({ stop }: { stop: Stop }) {
  const note = stop.note?.trim();
  return (
    <div className="flex max-w-full min-w-0 items-center gap-2.5 rounded-card bg-card py-1.5 pr-3.5 pl-1.5 shadow-card print:gap-2 print:border print:border-line print:py-1 print:pr-2.5 print:pl-1">
      {/* The photo fills the square's height, so it is wider than the part that shows. */}
      <StopPhoto placeId={stop.placeId} sizes="80px" className="size-13 print:size-9" />
      <div className="min-w-0 wrap-anywhere">
        <p className="font-semibold">{stop.label}</p>
        {note && <p className="text-14 text-ink-soft">{note}</p>}
      </div>
    </div>
  );
}

function TonightsStay({ stay }: { stay: DayStay }) {
  if (stay.kind === "tripEnds") return <p className="text-14 text-ink-soft">Trip ends</p>;

  return (
    <div className="flex items-center gap-2.25 text-14 text-ink-soft">
      <span className="shrink-0">
        <BedIcon />
      </span>
      {stay.kind === "stay" && stay.resolved ? (
        <p className="min-w-0 wrap-anywhere">
          {stay.inherited ? "Still at" : "Staying at"}{" "}
          <span className="block font-semibold text-ink">{stay.stop.label}</span>
        </p>
      ) : (
        <p>No hotel yet</p>
      )}
    </div>
  );
}
