import { addStop } from "./edit-stops";
import type { Stop, TripDoc } from "./trip";

export type DayStay =
  | { kind: "tripEnds" }
  | { kind: "none" }
  | {
      kind: "stay";
      stop: Stop;
      inherited: boolean; // an empty day that keeps an earlier stay
      resolved: boolean; // lodging, or the user chose "I'm staying here"
      previousHotel?: Stop; // set only when "Back to [previous hotel]" should be offered
    };

/** The nearest earlier lodging in trip order. A custom card is not offered, because a copy would count as another stay. */
function findPreviousHotel(trip: Pick<TripDoc, "days">, stopId: string): Stop | undefined {
  const stops = trip.days.flatMap((day) => day.stops);
  const index = stops.findIndex((stop) => stop.id === stopId);
  const hotel = stops.slice(0, index).findLast((stop) => stop.isLodging);
  return hotel?.placeId ? hotel : undefined;
}

/**
 * One entry per day, in day order. The final day has no night, even when it has stops.
 * Show the hint when a stay is neither `resolved` nor `inherited`.
 */
export function tripStays(trip: Pick<TripDoc, "days">): DayStay[] {
  let latest: Stop | undefined;
  return trip.days.map((day, index): DayStay => {
    latest = day.stops.at(-1) ?? latest;
    if (index === trip.days.length - 1) return { kind: "tripEnds" };
    if (!latest) return { kind: "none" };

    const inherited = day.stops.length === 0;
    const resolved = Boolean(latest.isLodging || latest.stayConfirmed);
    const previousHotel = inherited || resolved ? undefined : findPreviousHotel(trip, latest.id);
    return { kind: "stay", stop: latest, inherited, resolved, ...(previousHotel && { previousHotel }) };
  });
}

/** "Back to [previous hotel]": adds that hotel as the day's last stop. Throws when the day has no hotel to offer. */
export function addPreviousHotel(trip: TripDoc, dayId: string, createId: () => string): TripDoc {
  const dayIndex = trip.days.findIndex((day) => day.id === dayId);
  if (dayIndex === -1) throw new Error(`Unknown day: ${dayId}`);
  const stay = tripStays(trip)[dayIndex];
  if (stay.kind !== "stay" || !stay.previousHotel) throw new Error(`No previous hotel to offer: ${dayId}`);

  const { placeId, label } = stay.previousHotel;
  const position = { dayId, index: trip.days[dayIndex].stops.length };
  return addStop(trip, position, { placeId, label, isLodging: true }, createId);
}
