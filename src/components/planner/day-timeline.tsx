import type { DayLayoutProps } from "./day-layout";
import { TimelineDay } from "./timeline-day";

/** The phone layout: the cards of each day below each other, without dragging. */
export function DayTimeline({ days, onAdd, onEdit, onDelete, onEditTravel }: DayLayoutProps) {
  return days.map((plannerDay) => (
    <TimelineDay
      key={plannerDay.day.id}
      {...plannerDay}
      onAdd={(index) => onAdd(plannerDay, index)}
      onEdit={onEdit}
      onDelete={onDelete}
      onEditTravel={onEditTravel}
    />
  ));
}
