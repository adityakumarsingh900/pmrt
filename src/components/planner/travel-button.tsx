import { useId, useRef, type ReactNode } from "react";
import { routeMode } from "@/components/trip/travel-modes";
import { Spinner } from "@/components/ui/spinner";
import type { Leg, LegTime } from "@/core/legs";
import { formatDistance, formatMinutes } from "@/lib/format-travel";
import { TravelPopover } from "./travel-popover";

type TravelButtonProps = {
  leg: Leg;
  time: LegTime;
  /** The CSS anchor the popover opens beside. The caller sets it as `anchorName` on an element. */
  anchorName: string;
  onEdit: () => void;
  /** Adds a place between the two cards. */
  onAdd: () => void;
  /** Mouse only. Leave it out where there is no hover preview. */
  onHoverChange?: (hovered: boolean) => void;
  className?: string;
  /** What the button shows. */
  children: ReactNode;
};

/** Opens the travel details, or the form when there is no time yet. Not for two cards of the same place. */
export function TravelButton({
  leg,
  time,
  anchorName,
  onEdit,
  onAdd,
  onHoverChange,
  className = "",
  children,
}: TravelButtonProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverId = useId();
  // There is nothing to show in the details yet, so a click goes straight to the form.
  const needsTime = needsTravelTime(leg, time);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={accessibleName(leg, time)}
        popoverTarget={needsTime ? undefined : popoverId}
        onClick={() => {
          onHoverChange?.(false);
          if (needsTime) onEdit();
        }}
        onPointerEnter={({ pointerType }) => onHoverChange?.(pointerType === "mouse")}
        onPointerLeave={() => onHoverChange?.(false)}
        className={`flex cursor-pointer flex-col rounded-button text-13 leading-4 font-semibold hover:bg-ink/8 active:bg-ink/8 ${className}`}
      >
        {children}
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
    </>
  );
}

/** Whether the user has to enter the travel time, because there is no route and no label of their own. */
export function needsTravelTime(leg: Leg, time: LegTime): boolean {
  return time.kind === "missing" && !leg.customLabel;
}

/** The travel mode and time, or what stands in for them. */
export function TravelText({ leg, time }: { leg: Leg; time: LegTime }) {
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
  if (needsTravelTime(leg, time)) {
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
