import type { ReactNode } from "react";
import { PhotoCard } from "@/components/ui/photo-card";
import { PHOTOS } from "@/content/photos";

const CARD = { sizes: "172px", className: "aspect-4/5 w-stop-card" };

export function PhotoCardDemos() {
  return (
    <div className="flex flex-wrap gap-4">
      <Demo label="Card with a photo">
        <PhotoCard {...CARD} title="Goa" subtitle="India's west coast" photo={PHOTOS.goa} />
      </Demo>
      <Demo label="Card without a photo">
        <PhotoCard {...CARD} title="Goa" subtitle="India's west coast" />
      </Demo>
      <Demo label="Card with a long name">
        <PhotoCard
          {...CARD}
          title="Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch Railway Station and Visitor Centre"
          subtitle="Isle of Anglesey, north-west Wales"
          photo={PHOTOS.jaipur}
        />
      </Demo>
      <Demo label="Card with a button over it">
        <PhotoCard {...CARD} title="Hampi" subtitle="Karnataka" photo={PHOTOS.hampi}>
          <button
            type="button"
            aria-label="Choose Hampi"
            className="absolute inset-0 cursor-pointer rounded-card"
          />
        </PhotoCard>
      </Demo>
    </div>
  );
}

function Demo({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      {children}
    </div>
  );
}
