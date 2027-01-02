"use client";

import { useId } from "react";
import { Panel } from "@/components/ui/panel";
import { TextArea } from "@/components/ui/text-area";
import { useTripStore } from "@/store/use-trip-store";

/** Every keystroke is saved at once, so a refresh loses nothing. */
export function NotesSection() {
  const notes = useTripStore((state) => state.trip?.notes);
  const setNotes = useTripStore((state) => state.setNotes);
  const headingId = useId();

  if (notes === undefined) return null;

  return (
    <section aria-labelledby={headingId} className="flex flex-col">
      <h2 id={headingId} className="text-24 font-semibold print:break-after-avoid">
        Trip notes
      </h2>
      <Panel className="mt-3.5 flex flex-1 p-4 lg:px-7 lg:py-6 print:p-0">
        <TextArea
          aria-labelledby={headingId}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          // `*:grow` makes the text area fill the panel, which is as high as the checklist's.
          className="min-h-37.5 flex-1 *:grow lg:min-h-50"
        />
      </Panel>
    </section>
  );
}
