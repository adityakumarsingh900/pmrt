"use client";

import { PlaceCard } from "@/components/planner/place-card";
import type { Stop } from "@/core/trip";

const EXAMPLES: { label: string; stop: Stop }[] = [
  {
    label: "Place with a photo",
    stop: { id: "photo", placeId: "fake-goa", label: "Goa with friends" },
  },
  {
    label: "Place with a note",
    stop: {
      id: "note",
      placeId: "fake-fort-aguada",
      label: "Fort Aguada",
      note: "Bring water\nand a hat",
    },
  },
  {
    label: "Custom place, no photo",
    stop: { id: "custom", label: "Garden table", note: "Dinner at Maria's" },
  },
  {
    label: "Place with long text",
    stop: {
      id: "long",
      placeId: "fake-hampi",
      label:
        "Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch Railway Station and Visitor Centre",
      note: "Ask at the desk for the printed map of the old town and the temples",
    },
  },
  {
    label: "Place that cannot be found",
    stop: { id: "unknown", placeId: "fake-unknown", label: "Lost Lagoon" },
  },
];

export function PlaceCardDemos() {
  return (
    <div className="flex flex-wrap gap-4">
      {EXAMPLES.map(({ label, stop }) => (
        <div key={stop.id} role="group" aria-label={label}>
          <PlaceCard stop={stop} onEdit={() => {}} onDelete={() => {}} />
        </div>
      ))}
    </div>
  );
}
