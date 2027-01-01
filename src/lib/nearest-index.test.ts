import { expect, test } from "vitest";
import { nearestIndex } from "./nearest-index";

test.each([
  { where: "before the first centre", x: -50, centres: [0, 100, 200], nearest: 0 },
  { where: "after the last centre", x: 500, centres: [0, 100, 200], nearest: 2 },
  { where: "between two, closer to the left", x: 149, centres: [0, 100, 200], nearest: 1 },
  { where: "between two, closer to the right", x: 151, centres: [0, 100, 200], nearest: 2 },
  { where: "halfway between two", x: 150, centres: [0, 100, 200], nearest: 1 },
  { where: "far from the only centre", x: 500, centres: [100], nearest: 0 },
  { where: "without centres", x: 100, centres: [], nearest: -1 },
])("$where gives $nearest", ({ x, centres, nearest }) => {
  expect(nearestIndex(x, centres)).toBe(nearest);
});
