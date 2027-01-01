import type { Stop } from "@/core/trip";

/**
 * The card that gets focus once `stopId` is deleted: the next one, or else the previous one.
 * `undefined` when the day has no other card. `stops` is the day before the deletion.
 */
export function focusAfterDelete(stops: Stop[], stopId: string): string | undefined {
  const index = stops.findIndex((stop) => stop.id === stopId);
  return (stops[index + 1] ?? stops[index - 1])?.id;
}
