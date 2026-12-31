import { expect, test } from "vitest";
import { tripTitle } from "./trip-title";

const destination = { placeId: "place-goa", label: "Goa" };

test("returns the trimmed title", () => {
  expect(tripTitle({ title: "  Beach week ", destination })).toBe("Beach week");
});

test.each(["", "   "])("falls back to the destination for the blank title %j", (title) => {
  expect(tripTitle({ title, destination })).toBe("Trip to Goa");
});
