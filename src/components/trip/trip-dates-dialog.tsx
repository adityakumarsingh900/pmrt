"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { DateField } from "@/components/trip-fields/date-field";
import { DayCountField } from "@/components/trip-fields/day-count-field";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { addDays, isPastDate } from "@/core/dates";
import type { Stop, TripDoc } from "@/core/trip";
import { formatTripRange } from "@/lib/format-date";
import { DAY_COUNT_ERROR, parseDayCount, START_DATE_ERROR } from "@/lib/trip-fields";
import { localToday, useToday } from "@/lib/use-today";
import { useTripStore } from "@/store/use-trip-store";
import { MovePlacesText } from "./move-places-text";

type Fields = { startDate: string | null; dayText: string };

// In the order of the fields, because focus goes to the first wrong one.
const FIELD_NAMES = ["startDate", "dayText"] as const;
type Errors = Partial<Record<(typeof FIELD_NAMES)[number], string>>;

/** A trip that has already started may keep its date. */
function findErrors({ startDate, dayText }: Fields, savedDate: string | undefined): Errors {
  const isNewDate = startDate !== null && startDate !== savedDate;
  return {
    ...(isNewDate && isPastDate(startDate, localToday()) && { startDate: START_DATE_ERROR }),
    ...(parseDayCount(dayText) === undefined && { dayText: DAY_COUNT_ERROR }),
  };
}

/** What the user is asked to confirm, when removed days have places. */
type Move = { stops: Stop[]; startDate: string | undefined; dayCount: number };

type TripDatesDialogProps = { trip: TripDoc; onClose: () => void };

/** Open for as long as it is mounted. */
export function TripDatesDialog({ trip, onClose }: TripDatesDialogProps) {
  const changeTripDates = useTripStore((state) => state.changeTripDates);
  const today = useToday();

  const [fields, setFields] = useState<Fields>({
    startDate: trip.startDate ?? null,
    dayText: String(trip.days.length),
  });
  /** Stays true after "Clear", which leaves the field empty. */
  const [showDate, setShowDate] = useState(trip.startDate !== undefined);
  const [errors, setErrors] = useState<Errors>({});
  /** Set while the pop-up asks about moving places. */
  const [move, setMove] = useState<Move | null>(null);

  const startDateRef = useRef<HTMLInputElement>(null);
  const dayCountRef = useRef<HTMLInputElement>(null);
  const moveTextRef = useRef<HTMLParagraphElement>(null);

  const id = useId();
  const errorId = (name: keyof Errors) => (errors[name] ? `${id}-${name}-error` : undefined);
  const shownErrors = FIELD_NAMES.filter((name) => errors[name]);
  const dayCount = parseDayCount(fields.dayText);

  function edit(change: Partial<Fields>) {
    const next = { ...fields, ...change };
    const found = findErrors(next, trip.startDate);
    setFields(next);
    // An error goes away once its value is valid. New ones wait for Save.
    setErrors({
      startDate: errors.startDate && found.startDate,
      dayText: errors.dayText && found.dayText,
    });
  }

  function addStartDate() {
    flushSync(() => {
      setShowDate(true);
      edit({ startDate: addDays(localToday(), 1) });
    });
    // The button that was used is gone.
    startDateRef.current?.focus();
  }

  function showErrors(found: Errors) {
    // On the page before focus moves, so screen readers read the error with the field.
    flushSync(() => setErrors(found));
    (found.startDate ? startDateRef : dayCountRef).current?.focus();
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const found = findErrors(fields, trip.startDate);
    if (found.startDate || dayCount === undefined) {
      showErrors(found);
      return;
    }
    const startDate = fields.startDate ?? undefined;
    const result = changeTripDates({ startDate, dayCount });
    if (result.ok) {
      onClose();
      return;
    }
    flushSync(() => setMove({ stops: result.stopsToMove, startDate, dayCount }));
    // So screen readers read the question.
    moveTextRef.current?.focus();
  }

  function confirmMove({ startDate, dayCount }: Move) {
    changeTripDates({ startDate, dayCount }, { moveStops: true });
    onClose();
  }

  function goBack() {
    flushSync(() => setMove(null));
    dayCountRef.current?.focus();
  }

  if (move) {
    const count = move.stops.length;
    return (
      <Dialog
        open
        onClose={onClose}
        title={count === 1 ? "Move 1 place?" : `Move ${count} places?`}
        // The keys keep React from turning one step's button into the other's during a click,
        // which could submit the form.
        footer={
          <>
            <Button key="back" variant="ghost" onClick={goBack}>
              Back
            </Button>
            <Button
              key="move"
              onClick={(event) => {
                // This button appears where "Save" was. The second click of a double click on
                // "Save" must not answer a question the user has not seen.
                if (event.detail <= 1) confirmMove(move);
              }}
            >
              Move places
            </Button>
          </>
        }
      >
        <MovePlacesText
          stops={move.stops}
          startDate={move.startDate}
          dayCount={move.dayCount}
          textRef={moveTextRef}
        />
      </Dialog>
    );
  }

  // The same `Dialog` as above to React, so it stays open between the steps.
  return (
    <Dialog
      open
      onClose={onClose}
      title="Trip dates and length"
      footer={
        <>
          <Button key="cancel" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button key="save" type="submit" form={id}>
            Save
          </Button>
        </>
      }
    >
      {/* `noValidate`, because the browser's own messages would replace the ones below. */}
      <form id={id} noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        {showDate ? (
          <DateField
            value={fields.startDate}
            min={today ?? undefined}
            onChange={(startDate) => edit({ startDate })}
            errorId={errorId("startDate")}
            inputRef={startDateRef}
          />
        ) : (
          <Button variant="secondary" onClick={addStartDate} className="self-start">
            Add start date
          </Button>
        )}
        <DayCountField
          value={fields.dayText}
          onChange={(dayText) => edit({ dayText })}
          errorId={errorId("dayText")}
          inputRef={dayCountRef}
        />
        <div className="text-14">
          {/* With no range to show, an empty line keeps the height, unless an error takes its place. */}
          <p
            aria-live="polite"
            className={shownErrors.length === 0 ? "min-h-5" : "empty:hidden"}
          >
            {dayCount !== undefined && formatTripRange(fields.startDate, dayCount)}
          </p>
          {shownErrors.map((name) => (
            <p key={name} id={errorId(name)} className="font-semibold text-danger">
              {errors[name]}
            </p>
          ))}
        </div>
      </form>
    </Dialog>
  );
}
