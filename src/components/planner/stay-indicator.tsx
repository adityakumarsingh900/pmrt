"use client";

import { useRef } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import { BedIcon } from "@/components/ui/icons";
import type { DayStay } from "@/core/stays";
import { useTripStore } from "@/store/use-trip-store";

type StayIndicatorProps = {
  dayId: string;
  stay: DayStay;
  /** Called once the hotel's card is on the page. */
  onHotelAdded?: () => void;
};

export function StayIndicator({ dayId, stay, onHotelAdded }: StayIndicatorProps) {
  const ref = useRef<HTMLDivElement>(null);
  const addPreviousHotel = useTripStore((state) => state.addPreviousHotel);
  const confirmStay = useTripStore((state) => state.confirmStay);

  /** The action removes the button that was used, so focus moves to the text that replaces it. */
  function settle(action: () => void) {
    flushSync(action);
    ref.current?.focus({ preventScroll: true });
  }

  return (
    <div
      ref={ref}
      tabIndex={-1}
      // The padding keeps the focus ring off the icon, and the margin takes that space back.
      className="-m-1.5 rounded-button p-1.5 text-14 wrap-anywhere text-ink-soft"
    >
      {stay.kind === "tripEnds" && "Trip ends"}
      {stay.kind === "none" && "No stay yet"}
      {stay.kind === "stay" &&
        (stay.inherited || stay.resolved ? (
          <div className="flex items-center gap-2.25">
            <span className="shrink-0">
              <BedIcon />
            </span>
            <p>
              {stay.inherited ? "Still at" : "Staying at"}{" "}
              <span className="block font-semibold text-ink">{stay.stop.label}</span>
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-ink">Where are you staying?</p>
            {stay.previousHotel && (
              <Button
                onClick={() => {
                  settle(() => addPreviousHotel(dayId));
                  onHotelAdded?.();
                }}
              >
                Back to {stay.previousHotel.label}
              </Button>
            )}
            <Button variant="secondary" onClick={() => settle(() => confirmStay(stay.stop.id))}>
              {"I'm staying here"}
            </Button>
          </div>
        ))}
    </div>
  );
}
