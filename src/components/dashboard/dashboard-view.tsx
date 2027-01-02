"use client";

import { tripStats } from "@/core/trip-stats";
import { useTripStore } from "@/store/use-trip-store";
import { EmptyDashboard } from "./empty-dashboard";
import { StatStrip } from "./stat-strip";

export function DashboardView() {
  const trip = useTripStore((state) => state.trip);
  const routes = useTripStore((state) => state.routes);

  if (!trip) return null;
  if (trip.days.every((day) => day.stops.length === 0)) return <EmptyDashboard />;

  return (
    <div className="flex flex-col gap-7 md:gap-8">
      <StatStrip stats={tripStats(trip, routes)} />
    </div>
  );
}
