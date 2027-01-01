import type { ComponentType } from "react";
import { BikeIcon, CarIcon, TransitIcon, WalkIcon } from "@/components/ui/icons";
import type { Commute } from "@/core/trip";

type TravelMode = { mode: Commute["mode"]; label: string; Icon: ComponentType };

/** In the order they are offered. */
export const TRAVEL_MODES: TravelMode[] = [
  { mode: "DRIVE", label: "Drive", Icon: CarIcon },
  { mode: "TRANSIT", label: "Transit", Icon: TransitIcon },
  { mode: "WALK", label: "Walk", Icon: WalkIcon },
  { mode: "BICYCLE", label: "Bike", Icon: BikeIcon },
];
