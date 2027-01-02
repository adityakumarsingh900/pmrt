import { dayTravel, tripLegs, type DayTravel, type RouteResults } from "./legs";
import { countStays, stayBlocks } from "./stay-blocks";
import { tripStays } from "./stays";
import type { TripDoc } from "./trip";

export type TripStats = {
  days: number;
  nights: number;
  stays: number; // distinct places
  stops: number; // every card, including hotels
  travel: DayTravel; // the whole trip's
};

export function tripStats(trip: Pick<TripDoc, "days" | "commutes">, routes: RouteResults): TripStats {
  return {
    days: trip.days.length,
    nights: trip.days.length - 1,
    stays: countStays(stayBlocks(tripStays(trip))),
    stops: trip.days.reduce((total, day) => total + day.stops.length, 0),
    travel: dayTravel(tripLegs(trip, routes).flat()),
  };
}
