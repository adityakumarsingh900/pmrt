import { removeBrokenCommutes } from "./commutes";
import { stopSchema, type Stop, type TripDoc } from "./trip";

export type StopDetails = Omit<Stop, "id" | "stayConfirmed">;
export type StopPosition = { dayId: string; index: number };

function findStop(trip: TripDoc, stopId: string) {
  for (const [dayIndex, day] of trip.days.entries()) {
    const index = day.stops.findIndex((stop) => stop.id === stopId);
    if (index !== -1) return { dayIndex, index, stop: day.stops[index] };
  }
  throw new Error(`Unknown stop: ${stopId}`);
}

function insertStop(trip: TripDoc, stop: Stop, { dayId, index }: StopPosition): TripDoc {
  const target = trip.days.find((day) => day.id === dayId);
  if (!target) throw new Error(`Unknown day: ${dayId}`);
  if (!Number.isInteger(index) || index < 0 || index > target.stops.length) {
    throw new RangeError(`Invalid stop position: ${index}`);
  }
  const stops = target.stops.toSpliced(index, 0, stop);
  return { ...trip, days: trip.days.map((day) => (day === target ? { ...day, stops } : day)) };
}

function withoutStop(trip: TripDoc, stopId: string): TripDoc {
  const { dayIndex, index } = findStop(trip, stopId);
  const day = trip.days[dayIndex];
  return { ...trip, days: trip.days.with(dayIndex, { ...day, stops: day.stops.toSpliced(index, 1) }) };
}

/** Throws a ZodError when the details are invalid, such as a blank label. */
export function addStop(
  trip: TripDoc,
  position: StopPosition,
  details: StopDetails,
  createId: () => string,
): TripDoc {
  const stop = stopSchema.parse({ ...details, id: createId() });
  return removeBrokenCommutes(insertStop(trip, stop, position));
}

/**
 * Replaces all details of a stop. A different place also clears "I'm staying here" and the commutes on both sides.
 * Throws a ZodError when the details are invalid, such as a blank label.
 */
export function updateStop(trip: TripDoc, stopId: string, details: StopDetails): TripDoc {
  const { dayIndex, index, stop } = findStop(trip, stopId);
  const samePlace = stop.placeId === details.placeId;
  const updated = stopSchema.parse({
    ...details,
    id: stopId,
    stayConfirmed: samePlace ? stop.stayConfirmed : undefined,
  });
  const day = trip.days[dayIndex];
  const days = trip.days.with(dayIndex, { ...day, stops: day.stops.with(index, updated) });
  if (samePlace) return { ...trip, days };

  const commutes = Object.fromEntries(
    Object.entries(trip.commutes).filter(([key]) => !key.split(":").includes(stopId)),
  );
  return { ...trip, days, commutes };
}

export function deleteStop(trip: TripDoc, stopId: string): TripDoc {
  return removeBrokenCommutes(withoutStop(trip, stopId));
}
