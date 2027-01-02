"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useLoadTrip, useTripStore } from "@/store/use-trip-store";
import { TripHeader } from "./trip-header";

/** Shared by the planner and the dashboard. Without a trip, it goes to Home. */
export function TripShell({ children }: { children: ReactNode }) {
  useLoadTrip();
  const trip = useTripStore((state) => state.trip);
  const loadStatus = useTripStore((state) => state.loadStatus);
  const router = useRouter();
  const missing = loadStatus !== "pending" && !trip;

  useEffect(() => {
    // Not `push`, so Back does not return here. Home explains a trip that could not be read.
    if (missing) router.replace("/");
  }, [missing, router]);

  if (!trip) return null;

  return (
    // 1 px stays free on paper, because a page is a fraction of a pixel narrower than its layout and cuts the rest off.
    <div className="mx-auto max-w-[1392px] px-4 pb-6 md:px-6 print:max-w-none print:p-0 print:pr-px">
      <TripHeader trip={trip} />
      <main>{children}</main>
    </div>
  );
}
