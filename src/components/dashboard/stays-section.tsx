"use client";

import { useId } from "react";
import { Panel } from "@/components/ui/panel";
import { stayBlocks } from "@/core/stay-blocks";
import { tripStays } from "@/core/stays";
import { useTripStore } from "@/store/use-trip-store";
import { StayBar } from "./stay-bar";
import { StayCard } from "./stay-card";

/** Nights without a hotel are gaps in the bar, and have no card. */
export function StaysSection() {
  // Not the whole trip, or every change to the notes or the checklist would redraw the stays.
  const days = useTripStore((state) => state.trip?.days);
  const startDate = useTripStore((state) => state.trip?.startDate);
  const headingId = useId();

  if (!days) return null;
  const blocks = stayBlocks(tripStays({ days }));
  if (blocks.length === 0) return null; // A one-day trip has no nights.
  const stays = blocks.filter((block) => block.kind === "stay");

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="text-24 font-semibold print:break-after-avoid">
        Stays
      </h2>
      <Panel className="mt-3.5 p-4 lg:px-7 lg:pt-6 lg:pb-7 print:p-0">
        <StayBar blocks={blocks} startDate={startDate} />
        {stays.length > 0 && (
          <ul className="mt-4.5 grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] gap-3.5 print:mt-3 print:grid-cols-2">
            {stays.map((stay) => (
              <StayCard key={stay.fromDay} stay={stay} startDate={startDate} />
            ))}
          </ul>
        )}
      </Panel>
    </section>
  );
}
