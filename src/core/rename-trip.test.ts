import { expect, test } from "vitest";
import { renameTrip } from "./rename-trip";
import { tripDocSchema, type TripDoc } from "./trip";

const trip: TripDoc = {
  version: 1,
  title: "Trip to Goa",
  destination: { placeId: "place-goa", label: "Goa" },
  startDate: "2027-01-05",
  days: [{ id: "day-1", stops: [] }],
  commutes: {},
  checklist: [],
  notes: "",
};

test("renames the trip and leaves the input unchanged", () => {
  expect(renameTrip(trip, "Beach week")).toEqual({ ...trip, title: "Beach week" });
  expect(trip.title).toBe("Trip to Goa");
});

test("allows an empty title", () => {
  const renamed = renameTrip(trip, "");

  expect(renamed.title).toBe("");
  expect(tripDocSchema.safeParse(renamed).success).toBe(true);
});

test("returns the same trip for the same title", () => {
  expect(renameTrip(trip, "Trip to Goa")).toBe(trip);
});
