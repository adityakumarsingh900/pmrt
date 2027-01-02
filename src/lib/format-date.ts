import { addDays } from "@/core/dates";

// UTC, because the dates have no time zone and the device's own could shift the day.
const DAY_FORMAT = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

/** Takes YYYY-MM-DD and returns text such as "Wednesday", "30" and "December". */
export function dayParts(isoDate: string): { weekday: string; day: string; month: string } {
  const parts = DAY_FORMAT.formatToParts(new Date(`${isoDate}T00:00:00Z`));
  const find = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return { weekday: find("weekday"), day: find("day"), month: find("month") };
}

/** Takes YYYY-MM-DD and returns text such as "Wednesday 30 December". */
export function formatDay(isoDate: string): string {
  // Joined here, because some browsers put a comma after the weekday.
  const { weekday, day, month } = dayParts(isoDate);
  return `${weekday} ${day} ${month}`;
}

/** Returns text such as "Saturday 16 January", or "Day 1" without a start date. The first day's index is 0. */
export function dayName(startDate: string | undefined, index: number): string {
  return startDate ? formatDay(addDays(startDate, index)) : `Day ${index + 1}`;
}

/** `startDate` is YYYY-MM-DD, or null for a trip without dates. */
export function formatTripRange(startDate: string | null, dayCount: number): string {
  if (startDate === null) {
    return `${dayCount === 1 ? "Day 1" : `Day 1 to Day ${dayCount}`}, no dates yet`;
  }
  const first = formatDay(startDate);
  return dayCount === 1 ? first : `${first} to ${formatDay(addDays(startDate, dayCount - 1))}`;
}

/** Short text such as "16 to 20 January, 5 days", or "5 days" for a trip without dates. */
export function formatTripSummary(startDate: string | null, dayCount: number): string {
  const length = dayCount === 1 ? "1 day" : `${dayCount} days`;
  if (startDate === null) return length;

  const first = dayParts(startDate);
  const last = dayParts(addDays(startDate, dayCount - 1));
  const end = `${last.day} ${last.month}`;
  if (dayCount === 1) return `${end}, ${length}`;
  // A trip is too short to reach the same month of the next year.
  const start = first.month === last.month ? first.day : `${first.day} ${first.month}`;
  return `${start} to ${end}, ${length}`;
}
