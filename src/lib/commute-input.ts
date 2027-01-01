import type { Commute } from "@/core/trip";

export const MAX_HOURS = 99;
/** Above 59, so "90" minutes is fine. */
export const MAX_MINUTES = 999;

/** The text as typed. */
export type CustomTravelInput = { label: string; hours: string; minutes: string };
export type CustomTravelErrors = Partial<Record<keyof CustomTravelInput, string>>;
export type CustomTravel = Pick<Commute, "customLabel" | "customMinutes">;

/** 85 minutes become 1 and 25. No hours are left blank, so 0 minutes show as "0" and not as nothing. */
export function toCustomTravelInput({ customLabel = "", customMinutes }: CustomTravel): CustomTravelInput {
  if (customMinutes === undefined) return { label: customLabel, hours: "", minutes: "" };
  // The longest allowed time, 99 hours and 999 minutes, must be valid again when it is edited.
  const hours = Math.min(MAX_HOURS, Math.floor(customMinutes / 60));
  return {
    label: customLabel,
    hours: hours === 0 ? "" : String(hours),
    minutes: String(customMinutes - hours * 60),
  };
}

/** Returns the values to save, without the ones left blank, or the errors by field. */
export function parseCustomTravel(
  input: CustomTravelInput,
): { travel: CustomTravel } | { errors: CustomTravelErrors } {
  const label = input.label.trim();
  const hours = input.hours.trim();
  const minutes = input.minutes.trim();
  if (!label && !hours && !minutes) return { errors: { label: "Enter a label or a travel time" } };

  const errors: CustomTravelErrors = {
    ...(!isWholeNumber(hours, MAX_HOURS) && { hours: wholeNumberError(MAX_HOURS) }),
    ...(!isWholeNumber(minutes, MAX_MINUTES) && { minutes: wholeNumberError(MAX_MINUTES) }),
  };
  if (errors.hours || errors.minutes) return { errors };

  return {
    travel: {
      ...(label && { customLabel: label }),
      ...((hours || minutes) && { customMinutes: Number(hours) * 60 + Number(minutes) }),
    },
  };
}

/** Blank is allowed. Only digits, because `Number` also accepts text such as "1e2". */
function isWholeNumber(text: string, max: number): boolean {
  return /^\d*$/.test(text) && Number(text) <= max;
}

function wholeNumberError(max: number): string {
  return `Enter a whole number from 0 to ${max}`;
}
