import type { Leg } from "@/core/legs";
import type { DayStay } from "@/core/stays";
import type { Day } from "@/core/trip";

export type PlannerDay = {
  day: Day;
  /** Such as "Saturday 16 January", or "Day 1" when the trip has no start date. */
  name: string;
  /** YYYY-MM-DD, absent when the trip has no start date. */
  date?: string;
  stay: DayStay;
  /** The travel to each place on this day. The trip's first place has none. */
  legs: Leg[];
};

/** What every layout of the planner's days gets. The pop-ups stay outside the layouts. */
export type DayLayoutProps = {
  days: PlannerDay[];
  /** Gets the position for the new place: 0 is before the first card. */
  onAdd: (day: PlannerDay, index: number) => void;
  onEdit: (stopId: string) => void;
  onDelete: (stopId: string) => void;
  onEditTravel: (leg: Leg) => void;
};
