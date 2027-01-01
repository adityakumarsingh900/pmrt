import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import type { Leg, LegTime } from "@/core/legs";
import { RouteDetails } from "./route-details";

type TravelPopoverProps = {
  /** For the opener's `popoverTarget`. */
  id: string;
  leg: Leg;
  time: LegTime;
  /** Names the anchor. */
  style: CSSProperties;
  openerRef: RefObject<HTMLButtonElement | null>;
  onEdit: () => void;
  onAdd: () => void;
};

/** The browser opens and closes it, also for Escape and a click outside. */
export function TravelPopover({
  id,
  leg,
  time,
  style,
  openerRef,
  onEdit,
  onAdd,
}: TravelPopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  // Next.js can hide this page and show it again later, and then it should be closed.
  useEffect(() => {
    const popover = ref.current;
    return () => popover?.hidePopover();
  }, []);

  function closeAnd(action: () => void) {
    ref.current?.hidePopover();
    // The pop-up that opens next returns focus here.
    openerRef.current?.focus();
    action();
  }

  return (
    <div
      ref={ref}
      id={id}
      popover="auto"
      role="group"
      aria-label={`Travel from ${leg.from.label} to ${leg.to.label}`}
      onBeforeToggle={(event) => setOpen(event.newState === "open")}
      style={style}
      className="anchored-popover w-64 rounded-card bg-card p-3 text-ink shadow-card"
    >
      {/* A long trip has 300 of these, so only the open one has content. */}
      {open && (
        <>
          <RouteDetails leg={leg} time={time} />
          <div className="mt-3 flex flex-col gap-2">
            <Button variant="secondary" onClick={() => closeAnd(onEdit)}>
              Change travel
            </Button>
            <Button variant="ghost" onClick={() => closeAnd(onAdd)}>
              Add a place here
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
