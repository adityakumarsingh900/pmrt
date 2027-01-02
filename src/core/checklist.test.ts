import { describe, expect, test } from "vitest";
import { ZodError } from "zod";
import {
  addChecklistItem,
  CHECKLIST_CATEGORIES,
  checklistProgress,
  createDefaultChecklist,
  groupChecklist,
  removeChecklistItem,
  resetChecklist,
  setItemDone,
} from "./checklist";
import { tripDocSchema, type ChecklistItem, type TripDoc } from "./trip";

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

const passport: ChecklistItem = { id: "passport", category: "Documents", label: "Passport", done: false };
const snorkel: ChecklistItem = { id: "snorkel", category: "Beach", label: "Snorkel", done: true };
const visa: ChecklistItem = { id: "visa", category: "Documents", label: "Visa", done: true };

/** Frozen, so a rule that changes its input throws. */
const trip: TripDoc = Object.freeze({
  version: 1,
  title: "Trip to Goa",
  destination: { placeId: "place-goa", label: "Goa" },
  days: [{ id: "day-1", stops: [] }],
  commutes: {},
  checklist: Object.freeze([passport, snorkel, visa].map((item) => Object.freeze(item))) as ChecklistItem[],
  notes: "",
});

const defaultCategories = ["Documents", "Electronics", "Finance", "Clothing", "Health", "Essentials"];

test("CHECKLIST_CATEGORIES lists the default categories in order", () => {
  expect(CHECKLIST_CATEGORIES).toEqual(defaultCategories);
});

describe("groupChecklist", () => {
  test("lists every default category, also when empty", () => {
    expect(groupChecklist([])).toEqual(defaultCategories.map((category) => ({ category, items: [] })));
  });

  test("keeps the item order and puts other categories last, in order of appearance", () => {
    const tent: ChecklistItem = { id: "tent", category: "Camping", label: "Tent", done: false };
    const groups = groupChecklist([snorkel, passport, tent, visa]);

    expect(groups.map((group) => group.category)).toEqual([...defaultCategories, "Beach", "Camping"]);
    expect(groups[0].items).toEqual([passport, visa]);
    expect(groups[6].items).toEqual([snorkel]);
    expect(groups[7].items).toEqual([tent]);
  });
});

describe("checklistProgress", () => {
  test.each([
    [0, 0, 0],
    [0, 12, 0],
    [1, 3, 33],
    [29, 50, 58], // 29 / 50 * 100 is just below 58 in floating point
    [199, 200, 99],
    [200, 200, 100],
  ])("%i of %i done is %i%%", (done, total, percent) => {
    const items = Array.from({ length: total }, (_, index) => ({ ...passport, id: `${index}`, done: index < done }));
    expect(checklistProgress(items)).toEqual({ done, total, percent });
  });
});

describe("setItemDone", () => {
  test("changes only that item", () => {
    expect(setItemDone(trip, "passport", true)).toEqual({
      ...trip,
      checklist: [{ ...passport, done: true }, snorkel, visa],
    });
    expect(setItemDone(trip, "visa", false).checklist[2].done).toBe(false);
  });

  test("returns the same trip when nothing changes", () => {
    expect(setItemDone(trip, "visa", true)).toBe(trip);
  });

  test("throws on an unknown item", () => {
    expect(() => setItemDone(trip, "missing", true)).toThrow("Unknown checklist item: missing");
  });
});

describe("addChecklistItem", () => {
  test("adds a trimmed item last, not done", () => {
    const added = addChecklistItem(trip, { category: "Health", label: "  Sunscreen " }, counter());

    expect(added).toEqual({
      ...trip,
      checklist: [...trip.checklist, { id: "item-1", category: "Health", label: "Sunscreen", done: false }],
    });
    expect(tripDocSchema.safeParse(added).success).toBe(true);
  });

  test("allows a label that is already listed, and a category only the document has", () => {
    expect(addChecklistItem(trip, { category: "Documents", label: "Visa" }, counter()).checklist).toHaveLength(4);
    expect(addChecklistItem(trip, { category: "Beach", label: "Towel" }, counter()).checklist).toHaveLength(4);
  });

  test.each(["", "  "])("throws on the blank label %j", (label) => {
    expect(() => addChecklistItem(trip, { category: "Health", label }, counter())).toThrow(ZodError);
  });

  test("throws on an unknown category", () => {
    expect(() => addChecklistItem(trip, { category: "Camping", label: "Tent" }, counter())).toThrow(
      "Unknown checklist category: Camping",
    );
  });
});

describe("removeChecklistItem", () => {
  test("removes only that item", () => {
    expect(removeChecklistItem(trip, "snorkel")).toEqual({ ...trip, checklist: [passport, visa] });
  });

  test("keeps an emptied default category listed", () => {
    const emptied = removeChecklistItem(removeChecklistItem(trip, "passport"), "visa");
    expect(groupChecklist(emptied.checklist)[0]).toEqual({ category: "Documents", items: [] });
  });

  test("throws on an unknown item", () => {
    expect(() => removeChecklistItem(trip, "missing")).toThrow("Unknown checklist item: missing");
  });
});

test("resetChecklist brings back the default list with new ids", () => {
  expect(resetChecklist(trip, counter())).toEqual({ ...trip, checklist: createDefaultChecklist(counter()) });
});
