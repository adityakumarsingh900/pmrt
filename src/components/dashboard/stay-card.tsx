"use client";

import { StopPhoto } from "@/components/trip/stop-photo";
import type { StayBlock } from "@/core/stay-blocks";
import { formatStayRange } from "@/lib/format-date";
import { unitFor } from "@/lib/format-stats";
import { usePlace } from "@/store/use-place";

type StayCardProps = {
  stay: Extract<StayBlock, { kind: "stay" }>;
  /** YYYY-MM-DD, absent when the trip has no start date. */
  startDate?: string;
};

export function StayCard({ stay, startDate }: StayCardProps) {
  const { stop, next, fromDay, toDay, nights } = stay;
  const address = usePlace(stop.placeId)?.address;

  return (
    <li className="flex min-h-35 overflow-hidden rounded-card bg-card shadow-card print:min-h-0 print:break-inside-avoid print:border print:border-line">
      {/* The photo fills the card's height, so it is wider than the part that shows. */}
      <StopPhoto
        placeId={stop.placeId}
        sizes="200px"
        className="w-26 rounded-none! md:w-37.5 print:w-20"
      />
      <div className="min-w-0 flex-1 px-4 py-3.5 wrap-anywhere print:px-3 print:py-2">
        <h3 className="text-18 font-semibold print:text-16">{stop.label}</h3>
        {stop.placeId && (
          // Always two lines tall, so the card keeps its height when the address arrives. In full on paper.
          <p className="line-clamp-2 h-10 text-14 text-ink-soft print:line-clamp-none print:h-auto">{address}</p>
        )}
        <p className="mt-1 font-semibold">
          {formatStayRange(startDate, fromDay, toDay)},{" "}
          <span className="whitespace-nowrap">
            {nights} {unitFor(nights, "night")}
          </span>
        </p>
        {next && (
          <p className="mt-0.5 text-14 text-ink-soft">
            {next.kind === "stay" ? `Next: ${next.stop.label}` : "Next: no hotel yet"}
          </p>
        )}
      </div>
    </li>
  );
}
