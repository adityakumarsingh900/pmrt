import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent } from "react";
import type { TripDoc } from "@/core/trip";
import { tripTitle } from "@/core/trip-title";
import { useTripStore } from "@/store/use-trip-store";

/** Saves when the user is done, not per keystroke, because every save uses an undo step. */
export function TripNameField({ trip }: { trip: TripDoc }) {
  const renameTrip = useTripStore((state) => state.renameTrip);
  const savedName = tripTitle(trip);

  /** Null when the user is not changing the name. */
  const [draft, setDraft] = useState<string | null>(null);
  // Escape clears the draft and leaves the field at once, so the blur cannot wait for a render.
  const draftRef = useRef<string | null>(null);

  function changeDraft(next: string | null) {
    draftRef.current = next;
    setDraft(next);
  }

  function save() {
    const name = draftRef.current?.trim();
    changeDraft(null);
    if (name && name !== savedName) renameTrip(name);
  }

  const saveOnLeave = useEffectEvent(save);

  // Blur is not reliable when the page closes, or when Next.js hides it after the Back button.
  useEffect(() => {
    const handlePageHide = () => saveOnLeave();
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      saveOnLeave();
    };
  }, []);

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // While composing, these keys belong to the input method.
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape") changeDraft(null);
    if (event.key === "Enter" || event.key === "Escape") event.currentTarget.blur();
  }

  return (
    <input
      aria-label="Trip name"
      autoComplete="off"
      value={draft ?? savedName}
      onChange={(event) => changeDraft(event.target.value)}
      onKeyDown={handleKeyDown}
      onBlur={save}
      // The negative margin lines the text up with the details below.
      className="-ml-2.25 min-h-11 w-[calc(100%+(--spacing(2.25)))] min-w-0 appearance-none rounded-button border border-transparent bg-transparent px-2 text-24 font-semibold text-on-backdrop hover:border-on-backdrop-soft pointer-fine:min-h-9"
    />
  );
}
