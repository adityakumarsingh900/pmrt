"use client";

import Image from "next/image";
import { useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { PinIcon } from "@/components/ui/icons";
import { TextArea } from "@/components/ui/text-area";
import { TextField } from "@/components/ui/text-field";
import { usePlace } from "@/store/use-place";

export type PlaceFormValues = { label: string; note?: string };

type PlaceFormProps = {
  /** The pop-up's footer button submits with `form={id}`. */
  id: string;
  /** Absent for a custom card. */
  placeId?: string;
  /** Shown until the details arrive. */
  address?: string;
  /** Read only once. Set `key` to start again with other values. */
  initial: PlaceFormValues;
  /** Gets trimmed values, without a blank note. Not called while the name is blank. */
  onSubmit: (values: PlaceFormValues) => void;
};

export function PlaceForm({ id, placeId, address, initial, onSubmit }: PlaceFormProps) {
  const [label, setLabel] = useState(initial.label);
  const [note, setNote] = useState(initial.note ?? "");
  const [error, setError] = useState<string>();
  const nameRef = useRef<HTMLInputElement>(null);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const name = label.trim();
    if (!name) {
      // On the page before focus moves, so screen readers read the error with the field.
      flushSync(() => setError("Enter a name"));
      nameRef.current?.focus();
      return;
    }
    onSubmit({ label: name, note: note.trim() || undefined });
  }

  return (
    <form id={id} onSubmit={handleSubmit} className="flex flex-col gap-4">
      {placeId && <PlaceSummary placeId={placeId} address={address} />}
      <TextField
        ref={nameRef}
        label="Name"
        value={label}
        error={error}
        onChange={(event) => {
          setLabel(event.target.value);
          setError(undefined);
        }}
        autoComplete="off"
        data-autofocus
      />
      <TextArea
        label="Note"
        hint="Optional."
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
    </form>
  );
}

/** Keeps the same height while loading and without a photo, so the fields below do not move. */
function PlaceSummary({ placeId, address }: { placeId: string; address?: string }) {
  const details = usePlace(placeId);
  const photoUrl = details?.photo?.url;
  // The URL and not a flag, so a different photo is still tried.
  const [failedUrl, setFailedUrl] = useState<string>();

  return (
    <div className="flex flex-col gap-2">
      <div className="relative flex h-40 items-center justify-center overflow-hidden rounded-card bg-accent-soft text-accent">
        {photoUrl && photoUrl !== failedUrl ? (
          <Image
            src={photoUrl}
            // The name is in the field below.
            alt=""
            fill
            // The width inside a pop-up.
            sizes="(min-width: 480px) 408px, calc(100vw - 72px)"
            className="object-cover"
            onError={() => setFailedUrl(photoUrl)}
          />
        ) : (
          <PinIcon />
        )}
      </div>
      <p className="min-h-5 text-14 wrap-anywhere text-ink-soft">{details?.address ?? address}</p>
    </div>
  );
}
