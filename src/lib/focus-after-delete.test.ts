import { expect, test } from "vitest";
import { focusAfterDelete } from "./focus-after-delete";

const stops = (...ids: string[]) => ids.map((id) => ({ id, label: id }));

test.each([
  { which: "first", ids: ["a", "b", "c"], deleted: "a", focused: "b" },
  { which: "middle", ids: ["a", "b", "c"], deleted: "b", focused: "c" },
  { which: "last", ids: ["a", "b", "c"], deleted: "c", focused: "b" },
  { which: "only", ids: ["a"], deleted: "a", focused: undefined },
])("deleting the $which card focuses $focused", ({ ids, deleted, focused }) => {
  expect(focusAfterDelete(stops(...ids), deleted)).toBe(focused);
});
