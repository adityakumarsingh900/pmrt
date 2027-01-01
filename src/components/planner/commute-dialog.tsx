"use client";

import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { Leg } from "@/core/legs";
import type { Commute } from "@/core/trip";
import { useLegTime } from "@/store/use-leg-time";
import { useTripStore } from "@/store/use-trip-store";
import { CommuteForm } from "./commute-form";

type CommuteDialogProps = {
  /** From `tripLegs(trip, {})`. */
  leg: Leg;
  /** What the trip stores for this leg. Absent when the user has not changed it. */
  commute?: Commute;
  onClose: () => void;
};

/** Open for as long as it is mounted. */
export function CommuteDialog({ leg, commute, onClose }: CommuteDialogProps) {
  const formId = useId();
  const time = useLegTime(leg);
  const setCommute = useTripStore((state) => state.setCommute);
  const { from, to } = leg;
  const canLookUp = Boolean(from.placeId && to.placeId);

  function save(next: Commute | undefined) {
    setCommute(from.id, to.id, next);
    onClose();
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Change travel"
      footer={
        <>
          {commute && (
            <Button variant="ghost" onClick={() => save(undefined)} className="mr-auto">
              {canLookUp ? "Reset to Drive" : "Clear"}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId}>
            Save
          </Button>
        </>
      }
    >
      <p className="mb-4 text-ink-soft">
        From {from.label} to {to.label}
      </p>
      <CommuteForm
        id={formId}
        initial={commute ?? { mode: "DRIVE" }}
        canLookUp={canLookUp}
        startWithCustom={time.kind === "missing"}
        onSubmit={save}
      />
    </Dialog>
  );
}
