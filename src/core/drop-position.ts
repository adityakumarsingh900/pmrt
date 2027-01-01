import type { StopPosition } from "./edit-stops";
import type { TripDoc } from "./trip";

/**
 * Turns the gap a card is dropped on into the final position `moveStop` expects.
 * `gap.index` counts the gaps of the day as shown, with the dragged card still in it: 0 is before the first card.
 * `undefined` when nothing would move, or when the stop or the gap does not exist, as the trip can change during a drag.
 */
export function dropPosition(
  trip: Pick<TripDoc, "days">,
  stopId: string,
  { dayId, index }: StopPosition,
): StopPosition | undefined {
  const target = trip.days.find((day) => day.id === dayId);
  if (!target || !Number.isInteger(index) || index < 0 || index > target.stops.length) return undefined;

  const from = target.stops.findIndex((stop) => stop.id === stopId);
  if (from === -1) {
    const exists = trip.days.some((day) => day.stops.some((stop) => stop.id === stopId));
    return exists ? { dayId, index } : undefined;
  }
  if (index === from || index === from + 1) return undefined;
  return { dayId, index: index > from ? index - 1 : index };
}
