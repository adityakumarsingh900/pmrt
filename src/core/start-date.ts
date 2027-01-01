import { startDateSchema, type TripDoc } from "./trip";

/** `undefined` clears the date. Returns the same trip when nothing changes. Throws a ZodError when the date is invalid. */
export function setStartDate(trip: TripDoc, startDate: string | undefined): TripDoc {
  startDateSchema.optional().parse(startDate);
  if (startDate === trip.startDate) return trip;
  if (startDate !== undefined) return { ...trip, startDate };

  const undated = { ...trip };
  delete undated.startDate;
  return undated;
}
