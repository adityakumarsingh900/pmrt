import { routeMode } from "@/components/trip/travel-modes";
import type { Leg, LegTime } from "@/core/legs";
import { formatDistance, formatMinutes } from "@/lib/format-travel";

type RouteDetailsProps = { leg: Leg; time: LegTime };

/** Shows names and labels in full, because the connector cuts them off. */
export function RouteDetails({ leg, time }: RouteDetailsProps) {
  const mode = routeMode(leg, time);
  const travel = [
    mode ? mode.label : leg.customLabel,
    time.kind === "loading" && "Calculating",
    time.kind === "known" && formatMinutes(time.minutes),
    time.kind === "known" && time.meters !== undefined && formatDistance(time.meters),
  ].filter(Boolean);
  return (
    <div className="flex flex-col gap-2 text-14 wrap-anywhere">
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5">
        <dt className="text-ink-soft">From</dt>
        <dd className="font-semibold">{leg.from.label}</dd>
        <dt className="text-ink-soft">To</dt>
        <dd className="font-semibold">{leg.to.label}</dd>
      </dl>
      {travel.length > 0 && (
        <p className="flex items-center gap-1.5">
          {mode && <mode.Icon />}
          <span className="min-w-0">{travel.join(" • ")}</span>
        </p>
      )}
    </div>
  );
}
