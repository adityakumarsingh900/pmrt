import { useEffect, useState } from "react";
import { UNDO_BUTTON_ID } from "@/components/trip/undo-button";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { CloseIcon } from "@/components/ui/icons";
import { useTripStore } from "@/store/use-trip-store";

export const MESSAGE_MS = 8000;

type TravelRemovedMessageProps = {
  /** For when the message would cover the button that was just pressed. */
  atTop?: boolean;
};

/** Shown after a move that removed a custom commute, until the next change to the trip. */
export function TravelRemovedMessage({ atTop = false }: TravelRemovedMessageProps) {
  const trip = useTripStore((state) => state.trip);
  const shown = useTripStore((state) => state.customTravelRemoved);
  const undo = useTripStore((state) => state.undo);
  const dismiss = useTripStore((state) => state.dismissCustomTravelRemoved);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;

  // `trip` restarts the time when another move removes a commute, because `shown` stays true then.
  useEffect(() => {
    if (!shown || paused) return;
    const timer = setTimeout(dismiss, MESSAGE_MS);
    return () => clearTimeout(timer);
  }, [shown, paused, trip, dismiss]);

  // A message that disappears may send no leave or blur event, and the next one would stay paused.
  useEffect(() => {
    if (!shown) return;
    return () => {
      setHovered(false);
      setFocused(false);
    };
  }, [shown]);

  /** The action removes the button that was pressed, so focus moves to the header's Undo button. */
  function closeWith(action: () => void) {
    action();
    // Without scrolling, so the day the user is working on stays in view.
    document.getElementById(UNDO_BUTTON_ID)?.focus({ preventScroll: true });
  }

  return (
    <div
      // Pointer events, because a tap sends a mouse enter without a leave.
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      className={`fixed inset-x-4 z-10 mx-auto flex w-fit items-center gap-2 text-14 text-ink ${
        atTop ? "top-4" : "bottom-4"
      } ${
        shown ? "rounded-card bg-card py-2 pr-2 pl-4 shadow-card" : ""
      }`}
    >
      {/* Always in the page, because screen readers can miss a status that arrives with its text. */}
      <p role="status">{shown && "Custom travel removed"}</p>
      {shown && (
        <>
          <Button variant="secondary" onClick={() => closeWith(undo)}>
            Undo
          </Button>
          <IconButton label="Close message" onClick={() => closeWith(dismiss)}>
            <CloseIcon />
          </IconButton>
        </>
      )}
    </div>
  );
}
