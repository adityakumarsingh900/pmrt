"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import type { Destination } from "@/content/destinations";
import { addDays, isPastDate } from "@/core/dates";
import { dayCountSchema, MAX_DAYS } from "@/core/trip";
import { formatTripRange } from "@/lib/format-date";
import { localToday, useToday } from "@/lib/use-today";
import type { PlaceSuggestion } from "@/providers/types";
import { useLoadTrip, useTripStore } from "@/store/use-trip-store";
import { DateField } from "./date-field";
import { DayCountField } from "./day-count-field";
import { DestinationCards } from "./destination-cards";
import { DestinationField } from "./destination-field";

type Fields = {
  destination: PlaceSuggestion | null;
  /** `undefined` is untouched and shows tomorrow. `null` is cleared. */
  startDate: string | null | undefined;
  dayText: string;
};

const EMPTY_FORM: Fields = { destination: null, startDate: undefined, dayText: "3" };

// In the order of the fields, because focus goes to the first wrong one.
const FIELD_NAMES = ["destination", "startDate", "dayText"] as const;
type FieldName = (typeof FIELD_NAMES)[number];

const ERRORS: Record<FieldName, string> = {
  destination: "Choose a place from the list.",
  startDate: "Choose today or a later date.",
  dayText: `Enter 1 to ${MAX_DAYS} days.`,
};

function parseDayCount(text: string): number | undefined {
  return text.trim() === "" ? undefined : dayCountSchema.safeParse(Number(text)).data;
}

function findWrongFields({ destination, startDate, dayText }: Fields, today: string): FieldName[] {
  const wrong = {
    destination: destination === null,
    startDate: typeof startDate === "string" && isPastDate(startDate, today),
    dayText: parseDayCount(dayText) === undefined,
  };
  return FIELD_NAMES.filter((name) => wrong[name]);
}

export function TripStarter() {
  useLoadTrip();
  const createTrip = useTripStore((state) => state.createTrip);
  const router = useRouter();
  const today = useToday();
  const [creating, startCreating] = useTransition();

  const [fields, setFields] = useState(EMPTY_FORM);
  const [shownErrors, setShownErrors] = useState<FieldName[]>([]);

  const formRef = useRef<HTMLFormElement>(null);
  const destinationRef = useRef<HTMLInputElement>(null);
  const startDateRef = useRef<HTMLInputElement>(null);
  const dayCountRef = useRef<HTMLInputElement>(null);

  const id = useId();
  const errorId = (name: FieldName) =>
    shownErrors.includes(name) ? `${id}-${name}-error` : undefined;

  const { destination, dayText } = fields;
  const tomorrow = today && addDays(today, 1);
  const startDate = fields.startDate === undefined ? tomorrow : fields.startDate;
  const dayCount = parseDayCount(dayText);

  function edit(change: Partial<Fields>) {
    if (creating) return;
    const next = { ...fields, ...change };
    const wrong = findWrongFields(next, localToday());
    setFields(next);
    setShownErrors(shownErrors.filter((name) => wrong.includes(name)));
  }

  function chooseCard({ placeId, label, address }: Destination) {
    // Before scrolling, because the form can change height.
    flushSync(() => edit({ destination: { placeId, label, address } }));
    formRef.current?.scrollIntoView({ block: "nearest" });
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (creating) return;

    // Keeps the date on screen, even if the page has been open past midnight.
    const submitted = { ...fields, startDate };
    const wrong = findWrongFields(submitted, localToday());
    if (wrong.length > 0) {
      setFields(submitted);
      setShownErrors(wrong);
      const refs = { destination: destinationRef, startDate: startDateRef, dayText: dayCountRef };
      refs[wrong[0]].current?.focus();
      return;
    }
    if (!destination || dayCount === undefined) return;

    startCreating(() => {
      createTrip({
        destination: { placeId: destination.placeId, label: destination.label },
        ...(startDate !== null && { startDate }),
        dayCount,
      });
      // Next.js keeps this page alive, so Back would show the old values. In the transition,
      // the reset shows only once the planner has opened.
      setFields(EMPTY_FORM);
      setShownErrors([]);
      router.push("/planner");
    });
  }

  return (
    <>
      <Panel className="mt-7 p-2.5 md:mt-9">
        {/* `noValidate`, because the browser's own messages would replace the ones below. */}
        <form
          ref={formRef}
          noValidate
          aria-label="New trip"
          onSubmit={handleSubmit}
          className="scroll-my-6"
        >
          <div className="lg:flex lg:items-center">
            <div className="border-b border-line px-2.5 py-2 lg:min-w-0 lg:flex-1 lg:border-r lg:border-b-0 lg:pr-4">
              <DestinationField
                value={destination}
                onChange={(place) => edit({ destination: place })}
                errorId={errorId("destination")}
                inputRef={destinationRef}
              />
            </div>
            <div className="border-b border-line px-2.5 py-2 lg:w-[250px] lg:border-r lg:border-b-0 lg:px-4">
              <DateField
                value={startDate}
                min={today ?? undefined}
                onChange={(date) => edit({ startDate: date })}
                errorId={errorId("startDate")}
                inputRef={startDateRef}
              />
            </div>
            <div className="px-2.5 py-2 lg:w-[200px] lg:px-4">
              <DayCountField
                value={dayText}
                onChange={(text) => edit({ dayText: text })}
                errorId={errorId("dayText")}
                inputRef={dayCountRef}
              />
            </div>
            <Button
              type="submit"
              loading={creating}
              className="mt-2 w-full lg:mt-0 lg:w-auto lg:shrink-0"
            >
              Start planning
            </Button>
          </div>

          <div className="mt-2.5 border-t border-line px-2.5 pt-2.5 pb-1 text-14 lg:flex lg:justify-between lg:gap-6">
            <div className="lg:flex lg:flex-wrap lg:gap-x-4">
              {/* With no range to show, an empty line keeps the height, unless an error takes its place. */}
              <p
                aria-live="polite"
                className={shownErrors.length === 0 ? "min-h-5" : "empty:hidden"}
              >
                {today !== null && dayCount !== undefined && formatTripRange(startDate, dayCount)}
              </p>
              {shownErrors.map((name) => (
                <p key={name} id={errorId(name)} className="font-semibold text-danger">
                  {ERRORS[name]}
                </p>
              ))}
            </div>
            <p className="shrink-0 text-ink-soft">No account needed. Saved on this device.</p>
          </div>
        </form>
      </Panel>
      <DestinationCards chosenPlaceId={destination?.placeId} onChoose={chooseCard} />
    </>
  );
}
