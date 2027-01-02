import { expect, test } from "vitest";
import { setNotes } from "./notes";
import type { TripDoc } from "./trip";

const trip: TripDoc = {
  version: 1,
  title: "Trip to Goa",
  destination: { placeId: "place-goa", label: "Goa" },
  days: [{ id: "day-1", stops: [] }],
  commutes: {},
  checklist: [],
  notes: "Book the ferry",
};

test.each(["  Two spaces first\n\nand a blank line \n", " ", ""])("keeps %j exactly as typed", (notes) => {
  expect(setNotes(trip, notes)).toEqual({ ...trip, notes });
  expect(trip.notes).toBe("Book the ferry");
});

test("returns the same trip for the same text", () => {
  expect(setNotes(trip, "Book the ferry")).toBe(trip);
});
