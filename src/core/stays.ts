import type { Stop, TripDoc } from "./trip";

export type DayStay =
  | { kind: "tripEnds" }
  | { kind: "none" }
  | {
      kind: "stay";
      stop: Stop;
      inherited: boolean; // an empty day that keeps an earlier stay
      resolved: boolean; // lodging, or the user chose "I'm staying here"
    };

/** One entry per day, in day order. The final day has no night, even when it has stops. */
export function tripStays(trip: Pick<TripDoc, "days">): DayStay[] {
  let latest: Stop | undefined;
  return trip.days.map((day, index): DayStay => {
    latest = day.stops.at(-1) ?? latest;
    if (index === trip.days.length - 1) return { kind: "tripEnds" };
    if (!latest) return { kind: "none" };
    return {
      kind: "stay",
      stop: latest,
      inherited: day.stops.length === 0,
      resolved: Boolean(latest.isLodging || latest.stayConfirmed),
    };
  });
}
