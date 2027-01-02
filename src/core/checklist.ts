import { checklistItemSchema, type ChecklistItem, type TripDoc } from "./trip";

const DEFAULT_CHECKLIST = [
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
] as const;

/** The default categories, in the order they are shown. */
export const CHECKLIST_CATEGORIES: readonly string[] = [...new Set(DEFAULT_CHECKLIST.map(([category]) => category))];

export type ChecklistGroup = { category: string; items: ChecklistItem[] };

export function createDefaultChecklist(createId: () => string): ChecklistItem[] {
  return DEFAULT_CHECKLIST.map(([category, label]) => ({ id: createId(), category, label, done: false }));
}

/** Every default category, also when empty, then any other category in order of appearance. */
export function groupChecklist(items: ChecklistItem[]): ChecklistGroup[] {
  const groups = new Map<string, ChecklistItem[]>(CHECKLIST_CATEGORIES.map((category) => [category, []]));
  for (const item of items) {
    const group = groups.get(item.category);
    if (group) group.push(item);
    else groups.set(item.category, [item]);
  }
  return [...groups].map(([category, groupItems]) => ({ category, items: groupItems }));
}

/** `percent` rounds down, so 100 means everything is ticked. It is 0 for an empty list. */
export function checklistProgress(items: ChecklistItem[]): { done: number; total: number; percent: number } {
  const done = items.filter((item) => item.done).length;
  const total = items.length;
  return { done, total, percent: total === 0 ? 0 : Math.floor((done * 100) / total) };
}

/** Returns the same trip when nothing changes. Throws when the item is unknown. */
export function setItemDone(trip: TripDoc, itemId: string, done: boolean): TripDoc {
  if (findItem(trip, itemId).done === done) return trip;
  return { ...trip, checklist: trip.checklist.map((item) => (item.id === itemId ? { ...item, done } : item)) };
}

/** Adds the item last. Throws on a blank label, or a category that `groupChecklist` does not return. */
export function addChecklistItem(
  trip: TripDoc,
  { category, label }: Pick<ChecklistItem, "category" | "label">,
  createId: () => string,
): TripDoc {
  if (!groupChecklist(trip.checklist).some((group) => group.category === category)) {
    throw new Error(`Unknown checklist category: ${category}`);
  }
  const item = checklistItemSchema.parse({ id: createId(), category, label, done: false });
  return { ...trip, checklist: [...trip.checklist, item] };
}

/** Throws when the item is unknown. */
export function removeChecklistItem(trip: TripDoc, itemId: string): TripDoc {
  findItem(trip, itemId);
  return { ...trip, checklist: trip.checklist.filter((item) => item.id !== itemId) };
}

/** Back to the default list with new ids. Added items and ticks are gone. */
export function resetChecklist(trip: TripDoc, createId: () => string): TripDoc {
  return { ...trip, checklist: createDefaultChecklist(createId) };
}

function findItem(trip: TripDoc, itemId: string): ChecklistItem {
  const item = trip.checklist.find(({ id }) => id === itemId);
  if (!item) throw new Error(`Unknown checklist item: ${itemId}`);
  return item;
}
