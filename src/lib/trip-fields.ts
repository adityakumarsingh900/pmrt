import { dayCountSchema, MAX_DAYS } from "@/core/trip";

export const START_DATE_ERROR = "Choose today or a later date.";
export const DAY_COUNT_ERROR = `Enter 1 to ${MAX_DAYS} days.`;

/** Undefined when the text is not a whole number from 1 to 30. */
export function parseDayCount(text: string): number | undefined {
  return text.trim() === "" ? undefined : dayCountSchema.safeParse(Number(text)).data;
}
