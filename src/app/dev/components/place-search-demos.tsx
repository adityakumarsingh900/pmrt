"use client";

import { useState } from "react";
import { PlaceSearch } from "@/components/place-search/place-search";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Panel } from "@/components/ui/panel";
import { fakePlaceProvider } from "@/providers/fake";
import type { PlaceSuggestion } from "@/providers/types";

export function PlaceSearchDemos() {
  return (
    <div className="flex flex-col items-start gap-4">
      <PanelDemo />
      <DialogDemo />
    </div>
  );
}

/** In a form, to show which Enter presses submit it. */
function PanelDemo() {
  const [picked, setPicked] = useState<PlaceSuggestion>();
  const [submits, setSubmits] = useState(0);

  return (
    <Panel className="w-full max-w-md p-4">
      <form
        aria-label="Place search on a panel"
        onSubmit={(event) => {
          event.preventDefault();
          setSubmits((value) => value + 1);
        }}
      >
        <PlaceSearch
          variant="bar"
          label="Where are you going?"
          placeholder="Search for a city or region"
          provider={fakePlaceProvider}
          onSelect={setPicked}
        />
        <Picked place={picked} />
        <p>Submits: {submits}</p>
      </form>
    </Panel>
  );
}

function DialogDemo() {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<PlaceSuggestion>();

  return (
    <div role="group" aria-label="Place search in a pop-up">
      <Button onClick={() => setOpen(true)}>Open place search</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Find a place">
        {/* Room for the results, which do not make the pop-up taller. */}
        <div className="min-h-96">
          <PlaceSearch
            label="Place"
            placeholder="Search for a place"
            provider={fakePlaceProvider}
            onSelect={setPicked}
          />
          <Picked place={picked} />
        </div>
      </Dialog>
    </div>
  );
}

function Picked({ place }: { place?: PlaceSuggestion }) {
  return <p className="mt-2">Picked: {place ? `${place.label}, ${place.address}` : "nothing"}</p>;
}
