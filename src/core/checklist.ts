import type { ChecklistItem } from "./trip";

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

export function createDefaultChecklist(createId: () => string): ChecklistItem[] {
  return DEFAULT_CHECKLIST.map(([category, label]) => ({ id: createId(), category, label, done: false }));
}
