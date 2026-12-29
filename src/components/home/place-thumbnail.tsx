"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { PinIcon } from "@/components/ui/icons";
import type { PlaceProvider } from "@/providers/types";

/** Shows a pin until the photo arrives, and keeps it when there is none. Set `key` to the place id. */
export function PlaceThumbnail({
  placeId,
  provider,
}: {
  placeId: string;
  provider: PlaceProvider;
}) {
  const [photoUrl, setPhotoUrl] = useState<string>();

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    provider.getPlace(placeId, { signal }).then(
      (place) => {
        // A provider may still answer after an abort.
        if (!signal.aborted) setPhotoUrl(place.photo?.url);
      },
      () => {}, // the pin stays
    );
    return () => controller.abort();
  }, [placeId, provider]);

  return (
    <span className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-button bg-accent-soft text-accent">
      {photoUrl ? (
        <Image
          src={photoUrl}
          alt=""
          fill
          sizes="64px"
          className="object-cover"
          onError={() => setPhotoUrl(undefined)}
        />
      ) : (
        <PinIcon />
      )}
    </span>
  );
}
