"use client";

import { Fragment, useId, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { PlaceSearch } from "@/components/place-search/place-search";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { StopPosition } from "@/core/edit-stops";
import { withTimeout } from "@/lib/with-timeout";
import { fakePlaceProvider } from "@/providers/fake";
import type { PlaceSuggestion } from "@/providers/types";
import { requestPlace, usePlace } from "@/store/use-place";
import { useTripStore } from "@/store/use-trip-store";
import { PlaceForm, type PlaceFormValues } from "./place-form";

/** After this, a place can be added without knowing whether it is a hotel. */
const PLACE_DETAILS_TIMEOUT_MS = 5000;

type AddPlaceDialogProps = {
  position: StopPosition;
  dayName: string;
  /** Results near this place come first. */
  nearPlaceId: string;
  onClose: () => void;
  /** Called after `onClose`, once the new card is on the page. */
  onAdded: (stopId: string) => void;
};

type Step =
  | { kind: "search" }
  /** `checking` until the details arrive, because only they say whether the place is a hotel. */
  | { kind: "preview"; place: PlaceSuggestion; checking: boolean }
  | { kind: "custom" };

/** Open for as long as it is mounted. */
export function AddPlaceDialog({
  position,
  dayName,
  nearPlaceId,
  onClose,
  onAdded,
}: AddPlaceDialogProps) {
  const formId = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>({ kind: "search" });
  const [searchText, setSearchText] = useState("");
  const placeId = step.kind === "preview" ? step.place.placeId : undefined;
  const details = usePlace(placeId);
  const addStop = useTripStore((state) => state.addStop);

  // Runs after the dialog's own effect has shown it, and again when the step changes.
  useLayoutEffect(() => {
    const field =
      step.kind === "search"
        ? searchRef.current
        : document.getElementById(formId)?.querySelector<HTMLElement>("[data-autofocus]");
    field?.focus();
  }, [step.kind, formId]);

  async function pick(place: PlaceSuggestion) {
    const preview: Step = { kind: "preview", place, checking: true };
    setSearchText(place.label);
    setStep(preview);
    await withTimeout(requestPlace(place.placeId), PLACE_DETAILS_TIMEOUT_MS);
    // By now the user may have gone back, or picked another place.
    setStep((current) => (current === preview ? { ...preview, checking: false } : current));
  }

  function add(values: PlaceFormValues) {
    let stopId = "";
    flushSync(() => {
      stopId = addStop(position, {
        ...values,
        placeId,
        isLodging: details?.isLodging || undefined,
      });
      onClose();
    });
    onAdded(stopId);
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Add a place to ${dayName}`}
      footer={
        step.kind === "search" ? (
          // The keys stop React from turning "Add your own card" into the submit button during
          // its own click, which would then submit the form.
          <Fragment key="search">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            {/* Not below the field, where search results and messages would cover it. */}
            <Button variant="secondary" onClick={() => setStep({ kind: "custom" })}>
              Add your own card
            </Button>
          </Fragment>
        ) : (
          <Fragment key="form">
            <Button variant="ghost" onClick={() => setStep({ kind: "search" })}>
              Back to search
            </Button>
            <Button
              type="submit"
              form={formId}
              loading={step.kind === "preview" && step.checking}
            >
              {step.kind === "preview" ? "Add place" : "Add card"}
            </Button>
          </Fragment>
        )
      }
    >
      {/* Hidden and not removed, so going back keeps the typed text.
          The height is room for the results, which lie over the content. */}
      <div hidden={step.kind !== "search"} className="min-h-96">
        <PlaceSearch
          label="Search for a place"
          provider={fakePlaceProvider}
          nearPlaceId={nearPlaceId}
          inputRef={searchRef}
          onSelect={pick}
          onTextChange={setSearchText}
        />
      </div>
      {step.kind === "preview" && (
        <PlaceForm
          id={formId}
          placeId={step.place.placeId}
          address={step.place.address}
          initial={{ label: step.place.label }}
          onSubmit={add}
        />
      )}
      {step.kind === "custom" && (
        <PlaceForm id={formId} initial={{ label: searchText.trim() }} onSubmit={add} />
      )}
    </Dialog>
  );
}
