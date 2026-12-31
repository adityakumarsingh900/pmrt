"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { Stop } from "@/core/trip";
import { useTripStore } from "@/store/use-trip-store";
import { DeletePlaceDialog } from "./delete-place-dialog";
import { PlaceForm, type PlaceFormValues } from "./place-form";

type EditPlaceDialogProps = {
  stop: Stop;
  /** Such as "Saturday 16 January" or "Day 1". */
  dayName: string;
  onClose: () => void;
  /** Called after the user has confirmed. Delete the stop, close this and move focus here. */
  onDelete: () => void;
};

/** Open for as long as it is mounted. */
export function EditPlaceDialog({ stop, dayName, onClose, onDelete }: EditPlaceDialogProps) {
  const formId = useId();
  const updateStop = useTripStore((state) => state.updateStop);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  function save(values: PlaceFormValues) {
    // `updateStop` replaces every detail, so the ones that are not in the form are passed on.
    updateStop(stop.id, { ...values, placeId: stop.placeId, isLodging: stop.isLodging });
    onClose();
  }

  return (
    <>
      <Dialog
        open
        onClose={onClose}
        title="Edit place"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmingDelete(true)} className="mr-auto">
              Delete
            </Button>
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" form={formId}>
              Save
            </Button>
          </>
        }
      >
        <PlaceForm
          id={formId}
          placeId={stop.placeId}
          initial={{ label: stop.label, note: stop.note }}
          onSubmit={save}
        />
      </Dialog>
      {/* Not inside the pop-up above, which stays open underneath and keeps its typed text. */}
      <DeletePlaceDialog
        open={confirmingDelete}
        label={stop.label}
        dayName={dayName}
        onKeep={() => setConfirmingDelete(false)}
        onDelete={onDelete}
      />
    </>
  );
}
