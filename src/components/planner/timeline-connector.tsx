import { useId } from "react";
import { PlusIcon } from "@/components/ui/icons";
import type { Leg } from "@/core/legs";
import { formatDistance } from "@/lib/format-travel";
import { useLegTime } from "@/store/use-leg-time";
import { TravelButton, TravelText } from "./travel-button";

type TimelineConnectorProps = {
  /** From `tripLegs(trip, {})`. Absent before the trip's first place. */
  leg?: Leg;
  /** Read by screen readers, because the `+` button shows only an icon. */
  addLabel: string;
  onEditTravel: (leg: Leg) => void;
  /** Adds a place between the two cards. */
  onAdd: () => void;
};

/** The space above a card: the travel to it, and a button that adds a place before it. */
export function TimelineConnector({ leg, addLabel, onEditTravel, onAdd }: TimelineConnectorProps) {
  const anchorName = `--travel-${useId()}`;
  return (
    // The padding and the first column match the card's photo, so the line is centred under it.
    <div
      style={{ anchorName }}
      className="grid min-h-14 grid-cols-[60px_minmax(0,1fr)_44px] items-center px-2.5"
    >
      {leg && (
        <>
          <span aria-hidden className="w-0.5 self-stretch justify-self-center bg-line" />
          <TimelineTravel
            leg={leg}
            anchorName={anchorName}
            onEdit={() => onEditTravel(leg)}
            onAdd={onAdd}
          />
        </>
      )}
      <button
        type="button"
        aria-label={addLabel}
        onClick={onAdd}
        className="col-start-3 flex size-11 cursor-pointer items-center justify-center rounded-full bg-accent-soft text-accent transition-[filter] hover:brightness-94 active:brightness-88"
      >
        <PlusIcon />
      </button>
    </div>
  );
}

type TimelineTravelProps = {
  leg: Leg;
  anchorName: string;
  onEdit: () => void;
  onAdd: () => void;
};

/** Shows nothing between two cards of the same place. */
function TimelineTravel({ leg, anchorName, onEdit, onAdd }: TimelineTravelProps) {
  const time = useLegTime(leg);
  if (time.kind === "samePlace") return null;

  const meters = time.kind === "known" ? time.meters : undefined;
  return (
    <TravelButton
      leg={leg}
      time={time}
      anchorName={anchorName}
      onEdit={onEdit}
      onAdd={onAdd}
      className="min-h-11 min-w-0 items-start justify-center px-2.5 py-1 text-left"
    >
      {leg.isDayCommute && <span className="font-normal text-ink-soft">Day commute</span>}
      {/* Wraps, so a long custom label is cut off without hiding the time. */}
      <span className="flex w-full flex-wrap items-center gap-x-2">
        <TravelText leg={leg} time={time} />
        {meters !== undefined && (
          <span className="font-normal text-ink-soft">{formatDistance(meters)}</span>
        )}
      </span>
    </TravelButton>
  );
}
