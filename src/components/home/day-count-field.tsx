"use client";

import type { Ref } from "react";
import { IconButton } from "@/components/ui/icon-button";
import { MinusIcon, PlusIcon } from "@/components/ui/icons";
import { TextField } from "@/components/ui/text-field";
import { MAX_DAYS } from "@/core/trip";

type DayCountFieldProps = {
  /** The text as typed, which may not be a number. */
  value: string;
  onChange: (text: string) => void;
  errorId?: string;
  inputRef: Ref<HTMLInputElement>;
};

const BUTTON = "absolute bottom-0 pointer-fine:bottom-1";

export function DayCountField({ value, onChange, errorId, inputRef }: DayCountFieldProps) {
  const count = Number(value);

  function step(change: number) {
    // Text that is not a number counts from 0.
    const next = Math.trunc(count || 0) + change;
    onChange(String(Math.min(MAX_DAYS, Math.max(1, next))));
  }

  return (
    <div className="relative">
      <TextField
        ref={inputRef}
        label="Number of days"
        bare
        className="[&_input]:text-center"
        inputMode="numeric"
        autoComplete="off"
        value={value}
        aria-describedby={errorId}
        aria-invalid={errorId ? true : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {/* Laid over both ends of the input, which keeps its text in the middle. */}
      <IconButton
        label="One day less"
        className={`${BUTTON} left-0`}
        disabled={count === 1}
        onClick={() => step(-1)}
      >
        <MinusIcon />
      </IconButton>
      <IconButton
        label="One day more"
        className={`${BUTTON} right-0`}
        disabled={count === MAX_DAYS}
        onClick={() => step(1)}
      >
        <PlusIcon />
      </IconButton>
    </div>
  );
}
