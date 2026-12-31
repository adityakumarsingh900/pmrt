"use client";

import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { Stop } from "@/core/trip";
import { useTripStore } from "@/store/use-trip-store";
import { PlaceForm, type PlaceFormValues } from "./place-form";

type EditPlaceDialogProps = {
  stop: Stop;
  onClose: () => void;
};

/** Open for as long as it is mounted. */
export function EditPlaceDialog({ stop, onClose }: EditPlaceDialogProps) {
  const formId = useId();
  const updateStop = useTripStore((state) => state.updateStop);

  function save(values: PlaceFormValues) {
    // `updateStop` replaces every detail, so the ones that are not in the form are passed on.
    updateStop(stop.id, { ...values, placeId: stop.placeId, isLodging: stop.isLodging });
    onClose();
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Edit place"
      footer={
        <>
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
  );
}
