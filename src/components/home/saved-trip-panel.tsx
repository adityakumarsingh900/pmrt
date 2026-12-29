import { ButtonLink } from "@/components/ui/button-link";
import { Panel } from "@/components/ui/panel";
import type { TripDoc } from "@/core/trip";
import { formatTripSummary } from "@/lib/format-date";
import { fakePlaceProvider } from "@/providers/fake";
import { PlaceThumbnail } from "./place-thumbnail";

type SavedTripPanelProps = {
  trip: TripDoc;
  /** Passed in, because a trip's own title may be empty. */
  title: string;
};

export function SavedTripPanel({ trip, title }: SavedTripPanelProps) {
  const { placeId } = trip.destination;
  return (
    <Panel
      as="section"
      aria-label="Saved trip"
      className="mb-3.5 p-4 md:flex md:w-fit md:min-w-[560px] md:max-w-full md:items-center md:gap-4"
    >
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <PlaceThumbnail key={placeId} placeId={placeId} provider={fakePlaceProvider} />
        <div className="min-w-0 flex-1 wrap-anywhere">
          <p className="text-16 font-semibold">{title}</p>
          <p className="text-14 text-ink-soft">
            {formatTripSummary(trip.startDate ?? null, trip.days.length)}
          </p>
        </div>
      </div>
      <ButtonLink href="/planner" className="mt-3 w-full md:mt-0 md:w-auto md:shrink-0">
        Continue planning
      </ButtonLink>
    </Panel>
  );
}
