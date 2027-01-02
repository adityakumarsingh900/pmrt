"use client";

import { useTripStore } from "@/store/use-trip-store";
import { ChecklistSection } from "./checklist-section";
import { EmptyDashboard } from "./empty-dashboard";
import { JourneySection } from "./journey-section";
import { NeedsALook } from "./needs-a-look";
import { NotesSection } from "./notes-section";
import { PrintPhotoCredits } from "./print-photo-credits";
import { StatStrip } from "./stat-strip";
import { StaysSection } from "./stays-section";

/** Each section reads its own data, so an arriving route does not redraw the whole dashboard. */
export function DashboardView() {
  const hasTrip = useTripStore((state) => state.trip !== null);
  const hasStops = useTripStore((state) => state.trip?.days.some((day) => day.stops.length > 0));

  if (!hasTrip) return null;
  if (!hasStops) return <EmptyDashboard />;

  return (
    <div className="flex flex-col gap-7 md:gap-8 print:gap-5">
      <div className="flex flex-col gap-3.5">
        <StatStrip />
        <NeedsALook />
      </div>
      <StaysSection />
      <JourneySection />
      {/* On paper these are two more rows of the page, so an empty one leaves no gap. */}
      <div className="grid grid-cols-1 gap-7 md:gap-8 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)] lg:gap-6 print:contents">
        <ChecklistSection />
        <NotesSection />
      </div>
      <PrintPhotoCredits />
    </div>
  );
}
