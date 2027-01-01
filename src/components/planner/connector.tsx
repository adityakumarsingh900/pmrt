import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Spinner } from "@/components/ui/spinner";
import type { Leg, LegTime } from "@/core/legs";
import { formatDistance, formatMinutes } from "@/lib/format-travel";
import { useLegTime } from "@/store/use-leg-time";
import { routeMode } from "./travel-modes";
import { TravelPopover } from "./travel-popover";
import { TravelPreview } from "./travel-preview";

type ConnectorProps = {
  /** From `tripLegs(trip, {})`. The connector looks up the route itself. */
  leg: Leg;
  onEdit: () => void;
  /** Adds a place between the two cards. */
  onAdd: () => void;
  /** The button on the line, which also adds a place. */
  children: ReactNode;
};

/** The travel between two cards. As wide as the empty gap, so cards line up from day to day. */
export function Connector({ leg, onEdit, onAdd, children }: ConnectorProps) {
  const time = useLegTime(leg);
  const meters = time.kind === "known" ? time.meters : undefined;
  // There is nothing to show in the details yet, so a click goes straight to the form.
  const needsTime = time.kind === "missing" && !leg.customLabel;

  const buttonRef = useRef<HTMLButtonElement>(null);
  const [hovered, setHovered] = useState(false);
  const popoverId = useId();
  const anchorName = `--travel-${popoverId}`;

  // Next.js can hide this page and show it again later, and then no preview should be open.
  useEffect(() => () => setHovered(false), []);

  const line = <span aria-hidden className="h-0.5 flex-1 rounded-full bg-line" />;
  return (
    // As tall as a card, with equal rows, so the line is at the card's centre. Taller text grows upwards.
    <div
      style={{ anchorName }}
      className="grid h-[122px] w-travel-gap shrink-0 grid-cols-1 grid-rows-[minmax(0,1fr)_auto_minmax(0,1fr)]"
    >
      {time.kind !== "samePlace" && (
        <>
          <button
            ref={buttonRef}
            type="button"
            aria-label={accessibleName(leg, time)}
            popoverTarget={needsTime ? undefined : popoverId}
            onClick={() => {
              setHovered(false);
              if (needsTime) onEdit();
            }}
            onPointerEnter={({ pointerType }) => setHovered(pointerType === "mouse")}
            onPointerLeave={() => setHovered(false)}
            className="mx-1 flex min-h-full cursor-pointer flex-col items-center justify-end self-end rounded-button pb-0.5 text-13 leading-4 font-semibold hover:bg-ink/8 active:bg-ink/8"
          >
            {leg.isDayCommute && (
              <span className="max-w-full truncate font-normal text-ink-soft">Day commute</span>
            )}
            <TravelText leg={leg} time={time} />
          </button>
          <TravelPopover
            id={popoverId}
            leg={leg}
            time={time}
            style={{ positionAnchor: anchorName }}
            openerRef={buttonRef}
            onEdit={onEdit}
            onAdd={onAdd}
          />
          {hovered && !needsTime && (
            <TravelPreview
              leg={leg}
              time={time}
              style={{ positionAnchor: anchorName }}
              onHide={() => setHovered(false)}
            />
          )}
        </>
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

function TravelText({ leg, time }: { leg: Leg; time: LegTime }) {
  const mode = routeMode(leg, time);
  if (mode) {
    return (
      <span className="flex max-w-full items-center gap-1">
        <mode.Icon />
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
  let travel: (string | undefined | false)[];
  if (time.kind === "loading") travel = ["calculating"];
  else if (time.kind === "known") {
    travel = [
      routeMode(leg, time)?.label ?? leg.customLabel,
      formatMinutes(time.minutes),
      time.meters !== undefined && formatDistance(time.meters),
    ];
  } else travel = [leg.customLabel ?? "add travel time"];

  const shown = [leg.isDayCommute && "day commute", ...travel].filter(Boolean).join(", ");
  return `Travel from ${leg.from.label} to ${leg.to.label}: ${shown}`;
}
