"use client";

import { useId, useState } from "react";
import { PlaceForm, type PlaceFormValues } from "@/components/planner/place-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type Example = {
  name: string;
  placeId?: string;
  address?: string;
  initial: PlaceFormValues;
};

const EXAMPLES: Example[] = [
  { name: "Form for a known place", placeId: "fake-goa", initial: { label: "Goa" } },
  {
    name: "Form for a failing place",
    placeId: "fake-broken-bridge",
    address: "Failing routes, Goa, India",
    initial: { label: "Broken Bridge" },
  },
  {
    name: "Form for a custom place",
    initial: { label: "Garden table", note: "Table by the wall\nBring wine" },
  },
];

export function PlaceFormDemos() {
  return (
    <div className="flex flex-wrap items-start gap-4">
      {EXAMPLES.map((example) => (
        <PlaceFormDemo key={example.name} {...example} />
      ))}
    </div>
  );
}

function PlaceFormDemo({ name, ...place }: Example) {
  const id = useId();
  const [submitted, setSubmitted] = useState<PlaceFormValues>();

  return (
    <div role="group" aria-label={name} className="w-full max-w-sm">
      <Card className="flex flex-col items-start gap-4 p-4">
        <div className="w-full">
          <PlaceForm {...place} id={id} onSubmit={setSubmitted} />
        </div>
        {/* Outside the form, like a pop-up's footer. */}
        <Button type="submit" form={id}>
          Submit place
        </Button>
        <p className="wrap-anywhere">
          Submitted: {submitted ? JSON.stringify(submitted) : "nothing"}
        </p>
      </Card>
    </div>
  );
}
