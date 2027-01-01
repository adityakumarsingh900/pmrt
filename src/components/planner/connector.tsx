import { useEffect, useId, useState, type ReactNode } from "react";
import type { Leg } from "@/core/legs";
import { formatDistance } from "@/lib/format-travel";
import { useLegTime } from "@/store/use-leg-time";
import { needsTravelTime, TravelButton, TravelText } from "./travel-button";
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

/** The travel between two cards. It fills its parent, the gap between them. */
export function Connector({ leg, onEdit, onAdd, children }: ConnectorProps) {
  const time = useLegTime(leg);
  const meters = time.kind === "known" ? time.meters : undefined;

  const [hovered, setHovered] = useState(false);
  const anchorName = `--travel-${useId()}`;

  // Next.js can hide this page and show it again later, and then no preview should be open.
  useEffect(() => () => setHovered(false), []);

  const line = <span aria-hidden className="h-0.5 flex-1 rounded-full bg-line" />;
  return (
    // Equal rows, so the line is at the cards' centre. Taller text grows upwards.
    <div
      style={{ anchorName }}
      className="grid size-full grid-cols-1 grid-rows-[minmax(0,1fr)_auto_minmax(0,1fr)]"
    >
      {time.kind !== "samePlace" && (
        <>
          <TravelButton
            leg={leg}
            time={time}
            anchorName={anchorName}
            onEdit={onEdit}
            onAdd={onAdd}
            onHoverChange={setHovered}
            className="mx-1 min-h-full items-center justify-end self-end pb-0.5"
          >
            {leg.isDayCommute && (
              <span className="max-w-full truncate font-normal text-ink-soft">Day commute</span>
            )}
            <TravelText leg={leg} time={time} />
          </TravelButton>
          {hovered && !needsTravelTime(leg, time) && (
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
