import { CheckIcon } from "@/components/ui/icons";
import { PhotoCard } from "@/components/ui/photo-card";
import { DESTINATIONS, type Destination } from "@/content/destinations";

type DestinationCardsProps = {
  chosenPlaceId?: string;
  onChoose: (destination: Destination) => void;
};

export function DestinationCards({ chosenPlaceId, onChoose }: DestinationCardsProps) {
  return (
    <section aria-labelledby="destinations-heading" className="mt-11">
      <h2 id="destinations-heading" className="text-24 font-semibold">
        Start with one of these
      </h2>
      {/* The padding leaves room for focus rings and shadows, which a scrolling area cuts off. */}
      <ul className="-mx-4 mt-1 flex gap-3 overflow-x-auto scroll-px-4 px-4 py-4 md:-mx-12 md:scroll-px-12 md:px-12 lg:mx-0 lg:grid lg:grid-cols-5 lg:gap-4 lg:overflow-visible lg:px-0">
        {DESTINATIONS.map((destination) => {
          const chosen = destination.placeId === chosenPlaceId;
          return (
            <li key={destination.placeId} className="shrink-0">
              <PhotoCard
                title={destination.label}
                subtitle={destination.region}
                photo={destination.photo}
                // On a phone the card is taller than the photo, so the photo is wider than the card.
                sizes="(min-width: 1024px) 410px, 285px"
                className="h-[189px] w-[155px] lg:aspect-[224/273] lg:h-auto lg:w-full"
              >
                <button
                  type="button"
                  aria-label={destination.label}
                  aria-pressed={chosen}
                  onClick={() => onChoose(destination)}
                  className="absolute inset-0 cursor-pointer rounded-card hover:bg-ink/8"
                >
                  {chosen && (
                    <span className="absolute top-2.5 right-2.5 flex size-8 items-center justify-center rounded-full bg-accent text-on-accent">
                      <CheckIcon />
                    </span>
                  )}
                </button>
              </PhotoCard>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
