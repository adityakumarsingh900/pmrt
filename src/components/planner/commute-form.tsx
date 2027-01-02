"use client";

import { useId, useRef, useState, type ComponentType, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { TRAVEL_MODES } from "@/components/trip/travel-modes";
import { CheckIcon, PencilIcon } from "@/components/ui/icons";
import { TextField } from "@/components/ui/text-field";
import type { Commute } from "@/core/trip";
import {
  parseCustomTravel,
  toCustomTravelInput,
  type CustomTravelErrors,
  type CustomTravelInput,
} from "@/lib/commute-input";

type CommuteFormProps = {
  /** The pop-up's footer button submits with `form={id}`. */
  id: string;
  /** Read only once. Set `key` to start again with other values. */
  initial: Commute;
  /** False when either end is a custom card. Then only a custom label and time are offered. */
  canLookUp: boolean;
  /** For "Add travel time", where no mode has a time to show. */
  startWithCustom: boolean;
  /** Gets either only a mode, or a custom label, time or both. */
  onSubmit: (commute: Commute) => void;
};

/** Custom excludes the modes, because a label or a typed time replaces the route. */
type Choice = Commute["mode"] | "CUSTOM";

const CHOICES: { choice: Choice; label: string; Icon: ComponentType }[] = [
  ...TRAVEL_MODES.map(({ mode, label, Icon }) => ({ choice: mode, label, Icon })),
  { choice: "CUSTOM", label: "Custom", Icon: PencilIcon },
];

export function CommuteForm({ id, initial, canLookUp, startWithCustom, onSubmit }: CommuteFormProps) {
  const [choice, setChoice] = useState<Choice>(() => {
    const isCustomized = Boolean(initial.customLabel) || initial.customMinutes !== undefined;
    return !canLookUp || startWithCustom || isCustomized ? "CUSTOM" : initial.mode;
  });
  // Kept here, so typed values stay while the user tries a mode.
  const [input, setInput] = useState(() => toCustomTravelInput(initial));
  const [errors, setErrors] = useState<CustomTravelErrors>({});
  const labelRef = useRef<HTMLInputElement>(null);
  const hoursRef = useRef<HTMLInputElement>(null);
  const minutesRef = useRef<HTMLInputElement>(null);

  function choose(next: Choice) {
    setChoice(next);
    setErrors({});
  }

  function change(values: Partial<CustomTravelInput>) {
    setInput({ ...input, ...values });
    setErrors({});
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (choice !== "CUSTOM") {
      onSubmit({ mode: choice });
      return;
    }
    const result = parseCustomTravel(input);
    if ("errors" in result) {
      // On the page before focus moves, so screen readers read the error with the field.
      flushSync(() => setErrors(result.errors));
      const firstInvalid = result.errors.label ? labelRef : result.errors.hours ? hoursRef : minutesRef;
      firstInvalid.current?.focus();
      return;
    }
    onSubmit({ mode: initial.mode, ...result.travel });
  }

  return (
    <form id={id} onSubmit={handleSubmit} className="flex flex-col gap-4">
      {canLookUp ? (
        <ModePicker choice={choice} onChoose={choose} />
      ) : (
        <p className="text-14 text-ink-soft">
          Travel time can&apos;t be looked up for your own cards, so enter it here.
        </p>
      )}
      {choice === "CUSTOM" && (
        <>
          <TextField
            ref={labelRef}
            label="Label"
            hint="Optional. For example, Overnight ferry"
            value={input.label}
            error={errors.label}
            onChange={(event) => change({ label: event.target.value })}
            autoComplete="off"
            data-autofocus={canLookUp ? undefined : true}
          />
          <div className="grid grid-cols-2 items-start gap-3">
            <TextField
              ref={hoursRef}
              label="Hours"
              value={input.hours}
              error={errors.hours}
              onChange={(event) => change({ hours: event.target.value })}
              inputMode="numeric"
              autoComplete="off"
            />
            <TextField
              ref={minutesRef}
              label="Minutes"
              value={input.minutes}
              error={errors.minutes}
              onChange={(event) => change({ minutes: event.target.value })}
              inputMode="numeric"
              autoComplete="off"
            />
          </div>
        </>
      )}
    </form>
  );
}

type ModePickerProps = { choice: Choice; onChoose: (choice: Choice) => void };

function ModePicker({ choice, onChoose }: ModePickerProps) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-14 font-semibold">How are you travelling?</legend>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {CHOICES.map(({ choice: value, label, Icon }) => {
          const selected = value === choice;
          return (
            <label
              key={value}
              className={`relative flex min-h-18 flex-col items-center justify-center gap-1 rounded-button text-13 font-semibold ${
                selected
                  ? "border-2 border-accent bg-accent-soft text-accent"
                  : "border border-field-line bg-card hover:bg-ink/8"
              }`}
            >
              {selected && (
                <span className="absolute top-0.5 right-0.5">
                  <CheckIcon />
                </span>
              )}
              <Icon />
              {label}
              {/* Invisible and over the whole tile, so the tile shows the usual focus ring. */}
              <input
                type="radio"
                name={name}
                value={value}
                checked={selected}
                onChange={() => onChoose(value)}
                data-autofocus={selected ? true : undefined}
                className="absolute -inset-px cursor-pointer appearance-none rounded-button text-16"
              />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
