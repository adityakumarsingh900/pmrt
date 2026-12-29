import { createDefaultChecklist } from "./checklist";
import { newTripSchema, tripDocSchema, type NewTrip, type TripDoc } from "./trip";

/** Throws a ZodError when the input is invalid. Check it with `newTripSchema` first to show field errors. */
export function createTrip(input: NewTrip, createId: () => string): TripDoc {
  const { destination, startDate, dayCount } = newTripSchema.parse(input);
  return tripDocSchema.parse({
    version: 1,
    title: `Trip to ${destination.label}`,
    destination,
    ...(startDate !== undefined && { startDate }), // no key at all without a date
    days: Array.from({ length: dayCount }, () => ({ id: createId(), stops: [] })),
    commutes: {},
    checklist: createDefaultChecklist(createId),
    notes: "",
  });
}
