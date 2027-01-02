"use client";

import Image from "next/image";
import { useState } from "react";
import { PinIcon } from "@/components/ui/icons";
import { usePlace } from "@/store/use-place";

type StopPhotoProps = {
  /** Absent for a custom card, which shows a pin. */
  placeId?: string;
  /** The width the photo is shown at, for `next/image`. */
  sizes: string;
  /** Sets the size, which stays the same when the photo arrives. */
  className: string;
};

/** Decorative: show the stop's name beside it. Shows a pin until the photo arrives, and keeps it when there is none. */
export function StopPhoto({ placeId, sizes, className }: StopPhotoProps) {
  const url = usePlace(placeId)?.photo?.url;
  // The address and not a flag, so a different photo is still tried.
  const [failedUrl, setFailedUrl] = useState<string>();

  return (
    <span
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-button bg-accent-soft text-accent ${className}`}
    >
      {url && url !== failedUrl ? (
        <Image
          src={url}
          alt=""
          fill
          sizes={sizes}
          className="object-cover"
          onError={() => setFailedUrl(url)}
        />
      ) : (
        <PinIcon />
      )}
    </span>
  );
}
