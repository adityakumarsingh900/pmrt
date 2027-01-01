import type { ReactNode } from "react";
import { Spinner } from "@/components/ui/spinner";
import type { Leg, LegTime } from "@/core/legs";
import { formatDistance, formatMinutes } from "@/lib/format-travel";
import { useLegTime } from "@/store/use-leg-time";
import { TRAVEL_MODES } from "./travel-modes";

type ConnectorProps = {
  /** From `tripLegs(trip, {})`. The connector looks up the route itself. */
  leg: Leg;
  onEdit: () => void;
  /** The button that adds a place between the two cards. */
  children: ReactNode;
};

/** The travel between two cards. As wide as the empty gap, so cards line up from day to day. */
export function Connector({ leg, onEdit, children }: ConnectorProps) {
  const time = useLegTime(leg);
  const meters = time.kind === "known" ? time.meters : undefined;
  const line = <span aria-hidden className="h-0.5 flex-1 rounded-full bg-line" />;
  return (
    // As tall as a card, with equal rows, so the line is at the card's centre. Taller text grows upwards.
    <div className="grid h-[122px] w-travel-gap shrink-0 grid-cols-1 grid-rows-[minmax(0,1fr)_auto_minmax(0,1fr)]">
      {time.kind !== "samePlace" && (
        <button
          type="button"
          aria-label={accessibleName(leg, time)}
          onClick={onEdit}
          className="mx-1 flex min-h-full cursor-pointer flex-col items-center justify-end self-end rounded-button pb-0.5 text-13 leading-4 font-semibold hover:bg-ink/8 active:bg-ink/8"
        >
          {leg.isDayCommute && (
            <span className="max-w-full truncate font-normal text-ink-soft">Day commute</span>
          )}
          <TravelText leg={leg} time={time} />
        </button>
      )}
      <div className="row-start-2 flex items-center gap-1.5 px-1.5">
        {line}
        {children}
        {line}
      </div>
      {meters !== undefined && (
        <p className="row-start-3 truncate px-1 pt-0.5 text-center text-13 text-ink-soft">
          {formatDistance(meters)}
        </p>
      )}
    </div>
  );
}

/** A route has a distance. A duration that the user typed has none, and then the mode means nothing. */
function usesRoute(time: LegTime): boolean {
  return time.kind === "loading" || (time.kind === "known" && time.meters !== undefined);
}

function TravelText({ leg, time }: { leg: Leg; time: LegTime }) {
  if (usesRoute(time)) {
    const Icon = TRAVEL_MODES.find(({ mode }) => mode === leg.mode)?.Icon;
    return (
      <span className="flex max-w-full items-center gap-1">
        {Icon && <Icon />}
        {time.kind === "known" ? (
          <span className="truncate">{formatMinutes(time.minutes)}</span>
        ) : (
          <Spinner />
        )}
      </span>
    );
  }
  if (time.kind === "missing" && !leg.customLabel) {
    return <span className="max-w-full truncate text-accent">Add travel time</span>;
  }
  return (
    <>
      {leg.customLabel && <span className="max-w-full truncate">{leg.customLabel}</span>}
      {time.kind === "known" && (
        <span className="max-w-full truncate">{formatMinutes(time.minutes)}</span>
      )}
    </>
  );
}

function accessibleName(leg: Leg, time: LegTime): string {
  const mode = TRAVEL_MODES.find((candidate) => candidate.mode === leg.mode)?.label;
  let travel: (string | undefined | false)[];
  if (time.kind === "loading") travel = ["calculating"];
  else if (time.kind === "known") {
    travel = [
      usesRoute(time) ? mode : leg.customLabel,
      formatMinutes(time.minutes),
      time.meters !== undefined && formatDistance(time.meters),
    ];
  } else travel = [leg.customLabel ?? "add travel time"];

  const shown = [leg.isDayCommute && "day commute", ...travel].filter(Boolean).join(", ");
  return `Travel from ${leg.from.label} to ${leg.to.label}: ${shown}`;
}
