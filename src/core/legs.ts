import { commuteKey } from "./commutes";
import type { Commute, Stop, TripDoc } from "./trip";

export type Leg = {
  key: string; // from `commuteKey`, the key in `trip.commutes`
  from: Stop;
  to: Stop;
  isDayCommute: boolean; // starts on an earlier day
  mode: Commute["mode"];
  customLabel?: string;
};

/** One list per day, in day order. A day's list includes its day commute. The trip's first stop has no leg before it. */
export function tripLegs(trip: Pick<TripDoc, "days" | "commutes">): Leg[][] {
  let previous: Stop | undefined;
  return trip.days.map((day) =>
    day.stops.flatMap((to, index): Leg[] => {
      const from = previous;
      previous = to;
      if (!from) return [];

      const key = commuteKey(from.id, to.id);
      const commute: Commute | undefined = trip.commutes[key];
      const customLabel = commute?.customLabel?.trim();
      return [
        { key, from, to, isDayCommute: index === 0, mode: commute?.mode ?? "DRIVE", ...(customLabel && { customLabel }) },
      ];
    }),
  );
}
