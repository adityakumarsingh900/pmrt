import type { TripDoc } from "./trip";

// Dates are YYYY-MM-DD strings. Only UTC methods are used, so the device's time zone cannot shift a day.
function toUtc(isoDate: string) {
  return new Date(`${isoDate}T00:00:00Z`);
}

export function addDays(isoDate: string, count: number): string {
  const date = toUtc(isoDate);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

/** 0 is Sunday, 6 is Saturday. */
export function weekday(isoDate: string): number {
  return toUtc(isoDate).getUTCDay();
}

export function tripDates(trip: Pick<TripDoc, "startDate" | "days">) {
  return trip.days.map((_, index) => {
    const date = addDays(trip.startDate, index);
    return { date, weekday: weekday(date) };
  });
}
