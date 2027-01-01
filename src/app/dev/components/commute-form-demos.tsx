"use client";

import { useId, useState } from "react";
import { CommuteForm } from "@/components/planner/commute-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Commute } from "@/core/trip";

type Example = {
  name: string;
  initial: Commute;
  canLookUp: boolean;
  startWithCustom: boolean;
};

const EXAMPLES: Example[] = [
  {
    name: "Travel by car",
    initial: { mode: "DRIVE" },
    canLookUp: true,
    startWithCustom: false,
  },
  {
    name: "Travel with a label",
    initial: { mode: "DRIVE", customLabel: "Overnight ferry" },
    canLookUp: true,
    startWithCustom: true,
  },
  {
    name: "Travel to a custom card",
    initial: { mode: "DRIVE" },
    canLookUp: false,
    startWithCustom: true,
  },
];

export function CommuteFormDemos() {
  return (
    <div className="flex flex-wrap items-start gap-4">
      {EXAMPLES.map((example) => (
        <CommuteFormDemo key={example.name} {...example} />
      ))}
    </div>
  );
}

function CommuteFormDemo({ name, ...form }: Example) {
  const id = useId();
  const [submitted, setSubmitted] = useState<Commute>();

  return (
    <div role="group" aria-label={name} className="w-full max-w-sm">
      <Card className="flex flex-col items-start gap-4 p-4">
        <div className="w-full">
          <CommuteForm {...form} id={id} onSubmit={setSubmitted} />
        </div>
        {/* Outside the form, like a pop-up's footer. */}
        <Button type="submit" form={id}>
          Submit travel
        </Button>
        <p className="wrap-anywhere">
          Submitted: {submitted ? JSON.stringify(submitted) : "nothing"}
        </p>
      </Card>
    </div>
  );
}
