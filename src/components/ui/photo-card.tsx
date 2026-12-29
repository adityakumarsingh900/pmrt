import Image from "next/image";
import type { ReactNode } from "react";
import { Card } from "./card";
import { PhotoOverlay } from "./photo-overlay";

type PhotoCardProps = {
  title: string;
  subtitle?: string;
  photo?: { src: string; alt: string };
  /** The width the photo is shown at, for `next/image`. */
  sizes: string;
  /** Sets the size: a width, and a height or aspect ratio. */
  className?: string;
  /** Controls laid over the card. Position them with `absolute`. */
  children?: ReactNode;
};

/** Not a button itself. Pass the card's controls as `children`. */
export function PhotoCard({
  title,
  subtitle,
  photo,
  sizes,
  className = "",
  children,
}: PhotoCardProps) {
  return (
    <div className={`relative ${className}`}>
      <Card className="relative h-full overflow-hidden">
        {photo ? (
          <>
            <Image src={photo.src} alt={photo.alt} fill sizes={sizes} className="object-cover" />
            <PhotoOverlay>
              <CardText title={title} subtitle={subtitle} />
            </PhotoOverlay>
          </>
        ) : (
          <div className="absolute inset-x-0 bottom-0 p-3 wrap-anywhere">
            <CardText title={title} subtitle={subtitle} subtitleClassName="text-ink-soft" />
          </div>
        )}
      </Card>
      {/* Outside the Card, which would cut off their focus rings. */}
      {children}
    </div>
  );
}

function CardText({
  title,
  subtitle,
  subtitleClassName = "",
}: {
  title: string;
  subtitle?: string;
  subtitleClassName?: string;
}) {
  return (
    <>
      <p className="line-clamp-2 text-16 font-semibold">{title}</p>
      {subtitle && <p className={`truncate text-14 ${subtitleClassName}`}>{subtitle}</p>}
    </>
  );
}
