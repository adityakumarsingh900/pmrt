"use client";

import { type KeyboardEvent, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";

type DateFieldProps = {
  /** YYYY-MM-DD, or null when empty. */
  value: string | null;
  min?: string;
  onChange: (date: string | null) => void;
  errorId?: string;
  inputRef: RefObject<HTMLInputElement | null>;
};

/** The date is picked, never typed, because browsers report a half-typed date as empty. */
export function DateField({ value, min, onChange, errorId, inputRef }: DateFieldProps) {
  function openPicker() {
    try {
      inputRef.current?.showPicker();
    } catch {
      // Not supported here. The browser's own calendar button still works.
    }
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Tab" || event.key === "Escape" || event.ctrlKey || event.metaKey) return;
    // Also stops Enter from submitting the form.
    event.preventDefault();
    if (event.key === "Enter" || event.key === " ") openPicker();
  }

  return (
    <div className="flex items-end gap-3">
      <TextField
        ref={inputRef}
        type="date"
        label="Start date (optional)"
        bare
        className="flex-1"
        value={value ?? ""}
        min={min}
        aria-describedby={errorId}
        aria-invalid={errorId ? true : undefined}
        onChange={(event) => onChange(event.target.value || null)}
        onClick={openPicker}
        onKeyDown={handleKeyDown}
        onPaste={(event) => event.preventDefault()}
      />
      {value !== null && (
        <Button
          variant="ghost"
          aria-label="Clear start date"
          className="shrink-0 pointer-fine:mb-1"
          onClick={() => {
            onChange(null);
            // This button is about to go away.
            inputRef.current?.focus();
          }}
        >
          Clear
        </Button>
      )}
    </div>
  );
}
