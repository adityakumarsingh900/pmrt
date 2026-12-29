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

/** Both dates are YYYY-MM-DD. Today itself is not past. */
export function isPastDate(date: string, today: string): boolean {
  return date < today;
}

/** Returns null when the trip has no start date. Callers then show Day 1, Day 2 and so on. */
export function tripDates(trip: Pick<TripDoc, "startDate" | "days">): { date: string; weekday: number }[] | null {
  const { startDate } = trip;
  if (startDate === undefined) return null;

  return trip.days.map((_, index) => {
    const date = addDays(startDate, index);
    return { date, weekday: weekday(date) };
  });
}
