import { DateHeading } from "@/components/trip/date-heading";
import { PlusIcon } from "@/components/ui/icons";
import { Panel } from "@/components/ui/panel";
import { dayElementId } from "@/lib/day-link";
import type { DayLayoutProps, PlannerDay } from "./day-layout";
import { addPlaceElementId } from "./day-panel";
import { StayIndicator } from "./stay-indicator";
import { TimelineCard, type MoveDirection } from "./timeline-card";
import { TimelineConnector } from "./timeline-connector";

type TimelineDayProps = PlannerDay &
  Omit<DayLayoutProps, "days" | "onAdd"> & {
    isFirstDay: boolean;
    isLastDay: boolean;
    /** Gets the position for the new place: 0 is before the first card. */
    onAdd: (index: number) => void;
    onMove: (stopId: string, direction: MoveDirection) => void;
  };

export function TimelineDay({
  day,
  name,
  date,
  stay,
  legs,
  isFirstDay,
  isLastDay,
  onAdd,
  onMove,
  onEdit,
  onDelete,
  onEditTravel,
}: TimelineDayProps) {
  const headingId = dayElementId(day.id);
  const asksForStay = stay.kind === "stay" && !stay.inherited && !stay.resolved;

  return (
    <Panel as="section" aria-labelledby={headingId} className="scroll-mt-3 p-3">
      {/* Only the classes change, so the indicator keeps focus after its question is answered. */}
      <div
        className={`flex gap-3 px-1.5 ${asksForStay ? "flex-col" : "items-center justify-between"}`}
      >
        <div className="shrink-0">
          <DateHeading id={headingId} tabIndex={-1} name={name} date={date} />
        </div>
        <div className="min-w-0">
          <StayIndicator dayId={day.id} stay={stay} />
        </div>
      </div>
      {day.stops.length > 0 && (
        <ol className="mt-2">
          {day.stops.map((stop, index) => (
            <li key={stop.id}>
              <TimelineConnector
                leg={legs.find(({ to }) => to.id === stop.id)}
                addLabel={`Add a place before ${stop.label}`}
                onEditTravel={onEditTravel}
                onAdd={() => onAdd(index)}
              />
              <TimelineCard
                stop={stop}
                canMoveUp={!isFirstDay || index > 0}
                canMoveDown={!isLastDay || index < day.stops.length - 1}
                onMove={(direction) => onMove(stop.id, direction)}
                onEdit={() => onEdit(stop.id)}
                onDelete={() => onDelete(stop.id)}
              />
            </li>
          ))}
        </ol>
      )}
      <button
        id={addPlaceElementId(day.id)}
        type="button"
        aria-label={`Add stop to ${name}`}
        onClick={() => onAdd(day.stops.length)}
        className="mt-3 flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-card border border-dashed border-accent text-14 font-semibold text-accent hover:bg-ink/8 active:bg-ink/8"
      >
        <PlusIcon />
        Add stop
      </button>
    </Panel>
  );
}
