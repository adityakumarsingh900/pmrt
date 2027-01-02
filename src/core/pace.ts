import type { DayTravel } from "./legs";
import { EASY_UP_TO, PACKED_ABOVE } from "./pace-limits";

export type Pace = "packed" | "balanced" | "easy";

/** `null` on a day without stops, which has no badge. Legs without a time are ignored, so the known minutes decide. */
export function dayPace(travel: DayTravel, stopCount: number): Pace | "loading" | null {
  if (stopCount === 0) return null;
  if (travel.loading) return "loading";
  if (travel.minutes > PACKED_ABOVE.minutes || stopCount > PACKED_ABOVE.stops) return "packed";
  if (travel.minutes <= EASY_UP_TO.minutes && stopCount <= EASY_UP_TO.stops) return "easy";
  return "balanced";
}
