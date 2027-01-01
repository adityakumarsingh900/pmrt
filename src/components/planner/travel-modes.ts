import type { ComponentType } from "react";
import { BikeIcon, CarIcon, TransitIcon, WalkIcon } from "@/components/ui/icons";
import type { Leg, LegTime } from "@/core/legs";
import type { Commute } from "@/core/trip";

type TravelMode = { mode: Commute["mode"]; label: string; Icon: ComponentType };

/** In the order they are offered. */
export const TRAVEL_MODES: TravelMode[] = [
  { mode: "DRIVE", label: "Drive", Icon: CarIcon },
  { mode: "TRANSIT", label: "Transit", Icon: TransitIcon },
  { mode: "WALK", label: "Walk", Icon: WalkIcon },
  { mode: "BICYCLE", label: "Bike", Icon: BikeIcon },
];

/** Absent when the time does not come from a route. A duration that the user typed has no mode. */
export function routeMode(leg: Leg, time: LegTime): TravelMode | undefined {
  const usesRoute =
    time.kind === "loading" || (time.kind === "known" && time.meters !== undefined);
  return usesRoute ? TRAVEL_MODES.find(({ mode }) => mode === leg.mode) : undefined;
}
