import { sameFields } from "./same-fields";
import { commuteSchema, type Commute, type TripDoc } from "./trip";

export function commuteKey(fromStopId: string, toStopId: string): string {
  return `${fromStopId}:${toStopId}`;
}

/** Stops are neighbours in trip order, so a pair can cross days and skip empty ones. */
function neighbourKeys(trip: TripDoc): Set<string> {
  const stops = trip.days.flatMap((day) => day.stops);
  return new Set(stops.slice(1).map((stop, index) => commuteKey(stops[index].id, stop.id)));
}

export function removeBrokenCommutes(trip: TripDoc): TripDoc {
  const pairs = neighbourKeys(trip);
  const commutes = Object.fromEntries(Object.entries(trip.commutes).filter(([key]) => pairs.has(key)));
  return { ...trip, commutes };
}

/**
 * Customizes the leg between two neighbouring stops. `undefined`, or Drive without a label or duration, clears it.
 * Returns the same trip when nothing changes. Throws a ZodError when the commute is invalid.
 */
export function setCommute(
  trip: TripDoc,
  fromStopId: string,
  toStopId: string,
  commute: Commute | undefined,
): TripDoc {
  const key = commuteKey(fromStopId, toStopId);
  if (!neighbourKeys(trip).has(key)) throw new Error(`Not neighbouring stops: ${key}`);

  const { mode, customLabel, customMinutes } = commuteSchema.parse(commute ?? { mode: "DRIVE" });
  const label = customLabel?.trim();
  const next: Commute = {
    mode,
    ...(label && { customLabel: label }),
    ...(customMinutes !== undefined && { customMinutes }),
  };
  const current: Commute = trip.commutes[key] ?? { mode: "DRIVE" };
  if (sameFields(current, next)) return trip;

  const commutes = Object.fromEntries(Object.entries(trip.commutes).filter(([other]) => other !== key));
  if (!sameFields(next, { mode: "DRIVE" })) commutes[key] = next;
  return { ...trip, commutes };
}
