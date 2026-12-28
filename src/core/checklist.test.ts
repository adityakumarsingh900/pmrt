import { describe, expect, test } from "vitest";
import { createDefaultChecklist } from "./checklist";

function counter() {
  let count = 0;
  return () => `item-${++count}`;
}

describe("createDefaultChecklist", () => {
  test("lists the default items in order", () => {
    const items = createDefaultChecklist(counter());

    expect(items.map((item) => [item.category, item.label])).toEqual([
      ["Documents", "ID or passport"],
      ["Documents", "Tickets and bookings"],
      ["Electronics", "Phone charger"],
      ["Electronics", "Power bank"],
      ["Finance", "Cash"],
      ["Finance", "Cards"],
      ["Clothing", "Weather-ready clothes"],
      ["Clothing", "Comfortable shoes"],
      ["Health", "Personal medicines"],
      ["Health", "First-aid kit"],
      ["Essentials", "Water bottle"],
      ["Essentials", "Toiletries"],
    ]);
  });

  test("gives every item a unique id and leaves it unchecked", () => {
    const items = createDefaultChecklist(counter());

    expect(new Set(items.map((item) => item.id)).size).toBe(12);
    expect(items.every((item) => item.done === false)).toBe(true);
  });

  test("returns separate objects on each call", () => {
    const first = createDefaultChecklist(counter());
    first[0].done = true;
    first[0].label = "Changed";
    first.pop();

    const second = createDefaultChecklist(counter());
    expect(second).toHaveLength(12);
    expect(second[0]).toEqual({ id: "item-1", category: "Documents", label: "ID or passport", done: false });
  });
});
