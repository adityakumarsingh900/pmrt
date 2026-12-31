"use client";

import { useRef, type Ref } from "react";
import { flushSync } from "react-dom";
import { PlaceSearch } from "@/components/place-search/place-search";
import { Button } from "@/components/ui/button";
import { fakePlaceProvider } from "@/providers/fake";
import type { PlaceSuggestion } from "@/providers/types";
import { PlaceThumbnail } from "./place-thumbnail";

type DestinationFieldProps = {
  value: PlaceSuggestion | null;
  onChange: (place: PlaceSuggestion | null) => void;
  errorId?: string;
  inputRef: Ref<HTMLInputElement>;
};

export function DestinationField({ value, onChange, errorId, inputRef }: DestinationFieldProps) {
  const fieldRef = useRef<HTMLDivElement>(null);

  /** The focused control goes away, so focus moves to the one that replaces it. */
  function changeAndFocus(place: PlaceSuggestion | null) {
    flushSync(() => onChange(place));
    fieldRef.current?.querySelector<HTMLElement>("input, button")?.focus();
  }

  return (
    <div ref={fieldRef}>
      {value ? (
        // 4 px taller than a labelled field. The margin takes that back, so the form keeps its height.
        <div className="-mt-1 flex items-center gap-3 rounded-button border border-field-line bg-card p-0.75">
          <PlaceThumbnail key={value.placeId} placeId={value.placeId} provider={fakePlaceProvider} />
          <div className="min-w-0 flex-1 wrap-anywhere">
            <p className="text-16 font-semibold">{value.label}</p>
            <p className="text-14 text-ink-soft">{value.address}</p>
          </div>
          <Button
            variant="ghost"
            aria-label="Change destination"
            className="mr-1 shrink-0"
            onClick={() => changeAndFocus(null)}
          >
            Change
          </Button>
        </div>
      ) : (
        <PlaceSearch
          label="Where are you going?"
          placeholder="Search for a city or region"
          provider={fakePlaceProvider}
          errorId={errorId}
          inputRef={inputRef}
          onSelect={changeAndFocus}
        />
      )}
    </div>
  );
}
