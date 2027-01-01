import type { Ref } from "react";
import { addDays } from "@/core/dates";
import type { Stop } from "@/core/trip";
import { formatDay } from "@/lib/format-date";

type MovePlacesTextProps = {
  stops: Stop[];
  startDate: string | undefined;
  /** The new length. */
  dayCount: number;
  textRef: Ref<HTMLParagraphElement>;
};

/** Says which places move, and to which day. */
export function MovePlacesText({ stops, startDate, dayCount, textRef }: MovePlacesTextProps) {
  const lastDay = startDate ? formatDay(addDays(startDate, dayCount - 1)) : `Day ${dayCount}`;

  return (
    <div className="flex flex-col gap-3">
      <p ref={textRef} tabIndex={-1} className="rounded-button">
        {stops.length === 1
          ? "This place is on a day you're removing. It will move to the end of "
          : "These places are on days you're removing. They will move to the end of "}
        {lastDay}.
      </p>
      <ul className="flex list-disc flex-col gap-1 pl-5 font-semibold">
        {stops.map((stop) => (
          <li key={stop.id}>{stop.label}</li>
        ))}
      </ul>
    </div>
  );
}
