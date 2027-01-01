"use client";

import { useId, useState, type KeyboardEvent, type Ref } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PinIcon } from "@/components/ui/icons";
import { Spinner } from "@/components/ui/spinner";
import { TextField } from "@/components/ui/text-field";
import type { PlaceProvider, PlaceSuggestion } from "@/providers/types";
import { usePlaceSearch } from "./use-place-search";

type PlaceSearchProps = {
  label: string;
  placeholder?: string;
  provider: PlaceProvider;
  nearPlaceId?: string;
  error?: string;
  /** Instead of `error`: the id of an error shown somewhere else on the page. */
  errorId?: string;
  inputRef?: Ref<HTMLInputElement>;
  onSelect: (place: PlaceSuggestion) => void;
  /** Called when the user types, but not when a pick fills in the field. */
  onTextChange?: (text: string) => void;
};

/** Only for panels and cards. The results lie over whatever is below the field. */
export function PlaceSearch({
  label,
  placeholder,
  provider,
  nearPlaceId,
  error,
  errorId,
  inputRef,
  onSelect,
  onTextChange,
}: PlaceSearchProps) {
  const id = useId();
  const inputId = `${id}-input`;
  const listId = `${id}-list`;
  const optionId = (index: number) => `${id}-option-${index}`;

  const { status, places, search } = usePlaceSearch(provider, nearPlaceId);
  const [text, setText] = useState("");
  // Closing keeps the search and its results, so the pop-over can be opened again.
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const popOverOpen = open && status !== "idle";
  const listOpen = open && status === "results";

  function startSearch(query: string, delayMs?: number) {
    setOpen(true);
    setActiveIndex(0);
    search(query, delayMs);
  }

  function pick(place: PlaceSuggestion) {
    setText(place.label);
    setOpen(false);
    search("");
    onSelect(place);
  }

  function focusInput() {
    document.getElementById(inputId)?.focus();
  }

  function handleInputKeyDown(event: KeyboardEvent) {
    // These keys belong to the on-screen suggestions while composing, such as in Japanese.
    if (event.nativeEvent.isComposing) return;

    if (event.key === "Enter") {
      if (status === "searching" || listOpen) event.preventDefault();
      if (listOpen) pick(places[activeIndex]);
      return;
    }

    if ((event.key !== "ArrowDown" && event.key !== "ArrowUp") || status === "idle") return;
    event.preventDefault();
    if (!listOpen) {
      setOpen(true);
      return;
    }
    const step = event.key === "ArrowDown" ? 1 : -1;
    const next = (activeIndex + step + places.length) % places.length;
    setActiveIndex(next);
    document.getElementById(optionId(next))?.scrollIntoView({ block: "nearest" });
  }

  return (
    <div
      className="relative min-w-0"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !popOverOpen || event.nativeEvent.isComposing) return;
        // Also keeps a `Dialog` around this open.
        event.preventDefault();
        // Focus may be on "Try again", which is about to go away.
        focusInput();
        setOpen(false);
      }}
    >
      <TextField
        ref={inputRef}
        id={inputId}
        label={label}
        placeholder={placeholder}
        error={error}
        aria-describedby={errorId}
        aria-invalid={errorId ? true : undefined}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          startSearch(event.target.value);
          onTextChange?.(event.target.value);
        }}
        onClick={() => setOpen(true)}
        onKeyDown={handleInputKeyDown}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={listOpen}
        aria-controls={listOpen ? listId : undefined}
        aria-activedescendant={listOpen ? optionId(activeIndex) : undefined}
        autoComplete="off"
        spellCheck={false}
      />

      <div
        className="absolute inset-x-0 top-full z-10 mt-1 text-15"
        // Keeps focus in the input when the pop-over is clicked.
        onMouseDown={(event) => event.preventDefault()}
      >
        {/* Always in the page, because screen readers can miss a status that arrives with its text. */}
        <div role="status">
          {popOverOpen && status === "searching" && (
            <Card className="flex items-center gap-3 border border-line p-4">
              <span className="text-accent">
                <Spinner />
              </span>
              Searching
            </Card>
          )}
          {popOverOpen && status === "empty" && (
            <Card className="border border-line p-4">
              <p className="font-semibold">No places found</p>
              <p>Check the spelling, or try a nearby city.</p>
            </Card>
          )}
        </div>

        {popOverOpen && status === "failed" && (
          <Card className="flex flex-col items-start gap-3 border border-line p-4">
            <p role="alert">
              Search isn&apos;t working right now. Check your connection and try again.
            </p>
            <Button
              variant="secondary"
              onClick={() => {
                focusInput();
                startSearch(text, 0);
              }}
            >
              Try again
            </Button>
          </Card>
        )}

        {listOpen && (
          <Card className="border border-line p-2">
            <ul
              id={listId}
              role="listbox"
              aria-label={label}
              // Browsers let Tab reach a scrolling area, but focus stays in the input.
              tabIndex={-1}
              className="relative max-h-72 overflow-y-auto"
            >
              {places.map((place, index) => (
                <li
                  key={place.placeId}
                  id={optionId(index)}
                  role="option"
                  aria-selected={index === activeIndex}
                  onClick={() => pick(place)}
                  // Not `onPointerEnter`, which also fires when the arrow keys scroll the list.
                  onPointerMove={() => setActiveIndex(index)}
                  className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-button px-3 py-2 ${index === activeIndex ? "bg-accent-soft" : ""}`}
                >
                  <span className="shrink-0 text-accent">
                    <PinIcon />
                  </span>
                  <span className="min-w-0 wrap-anywhere">
                    <span className="block font-semibold">{place.label}</span>
                    <span className="block text-14 text-ink-soft">{place.address}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}
