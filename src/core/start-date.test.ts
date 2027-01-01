import { expect, test } from "vitest";
import { ZodError } from "zod";
import { setStartDate } from "./start-date";
import { tripDocSchema, type TripDoc } from "./trip";

const undatedTrip: TripDoc = {
  version: 1,
  title: "Trip to Goa",
  destination: { placeId: "place-goa", label: "Goa" },
  days: [
    {
      id: "day-1",
      stops: [
        { id: "beach", placeId: "place-beach", label: "Beach" },
        { id: "hotel", placeId: "place-hotel", label: "Hotel", isLodging: true },
      ],
    },
  ],
  commutes: { "beach:hotel": { mode: "WALK" } },
  checklist: [{ id: "item-1", category: "Finance", label: "Cash", done: true }],
  notes: "Pack light",
};
const datedTrip: TripDoc = { ...undatedTrip, startDate: "2027-01-05" };

test.each([
  ["adds a date", undatedTrip, "2027-01-05"],
  ["changes the date", datedTrip, "2027-02-10"],
  ["accepts a past date", datedTrip, "2020-01-01"],
])("%s and leaves the input unchanged", (_name, trip, startDate) => {
  const before = JSON.parse(JSON.stringify(trip));
  const changed = setStartDate(trip, startDate);

  expect(changed).toEqual({ ...trip, startDate });
  expect(tripDocSchema.safeParse(changed).success).toBe(true);
  expect(trip).toEqual(before);
});

test("clears the date without leaving its key, and leaves the input unchanged", () => {
  const cleared = setStartDate(datedTrip, undefined);

  expect(cleared).toStrictEqual(undatedTrip);
  expect(cleared).not.toHaveProperty("startDate");
  expect(tripDocSchema.safeParse(cleared).success).toBe(true);
  expect(datedTrip.startDate).toBe("2027-01-05");
});

test.each([
  ["the same date", datedTrip, "2027-01-05"],
  ["clearing when there is no date", undatedTrip, undefined],
])("returns the same trip for %s", (_name, trip, startDate) => {
  expect(setStartDate(trip, startDate)).toBe(trip);
});

test.each(["2027-03-01", undefined])("keeps everything else by reference when set to %s", (startDate) => {
  const changed = setStartDate(datedTrip, startDate);

  expect(changed.destination).toBe(datedTrip.destination);
  expect(changed.days).toBe(datedTrip.days);
  expect(changed.commutes).toBe(datedTrip.commutes);
  expect(changed.checklist).toBe(datedTrip.checklist);
  expect(changed.notes).toBe(datedTrip.notes);
});

test.each(["2027-02-30", ""])("throws on the invalid date %j", (startDate) => {
  expect(() => setStartDate(datedTrip, startDate)).toThrow(ZodError);
});
