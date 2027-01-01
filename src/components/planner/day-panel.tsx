import { useId, useRef, type FocusEvent } from "react";
import { PlusIcon } from "@/components/ui/icons";
import { Panel } from "@/components/ui/panel";
import type { Leg } from "@/core/legs";
import type { DayStay } from "@/core/stays";
import type { Day } from "@/core/trip";
import { dayParts, formatDay } from "@/lib/format-date";
import { AddPlaceButton } from "./add-place-button";
import { Connector } from "./connector";
import { DropGap, DropRow, EmptyDayGap } from "./drop-targets";
import { PlaceCard } from "./place-card";
import { StayIndicator } from "./stay-indicator";

/** For moving focus to an empty day's "Add a place" button. */
export function addPlaceElementId(dayId: string): string {
  return `add-place-${dayId}`;
}

type DayPanelProps = {
  day: Day;
  /** Such as "Saturday 16 January", or "Day 1" when the trip has no start date. */
  name: string;
  /** YYYY-MM-DD, absent when the trip has no start date. */
  date?: string;
  stay: DayStay;
  /** The travel to each place on this day. The trip's first place has none. */
  legs: Leg[];
  /** Gets the position for the new place: 0 is before the first card. */
  onAdd: (index: number) => void;
  onEdit: (stopId: string) => void;
  onDelete: (stopId: string) => void;
  onEditTravel: (leg: Leg) => void;
};

export function DayPanel({
  day,
  name,
  date,
  stay,
  legs,
  onAdd,
  onEdit,
  onDelete,
  onEditTravel,
}: DayPanelProps) {
  const headingId = useId();
  const rowRef = useRef<HTMLDivElement>(null);

  function scrollToLastPlace() {
    const row = rowRef.current;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row?.scrollTo({ left: row.scrollWidth, behavior: reducedMotion ? "instant" : "smooth" });
  }

  /** Browsers leave a control that is partly in view where it is. */
  function showFocused({ target }: FocusEvent<HTMLElement>) {
    // Only for the keyboard: moving a card while the mouse is down on it could lose the click.
    if (target.matches(":focus-visible")) {
      target.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }

  return (
    <Panel as="section" aria-labelledby={headingId} className="flex flex-col md:flex-row">
      {/* Beside the row and not in it, so it stays in place while the row scrolls. */}
      <div className="flex shrink-0 flex-col justify-center gap-3 px-4.5 pt-3.5 pb-1.5 md:w-[212px] md:pr-4 md:pb-3.5">
        {date ? (
          <DateHeading id={headingId} date={date} />
        ) : (
          <h2 id={headingId} className="text-32 font-semibold">
            {name}
          </h2>
        )}
        <StayIndicator dayId={day.id} stay={stay} onHotelAdded={scrollToLastPlace} />
      </div>
      <DropRow dayId={day.id}>
        {day.stops.length > 0 ? (
          <div
            ref={rowRef}
            role="group"
            aria-label={`Places on ${name}`}
            onFocus={showFocused}
            // The corners match the panel's, or cards would stick out of them while scrolling.
            // The scroll padding leaves room for the focus ring of a card at the edge.
            className="flex min-w-0 flex-1 scroll-px-2 items-center overflow-x-auto rounded-b-panel py-3.5 pr-3.5 md:rounded-tr-panel md:rounded-bl-none"
          >
            <ol className="flex shrink-0">
              {day.stops.map((stop, index) => {
                const leg = legs.find(({ to }) => to.id === stop.id);
                const addButton = (
                  <AddPlaceButton
                    label={`Add a place before ${stop.label}`}
                    onClick={() => onAdd(index)}
                  />
                );
                return (
                  <li key={stop.id} className="flex shrink-0 items-center">
                    {/* As wide on every day, so the cards line up. As tall as a card, like the drop line. */}
                    <div className="relative flex h-[122px] w-travel-gap shrink-0 items-center justify-center">
                      {leg ? (
                        <Connector
                          leg={leg}
                          onEdit={() => onEditTravel(leg)}
                          onAdd={() => onAdd(index)}
                        >
                          {addButton}
                        </Connector>
                      ) : (
                        addButton
                      )}
                      <DropGap
                        dayId={day.id}
                        index={index}
                        previousStopId={day.stops[index - 1]?.id}
                        nextStopId={stop.id}
                      />
                    </div>
                    <PlaceCard
                      stop={stop}
                      onEdit={() => onEdit(stop.id)}
                      onDelete={() => onDelete(stop.id)}
                    />
                  </li>
                );
              })}
            </ol>
            <div className="relative flex h-[122px] shrink-0 items-center px-2">
              <AddPlaceButton
                label="Add a place at the end"
                onClick={() => onAdd(day.stops.length)}
              />
              <DropGap
                dayId={day.id}
                index={day.stops.length}
                previousStopId={day.stops.at(-1)?.id}
              />
            </div>
          </div>
        ) : (
          // As tall as a row with cards.
          <div className="flex min-h-[150px] min-w-0 flex-1 items-center">
            {/* The margin lines it up with the other days' first cards. */}
            <div className="relative ml-travel-gap w-stop-card shrink-0">
              <button
                id={addPlaceElementId(day.id)}
                type="button"
                onClick={() => onAdd(0)}
                className="flex h-16 w-full cursor-pointer items-center justify-center gap-2 rounded-card border border-dashed border-accent text-14 font-semibold text-accent hover:bg-ink/8 active:bg-ink/8"
              >
                <PlusIcon />
                Add a place
              </button>
              <EmptyDayGap dayId={day.id} />
            </div>
          </div>
        )}
      </DropRow>
    </Panel>
  );
}

function DateHeading({ id, date }: { id: string; date: string }) {
  const { weekday, day, month } = dayParts(date);
  return (
    <h2
      id={id}
      // The visible order, "16 Saturday January", reads badly aloud.
      aria-label={formatDay(date)}
      className="flex items-center gap-2.5 text-14 font-semibold"
    >
      <span className="text-32">{day}</span>
      <span>
        <span className="block">{weekday}</span>
        <span className="block font-normal text-ink-soft">{month}</span>
      </span>
    </h2>
  );
}
