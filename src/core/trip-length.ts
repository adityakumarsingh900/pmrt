import { removeBrokenCommutes } from "./commutes";
import { dayCountSchema, type Stop, type TripDoc } from "./trip";

export type TripLengthResult = { ok: true; trip: TripDoc } | { ok: false; stopsToMove: Stop[] };

/**
 * Adds empty days at the end, or removes days from the end.
 * When removed days have stops, nothing changes unless `moveStops` is true, which adds them to the new last day.
 * Throws a ZodError when `dayCount` is not a whole number from 1 to 30.
 */
export function changeTripLength(
  trip: TripDoc,
  dayCount: number,
  createId: () => string,
  { moveStops = false }: { moveStops?: boolean } = {},
): TripLengthResult {
  dayCountSchema.parse(dayCount);
  if (dayCount === trip.days.length) return { ok: true, trip };

  const days = trip.days.slice(0, dayCount);
  while (days.length < dayCount) days.push({ id: createId(), stops: [] });

  const stopsToMove = trip.days.slice(dayCount).flatMap((day) => day.stops);
  if (stopsToMove.length > 0) {
    if (!moveStops) return { ok: false, stopsToMove };
    const last = days[dayCount - 1];
    days[dayCount - 1] = { ...last, stops: [...last.stops, ...stopsToMove] };
  }
  return { ok: true, trip: removeBrokenCommutes({ ...trip, days }) };
}
