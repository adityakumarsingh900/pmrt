import { z } from "zod";

export const MAX_DAYS = 30;

// ":" separates the two stop ids in a commute key.
const idSchema = z.string().regex(/^[^:]+$/);
const labelSchema = z.string().trim().min(1);
export const dayCountSchema = z.number().int().min(1).max(MAX_DAYS);
export const startDateSchema = z.iso.date(); // past dates are allowed, so a saved trip still opens later

const destinationSchema = z.strictObject({
  placeId: z.string().min(1),
  label: labelSchema,
});

export const stopSchema = z.strictObject({
  id: idSchema,
  placeId: z.string().min(1).optional(), // absent for custom text-only cards
  label: labelSchema,
  note: z.string().optional(),
  isLodging: z.boolean().optional(),
  stayConfirmed: z.boolean().optional(), // user chose "I'm staying here"
});

export const commuteSchema = z.strictObject({
  mode: z.enum(["DRIVE", "TRANSIT", "WALK", "BICYCLE"]),
  customLabel: z.string().optional(),
  customMinutes: z.number().int().nonnegative().optional(),
});

const daySchema = z.strictObject({ id: idSchema, stops: z.array(stopSchema) });

export const checklistItemSchema = z.strictObject({
  id: idSchema,
  category: labelSchema,
  label: labelSchema,
  done: z.boolean(),
});

function hasUniqueIds(items: { id: string }[]) {
  return new Set(items.map((item) => item.id)).size === items.length;
}

export const tripDocSchema = z.strictObject({
  version: z.literal(1),
  title: z.string(), // may be empty, so clearing it while renaming does not block autosave
  destination: destinationSchema,
  startDate: startDateSchema.optional(), // absent when the user left it empty
  days: z
    .array(daySchema)
    .min(1)
    .max(MAX_DAYS)
    .refine(hasUniqueIds, "Day ids must be unique")
    .refine((days) => hasUniqueIds(days.flatMap((day) => day.stops)), "Stop ids must be unique across the trip"),
  commutes: z.record(z.string().regex(/^[^:]+:[^:]+$/), commuteSchema),
  checklist: z.array(checklistItemSchema).refine(hasUniqueIds, "Checklist ids must be unique"),
  notes: z.string(),
});

export const newTripSchema = z.strictObject({
  destination: destinationSchema,
  startDate: startDateSchema.optional(),
  dayCount: dayCountSchema,
});

export type TripDoc = z.infer<typeof tripDocSchema>;
export type NewTrip = z.infer<typeof newTripSchema>;
export type Stop = z.infer<typeof stopSchema>;
export type Commute = z.infer<typeof commuteSchema>;
export type Day = z.infer<typeof daySchema>;
export type ChecklistItem = z.infer<typeof checklistItemSchema>;
