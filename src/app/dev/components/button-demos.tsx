"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { CloseIcon, PlusIcon, UndoIcon } from "@/components/ui/icons";

export function ButtonDemos() {
  return (
    <div className="flex flex-col gap-4">
      <Group label="Buttons on the backdrop">
        <Button>Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="danger">Danger</Button>
        <Button disabled>Disabled</Button>
        <IconButton variant="surface" label="Undo">
          <UndoIcon />
        </IconButton>
        <IconButton variant="surface" label="Undo, disabled" disabled>
          <UndoIcon />
        </IconButton>
      </Group>

      <Group label="Buttons on a panel" className="rounded-panel bg-panel p-4 text-ink">
        <Button>Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="danger">Danger</Button>
        <Button disabled>Disabled</Button>
        <IconButton label="Add">
          <PlusIcon />
        </IconButton>
        <IconButton label="Close">
          <CloseIcon />
        </IconButton>
        <IconButton label="Close, disabled" disabled>
          <CloseIcon />
        </IconButton>
      </Group>

      <Group label="Loading buttons" className="rounded-panel bg-panel p-4 text-ink">
        <Button loading>Primary</Button>
        <Button loading variant="secondary">
          Secondary
        </Button>
        <Button loading variant="ghost">
          Ghost
        </Button>
        <Button loading variant="danger">
          Danger
        </Button>
      </Group>

      <Group label="Long label" className="w-stop-card rounded-panel bg-panel p-4 text-ink">
        <Button variant="secondary">Back to the Grand Harbour Hotel</Button>
      </Group>

      <ClickCounter />
      <SubmitDemo />
    </div>
  );
}

function Group({
  label,
  className = "",
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="group" aria-label={label} className={`flex flex-wrap items-center gap-3 ${className}`}>
      {children}
    </div>
  );
}

function ClickCounter() {
  const [clicks, setClicks] = useState(0);
  const count = () => setClicks((value) => value + 1);

  return (
    <Group label="Click counter" className="rounded-panel bg-panel p-4 text-ink">
      <Button onClick={count}>Count</Button>
      <Button onClick={count} disabled>
        Count, disabled
      </Button>
      <Button onClick={count} loading>
        Count, loading
      </Button>
      <p>Clicks: {clicks}</p>
    </Group>
  );
}

function SubmitDemo() {
  const [loading, setLoading] = useState(true);
  const [submits, setSubmits] = useState(0);

  return (
    <form
      aria-label="Submit demo"
      className="flex flex-wrap items-center gap-3 rounded-panel bg-panel p-4 text-ink"
      onSubmit={(event) => {
        event.preventDefault();
        setSubmits((value) => value + 1);
      }}
    >
      <input
        aria-label="Name"
        className="min-h-11 w-40 rounded-button border border-field-line bg-card px-3 text-16"
      />
      <Button type="submit" loading={loading}>
        Save
      </Button>
      <Button variant="ghost" onClick={() => setLoading((value) => !value)}>
        Toggle loading
      </Button>
      <p>Submits: {submits}</p>
    </form>
  );
}
