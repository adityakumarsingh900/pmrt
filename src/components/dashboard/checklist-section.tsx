"use client";

import { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { checklistProgress, groupChecklist } from "@/core/checklist";
import { useTripStore } from "@/store/use-trip-store";
import { ChecklistCategory } from "./checklist-category";
import { ResetChecklistDialog } from "./reset-checklist-dialog";

export function ChecklistSection() {
  const checklist = useTripStore((state) => state.trip?.checklist);
  const resetChecklist = useTripStore((state) => state.resetChecklist);
  /** The category whose "Add item" field is open. */
  const [addingTo, setAddingTo] = useState<string | null>(null);
  const [confirmsReset, setConfirmsReset] = useState(false);
  const headingId = useId();

  // Next.js can hide this page and show it again later, and then nothing should be open.
  useEffect(
    () => () => {
      setAddingTo(null);
      setConfirmsReset(false);
    },
    [],
  );

  if (!checklist) return null;
  const { percent } = checklistProgress(checklist);

  return (
    <section
      aria-labelledby={headingId}
      className={`flex flex-col ${checklist.length === 0 ? "print:hidden" : ""}`}
    >
      <h2 id={headingId} className="text-24 font-semibold print:break-after-avoid">
        Packing checklist
      </h2>
      <Panel className="mt-3.5 flex-1 p-4 lg:px-7 lg:py-6 print:p-0">
        <div className="flex items-center gap-3 print:break-after-avoid">
          <div aria-hidden className="h-2 flex-1 overflow-hidden rounded-full bg-line print:hidden">
            <div className="h-full bg-accent" style={{ width: `${percent}%` }} />
          </div>
          <p className="text-14 font-semibold whitespace-nowrap">{percent}% packed</p>
          <Button variant="secondary" onClick={() => setConfirmsReset(true)}>
            Reset list
          </Button>
        </div>
        <div className="mt-4.5 grid gap-x-5 gap-y-4 md:grid-cols-2 xl:grid-cols-3 print:mt-2 print:grid-cols-3 print:gap-y-3">
          {groupChecklist(checklist).map(({ category, items }) => (
            <ChecklistCategory
              key={category}
              category={category}
              items={items}
              isAdding={category === addingTo}
              onStartAdding={() => setAddingTo(category)}
              onStopAdding={() => setAddingTo(null)}
            />
          ))}
        </div>
      </Panel>
      <ResetChecklistDialog
        open={confirmsReset}
        onKeep={() => setConfirmsReset(false)}
        onReset={() => {
          resetChecklist();
          setConfirmsReset(false);
        }}
      />
    </section>
  );
}
