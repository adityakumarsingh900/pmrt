import { addDays } from "@/core/dates";

// UTC, because the dates have no time zone and the device's own could shift the day.
const DAY_FORMAT = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

/** Takes YYYY-MM-DD and returns text such as "Wednesday 30 December". */
export function formatDay(isoDate: string): string {
  const parts = DAY_FORMAT.formatToParts(new Date(`${isoDate}T00:00:00Z`));
  const find = (type: string) => parts.find((part) => part.type === type)?.value;
  // Joined here, because some browsers put a comma after the weekday.
  return `${find("weekday")} ${find("day")} ${find("month")}`;
}

/** `startDate` is YYYY-MM-DD, or null for a trip without dates. */
export function formatTripRange(startDate: string | null, dayCount: number): string {
  if (startDate === null) {
    return `${dayCount === 1 ? "Day 1" : `Day 1 to Day ${dayCount}`}, no dates yet`;
  }
  const first = formatDay(startDate);
  return dayCount === 1 ? first : `${first} to ${formatDay(addDays(startDate, dayCount - 1))}`;
}
