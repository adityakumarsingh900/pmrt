"use client";

import { useId, useMemo } from "react";
import { addDays } from "@/core/dates";
import { tripLegs } from "@/core/legs";
import { tripStays } from "@/core/stays";
import { dayName } from "@/lib/format-date";
import { useTripStore } from "@/store/use-trip-store";
import { JourneyDay } from "./journey-day";

/** Every day of the trip, read-only. */
export function JourneySection() {
  // Not the routes, or every arriving one would redraw all days. Each leg and day total reads its own.
  const days = useTripStore((state) => state.trip?.days);
  const commutes = useTripStore((state) => state.trip?.commutes);
  const startDate = useTripStore((state) => state.trip?.startDate);
  const headingId = useId();
  const legs = useMemo(
    () => (days && commutes ? tripLegs({ days, commutes }, {}) : []),
    [days, commutes],
  );
  const stays = useMemo(() => (days ? tripStays({ days }) : []), [days]);

  if (!days) return null;

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="text-24 font-semibold print:break-after-avoid">
        Day by day
      </h2>
      <div className="mt-3.5 flex flex-col gap-3.5 print:mt-1 print:gap-0 print:divide-y print:divide-line">
        {days.map((day, index) => (
          <JourneyDay
            key={day.id}
            stops={day.stops}
            name={dayName(startDate, index)}
            date={startDate && addDays(startDate, index)}
            legs={legs[index]}
            stay={stays[index]}
          />
        ))}
      </div>
    </section>
  );
}
