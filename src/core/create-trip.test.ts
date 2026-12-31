import { describe, expect, test } from "vitest";
import { ZodError } from "zod";
import { createDefaultChecklist } from "./checklist";
import { createTrip } from "./create-trip";
import { tripDocSchema, type NewTrip } from "./trip";

const input: NewTrip = {
  destination: { placeId: "place-goa", label: "Goa" },
  startDate: "2027-01-05",
  dayCount: 4,
};

function counter() {
  let count = 0;
  return () => `id-${++count}`;
}

describe("createTrip", () => {
  test.each([1, 4, 30])("creates %i empty days with unique ids", (dayCount) => {
    const { days } = createTrip({ ...input, dayCount }, counter());

    expect(days).toHaveLength(dayCount);
    expect(days.every((day) => day.stops.length === 0)).toBe(true);
    expect(new Set(days.map((day) => day.id)).size).toBe(dayCount);
  });

  test("fills in the destination, start date and defaults", () => {
    const trip = createTrip(input, counter());
    const withoutId = ({ category, label, done }: (typeof trip.checklist)[number]) => ({ category, label, done });

    expect(trip).toMatchObject({
      version: 1,
      title: "Trip to Goa",
      destination: input.destination,
      startDate: input.startDate,
      notes: "",
    });
    expect(trip.commutes).toEqual({});
    expect(trip.checklist).toHaveLength(12);
    expect(trip.checklist.map(withoutId)).toEqual(createDefaultChecklist(counter()).map(withoutId));
  });

  test.each<[string, NewTrip]>([
    ["missing", { destination: input.destination, dayCount: 4 }],
    ["undefined", { ...input, startDate: undefined }],
  ])("leaves out the start date key when it is %s", (_name, undated) => {
    const trip = createTrip(undated, counter());

    expect(trip).not.toHaveProperty("startDate");
    expect(tripDocSchema.safeParse(trip).success).toBe(true);
    expect(trip.days).toHaveLength(4);
  });

  test("stores no derived values", () => {
    const trip = createTrip(input, counter());

    expect(Object.keys(trip).sort()).toEqual(
      ["version", "title", "destination", "startDate", "days", "commutes", "checklist", "notes"].sort(),
    );
    for (const day of trip.days) {
      expect(Object.keys(day).sort()).toEqual(["id", "stops"]);
    }
  });

  test("stays valid after a JSON round trip", () => {
    const trip = createTrip(input, counter());

    expect(tripDocSchema.parse(JSON.parse(JSON.stringify(trip)))).toEqual(trip);
  });

  test.each<[string, Partial<NewTrip>]>([
    ["0 days", { dayCount: 0 }],
    ["31 days", { dayCount: 31 }],
    ["1.5 days", { dayCount: 1.5 }],
    ["an impossible start date", { startDate: "2027-02-29" }],
  ])("throws on %s", (_name, change) => {
    expect(() => createTrip({ ...input, ...change }, counter())).toThrow(ZodError);
  });

  test("throws when createId repeats an id", () => {
    expect(() => createTrip(input, () => "same")).toThrow(ZodError);
  });
});
